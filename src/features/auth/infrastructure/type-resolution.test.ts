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
