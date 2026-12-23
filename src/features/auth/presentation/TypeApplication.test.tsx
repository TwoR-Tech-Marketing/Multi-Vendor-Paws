// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { typeSessionSchema } from "@/features/vendor/domain/type-session";
import { SectionPicker } from "@/features/vendor/presentation/SectionPicker";
import { getPortalSidebarNavItems } from "@/features/vendor/presentation/portal-nav";
import { BusinessOverview } from "@/features/vendor/presentation/BusinessOverview";
import { typeOptionsSchema } from "../domain/type-application";
import { applyForTypes } from "../application/type-application";
import { AddType } from "./AddType";
import { TypeApplication } from "./TypeApplication";
import { RegisterClient } from "./RegisterClient";
import { VerifiedRegistration } from "./VerifiedRegistration";

let locale: "en" | "ar" = "en";
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  PreferencesProvider: ({ children }: { children: React.ReactNode }) => children,
  useStrings: () => getStrings(locale),
  usePreferences: () => ({ locale, dir: locale === "ar" ? "rtl" : "ltr", strings: getStrings(locale) }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("../application/vendor-signup", () => ({
  loadSignupOptions: async () => options,
  loadSignupGovernorates: async () => [],
}));
vi.mock("../application/type-application", () => ({
  uploadSignupLogo: vi.fn(),
  unfinishedOwner: async () => null,
  readOptions: async (existing: boolean) => {
    if (!existing) throw new Error();
    return options;
  },
  applyForTypes: vi.fn().mockRejectedValue(new Error()),
  listEvidence: async () => [],
}));

const base = {
  fields: ["storeName", "storeDescription", "providerProfile"],
  providerFields: [],
  documents: [],
};
const options = typeOptionsSchema.parse({
  multiTypeAvailable: true,
  signupTypes: ["clinic", "doctor", "other"],
  categories: ["a", "b"].map((id, order) => ({ id, nameEn: id, nameAr: "رعاية " + id, order })),
  requirementsByType: {
    clinic: base,
    doctor: { ...base, providerFields: ["specialty"] },
    other: { ...base, fields: [...base.fields, "categorySuggestion", "serviceCategoryIds"] },
  },
});
const approved = {
  status: "approved",
  effective: "approved",
  ready: true,
  actions: ["setup", "history", "operate"],
  reason: null,
  expiresAt: null,
};
const session = typeSessionSchema.parse({
  primaryType: "clinic",
  accountStatus: "active",
  typeRevision: 7,
  typeStatus: {
    clinic: approved,
    hotel: approved,
    other: {
      ...approved,
      status: "rejected",
      effective: "rejected",
      actions: ["reapply"],
      reason: "Try again",
    },
  },
});
let root: Root;
const input = (key: string) => document.querySelector<HTMLInputElement>(key)!;
const click = async (key: string) => act(async () => input(key).click());

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  locale = "en";
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("selects multiple businesses, one primary and multiple categories in Arabic", async () => {
  locale = "ar";
  await act(async () => root.render(<TypeApplication options={options} />));
  expect(document.querySelector("form")?.dir).toBe("rtl");
  await click("[name=type][value=doctor]");
  await click("[name=type][value=other]");
  await click("[name=primary][value=doctor]");
  await click("[name=primary][value=other]");
  await click("[name=category][value=a]");
  await click("[name=category][value=b]");
  expect(input('[name="doctor.specialty"]').required).toBe(true);
  expect(document.body.textContent).toContain("رعاية a");
  const data = new FormData(document.querySelector("form")!);
  expect(data.getAll("type")).toEqual(["doctor", "other"]);
  expect(data.getAll("primary")).toEqual(["other"]);
  expect(data.getAll("category")).toEqual(["a", "b"]);
  await click("[name=type][value=other]");
  expect(document.querySelector("[name=category]")).toBeNull();
  expect(input("[name=primary]").checked).toBe(false);
});

it.each(["doctor", "other"])(
  "submits one addition or reapplication with revision for %s",
  async (type) => {
    await act(async () => root.render(<AddType session={session} />));
    await click("button");
    expect(document.querySelector("[value=clinic]")).toBeNull();
    await click("[value=" + type + "]");
    input('[name="' + type + '.storeName"]').value = "Business";
    input('[name="' + type + '.storeDescription"]').value = "Daily care";
    if (type === "doctor") input('[name="doctor.specialty"]').value = "Pets";
    else await click("[value=a]");
    await click("form button");
    expect(applyForTypes).toHaveBeenCalledWith(
      expect.objectContaining({ type, expectedRevision: 7, schemaVersion: 2 }),
      type === "other",
    );
    expect(vi.mocked(applyForTypes).mock.calls[0][0]).not.toHaveProperty("vendorId");
  },
);

it("keeps the single registration UI when the callable closes", async () => {
  await act(async () => root.render(<RegisterClient />));
  const legacy = document.body.textContent;
  await act(async () => root.render(<VerifiedRegistration />));
  expect(document.body.textContent).toEqual(legacy);
  expect(document.querySelector("[name=primary]")).toBeNull();
});

it("shows the hotel section separately from appointments and renders RTL account cards", async () => {
  locale = "ar";
  const t = getStrings(locale);
  await act(async () =>
    root.render(
      <>
        <SectionPicker types={session} selected="clinic" />
        <BusinessOverview types={session} />
      </>,
    ),
  );
  expect(document.querySelector("section")?.dir).toBe("rtl");
  expect(document.body.textContent).toContain(t.sections.rejected);
  const ids = getPortalSidebarNavItems(t, "hotel", true).map((item) => item.id);
  expect(ids).toContain("stays");
  expect(ids).not.toContain("appointments");
  expect(getPortalSidebarNavItems(t, "clinic", true).map((item) => item.id)).toContain("reviews");
  expect(getPortalSidebarNavItems(t, "clinic").map((item) => item.id)).not.toContain("reviews");
});
