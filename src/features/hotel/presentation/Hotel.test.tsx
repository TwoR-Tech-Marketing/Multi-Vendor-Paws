// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { night, policy, stay, unit } from "../domain/fixtures.test-data";
import { views } from "../domain/stay";
import { getStay, getWeek, listSetup, listStays, saveSetup, setBlocks, updateStay } from "../application/hotel.api";
import { SetupSection } from "./SetupSection";
import { CalendarSection } from "./CalendarSection";
import { StaysSection } from "./StaysSection";
import { StayDetailSection } from "./StayDetailSection";

let locale: "ar" | "en" = "en";
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  useStrings: () => getStrings(locale),
  usePreferences: () => ({ locale, dir: locale === "ar" ? "rtl" : "ltr" }),
}));
vi.mock("@/features/vendor/presentation/PortalSessionContext", () => ({
  usePortalSession: () => ({ user: { uid: "session" } }),
}));
vi.mock("../application/hotel.api", () => ({
  listSetup: vi.fn(), getWeek: vi.fn(), setBlocks: vi.fn(), listStays: vi.fn(),
  saveSetup: vi.fn(), getStay: vi.fn(), updateStay: vi.fn(),
}));

const t = getStrings("en").hotel;
let root: Root;
beforeEach(() => {
  locale = "en";
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-19T22:30Z"));
  vi.mocked(listSetup).mockResolvedValue({ stayPolicy: policy, units: [unit], extras: [] });
  vi.mocked(getWeek).mockResolvedValue([night]);
  vi.mocked(listStays).mockResolvedValue({ items: [], nextCursor: null });
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function field(name: string) {
  return document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
}

async function click(text: string) {
  const button = Array.from(document.querySelectorAll("button")).find(node => node.textContent?.includes(text));
  expect(button).toBeDefined();
  await act(async () => button!.click());
}

it("shows policy defaults and keeps rooms disabled until the policy is saved", async () => {
  vi.mocked(listSetup).mockResolvedValueOnce({ stayPolicy: null, units: [], extras: [] });
  await act(async () => root.render(<SetupSection branchId="b" />));
  expect(document.querySelector("button:disabled")?.textContent).toBe(t.addUnit);
  await click(t.policy);
  expect(field("checkInTime").value).toBe("14:00");
  expect(field("checkOutTime").value).toBe("12:00");
  expect(field("vaccinationProofRequired").checked).toBe(true);
  field("petTypes").click();
  await click(getStrings("en").common.save);
  expect(saveSetup).toHaveBeenCalledWith("b", "policy", expect.any(FormData), [], "session");
  expect(document.body.textContent).toContain(t.saved);
});

it("edits unit pricing, dog sizes and photos with only accepted species", async () => {
  await act(async () => root.render(<SetupSection branchId="b" />));
  const card = document.querySelector("article")!;
  expect(card.textContent).toContain("100.25 EGP");
  await act(async () => card.querySelector("button")!.click());
  expect(field("nightlyPricePiastres").value).toBe("100.25");
  expect(field("small").value).toBe("98.76");
  expect(field("sizes").checked).toBe(true);
  expect(field("photos").multiple).toBe(true);
  expect(document.querySelectorAll('[name="petTypes"]')).toHaveLength(2);
  await click(getStrings("en").common.save);
  expect(saveSetup).toHaveBeenCalledWith("b", "unit", expect.any(FormData), policy.petTypes, "session");
});

it("creates extras with localized portal selects", async () => {
  locale = "ar";
  await act(async () => root.render(<SetupSection branchId="main" />));
  await click(getStrings("ar").hotel.addExtra);
  expect(document.querySelectorAll('[aria-haspopup="listbox"]')).toHaveLength(2);
  expect(field("unit").value).toBe("per_stay");
  field("nameEn").value = "Dinner";
  field("nameAr").value = "عشاء";
  field("pricePiastres").value = "15";
  await click(getStrings("ar").common.save);
  expect(saveSetup).toHaveBeenCalledWith("main", "extra", expect.any(FormData), policy.petTypes, "session");
});

it("selects a Cairo night, shows occupancy and preserves the form when a block conflicts", async () => {
  vi.mocked(setBlocks).mockRejectedValueOnce({ details: { reason: "capacity_below_booked", dates: [night.date] } });
  await act(async () => root.render(<CalendarSection branchId="b" />));
  expect(getWeek).toHaveBeenCalledWith("b", "2026-12-19");
  expect(document.querySelector("td")?.textContent).toContain("Capacity 3 · Booked 2 · Held 1");
  await click("Booked 2");
  await act(async () => field("blocked").click());
  expect(field("capacityOverride").disabled).toBe(true);
  await click(getStrings("en").common.save);
  expect(setBlocks).toHaveBeenCalledWith("b", "suite", expect.any(FormData), 3);
  expect(document.querySelector('[role="alert"]')?.textContent).toContain(night.date);
  expect(field("blocked").checked).toBe(true);
});

it.each(views)("loads the %s view with a current tab and an empty state", async view => {
  await act(async () => root.render(<StaysSection view={view} />));
  expect(document.querySelectorAll("nav a")).toHaveLength(5);
  expect(document.querySelector('[aria-current="page"]')?.textContent).toBe(t.views[view]);
  expect(listStays).toHaveBeenCalledWith(view);
  expect(document.body.textContent).toContain(t.noStays);
});

it("offers only server-approved checkout on a held stay and shows pet notes", async () => {
  vi.mocked(getStay).mockResolvedValue({
    stay: { ...stay, status: "checked_in", holdState: "held", pets: [{ ...stay.pets[0], species: "dog" }] },
    vaccinationProofs: [{ path: "hotel_stays/abc/pet/vaccination.pdf", petId: "pet", contentType: "application/pdf" }],
    allowedActions: ["checkOut"],
  });
  await act(async () => root.render(<StayDetailSection stayId="abc" />));
  expect(document.body.textContent).toContain("Rice");
  expect(document.body.textContent).toContain("Rest");
  expect(document.body.textContent).toContain(t.proof);
  expect(document.body.textContent).not.toContain(t.actions.cancel);
  await click(t.actions.checkOut);
  await click(getStrings("en").common.confirm);
  expect(updateStay).toHaveBeenCalledWith("abc", "checkOut", expect.any(FormData));
});
