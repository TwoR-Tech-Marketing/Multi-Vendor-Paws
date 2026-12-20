import { beforeEach, expect, it, vi } from "vitest";
import { invokeCallable } from "@/lib/callable";
import { ensureClientAuth } from "@/lib/client-auth";
import { getBlob } from "firebase/storage";
import { night, policy, stay, unit } from "../domain/fixtures.test-data";
import { archiveItem, getStay, getWeek, listSetup, listStays, readProof, saveSetup, setBlocks, updateStay } from "./hotel.api";

vi.mock("@/lib/callable", () => ({ invokeCallable: vi.fn() }));
vi.mock("@/lib/client-auth", () => ({ ensureClientAuth: vi.fn() }));
vi.mock("@/lib/firebase", () => ({ firebaseStorage: {} }));
vi.mock("firebase/storage", () => ({ ref: vi.fn(), getBlob: vi.fn() }));
vi.mock("@/features/vendor/application/vendor-profile.api", () => ({
  uploadVendorProviderPhotoFromApi: vi.fn(async () => "https://example.org/photo"),
}));

const call = vi.mocked(invokeCallable);
beforeEach(() => vi.clearAllMocks());

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

it("maps setup and drops unknown response fields", async () => {
  call.mockResolvedValue({ ok: true, stayPolicy: policy, units: [{ ...unit, vendorId: "private" }], extras: [] });
  expect(await listSetup("main")).toEqual({ stayPolicy: policy, units: [unit], extras: [] });
  expect(call).toHaveBeenCalledWith("vendor_hotel-listStayUnits", { branchId: "main" });
});

it("sends only policy fields and the branch", async () => {
  const data = form({ vendorId: "foreign", checkInTime: "14:00", checkOutTime: "12:00",
    petTypes: "dog", vaccinationProofRequired: "on" });
  data.append("petTypes", "cat");
  await saveSetup("b", "policy", data, [], "uid");
  expect(call).toHaveBeenCalledWith("vendor_hotel-setStayPolicy", { branchId: "b", ...policy });
});

it("submits sizes, existing photos and integer piastres, never a vendor id", async () => {
  const data = form({ unitTypeId: "suite", nameEn: unit.nameEn, nameAr: unit.nameAr, order: "0", kind: "suite",
    petTypes: "dog", unitCount: "3", sizes: "small", maxPetsPerUnit: "2", small: "98.76",
    nightlyPricePiastres: "100.25", extraPetNightPiastres: "20", photoUrls: "https://example.org/1",
    vendorId: "other" });
  data.append("photos", new File(["photo"], "room.jpg", { type: "image/jpeg" }));
  await saveSetup("b", "unit", data, ["dog"], "uid");
  expect(call).toHaveBeenCalledWith("vendor_hotel-upsertStayUnit", {
    branchId: "b", ...unit, photoUrls: ["https://example.org/1", "https://example.org/photo"],
  });
  await expect(saveSetup("b", "unit", data, ["cat"], "uid")).rejects.toThrow();
  data.set("nightlyPricePiastres", "1.001");
  await expect(saveSetup("b", "unit", data, ["dog"], "uid")).rejects.toThrow();
  expect(call).toHaveBeenCalledTimes(1);
});

it("saves and archives extras and archives units by id", async () => {
  const data = form({ nameEn: "Dinner", nameAr: "عشاء", category: "food", unit: "per_pet_night",
    pricePiastres: "5.05", order: "1" });
  await saveSetup("b", "extra", data, [], "uid");
  expect(call).toHaveBeenCalledWith("vendor_hotel-upsertStayExtra", {
    branchId: "b", nameEn: "Dinner", nameAr: "عشاء", category: "food", unit: "per_pet_night",
    pricePiastres: 505, order: 1,
  });
  await archiveItem("b", { extraId: "e" });
  expect(call).toHaveBeenCalledWith("vendor_hotel-archiveStayExtra", { branchId: "b", extraId: "e" });
  await archiveItem("b", unit);
  expect(call).toHaveBeenCalledWith("vendor_hotel-archiveStayUnit", { branchId: "b", unitTypeId: "suite" });
});

it("loads seven inclusive dates and sends a zero override separately from reopening", async () => {
  call.mockResolvedValue({ days: [night] });
  expect(await getWeek("main", night.date)).toEqual([night]);
  expect(call).toHaveBeenCalledWith("vendor_hotel-getNightCalendar",
    { branchId: "main", from: night.date, to: "2026-12-26" });
  const data = form({ from: "2026-12-20", to: "2026-12-21", capacityOverride: "0" });
  const input = { branchId: "main", unitTypeId: "all", dates: [night.date, "2026-12-21"], blocked: false };
  const now = vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-19T22:30Z"));
  try {
    for (const value of ["0", "2", ""]) {
      data.set("capacityOverride", value);
      await setBlocks("main", "all", data, 3);
      expect(call).toHaveBeenLastCalledWith("vendor_hotel-setNightBlocks",
        { ...input, capacityOverride: value ? Number(value) : null });
    }
    data.set("blocked", "on");
    await setBlocks("main", "all", data, 3);
    expect(call).toHaveBeenLastCalledWith("vendor_hotel-setNightBlocks",
      { ...input, blocked: true, capacityOverride: null });
  } finally {
    now.mockRestore();
  }
});

it("maps list and detail separately and ignores unsupported actions", async () => {
  call.mockResolvedValueOnce({ items: [stay], nextCursor: "abc" });
  const result = await listStays("arrivals", "before");
  expect(call).toHaveBeenCalledWith("vendor_hotel-listVendorStays", { view: "arrivals", cursor: "before" });
  expect(result.items[0].pets[0]).not.toHaveProperty("medicalNotes");
  expect(result.nextCursor).toBe("abc");
  call.mockResolvedValueOnce({ stay, allowedActions: ["checkIn", "answerNoShow"], vaccinationProofs: [] });
  const detail = await getStay("abc");
  expect(call).toHaveBeenCalledWith("vendor_hotel-getVendorStay", { stayId: "abc" });
  expect(detail.allowedActions).toEqual(["checkIn"]);
  expect(detail.stay.pets[0].food).toBe("Rice");
});

it.each([
  ["checkIn", "checkInStay", { note: "OK", vaccinationChecked: true }],
  ["checkOut", "checkOutStay", { note: "OK" }],
  ["cancel", "cancelVendorStay", { reason: "Closed" }],
  ["markNoShow", "markStayNoShow", {}],
  ["resolveLateArrival", "resolveStayLateArrival", { outcome: "completed" }],
] as const)("submits only permitted %s fields", async (action, method, payload) => {
  const data = form({ note: "OK", reason: "Closed", outcome: "completed", vaccinationChecked: "on", vendorId: "wrong" });
  await updateStay("abc", action, data);
  expect(call).toHaveBeenCalledWith("vendor_hotel-" + method, { stayId: "abc", ...payload });
});

it("reads only the stay's copy of the proof after session authentication", async () => {
  const proof = { petId: "p", path: "hotel_stays/s/p/vaccination.pdf", contentType: "application/pdf" } as const;
  vi.mocked(getBlob).mockResolvedValue(new Blob(["proof"]));
  await expect(readProof("wrong", proof)).rejects.toThrow();
  expect(getBlob).not.toHaveBeenCalled();
  expect((await readProof("s", proof)).type).toBe(proof.contentType);
  expect(ensureClientAuth).toHaveBeenCalledBefore(vi.mocked(getBlob));
});
