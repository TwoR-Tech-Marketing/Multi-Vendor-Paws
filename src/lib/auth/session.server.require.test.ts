import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
  callable: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "cookie" }) }),
}));
vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({
    verifySessionCookie: async () => ({ uid: "v1", email: "v1@example.test" }),
  }),
}));
vi.mock("@/features/vendor/infrastructure/vendor-store-profile.admin.repository", () => ({
  getVendorStoreProfileAdmin: async () => mocks.profile,
}));
vi.mock("@/features/auth/infrastructure/resolve-vendor-session.callable", () => ({
  resolveVendorSessionViaCallableForUid: mocks.callable,
}));

import { requireVerifiedSession } from "@/lib/auth/session.server";

beforeEach(() => {
  mocks.profile = null;
  mocks.callable.mockReset();
  mocks.callable.mockRejectedValue(new Error("unavailable"));
});

describe("requireVerifiedSession", () => {
  it("lets a legacy vendor through without the session callable", async () => {
    mocks.profile = { vendorId: "v1", vendorType: "store" };
    await expect(requireVerifiedSession()).resolves.toEqual({ uid: "v1", email: "v1@example.test" });
    expect(mocks.callable).not.toHaveBeenCalled();
  });

  it("lets a pending applicant with no vendor record through", async () => {
    await expect(requireVerifiedSession()).resolves.toEqual({ uid: "v1", email: "v1@example.test" });
  });

  it("denies a typed account", async () => {
    mocks.profile = { vendorId: "v1", typed: true };
    await expect(requireVerifiedSession()).rejects.toThrow("UNAUTHORIZED");
  });
});
