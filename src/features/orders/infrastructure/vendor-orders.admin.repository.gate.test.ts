import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;

const store = vi.hoisted(() => ({
  docs: new Map<string, Doc>(),
  language: "en",
  beforeTransaction: vi.fn(),
}));

vi.mock("@/lib/auth/require-vendor-api", () => ({
  getActiveVendorApiContext: async () => ({
    vendorId: "vendor_a",
    uid: "vendor_a",
    session: { sessionKind: "active", preferences: { language: store.language } },
  }),
}));

vi.mock("server-only", () => ({}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => ({ toDate: () => new Date(0) }) },
  Timestamp: class {
    static now() {
      return { toDate: () => new Date(0) };
    }
  },
}));
vi.mock("@/features/orders/infrastructure/orders-split.admin.service", () => ({
  syncVendorOrdersForVendor: async () => undefined,
}));

function snapshot(path: string) {
  const data = store.docs.get(path);
  return { id: path.split("/").pop(), exists: data !== undefined, data: () => data };
}

function docRef(path: string) {
  return {
    path,
    get: async () => snapshot(path),
    set: async (data: Doc, options?: { merge?: boolean }) => {
      const base = options?.merge ? (store.docs.get(path) ?? {}) : {};
      store.docs.set(path, { ...base, ...data });
    },
  };
}

function queryRef(path: string) {
  const hit = () => [...store.docs.keys()].some((key) => key.startsWith(`${path}/`));
  return { kind: "query", path, get: async () => ({ empty: !hit() }) };
}

function collectionRef(path: string) {
  return {
    doc: (id: string) => ({
      ...docRef(`${path}/${id}`),
      collection: (name: string) => collectionRef(`${path}/${id}/${name}`),
    }),
    where: () => ({
      where: () => ({ limit: () => queryRef(path) }),
    }),
  };
}

vi.mock("@/lib/firebase-admin", () => ({
  getAdminFirestore: () => ({
    collection: (name: string) => collectionRef(name),
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => {
      store.beforeTransaction();
      return fn({
        get: async (ref: { get: () => unknown }) => ref.get(),
        create: (ref: { path: string }, data: Doc) => store.docs.set(ref.path, data),
        set: (ref: { path: string }, data: Doc) =>
          store.docs.set(ref.path, { ...(store.docs.get(ref.path) ?? {}), ...data }),
        update: (ref: { path: string }, data: Doc) =>
          store.docs.set(ref.path, { ...(store.docs.get(ref.path) ?? {}), ...data }),
      });
    },
  }),
}));

import { GET, PATCH } from "@/app/api/vendor/orders/[vendorOrderId]/route";
import { VENDOR_ORDER_STATUS_VALUES } from "@/features/orders/domain/types";
import {
  isValidStatusTransition,
  OrderCancelledByBuyerError,
  OrderCancelledError,
  OrderDeliveredError,
  updateVendorOrderStatus,
} from "@/features/orders/infrastructure/vendor-orders.admin.repository";

const VENDOR_ORDER = "vendorOrders/vo_1";
const ENTRY = "vendorEarnings/vendor_a/entries/sale_vo_1";

function seed(method: Doc) {
  store.docs.set("paymentsConfig/main", { legacyCardLedgerGate: true });
  store.docs.set("vendors/vendor_a", { storeName: "A" });
  store.docs.set("orders/order_1", { paymentMethod: "fawaterak" });
  store.docs.set(VENDOR_ORDER, {
    orderId: "order_1",
    vendorId: "vendor_a",
    buyerUid: "buyer_1",
    status: "shipped",
    statusHistory: [],
    lineItems: [],
    itemCount: 1,
    subtotalPiastres: 10000,
    totalPiastres: 10000,
    commissionRatePercent: 10,
    ...method,
  });
}

describe("vendor order status with the ledger gate on", () => {
  beforeEach(() => {
    store.docs.clear();
  });

  it("the delivered status change succeeds while the sale is held", async () => {
    seed({ paymentMethod: "fawaterak" });
    const result = await updateVendorOrderStatus("vendor_a", "vo_1", "vendor_a", {
      status: "delivered",
    });
    expect(result).not.toBeNull();
    expect(result?.cancelledByRole).toBeNull();
    expect(result?.status).toBe("delivered");
    expect(store.docs.get(VENDOR_ORDER)).toMatchObject({
      status: "delivered",
      ledgerHold: "payment_check",
    });
    expect(store.docs.has(ENTRY)).toBe(false);
  });

  it("a stored method only in paymentType is mapped and held", async () => {
    seed({ paymentType: "card" });
    const result = await updateVendorOrderStatus("vendor_a", "vo_1", "vendor_a", {
      status: "delivered",
    });
    expect(result?.status).toBe("delivered");
    expect(result?.paymentMethod).toBeNull();
    expect(result?.paymentType).toBe("card");
    expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
    expect(store.docs.has(ENTRY)).toBe(false);
  });
});

describe("order status restrictions", () => {
  const context = { params: Promise.resolve({ vendorOrderId: "vo_1" }) };
  const url = "https://example.test/api/vendor/orders/vo_1";
  const cancellation = {
    status: "cancelled",
    cancelledByRole: "buyer",
    statusHistory: [{ status: "cancelled", by: "buyer_1", byRole: "buyer" }],
  };

  beforeEach(() => {
    store.docs.clear();
    store.beforeTransaction.mockReset();
    store.language = "en";
    seed(cancellation);
  });

  it.each([
    ["en", "suspended", 409],
    ["ar", "pending", 409],
    ["en", "approved", 200],
  ])("answers in %s when the store of a vendor with several services is %s", async (language, status, code) => {
    seed({ status: "pending" });
    store.language = language;
    store.docs.set("vendors/vendor_a", {
      storeName: "A",
      status: "active",
      multiTypeEnabled: true,
      typeStatus: { clinic: { status: "approved" }, store: { status } },
    });
    const response = await PATCH(
      new Request(url, { method: "PATCH", body: JSON.stringify({ status: "confirmed" }) }),
      context,
    );
    expect(response.status).toBe(code);
    expect(store.docs.get(VENDOR_ORDER)?.status).toBe(code === 200 ? "confirmed" : "pending");
    if (code === 409) {
      const { vendorTypes } = (await import("@/shared/i18n/get-strings")).getStrings(
        language as "en" | "ar",
      );
      expect(await response.json()).toMatchObject({
        messageKey: "type_restricted",
        error: vendorTypes.errors.type_restricted,
      });
    }
  });

  it.each(VENDOR_ORDER_STATUS_VALUES)("checks delivered to %s", (status) => {
    expect(isValidStatusTransition("delivered", status)).toBe(status === "cancelled");
  });

  it("writes nothing when moving a delivered order back", async () => {
    seed({ status: "delivered" });
    const before = structuredClone(store.docs);
    await expect(
      updateVendorOrderStatus("vendor_a", "vo_1", "vendor_a", { status: "shipped" }),
    ).rejects.toBeInstanceOf(OrderDeliveredError);
    expect(store.docs).toEqual(before);
  });

  it("returns the cancellation and customer history role without the actor uid", async () => {
    const response = await GET(new Request(url), context);
    const { order } = await response.json();
    expect(order.cancelledByRole).toBe("buyer");
    expect(order.statusHistory[0].byRole).toBe("buyer");
    expect(order.statusHistory[0]).not.toHaveProperty("by");
  });

  it.each(VENDOR_ORDER_STATUS_VALUES)("blocks %s inside the transaction", async (status) => {
    await expect(
      updateVendorOrderStatus("vendor_a", "vo_1", "vendor_a", { status }),
    ).rejects.toBeInstanceOf(OrderCancelledByBuyerError);
    expect(store.docs.get(VENDOR_ORDER)).toMatchObject(cancellation);
    expect(store.docs.has(ENTRY)).toBe(false);
  });

  it.each(VENDOR_ORDER_STATUS_VALUES)("blocks %s without a cancellation role", async (status) => {
    seed({ status: "cancelled" });
    await expect(
      updateVendorOrderStatus("vendor_a", "vo_1", "vendor_a", { status, note: "change" }),
    ).rejects.toBeInstanceOf(OrderCancelledError);
    expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ status: "cancelled", statusHistory: [] });
    expect(store.docs.has(ENTRY)).toBe(false);
  });

  it.each([
    ["en", "buyer", "The customer cancelled this order. It can no longer be changed."],
    ["ar", "buyer", "ألغى العميل هذا الطلب. لا يمكن تغييره بعد الآن."],
    ["en", "vendor", "This order is cancelled. It can no longer be changed."],
    ["ar", "admin", "تم إلغاء هذا الطلب. لا يمكن تغييره بعد الآن."],
    ["en", null, "A delivered order can only be cancelled."],
    ["ar", null, "بعد تسليم الطلب، لا يمكنك سوى إلغائه."],
  ] as const)("returns 409 in %s before or during save: %s", async (language, role, error) => {
    const finalOrder = role === null
      ? { status: "delivered" }
      : { status: "cancelled", cancelledByRole: role };
    seed(finalOrder);
    store.language = language;
    const patch = () => PATCH(new Request(url, {
      method: "PATCH",
      body: JSON.stringify({ status: "confirmed" }),
    }), context);

    const existing = await patch();
    expect(existing.status).toBe(409);
    expect(await existing.json()).toEqual({ error });
    expect(store.beforeTransaction).not.toHaveBeenCalled();

    seed({ status: "pending" });
    store.beforeTransaction.mockImplementationOnce(() => seed(finalOrder));
    const concurrent = await patch();
    expect(concurrent.status).toBe(409);
    expect(await concurrent.json()).toEqual({ error });
    expect(store.docs.get(VENDOR_ORDER)).toMatchObject(finalOrder);
  });
});
