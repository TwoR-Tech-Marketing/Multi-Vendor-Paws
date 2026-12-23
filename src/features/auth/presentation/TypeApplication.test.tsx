// @vitest-environment jsdom
import { Routes } from "@/constants/routes";
import { sectionHref } from "@/features/vendor/domain/section-route";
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

it.each(["en", "ar"] as const)("explains review only under the main service question (%s)", async (language) => {
  locale = language;
  const { choosePrimary, mainService } = getStrings(locale).sections;
  await act(async () => root.render(<TypeApplication options={options} />));
  await click("[name=type][value=clinic]");
  expect(document.body.textContent).not.toContain(mainService.hint);
  await click("[name=type][value=doctor]");
  const legend = [...document.querySelectorAll("legend")].find((el) => el.textContent === choosePrimary);
  expect(legend?.nextElementSibling?.textContent).toBe(mainService.hint);
});

const pending = { ...approved, status: "pending", effective: "pending", actions: [] };
const reviewing = typeSessionSchema.parse({
  ...session,
  accountStatus: "pending",
  typeStatus: { ...session.typeStatus, clinic: pending, doctor: pending, trainer: pending },
});
const main = getStrings("en").sections.mainService;
const trigger = 'button[aria-haspopup="dialog"]';
const confirm = '[role="dialog"] > button:last-child';

it("offers only other pending applications and restores focus on Escape", async () => {
  await act(async () => root.render(<BusinessOverview types={reviewing} />));
  expect(document.body.textContent).toContain("Main service: Veterinary clinic");
  expect(document.body.textContent).toContain(main.hint);
  input(trigger).focus();
  await click(trigger);
  const radios = document.querySelectorAll<HTMLInputElement>('[role="dialog"] input');
  expect([...radios].map((radio) => radio.value).sort()).toEqual(["doctor", "trainer"]);
  const cancel = input('[role="dialog"] button');
  expect(document.activeElement).toBe(cancel);
  await click("[value=doctor]");
  input(confirm).focus();
  input(confirm).dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
  expect(document.activeElement).toBe(cancel);
  act(() => {
    cancel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(document.activeElement).toBe(input(trigger));
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(applyForTypes).not.toHaveBeenCalled();
});

it("reuses the exact main service request on retry and refreshes after success", async () => {
  const refresh = vi.fn();
  const send = vi.mocked(applyForTypes);
  send.mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce(undefined);
  await act(async () => root.render(<BusinessOverview types={reviewing} onChanged={refresh} />));
  await click(trigger);
  await click("[value=doctor]");
  await click(confirm);
  expect(refresh).not.toHaveBeenCalled();
  expect(input('[role="alert"]').textContent).toBe(main.retry);
  const first = send.mock.calls[0][0];
  expect(first).toEqual({
    schemaVersion: 2, action: "main", type: "doctor", expectedRevision: 7, requestId: expect.any(String),
  });
  await click(confirm);
  expect(send).toHaveBeenNthCalledWith(2, first, false);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(document.body.textContent).toContain(main.saved);
});

it("refreshes a stale session and asks for another attempt", async () => {
  const refresh = vi.fn();
  vi.mocked(applyForTypes).mockRejectedValueOnce({ code: "functions/aborted", message: "stale_revision" });
  await act(async () => root.render(<BusinessOverview types={reviewing} onChanged={refresh} />));
  await click(trigger);
  await click("[value=trainer]");
  await click(confirm);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(document.body.textContent).toContain(main.stale);
});

it.each(["active", "suspended"] as const)("links to support without a change action when %s", async (accountStatus) => {
  await act(async () => root.render(<BusinessOverview types={{ ...reviewing, accountStatus }} />));
  expect(document.querySelector('a[href^="mailto:"]')?.textContent).toBe(main.support);
  expect(document.querySelector(trigger)).toBeNull();
  expect(applyForTypes).not.toHaveBeenCalled();
});

it("shows only the summary without another pending application", async () => {
  const types = { ...reviewing, typeStatus: { ...session.typeStatus, clinic: reviewing.typeStatus.clinic } };
  await act(async () => root.render(<BusinessOverview types={types} />));
  expect(document.body.textContent).toContain(main.hint);
  expect(document.body.textContent).not.toContain(main.support);
  expect(document.querySelector(trigger)).toBeNull();
});

it.each([
  ["active_account", main.support],
  ["type_not_pending", main.unavailable],
  ["already_main", main.already],
  ["account_restricted", main.restricted],
  ["verified_owner_required", main.verify],
  ["key_conflict", main.retry],
])("shows plain feedback for %s", async (message, expected) => {
  vi.mocked(applyForTypes).mockRejectedValueOnce(new Error(message));
  await act(async () => root.render(<BusinessOverview types={reviewing} />));
  await click(trigger);
  await click("[value=doctor]");
  await click(confirm);
  expect(input('[role="alert"]').textContent).toBe(expected);
  if (message === "key_conflict") {
    await click(confirm);
    const [first, second] = vi.mocked(applyForTypes).mock.calls;
    expect(second[0]).not.toEqual(first[0]);
  }
});

it.each([
  ["pending", false, [], "setup"],
  ["approved", true, [], "manage"],
  ["approved", false, [], "setup"],
  ["approved", true, ["hours"], "setup"],
] as const)("labels %s service links by readiness %s and missing %j", async (status, ready, missing, label) => {
  if (label === "manage") locale = "ar";
  const clinic = { ...approved, status, effective: status, ready, missing, actions: ["setup", "onboarding"] };
  const types = typeSessionSchema.parse({ ...session, typeStatus: { clinic } });
  await act(async () => root.render(<BusinessOverview types={types} />));
  expect(document.querySelector("article a")?.textContent).toBe(getStrings(locale).sections[label]);
});

it.each([
  [[], "coverage", false],
  [["coverage"], "coverage", true],
  [["document"], "profile", true],
  [["unknown"], "coverage", true],
] as const)("links approved stores to products and the destination for %j", async (missing, target, setup) => {
  const store = { ...approved, missing };
  const types = typeSessionSchema.parse({ ...session, primaryType: "store", typeStatus: { store } });
  await act(async () => root.render(<BusinessOverview types={types} />));
  const links = Array.from(document.querySelectorAll("article a"));
  const strings = getStrings(locale);
  expect(links.map(link => link.textContent)).toEqual([
    strings.nav.products, setup ? strings.sections.setup : strings.pages.coverage.title,
    strings.nav.earnings,
  ]);
  expect(links[1].getAttribute("href")).toBe(sectionHref("store", Routes.vendor[target]));
  await act(async () => root.render(<BusinessOverview types={{ ...types, servicingOnly: true }} />));
  expect(Array.from(document.querySelectorAll("article a"), link => link.textContent)).toEqual([
    strings.nav.earnings,
  ]);
});
