import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;

const store = vi.hoisted(() => ({ docs: new Map<string, Doc>() }));

vi.mock("server-only", () => ({}));
vi.mock("firebase-admin/firestore", () => ({
  Timestamp: class {
    static now() {
      return { toDate: () => new Date(0) };
    }
    static fromDate(date: Date) {
      return { toDate: () => date };
    }
  },
}));
vi.mock("@/features/products/infrastructure/products.admin.repository", () => ({
  getProductById: async () => null,
}));
vi.mock("@/features/financials/infrastructure/commission.admin.repository", () => ({
  ensureDefaultCommissionConfig: async () => undefined,
  resolveCommissionRatePercent: async () => 10,
  computeCommissionPiastres: (total: number, rate: number) => Math.round((total * rate) / 100),
}));

function docRef(path: string) {
  return {
    path,
    get: async () => {
      const data = store.docs.get(path);
      return { exists: data !== undefined, data: () => data };
    },
    set: async (data: Doc) => {
      store.docs.set(path, data);
    },
  };
}

vi.mock("@/lib/firebase-admin", () => ({
  getAdminFirestore: () => ({
    collection: (name: string) => ({ doc: (id: string) => docRef(`${name}/${id}`) }),
    runTransaction: async (run: (tx: unknown) => Promise<unknown>) =>
      run({
        get: (ref: ReturnType<typeof docRef>) => ref.get(),
        set: (ref: ReturnType<typeof docRef>, data: Doc) => store.docs.set(ref.path, data),
      }),
  }),
}));

import { splitParentOrderIfNeeded } from "@/features/orders/infrastructure/orders-split.admin.service";

const ORDER_PATH = "orders/o1";

function seedOrder(extra: Doc) {
  store.docs.set(ORDER_PATH, {
    buyerUid: "buyer1",
    status: "pending",
    items: [{ productId: "p1", name: "Food", quantity: 1, unitPricePiastres: 10000, vendorId: "v1" }],
    ...extra,
  });
}

function vendorOrderPaths() {
  return [...store.docs.keys()].filter((key) => key.startsWith("vendorOrders/"));
}

describe("splitParentOrderIfNeeded", () => {
  beforeEach(() => store.docs.clear());

  it("skips a server_v1 order awaiting payment", async () => {
    seedOrder({ checkoutPath: "server_v1", paymentMethod: "card", paymentStatus: "awaiting_payment" });
    expect(await splitParentOrderIfNeeded("o1")).toBe(0);
    expect(vendorOrderPaths()).toEqual([]);
  });

  it("skips a cancelled server_v1 card order, even with overwriteExisting", async () => {
    seedOrder({ checkoutPath: "server_v1", paymentMethod: "card", paymentStatus: "failed", status: "cancelled" });
    expect(await splitParentOrderIfNeeded("o1", { overwriteExisting: true })).toBe(0);
    expect(vendorOrderPaths()).toEqual([]);
  });

  it("skips a server_v1 cash order", async () => {
    seedOrder({ checkoutPath: "server_v1", paymentMethod: "cash", paymentStatus: "pending" });
    expect(await splitParentOrderIfNeeded("o1")).toBe(0);
    expect(vendorOrderPaths()).toEqual([]);
  });

  it("still splits an order without checkoutPath", async () => {
    seedOrder({ paymentMethod: "cash" });
    expect(await splitParentOrderIfNeeded("o1")).toBe(1);
    expect(vendorOrderPaths()).toEqual(["vendorOrders/o1_v1"]);
  });

  it("sends no order to a store that is not approved, and still serves the others", async () => {
    seedOrder({
      paymentMethod: "cash",
      items: ["v1", "v2"].map((vendorId) => ({
        productId: "p-" + vendorId,
        name: "Food",
        quantity: 1,
        unitPricePiastres: 10000,
        vendorId,
      })),
    });
    store.docs.set("vendors/v1", {
      status: "active",
      multiTypeEnabled: true,
      typeStatus: { clinic: { status: "approved" }, store: { status: "suspended" } },
    });
    await splitParentOrderIfNeeded("o1");
    expect(vendorOrderPaths()).toEqual(["vendorOrders/o1_v2"]);
  });
});
