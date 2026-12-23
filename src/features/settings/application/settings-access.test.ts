import { expect, it, vi } from "vitest";
import { GET } from "@/app/api/vendor/settings/route";

const mocks = vi.hoisted(() => ({ session: vi.fn(), snapshot: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session.server", () => ({ getVendorSessionFromCookies: mocks.session }));
vi.mock("../infrastructure/vendor-settings.admin.service", () => ({
  getVendorSettingsSnapshot: mocks.snapshot,
}));

it.each(["pending", "rejected", "suspended"])("preserves the %s Settings API responses", async sessionKind => {
  const session = { sessionKind, profile: { vendorId: "id" }, user: { uid: "id" } };
  mocks.session.mockResolvedValueOnce({ ...session, types: { accountStatus: sessionKind } });
  expect((await GET()).status).toBe(401);
  mocks.session.mockResolvedValueOnce(session);
  mocks.snapshot.mockResolvedValueOnce({});
  expect((await GET()).status).toBe(200);
});
