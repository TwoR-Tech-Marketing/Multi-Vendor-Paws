import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resolveVendorSessionViaCallable } from "./resolve-vendor-session.callable";
import { VENDOR_TYPES } from "@/features/vendor/domain/vendor-type-config";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase-admin", () => ({}));
const send = vi.fn();
function reply(result: unknown) {
  send.mockResolvedValueOnce(Response.json({ result }));
}
function payload(index = 0) {
  return JSON.parse(send.mock.calls[index][1].body).data;
}
beforeEach(() => {
  send.mockReset();
  vi.stubGlobal("fetch", send);
  vi.stubEnv("MULTI_TYPE_VENDORS_ENABLED", undefined);
  vi.stubEnv("GCLOUD_PROJECT", "demo-local");
  vi.stubEnv("FIREBASE_FUNCTIONS_EMULATOR_HOST", "localhost:5001");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it.each(VENDOR_TYPES)("leaves the request and scalar profile untouched for %s", async (vendorType) => {
  reply({ kind: "active", profile: { vendorType } });
  const session = await resolveVendorSessionViaCallable("token");
  expect(payload()).toEqual({});
  expect(session.types).toBeUndefined();
  expect(session.profile?.vendorType).toBe(vendorType);
});
const typed = {
  kind: "active",
  profile: { vendorType: "doctor" },
  primaryType: "doctor",
  accountStatus: "active",
  typeRevision: 2,
  typeStatus: {
    doctor: {
      status: "approved",
      effective: "approved",
      reason: null,
      expiresAt: null,
      actions: ["history", "setup"],
      ready: false,
    },
  },
};
it("renegotiates only converted accounts for servicing after rollback", async () => {
  reply({ kind: "upgrade_required", profile: null });
  reply(typed);
  const session = await resolveVendorSessionViaCallable("token");
  expect(payload()).toEqual({});
  expect(payload(1)).toEqual({ schemaVersion: 2 });
  expect(session.types?.primaryType).toBe("doctor");
});
it.each([
  { typeSchemaVersion: 3 },
  { primaryType: "hotel" },
  { typeRevision: -1 },
  { typeStatus: { unknown: {} } },
])("rejects invalid responses %#", async (patch) => {
  vi.stubEnv("MULTI_TYPE_VENDORS_ENABLED", "true");
  reply({ ...typed, ...patch });
  await expect(resolveVendorSessionViaCallable("token")).rejects.toThrow("UNSUPPORTED_ACCOUNT");
});

const offer = {
  available: true,
  reason: null,
  accountStatus: "active",
  primaryType: "store",
  typeRevision: 0,
  typeStatus: {
    store: {
      status: "approved",
      effective: "approved",
      reason: null,
      expiresAt: null,
      ready: true,
      actions: ["setup", "history", "operate"],
    },
  },
};
const single = { kind: "active", profile: { vendorType: "store" } };
it("passes the offer of a second service on without opening the typed portal", async () => {
  vi.stubEnv("MULTI_TYPE_VENDORS_ENABLED", "true");
  reply({ ...single, addService: offer });
  const session = await resolveVendorSessionViaCallable("token");
  expect(session.addService).toEqual(offer);
  expect(session.types).toBeUndefined();
  expect(session.profile?.vendorType).toBe("store");
});
it("ignores the offer while the switch is off", async () => {
  reply(single);
  const today = await resolveVendorSessionViaCallable("token");
  reply({ ...single, addService: offer });
  expect(await resolveVendorSessionViaCallable("token")).toEqual(today);
  expect(payload(1)).toEqual({});
});
it.each([{ ...offer, typeRevision: "0" }, { ...offer, primaryType: "clinic" }, "open", null])(
  "signs the vendor in as before when the offer is not usable %#",
  async (addService) => {
    vi.stubEnv("MULTI_TYPE_VENDORS_ENABLED", "true");
    reply({ ...single, addService });
    const session = await resolveVendorSessionViaCallable("token");
    expect(session).not.toHaveProperty("addService");
    expect(session.kind).toBe("active");
  },
);
it("never offers a second service to an account that already has several", async () => {
  vi.stubEnv("MULTI_TYPE_VENDORS_ENABLED", "true");
  reply({ ...typed, addService: offer });
  const session = await resolveVendorSessionViaCallable("token");
  expect(session.types?.primaryType).toBe("doctor");
  expect(session).not.toHaveProperty("addService");
});
it.each(["pending", "rejected"])(
  "keeps an applicant from the earlier form on the %s page after the switch",
  async (kind) => {
    vi.stubEnv("MULTI_TYPE_VENDORS_ENABLED", "true");
    reply({ kind, profile: { vendorType: "clinic", rejectionReason: "Licence is missing" } });
    const session = await resolveVendorSessionViaCallable("token");
    expect(session.kind).toBe(kind);
    expect(session.types).toBeUndefined();
    expect(session.profile).toMatchObject({
      vendorType: "clinic",
      rejectionReason: "Licence is missing",
    });
  },
);
