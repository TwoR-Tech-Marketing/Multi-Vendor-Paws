import { expect, it, afterEach } from "vitest";
import { Routes } from "@/constants/routes";
import { authorizeSection, sectionRequest } from "./section-request";
import { canOpen, readTypeSession, typeSessionSchema } from "./type-session";
import { VENDOR_TYPES, VENDOR_SCREEN_KEYS } from "./vendor-type-config";
import { sectionScreen } from "./section-route";
import { currentSection, sectionPayload, setPreparing, setSection } from "../application/section-scope";
import { sectionEntries, sectionSummary } from "@/features/financials/domain/section-earnings";

const row = {
  status: "approved",
  effective: "approved",
  ready: true,
  reason: null,
  expiresAt: null,
  actions: ["setup", "operate", "history"],
};
const session = typeSessionSchema.parse({
  accountStatus: "active",
  typeRevision: 4,
  primaryType: "clinic",
  typeStatus: {
    clinic: row,
    hotel: row,
    doctor: { ...row, status: "suspended", effective: "hidden", actions: ["history"] },
    walker: { ...row, status: "pending", effective: "pending", actions: ["onboarding"] },
    other: { ...row, status: "rejected", effective: "rejected", actions: ["reapply"] },
  },
});
const path = Routes.vendor;
afterEach(() => setSection());

it.each([
  ["clinic", path.appointmentDetail("a"), true],
  ["hotel", path.appointmentDetail("a"), false],
  ["hotel", path.stayUnits("b"), true],
  ["walker", path.stayUnits("b"), false],
  ["clinic", path.stayCalendar("b"), false],
  ["hotel", path.stayDetail("s"), true],
  ["walker", path.branches, true],
  ["walker", path.branchAvailability("b"), true],
  ["other", path.branchAvailability("b"), false],
  ["walker", path.appointments, false],
  ["other", path.reviews, false],
  ["doctor", path.telehealthChat("a"), true],
  ["doctor", path.earnings, false],
  ["unknown", path.dashboard, false],
  ["clinic", path.coverage, false],
  ["store", path.orders, false],
] as const)("checks %s at %s", (type, url, allowed) => {
  expect(canOpen(session, type, sectionScreen(url)!)).toBe(allowed);
});
it("account suspension overrides setup while preserving held stay checkout access", () => {
  const held = typeSessionSchema.parse({
    ...session,
    accountStatus: "suspended",
    typeStatus: {
      clinic: { ...row, effective: "hidden" },
      hotel: { ...row, effective: "hidden" },
    },
  });
  expect(canOpen(held, "clinic", "branches")).toBe(false);
  expect(canOpen(held, "hotel", "stays")).toBe(true);
  expect(canOpen(held, "hotel", "stayUnits")).toBe(false);
});
it("rejects stale revisions and sibling requests", () => {
  const request = sectionRequest.parse({ serviceType: "clinic", view: "deal", revision: "4" });
  expect(authorizeSection(session, request)).toBe(true);
  expect(authorizeSection({ ...session, typeRevision: 5 }, request)).toBe(false);
  expect(authorizeSection(session, { ...request, serviceType: "walker" })).toBe(false);
  expect(authorizeSection(undefined, request)).toBe(false);
  expect(sectionRequest.safeParse({ ...request, vendorId: "other" }).success).toBe(false);
});
it("never downgrades unknown or incomplete summaries to a legacy profile", () => {
  expect(readTypeSession({}, "active", "clinic")).toBeUndefined();
  for (const invalid of [
    { primaryType: "new" },
    { ...session, typeSchemaVersion: 9 },
    { ...session, typeStatus: { ...session.typeStatus, unknown: row } },
    { ...session, accountStatus: "banned" },
  ]) {
    expect(readTypeSession(invalid, "active", "clinic")).toBeNull();
  }
});
it("keeps legacy payloads intact and isolates the selected service", () => {
  const input = { branchId: "b" };
  const method = "vendor_branches-getVendorBranch";
  expect(sectionPayload(method, input)).toBe(input);
  setSection("hotel", 4);
  expect(sectionPayload(method, input)).toEqual({ ...input, schemaVersion: 2, serviceType: "hotel" });
  expect(sectionPayload("vendor_signup-requestVendorType", input)).toBe(input);
  setSection("clinic", 4);
  expect(sectionPayload(method, input)).toMatchObject({ serviceType: "clinic" });
  setSection();
  expect(sectionPayload(method, input)).toBe(input);
});
it("scopes only branches and hours to a service that is being set up", () => {
  const input = { branchId: "b" };
  setPreparing("clinic");
  try {
    for (const name of ["vendor_branches-listVendorBranches", "vendor_availability-getAvailability"]) {
      expect(sectionPayload(name, input)).toEqual({ ...input, schemaVersion: 2, serviceType: "clinic" });
    }
    for (const name of ["vendor_coupons-listCoupons", "vendor_earnings-list", "vendor_products-list"]) {
      expect(sectionPayload(name, input)).toBe(input);
    }
    expect(currentSection()).toBeUndefined();
  } finally {
    setPreparing();
  }
  expect(sectionPayload("vendor_branches-listVendorBranches", input)).toBe(input);
});
it("scopes the delivery area to the store of a vendor with several services", () => {
  const name = "vendors-getVendorDeliveryCoverage";
  expect(sectionPayload(name, {})).toEqual({});
  setSection("store", 4);
  expect(sectionPayload(name, {})).toEqual({ schemaVersion: 2, serviceType: "store" });
  expect(sectionPayload("vendors-listSignupOptions", { schemaVersion: 2 })).toEqual({ schemaVersion: 2 });
});
it("applies a combined payout once, retains account totals and rejects imbalance", () => {
  const payout = { type: "payout", netPiastres: -800, allocations: { clinic: 300, hotel: 500 } };
  const result = sectionEntries(
    { items: [payout, { type: "sale", serviceType: "hotel", netPiastres: 123 }] },
    "clinic",
  );
  expect(result.items).toMatchObject([{ netPiastres: -300 }]);
  expect(() => sectionEntries({ items: [{ ...payout, netPiastres: -799 }] }, "clinic")).toThrow();
  expect(
    sectionSummary(
      {
        currentBalancePiastres: 400,
        subtotals: {
          clinic: { salesPiastres: 200, feesPiastres: 20, balancePiastres: 180 },
        },
      },
      "clinic",
    ),
  ).toMatchObject({ netEarningsPiastres: 180, pendingPayoutPiastres: 400 });
});

it("keeps existing appointments and stays accessible during rollback without opening setup", () => {
  const limited = { ...session, servicingOnly: true };
  expect(canOpen(limited, "clinic", "appointments")).toBe(true);
  expect(canOpen(limited, "hotel", "stays")).toBe(true);
  expect(canOpen(limited, "hotel", "stayUnits")).toBe(false);
  expect(canOpen(limited, "walker", "branches")).toBe(false);
  expect(canOpen(limited, "clinic", "coupons")).toBe(false);
});

it.each(VENDOR_TYPES)("checks coupon access for %s", (type) => {
  const selected = (overrides = {}) =>
    typeSessionSchema.parse({
      ...session,
      primaryType: type,
      typeStatus: { [type]: { ...row, ...overrides } },
    });
  expect(canOpen(selected(), type, "coupons")).toBe(type !== "doctor");
  expect(canOpen(selected({ ready: false }), type, "coupons")).toBe(false);
  expect(canOpen(selected({ actions: ["setup"] }), type, "coupons")).toBe(false);
});

it.each(VENDOR_TYPES)("restricts pending %s to its setup pages", type => {
  const pending = typeSessionSchema.parse({
    ...session, primaryType: type, typeStatus: { [type]: session.typeStatus.walker },
  });
  const allowed = type === "hotel" ? ["branches", "stayUnits", "stayCalendar"]
    : type === "doctor" ? [] : type === "store" ? ["coverage"] : ["branches", "availability"];
  expect(VENDOR_SCREEN_KEYS.filter(screen => canOpen(pending, type, screen)))
    .toEqual(["dashboard", "profile", "documents", ...allowed]);
  expect(canOpen({ ...pending, servicingOnly: true }, type, "documents")).toBe(false);
});
