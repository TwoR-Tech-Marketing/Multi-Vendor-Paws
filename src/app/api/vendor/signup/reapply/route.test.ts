import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { POST } from "./route";

vi.mock("@/lib/auth/require-vendor-api", () => ({
  getVendorApiContext: async () => ({
    uid: "vendor",
    session: { sessionKind: "rejected", profile: { vendorType: "other" } },
  }),
}));
vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({ createCustomToken: vi.fn() }),
}));

const send = vi.fn();
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "test");
  vi.stubGlobal("fetch", send);
  send.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function reapply(fields: Record<string, string>) {
  return POST(new Request("https://example.org", {
    method: "POST",
    body: JSON.stringify({
      ownerName: "Owner", storeName: "Paws", storeDescription: "Pet care",
      phone: "01000000000", contactPhone: "01000000000",
      contactEmail: "owner@example.org", contactAddress: "Cairo", ...fields,
    }),
  }));
}

it("requires an other category and limits suggestions before forwarding", async () => {
  expect((await reapply({})).status).toBe(400);
  expect((await reapply({ serviceCategoryId: "care", categorySuggestion: "x".repeat(121) })).status).toBe(400);
  expect(send).not.toHaveBeenCalled();
});

it("forwards the category and trimmed suggestion and localizes a callable refusal", async () => {
  send.mockResolvedValueOnce(Response.json({ idToken: "test" }))
    .mockResolvedValueOnce(Response.json({ error: { message: "vendor_type_not_available" } }, { status: 400 }));
  const response = await reapply({
    vendorType: "other", serviceCategoryId: "care", categorySuggestion: " Pet sitting ",
  });
  expect(JSON.parse(send.mock.calls[1][1].body).data).toMatchObject({
    contactPhone: "+201000000000", phone: "01000000000",
    vendorType: "other", serviceCategoryId: "care", categorySuggestion: "Pet sitting",
  });
  expect(response.status).toBe(400);
  expect((await response.json()).error).toBe(getStrings("en").vendorTypes.errors.vendor_type_not_available);
});

it.each(["0100", "01412345678", "+2015123456789", "+441234567890"])(
  "rejects invalid contact number %s before forwarding", async contactPhone => {
    const response = await reapply({ serviceCategoryId: "care", contactPhone });
    expect(response.status).toBe(400);
    expect((await response.json()).messageKey).toBe("signup_missing_phone");
    expect(send).not.toHaveBeenCalled();
  },
);
