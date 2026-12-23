import { afterEach, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase-admin", () => ({
  getAdminFirestore: () => ({ doc: (name: string) => ({ get: () => db.read(name) }) }),
}));
import { intakeEnabled } from "./type-gate.server";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it.each([undefined, "false", "1", "TRUE"])("keeps the portal closed for %s", async (value) => {
  vi.stubEnv("MULTI_TYPE_VENDORS_ENABLED", value);
  expect(await intakeEnabled()).toBe(false);
  expect(db.read).not.toHaveBeenCalled();
});
it.each([true, false, null, "true", 1])("requires exact backend boolean %s", async (enabled) => {
  vi.stubEnv("MULTI_TYPE_VENDORS_ENABLED", "true");
  db.read.mockResolvedValue({ data: () => ({ enabled }) });
  expect(await intakeEnabled()).toBe(enabled === true);
  expect(db.read).toHaveBeenCalledWith("multiTypeConfig/main");
});
it("requires privacy clearance before offering an addition to a linked owner", async () => {
  vi.stubEnv("MULTI_TYPE_VENDORS_ENABLED", "true");
  db.read
    .mockResolvedValueOnce({ data: () => ({ enabled: true, rootPrivacyGateProven: "true" }) })
    .mockResolvedValueOnce({ data: () => ({ enabled: true, rootPrivacyGateProven: true }) });
  expect(await intakeEnabled(true)).toBe(false);
  expect(await intakeEnabled(true)).toBe(true);
});
