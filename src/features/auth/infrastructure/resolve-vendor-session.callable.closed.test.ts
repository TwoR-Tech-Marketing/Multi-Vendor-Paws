import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./type-gate.server", () => ({ portalTypesEnabled: () => false }));

import { resolveVendorSessionViaCallable } from "./resolve-vendor-session.callable";

function legacyResponse(vendorType: string) {
  return new Response(
    JSON.stringify({
      result: {
        kind: "active",
        profile: {
          vendorId: "v1",
          ownerName: "Owner",
          email: "v1@example.test",
          storeName: "Store",
          status: "active",
          vendorType,
        },
      },
    }),
    { status: 200 },
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("resolveVendorSessionViaCallable with the multi-type switch closed", () => {
  it.each(["Store", "pharmacy", "store"])("keeps legacy vendor type %s signed in", async (vendorType) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(legacyResponse(vendorType)));
    const result = await resolveVendorSessionViaCallable("token");
    expect(result.kind).toBe("active");
    expect(result.types).toBeUndefined();
    expect(result.profile?.vendorId).toBe("v1");
  });

  it("sends the legacy request shape", async () => {
    const fetchMock = vi.fn().mockResolvedValue(legacyResponse("clinic"));
    vi.stubGlobal("fetch", fetchMock);
    await resolveVendorSessionViaCallable("token");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ data: {} });
  });
});
