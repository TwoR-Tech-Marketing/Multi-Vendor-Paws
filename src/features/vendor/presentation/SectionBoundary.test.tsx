// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Routes } from "@/constants/routes";
import { getStrings } from "@/shared/i18n/get-strings";
import { authorizeSection } from "../domain/section-request";
import { canOpen, typeSessionSchema } from "../domain/type-session";
import { SectionBoundary } from "./SectionBoundary";

const mocks = vi.hoisted(() => ({ session: {} as Record<string, unknown> }));
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  useStrings: () => getStrings("en"),
  usePreferences: () => ({ locale: "en", dir: "ltr", strings: getStrings("en") }),
}));
vi.mock("./PortalSessionContext", () => ({ usePortalSession: () => mocks.session }));
vi.mock("@/lib/auth-client", () => ({ fetchCurrentSession: vi.fn() }));
vi.mock("@/features/auth/presentation/AddType", () => ({ AddType: () => <i>add</i> }));
vi.mock("@/features/auth/presentation/TypeEvidence", () => ({ TypeEvidence: () => null }));

const row = {
  status: "approved",
  effective: "approved",
  ready: true,
  reason: null,
  expiresAt: null,
  actions: ["setup", "history", "operate"],
};
const both = typeSessionSchema.parse({
  primaryType: "store",
  accountStatus: "active",
  typeRevision: 1,
  typeStatus: { store: row, clinic: row },
});
let root: Root;
const text = () => document.body.textContent ?? "";

function open(pathname: string, vendorType: string, types: object = both, active = true) {
  mocks.session = {
    user: { uid: "owner", email: "owner@example.test" },
    profile: { vendorType, storeName: "Paws" },
    intake: true,
    isActiveVendor: active,
    refreshStoreBranding: vi.fn(),
  };
  return act(async () =>
    root.render(
      <SectionBoundary types={types as typeof both} pathname={pathname}>
        <b>page</b>
      </SectionBoundary>,
    ),
  );
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const { vendor } = Routes;
const shared = [vendor.earnings, vendor.settings, vendor.notifications, vendor.profile, vendor.coupons];
it.each([
  ...[vendor.orders, vendor.products, vendor.coverage, ...shared].map((path) => ["store", path]),
  ...[vendor.appointments, vendor.branches, vendor.branchAvailability("b"), vendor.reviews, ...shared].map(
    (path) => ["clinic", path],
  ),
])("opens the %s page %s for a store that is also a clinic", async (type, path) => {
  await open(path, type);
  expect(text()).toBe("page");
});

it.each(["store", "clinic"])("shows both services and the numbers on the %s dashboard", async (type) => {
  await open(vendor.dashboard, type);
  const { vendorTypes } = getStrings("en");
  expect(text()).toContain(vendorTypes.store.label);
  expect(text()).toContain(vendorTypes.clinic.label);
  expect(text()).toContain("page");
  expect(text()).toContain("add");
});

it("shows only the services when the portal is limited to existing bookings", async () => {
  await open(vendor.dashboard, "store", { ...both, servicingOnly: true });
  expect(text()).toContain(getStrings("en").vendorTypes.store.label);
  expect(text()).not.toContain("page");
});

it.each(["pending", "rejected"] as const)("tells a new applicant that the account is %s", async (status) => {
  const t = getStrings("en").accountStatus;
  const waiting = { ...row, status, effective: status, actions: [status === "pending" ? "onboarding" : "reapply"] };
  const types = typeSessionSchema.parse({
    ...both,
    accountStatus: status,
    typeStatus: { store: waiting },
  });
  await open(vendor.profile, "store", types, false);
  expect(text()).toContain(status === "pending" ? t.pendingBannerTitle : t.rejectedTitle);
  expect(text()).not.toContain("page");
});

it.each(["pending", "rejected", "suspended"] as const)("opens only the settings landing page for %s", async status => {
  const types = typeSessionSchema.parse({
    ...both, accountStatus: status,
    typeStatus: { store: { ...row, status, effective: status === "suspended" ? "hidden" : status } },
  });
  await open(vendor.settings, "store", types, false);
  expect(text()).toBe("page");
  expect(canOpen(types, "store", "settings")).toBe(false);
  for (const view of ["notifications", "deal", "categories"] as const) {
    expect(authorizeSection(types, { serviceType: "store", revision: 1, view })).toBe(false);
  }
});
