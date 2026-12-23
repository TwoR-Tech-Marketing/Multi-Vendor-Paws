import { beforeEach, expect, it, vi } from "vitest";
import { typeSessionSchema } from "@/features/vendor/domain/type-session";
import { getActiveVendorApiContext, getVendorApiContext } from "@/lib/auth/require-vendor-api";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({ session: vi.fn(), read: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session.server", () => ({ getVendorSessionFromCookies: mocks.session }));
vi.mock("@/features/vendor/infrastructure/section.admin.repository", () => ({
  readSection: mocks.read,
}));
const row = {
  status: "approved",
  effective: "approved",
  ready: true,
  actions: ["setup", "history", "operate"],
  reason: null,
  expiresAt: null,
};
const types = typeSessionSchema.parse({
  primaryType: "clinic",
  accountStatus: "active",
  typeRevision: 7,
  typeStatus: {
    clinic: row,
    hotel: { ...row, status: "pending", effective: "pending", actions: ["onboarding"] },
  },
});
const dto = { types, sessionKind: "active", profile: { vendorId: "owner" }, user: { uid: "owner" } };
function get(query: string) {
  return GET(new Request("http://localhost/api/vendor/section?" + query));
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue(dto);
  mocks.read.mockResolvedValue({ items: [] });
});
it("denies unscoped legacy reads and writes after conversion", async () => {
  expect(await getVendorApiContext()).toBeNull();
  expect(await getActiveVendorApiContext()).toBeNull();
});
it("resolves the current session for every request with the same cookie", async () => {
  const query = "view=deal&serviceType=clinic&revision=7";
  expect((await get(query)).status).toBe(200);
  expect(mocks.read).toHaveBeenCalledWith("owner", types, {
    serviceType: "clinic",
    view: "deal",
    revision: 7,
  });
  mocks.session.mockResolvedValue({ ...dto, types: { ...types, typeRevision: 8 } });
  expect((await get(query)).status).toBe(403);
  mocks.session.mockResolvedValue(null);
  expect((await get(query)).status).toBe(403);
  expect(mocks.read).toHaveBeenCalledTimes(1);
});
it.each([
  "view=notifications&serviceType=hotel&revision=7",
  "view=deal&serviceType=unknown&revision=7",
  "view=deal&serviceType=clinic&revision=7&vendorId=other",
  "view=deal&serviceType=clinic&serviceType=hotel&revision=7",
  "view=deal&revision=7",
])("refuses ambiguous or ineligible scope %s", async (query) => {
  expect((await get(query)).status).toBe(403);
  expect(mocks.read).not.toHaveBeenCalled();
});

it("allows pending category setup and refuses financial and notification reads", async () => {
  const pending = types.typeStatus.hotel;
  mocks.session.mockResolvedValue({
    ...dto, types: { ...types, typeStatus: { ...types.typeStatus, other: pending } },
  });
  const scope = "&serviceType=other&revision=7";
  expect((await get("view=categories" + scope)).status).toBe(200);
  expect((await get("view=deal" + scope)).status).toBe(403);
  expect((await get("view=notifications" + scope)).status).toBe(403);
  expect(mocks.read).toHaveBeenCalledTimes(1);
});
