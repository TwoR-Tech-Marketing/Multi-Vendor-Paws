import { expect, it } from "vitest";
import { canSetUpService, pendingService, readAddService } from "./add-service";
import { chooseSection } from "./section-route";
import { typeSessionSchema } from "./type-session";

const approved = {
  status: "approved",
  effective: "approved",
  reason: null,
  expiresAt: null,
  ready: true,
  actions: ["setup", "history", "operate"],
};
const pending = {
  ...approved,
  status: "pending",
  effective: "pending",
  ready: false,
  actions: ["onboarding"],
};
const offer = {
  available: true,
  reason: null,
  accountStatus: "active",
  primaryType: "store",
  typeRevision: 0,
  typeStatus: { store: approved },
};
const waiting = (type: string) => ({
  ...offer,
  available: false,
  reason: "pending_application",
  typeStatus: { store: approved, [type]: pending },
});

it("reads a complete offer for the vendor's own type", () => {
  expect(readAddService(offer, "active", "store")).toEqual(offer);
  // Vendors from before account types count as stores.
  expect(readAddService(offer, "active", undefined)).toEqual(offer);
});

it.each([
  ["missing", undefined, "active", "store"],
  ["not an object", "yes", "active", "store"],
  ["pending account", offer, "pending", "store"],
  ["another primary type", offer, "active", "clinic"],
  ["unknown reason", { ...offer, available: false, reason: "later" }, "active", "store"],
  ["reason that contradicts the offer", { ...offer, reason: "verify_email" }, "active", "store"],
  ["no revision", { ...offer, typeRevision: undefined }, "active", "store"],
  ["unknown type", { ...offer, typeStatus: { store: approved, zoo: pending } }, "active", "store"],
  ["own type not approved", { ...offer, typeStatus: { store: pending } }, "active", "store"],
] as const)("shows nothing for %s", (_name, value, kind, vendorType) => {
  expect(readAddService(value, kind, vendorType)).toBeUndefined();
});

it.each([
  ["clinic", true],
  ["groomer", true],
  ["walker", true],
  ["trainer", false],
  ["doctor", false],
  ["hotel", false],
  ["other", false],
])("offers branch setup before approval for %s: %s", (type, allowed) => {
  const read = readAddService(waiting(type), "active", "store");
  expect(pendingService(read!)).toBe(type);
  expect(canSetUpService(read, type)).toBe(allowed);
  expect(canSetUpService(read, "store")).toBe(false);
});

it("never opens setup without an offer or for an unknown service", () => {
  expect(canSetUpService(undefined, "clinic")).toBe(false);
  const read = readAddService(waiting("clinic"), "active", "store");
  expect(canSetUpService(read, null)).toBe(false);
  expect(canSetUpService(read, "zoo")).toBe(false);
  expect(canSetUpService(read, "groomer")).toBe(false);
});

const typed = typeSessionSchema.parse({
  primaryType: "store",
  accountStatus: "active",
  typeRevision: 3,
  typeStatus: { store: approved, clinic: approved, groomer: pending },
});

it.each([
  // The address always decides.
  ["/orders", "clinic", null, "clinic"],
  // A plain address opens the service that has the page.
  ["/orders", null, "clinic", "store"],
  ["/appointments", null, null, "clinic"],
  ["/appointments", null, "store", "clinic"],
  // Shared pages stay with the service used last.
  ["/dashboard", null, "clinic", "clinic"],
  ["/dashboard", null, null, "store"],
  ["/dashboard", null, "groomer", "store"],
  ["/dashboard", null, "zoo", "store"],
  ["/telehealth", null, null, "store"],
])("opens %s (asked %s, last %s) with %s", (path, requested, remembered, expected) => {
  expect(chooseSection(typed, path, requested, remembered)).toBe(expected);
});
