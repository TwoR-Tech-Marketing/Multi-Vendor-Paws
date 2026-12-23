import { expect, it, vi } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { POST as create } from "./route";
import { POST as bulk } from "./import/route";
import { DELETE, PATCH } from "./[productId]/route";

const context = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase-admin", () => ({}));
vi.mock("@/lib/auth/require-vendor-api", () => ({ getActiveVendorApiContext: context }));
vi.mock("@/features/products/infrastructure/categories.admin.repository", () => ({}));
const archiveVendorProduct = vi.hoisted(() => vi.fn());
vi.mock("@/features/products/infrastructure/products.admin.repository", () => ({ archiveVendorProduct }));

const update = (request: Request) => PATCH(request, { params: Promise.resolve({ productId: "p1" }) });

it.each(["walker", "trainer", "other", "hotel", "store", "clinic", "groomer", "doctor"])(
  "checks the session type before product writes for %s", async vendorType => {
    context.mockResolvedValue({ session: {
      sessionKind: "active", profile: { vendorType }, preferences: { language: "ar" },
    } });
    for (const write of [create, bulk, update]) {
      const request = new Request("https://example.org", {
        method: "POST", body: JSON.stringify({ status: "active", vendorType: "store" }),
      });
      const response = await write(request);
      if (["walker", "trainer", "other", "hotel"].includes(vendorType)) {
        expect(response.status).toBe(403);
        expect((await response.json()).error).toBe(getStrings("ar").vendorTypes.errors.products_not_available_for_type);
        expect(request.bodyUsed).toBe(false);
      } else {
        expect(response.status).not.toBe(403);
        expect(request.bodyUsed).toBe(true);
      }
    }
  },
);

it.each(["walker", "trainer", "other", "hotel", "store"])(
  "checks the session type before archiving a product for %s", async vendorType => {
    archiveVendorProduct.mockReset().mockResolvedValue(true);
    context.mockResolvedValue({ uid: "owner", vendorId: "v1", session: {
      sessionKind: "active", profile: { vendorType }, storeBranding: { storeName: "Paws" },
    } });
    const response = await DELETE(new Request("https://example.org", { method: "DELETE" }), {
      params: Promise.resolve({ productId: "p1" }),
    });
    if (vendorType === "store") {
      expect(response.status).toBe(200);
      expect(archiveVendorProduct).toHaveBeenCalledOnce();
    } else {
      expect(response.status).toBe(403);
      expect((await response.json()).messageKey).toBe("products_not_available_for_type");
      expect(archiveVendorProduct).not.toHaveBeenCalled();
    }
  },
);

it("tells a vendor with several services that the store is not open", async () => {
  const { StoreRestrictedError } = await import("@/features/vendor/infrastructure/store-access.admin");
  archiveVendorProduct.mockReset().mockRejectedValue(new StoreRestrictedError());
  context.mockResolvedValue({ uid: "owner", vendorId: "v1", session: {
    sessionKind: "active", profile: { vendorType: "store" }, preferences: { language: "ar" },
    storeBranding: { storeName: "Paws" },
  } });
  const response = await DELETE(new Request("https://example.org", { method: "DELETE" }), {
    params: Promise.resolve({ productId: "p1" }),
  });
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({
    messageKey: "type_restricted",
    error: getStrings("ar").vendorTypes.errors.type_restricted,
  });
});
