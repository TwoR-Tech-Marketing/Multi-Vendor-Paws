import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { GovernorateOption } from "@/features/coverage/domain/types";
import { CoverageEditor } from "@/features/coverage/presentation/CoverageEditor";
import { getStrings } from "@/shared/i18n/get-strings";
import { loadSignupOptions, loadSignupGovernorates, submitVendorSignupRequest } from "../application/vendor-signup";
import { initialSignupArea, signupLocationFields, updateSignupZone } from "../domain/signup-location";

const { list, submit, callable } = vi.hoisted(() => ({
  list: vi.fn(), submit: vi.fn(), callable: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({ firebaseFunctions: {}, firebaseStorage: {} }));
vi.mock("firebase/functions", () => ({ httpsCallable: callable }));
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  useStrings: () => getStrings("en"),
  usePreferences: () => ({ locale: "en", dir: "ltr" }),
}));

const strings = getStrings("en");
const options = [
  { id: "eg-c", nameEn: "Cairo", nameAr: "القاهرة" },
  { id: "eg-gz", nameEn: "Giza", nameAr: "الجيزة" },
];

function editor(items: GovernorateOption[], mode: "zone" | "governorates" = "zone") {
  return renderToStaticMarkup(
    <CoverageEditor required draft={{ ...initialSignupArea().draft, mode }} items={items}
      change={vi.fn()} changeZone={vi.fn()} retryGovernorates={vi.fn()} />,
  );
}

it("loads public signup options and falls back to the base four on failure", async () => {
  callable.mockReturnValueOnce(list).mockReturnValueOnce(list);
  const data = { signupTypes: ["walker"], categories: [{ ...options[0], order: 0 }] };
  list.mockResolvedValueOnce({ data }).mockRejectedValueOnce(new Error("offline"));
  expect(await loadSignupOptions()).toEqual(data);
  expect(callable).toHaveBeenCalledWith({}, "vendors-listSignupOptions");
  expect(list).toHaveBeenCalledWith({});
  expect(await loadSignupOptions()).toEqual({
    signupTypes: ["store", "clinic", "groomer", "doctor"], categories: [],
  });
});

describe("store signup delivery area", () => {
  it("enables the governorate picker with public options before sign-in", async () => {
    callable.mockReturnValueOnce(list);
    list.mockResolvedValueOnce({ data: { ok: true, items: options } });
    const items = await loadSignupGovernorates();
    expect(callable).toHaveBeenCalledWith({}, "vendors-listGovernoratesForCoverage");
    expect(list).toHaveBeenCalledWith({});
    expect(editor(items)).toMatch(/<button(?![^>]*disabled)[^>]*>Governorates<\/button>/);
    const picker = editor(items, "governorates");
    expect(picker).toContain("Cairo");
    expect(picker).toContain("Giza");
  });

  it.each(["failure", "empty"])("offers retry and keeps map delivery valid on %s", async status => {
    callable.mockReturnValueOnce(list);
    if (status === "failure") list.mockRejectedValueOnce(new Error("offline"));
    else list.mockResolvedValueOnce({ data: { ok: true, items: [] } });
    const html = editor(await loadSignupGovernorates());
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Governorates<\/button>/);
    expect(html).toContain(strings.signup.zoneHint);
    expect(html).toContain(strings.common.retry);
    expect(html).toContain(strings.coverage.radiusLabel);
    const area = updateSignupZone(initialSignupArea(), { lat: 30, lng: 31 });
    expect(signupLocationFields("store", area, "Street")?.deliveryCoverage?.mode).toBe("zone");
  });

  it("submits selected IDs without a map center", async () => {
    callable.mockReturnValueOnce(submit);
    submit.mockResolvedValueOnce({ data: { success: true } });
    const area = initialSignupArea();
    area.draft.mode = "governorates";
    area.draft.governorateIds = options.map(item => item.id);
    await submitVendorSignupRequest({
      ownerName: "Owner", email: "owner@example.com", phone: "01000000000", password: "password",
      vendorType: "store", storeName: "Paws", storeDescription: "Pet supplies",
      contactPhone: "01000000000", contactEmail: "shop@example.com", contactAddress: "Street",
      ...signupLocationFields("store", area, "Street"),
    });
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({
      deliveryCoverage: { mode: "governorates", governorateIds: ["eg-c", "eg-gz"], zone: null },
    }));
  });
});
