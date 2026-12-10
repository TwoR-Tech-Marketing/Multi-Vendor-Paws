import { beforeEach, describe, expect, it, vi } from "vitest";

import type { VendorOrder } from "@/features/orders/domain/types";

type Doc = Record<string, unknown>;

const store = vi.hoisted(() => ({
  docs: new Map<string, Doc>(),
  failConfigRead: false,
}));

vi.mock("server-only", () => ({}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
  Timestamp: class {},
}));

function docRef(path: string) {
  return {
    path,
    get: async () => {
      if (store.failConfigRead && path.startsWith("paymentsConfig/")) {
        throw new Error("read failed");
      }
      const data = store.docs.get(path);
      return { exists: data !== undefined, data: () => data };
    },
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
    runTransaction: async (
      fn: (tx: unknown) => Promise<boolean>,
    ): Promise<boolean> =>
      fn({
        get: async (ref: { kind?: string; path: string; get?: () => unknown }) => {
          if (ref.kind === "query") {
            const prefix = `${ref.path}/`;
            const hit = [...store.docs.keys()].some((key) => key.startsWith(prefix));
            return { empty: !hit };
          }
          return (ref as { get: () => unknown }).get();
        },
        create: (ref: { path: string }, data: Doc) => store.docs.set(ref.path, data),
        set: (ref: { path: string }, data: Doc) =>
          store.docs.set(ref.path, { ...(store.docs.get(ref.path) ?? {}), ...data }),
      }),
  }),
}));

import {
  recordSaleEarning,
  recordSaleEarningForDeliveredOrder,
} from "@/features/financials/infrastructure/vendor-earnings.admin.repository";

const ENTRY = "vendorEarnings/vendor_a/entries/sale_vo_1";
const SUMMARY = "vendorEarningsSummary/vendor_a";
const VENDOR_ORDER = "vendorOrders/vo_1";
const CONFIG = "paymentsConfig/main";
const PARENT = "orders/order_1";
const CHECK = "legacyPaymentChecks/order_1";

function order(overrides: Partial<VendorOrder> = {}): VendorOrder {
  return {
    vendorOrderId: "vo_1",
    orderId: "order_1",
    vendorId: "vendor_a",
    buyerUid: "buyer_1",
    buyerDisplayName: null,
    buyerPhone: null,
    status: "delivered",
    holdState: null,
    heldReason: null,
    statusHistory: [],
    lineItems: [],
    itemCount: 1,
    subtotalPiastres: 10000,
    deliveryFeePiastres: 2000,
    discountPiastres: 0,
    totalPiastres: 12000,
    commissionRatePercent: 10,
    commissionPiastres: 0,
    netPiastres: 0,
    currency: "EGP",
    placedAt: new Date(0),
    updatedAt: new Date(0),
    vendorStoreName: null,
    store: null,
    fulfillmentOwner: "vendor",
    adminEditable: false,
    deliveryAddress: null,
    paymentMethod: "fawaterak",
    paymentStatus: null,
    ...overrides,
  };
}

function seedLegacyOrder() {
  store.docs.set("vendors/vendor_a", { storeName: "A" });
  store.docs.set(VENDOR_ORDER, { status: "delivered", paymentMethod: "fawaterak" });
  store.docs.set(PARENT, { paymentMethod: "fawaterak", paymentStatus: "completed" });
}

describe("sale ledger payment gate", () => {
  beforeEach(() => {
    store.docs.clear();
    store.failConfigRead = false;
  });

  describe("switch off", () => {
    it("credits a legacy card order when the config is missing", async () => {
      seedLegacyOrder();
      await expect(recordSaleEarningForDeliveredOrder(order(), "u1")).resolves.toBe(true);
      expect(store.docs.has(ENTRY)).toBe(true);
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
    });

    it("credits a legacy card order when the switch is false or not a boolean", async () => {
      seedLegacyOrder();
      store.docs.set(CONFIG, { legacyCardLedgerGate: "true" });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({ written: true });
      expect(store.docs.has(ENTRY)).toBe(true);
    });
  });

  describe("switch on", () => {
    beforeEach(() => {
      store.docs.set(CONFIG, { legacyCardLedgerGate: true });
    });

    it("holds a legacy card order without a verification record", async () => {
      seedLegacyOrder();
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
        written: false,
        reason: "payment_unverified",
      });
      expect(store.docs.has(ENTRY)).toBe(false);
      expect(store.docs.has(SUMMARY)).toBe(false);
      expect(store.docs.get(VENDOR_ORDER)).toEqual({
        status: "delivered",
        paymentMethod: "fawaterak",
        ledgerHold: "payment_check",
        ledgerHoldAt: "SERVER_TS",
      });
    });

    it("keeps the boolean wrapper false for a held order", async () => {
      seedLegacyOrder();
      await expect(recordSaleEarningForDeliveredOrder(order(), "u1")).resolves.toBe(false);
      expect(store.docs.has(ENTRY)).toBe(false);
    });

    it("holds when the verification record says unpaid", async () => {
      seedLegacyOrder();
      store.docs.set(CHECK, { orderId: "order_1", state: "unpaid" });
      await expect(recordSaleEarning(order(), "u1")).resolves.toMatchObject({ written: false });
      expect(store.docs.has(ENTRY)).toBe(false);
      expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
    });

    it("ignores a paid flag on the buyer writable parent", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { paymentStatus: "completed", verified: true });
      await expect(recordSaleEarning(order({ paymentStatus: "completed" }), "u1")).resolves
        .toMatchObject({ written: false, reason: "payment_unverified" });
    });

    it("credits a legacy card order once the record says verified", async () => {
      seedLegacyOrder();
      store.docs.set(CHECK, { orderId: "order_1", state: "verified", source: "gateway" });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({ written: true });
      expect(store.docs.get(ENTRY)).toMatchObject({ type: "sale", vendorOrderId: "vo_1" });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
    });

    it("credits cash on delivery as today", async () => {
      seedLegacyOrder();
      await expect(
        recordSaleEarning(order({ paymentMethod: "cashOnDelivery" }), "u1"),
      ).resolves.toEqual({ written: true });
      expect(store.docs.has(ENTRY)).toBe(true);
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
    });

    it("credits a server checkout order as today", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { checkoutPath: "server_v1", paymentMethod: "fawaterak" });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({ written: true });
      expect(store.docs.has(ENTRY)).toBe(true);
    });

    it("credits and logs an order with a missing method", async () => {
      seedLegacyOrder();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      await expect(recordSaleEarning(order({ paymentMethod: null }), "u1")).resolves.toEqual({
        written: true,
      });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0][0])).toContain("vo_1");
      warn.mockRestore();
    });

    it("holds an online order whose parent is missing", async () => {
      store.docs.set("vendors/vendor_a", { storeName: "A" });
      await expect(recordSaleEarning(order(), "u1")).resolves.toMatchObject({
        written: false,
        reason: "payment_unverified",
      });
      expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
    });

    it("case 10: credits a server checkout order with no method", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { checkoutPath: "server_v1" });
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      await expect(recordSaleEarning(order({ paymentMethod: null }), "u1")).resolves.toEqual({
        written: true,
      });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
      warn.mockRestore();
    });

    it("case 15: credits a non-string method as unknown", async () => {
      seedLegacyOrder();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const odd = order({ paymentMethod: 5 as unknown as string });
      await expect(recordSaleEarning(odd, "u1")).resolves.toEqual({ written: true });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
      expect(warn).toHaveBeenCalledTimes(1);
      warn.mockRestore();
    });

    it("case 18: holds an online method found only in paymentType", async () => {
      seedLegacyOrder();
      await expect(
        recordSaleEarning(order({ paymentMethod: null, paymentType: "card" }), "u1"),
      ).resolves.toEqual({ written: false, reason: "payment_unverified" });
      expect(store.docs.has(ENTRY)).toBe(false);
      expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
    });

    it("case 18: paymentMethod wins over paymentType", async () => {
      seedLegacyOrder();
      await expect(
        recordSaleEarning(order({ paymentMethod: "cashOnDelivery", paymentType: "card" }), "u1"),
      ).resolves.toEqual({ written: true });
    });

    it("case 19: credits a method that only contains fawaterak as unknown", async () => {
      seedLegacyOrder();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      await expect(
        recordSaleEarning(order({ paymentMethod: "fawaterakPay" }), "u1"),
      ).resolves.toEqual({ written: true });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
      warn.mockRestore();
    });

    it("case 19b: PaymentMethod.fawaterak is held", async () => {
      for (const method of [
        { paymentMethod: "PaymentMethod.fawaterak" },
        { paymentMethod: "paymentmethod.FAWATERAK" },
        { paymentMethod: null, paymentType: "PaymentMethod.fawaterak" },
      ]) {
        store.docs.clear();
        store.docs.set(CONFIG, { legacyCardLedgerGate: true });
        seedLegacyOrder();
        await expect(recordSaleEarning(order(method), "u1")).resolves.toEqual({
          written: false,
          reason: "payment_unverified",
        });
        expect(store.docs.has(ENTRY)).toBe(false);
        expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
      }
    });

    it("case 19b: PaymentMethod.fawaterak credits once verified", async () => {
      seedLegacyOrder();
      store.docs.set(CHECK, { orderId: "order_1", state: "verified" });
      await expect(
        recordSaleEarning(order({ paymentMethod: "PaymentMethod.fawaterak" }), "u1"),
      ).resolves.toEqual({ written: true });
    });

    it("case 22: holds an online order whose parent id is malformed", async () => {
      seedLegacyOrder();
      await expect(recordSaleEarning(order({ orderId: "order/1" }), "u1")).resolves.toEqual({
        written: false,
        reason: "payment_unverified",
      });
      expect(store.docs.has(ENTRY)).toBe(false);
      expect(store.docs.has(SUMMARY)).toBe(false);
      expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
    });

    it("case 22: credits cash on delivery with a malformed parent id", async () => {
      seedLegacyOrder();
      await expect(
        recordSaleEarning(order({ orderId: "order/1", paymentMethod: "cashOnDelivery" }), "u1"),
      ).resolves.toEqual({ written: true });
    });

    it("case 26: holds when the record has no state or another value", async () => {
      for (const check of [{ orderId: "order_1" }, { orderId: "order_1", state: "pending" }]) {
        store.docs.clear();
        store.docs.set(CONFIG, { legacyCardLedgerGate: true });
        seedLegacyOrder();
        store.docs.set(CHECK, check);
        await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
          written: false,
          reason: "payment_unverified",
        });
        expect(store.docs.has(ENTRY)).toBe(false);
        expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
      }
    });

    it("case 31: does not hold an order that is already credited", async () => {
      seedLegacyOrder();
      store.docs.set(ENTRY, { type: "sale", vendorOrderId: "vo_1" });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
        written: false,
        reason: "already_recorded",
      });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHoldAt");
    });

    it("case 31: does not hold when a sale row exists under another id", async () => {
      seedLegacyOrder();
      store.docs.set("vendorEarnings/vendor_a/entries/legacy_row", {
        type: "sale",
        vendorOrderId: "vo_1",
      });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
        written: false,
        reason: "already_recorded",
      });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
    });

    it("case 32: keeps the first hold time when delivered again", async () => {
      seedLegacyOrder();
      store.docs.set(VENDOR_ORDER, {
        status: "delivered",
        paymentMethod: "fawaterak",
        ledgerHold: "payment_check",
        ledgerHoldAt: "FIRST_TS",
      });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
        written: false,
        reason: "payment_unverified",
      });
      expect(store.docs.get(VENDOR_ORDER)).toMatchObject({
        ledgerHold: "payment_check",
        ledgerHoldAt: "FIRST_TS",
      });
      expect(store.docs.has(ENTRY)).toBe(false);
    });

    it("still skips a test order for a normal vendor before the gate", async () => {
      seedLegacyOrder();
      await expect(recordSaleEarning(order({ isTest: true }), "u1")).resolves.toEqual({
        written: false,
        reason: "test_order",
      });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
    });
  });

  it("case 4: treats an unreadable switch as off, credits and logs", async () => {
    seedLegacyOrder();
    store.failConfigRead = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({ written: true });
    expect(store.docs.has(ENTRY)).toBe(true);
    expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it("reports an existing row as already recorded", async () => {
    seedLegacyOrder();
    store.docs.set(ENTRY, { type: "sale" });
    await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
      written: false,
      reason: "already_recorded",
    });
  });
});
