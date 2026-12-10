import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;

const store = vi.hoisted(() => ({ docs: new Map<string, Doc>() }));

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
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> =>
      fn({
        get: async (ref: { get: () => unknown }) => ref.get(),
        create: (ref: { path: string }, data: Doc) => store.docs.set(ref.path, data),
        set: (ref: { path: string }, data: Doc) =>
          store.docs.set(ref.path, { ...(store.docs.get(ref.path) ?? {}), ...data }),
        update: (ref: { path: string }, data: Doc) =>
          store.docs.set(ref.path, { ...(store.docs.get(ref.path) ?? {}), ...data }),
      }),
  }),
}));

import { updateVendorOrderStatus } from "@/features/orders/infrastructure/vendor-orders.admin.repository";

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

  it("case 30: the delivered status change succeeds while the sale is held", async () => {
    seed({ paymentMethod: "fawaterak" });
    const result = await updateVendorOrderStatus("vendor_a", "vo_1", "vendor_a", {
      status: "delivered",
    });
    expect(result).not.toBeNull();
    expect(result?.status).toBe("delivered");
    expect(store.docs.get(VENDOR_ORDER)).toMatchObject({
      status: "delivered",
      ledgerHold: "payment_check",
    });
    expect(store.docs.has(ENTRY)).toBe(false);
  });

  it("case 18: a stored method only in paymentType is mapped and held", async () => {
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
