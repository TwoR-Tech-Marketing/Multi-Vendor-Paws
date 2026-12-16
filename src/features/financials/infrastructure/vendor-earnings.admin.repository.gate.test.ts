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
const HOLD = "orderHolds/order_1";
const PAYMENT = "payments/pay_1";
const REFUND = "vendorEarnings/vendor_a/entries/refund_vo_1";

const VO_RECORD = "orderPaymentMethods/vendorOrders__vo_1";
const PARENT_RECORD = "orderPaymentMethods/orders__order_1";

function seedRecords(method: string) {
  store.docs.set(VO_RECORD, { paymentMethod: method, orderId: "order_1" });
  store.docs.set(PARENT_RECORD, { paymentMethod: method, orderId: "order_1" });
}

function seedServerPayment() {
  store.docs.set(HOLD, { orderId: "order_1", state: "paid", paymentId: "pay_1" });
  store.docs.set(PAYMENT, { state: "paid", kind: "order", orderId: "order_1" });
}

function order(overrides: Partial<VendorOrder> = {}): VendorOrder {
  return {
    vendorOrderId: "vo_1",
    orderId: "order_1",
    vendorId: "vendor_a",
    buyerUid: "buyer_1",
    buyerDisplayName: null,
    buyerPhone: null,
    status: "delivered",
    cancelledByRole: null,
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

  describe("switch off, refunded before the credit", () => {
    it("credits the full sale as today", async () => {
      seedLegacyOrder();
      store.docs.set(VENDOR_ORDER, {
        status: "delivered",
        paymentMethod: "fawaterak",
        refundStatus: "refunded",
        refundAmountPiastres: 3000,
      });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({ written: true });
      expect(store.docs.get(ENTRY)).toMatchObject({ amountPiastres: 12000 });
      expect(store.docs.has(REFUND)).toBe(false);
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
      store.docs.set(PARENT, { paymentMethod: "cashOnDelivery" });
      await expect(
        recordSaleEarning(order({ paymentMethod: "cashOnDelivery" }), "u1"),
      ).resolves.toEqual({ written: true });
      expect(store.docs.has(ENTRY)).toBe(true);
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
    });

    it("credits a server payment proven by the server records", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { checkoutPath: "server_v1", paymentMethod: "fawaterak" });
      seedServerPayment();
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({ written: true });
      expect(store.docs.has(ENTRY)).toBe(true);
    });

    it("holds a card order whose parent only claims the server checkout", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, {
        checkoutPath: "server_v1",
        paymentMethod: "fawaterak",
        paymentStatus: "completed",
      });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
        written: false,
        reason: "payment_unverified",
      });
      expect(store.docs.has(ENTRY)).toBe(false);
      expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
    });

    it("holds when the server records do not prove a paid order", async () => {
      const broken: Array<[Doc, Doc]> = [
        [{ state: "held", paymentId: "pay_1" }, { state: "paid", kind: "order", orderId: "order_1" }],
        [{ state: "paid", paymentId: "pay_1" }, { state: "paid", kind: "order", orderId: "order_2" }],
        [{ state: "paid", paymentId: "pay_1" }, { state: "pending", kind: "order", orderId: "order_1" }],
        [{ state: "paid", paymentId: "pay_1" }, { state: "paid", kind: "appointment", orderId: "order_1" }],
      ];
      for (const [hold, payment] of broken) {
        store.docs.clear();
        store.docs.set(CONFIG, { legacyCardLedgerGate: true });
        seedLegacyOrder();
        store.docs.set(PARENT, { checkoutPath: "server_v1", paymentMethod: "fawaterak" });
        store.docs.set(HOLD, hold);
        store.docs.set(PAYMENT, payment);
        await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
          written: false,
          reason: "payment_unverified",
        });
      }
    });

    it("holds a card order whose vendor order was rewritten to cash on delivery", async () => {
      seedLegacyOrder();
      await expect(
        recordSaleEarning(order({ paymentMethod: "cashOnDelivery" }), "u1"),
      ).resolves.toEqual({ written: false, reason: "payment_unverified" });
      expect(store.docs.has(ENTRY)).toBe(false);
      expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
    });

    it("holds when both cash on delivery and the server checkout are only claimed", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { checkoutPath: "server_v1", paymentMethod: "fawaterak" });
      await expect(
        recordSaleEarning(order({ paymentMethod: "cashOnDelivery" }), "u1"),
      ).resolves.toEqual({ written: false, reason: "payment_unverified" });
    });

    it("credits an honest cash order with matching records", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { paymentMethod: "cashOnDelivery" });
      seedRecords("cashOnDelivery");
      await expect(
        recordSaleEarning(order({ paymentMethod: "cashOnDelivery" }), "u1"),
      ).resolves.toEqual({ written: true });
      expect(store.docs.get(VO_RECORD)).not.toHaveProperty("changedAt");
    });

    it("holds a card order rewritten to cash on both documents and logs it", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { paymentMethod: "cashOnDelivery" });
      seedRecords("fawaterak");
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      await expect(
        recordSaleEarning(order({ paymentMethod: "cashOnDelivery" }), "u1"),
      ).resolves.toEqual({ written: false, reason: "payment_unverified" });
      expect(store.docs.has(ENTRY)).toBe(false);
      expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
      expect(store.docs.get(VO_RECORD)).toMatchObject({
        paymentMethod: "fawaterak",
        changedAt: "SERVER_TS",
        changedTo: "cashOnDelivery",
        changedVendorOrderId: "vo_1",
      });
      expect(store.docs.get(PARENT_RECORD)).toMatchObject({ changedTo: "cashOnDelivery" });
      warn.mockRestore();
    });

    it("keeps the first logged method change", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { paymentMethod: "cashOnDelivery" });
      seedRecords("fawaterak");
      store.docs.set(VO_RECORD, {
        ...store.docs.get(VO_RECORD),
        changedAt: "FIRST_TS",
        changedTo: "cashOnDelivery",
        changedVendorOrderId: "vo_1",
      });
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      await expect(
        recordSaleEarning(order({ paymentMethod: "wallet" }), "u1"),
      ).resolves.toEqual({ written: false, reason: "payment_unverified" });
      expect(store.docs.get(VO_RECORD)).toMatchObject({
        changedAt: "FIRST_TS",
        changedTo: "cashOnDelivery",
      });
      warn.mockRestore();
    });

    it("credits a changed order once the check is verified", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { paymentMethod: "cashOnDelivery" });
      seedRecords("fawaterak");
      store.docs.set(CHECK, { orderId: "order_1", state: "verified" });
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      await expect(
        recordSaleEarning(order({ paymentMethod: "cashOnDelivery" }), "u1"),
      ).resolves.toEqual({ written: true });
      warn.mockRestore();
    });

    it("keeps the previous rule for an order with no record", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { paymentMethod: "cashOnDelivery" });
      await expect(
        recordSaleEarning(order({ paymentMethod: "cashOnDelivery" }), "u1"),
      ).resolves.toEqual({ written: true });
    });

    it("credits sale minus an earlier partial refund once verified", async () => {
      seedLegacyOrder();
      store.docs.set(VENDOR_ORDER, {
        status: "delivered",
        paymentMethod: "fawaterak",
        refundStatus: "refunded",
        refundAmountPiastres: 3000,
        refundNote: "Partial",
      });
      store.docs.set(CHECK, { orderId: "order_1", state: "verified" });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({ written: true });
      const sale = store.docs.get(ENTRY) as Doc;
      const refund = store.docs.get(REFUND) as Doc;
      expect(sale).toMatchObject({ amountPiastres: 12000, netPiastres: 10800 });
      expect(refund).toMatchObject({
        type: "refund",
        vendorOrderId: "vo_1",
        orderId: "order_1",
        amountPiastres: -3000,
        commissionPiastres: -300,
        platformFeePiastres: -300,
        netPiastres: -2700,
        refundNote: "Partial",
      });
      expect(store.docs.get(SUMMARY)).toMatchObject({
        totalSalesPiastres: 12000,
        netEarningsPiastres: 8100,
        pendingPayoutPiastres: 8100,
        refundsPiastres: -2700,
      });
    });

    it("credits nothing after an earlier full refund", async () => {
      seedLegacyOrder();
      store.docs.set(VENDOR_ORDER, {
        status: "delivered",
        paymentMethod: "fawaterak",
        refundStatus: "refunded",
        refundAmountPiastres: 12000,
      });
      store.docs.set(CHECK, { orderId: "order_1", state: "verified" });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
        written: false,
        reason: "refunded_in_full",
      });
      expect(store.docs.has(ENTRY)).toBe(false);
      expect(store.docs.has(REFUND)).toBe(false);
      expect(store.docs.has(SUMMARY)).toBe(false);
    });

    it("treats a refund with no valid amount as a full refund", async () => {
      seedLegacyOrder();
      store.docs.set(VENDOR_ORDER, {
        status: "delivered",
        paymentMethod: "fawaterak",
        refundStatus: "refunded",
      });
      store.docs.set(CHECK, { orderId: "order_1", state: "verified" });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
        written: false,
        reason: "refunded_in_full",
      });
    });

    it("credits and logs an order with a missing method", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, {});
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

    it("credits a server payment with no method", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { checkoutPath: "server_v1" });
      seedServerPayment();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      await expect(recordSaleEarning(order({ paymentMethod: null }), "u1")).resolves.toEqual({
        written: true,
      });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
      warn.mockRestore();
    });

    it("credits a non-string method as unknown", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, {});
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const odd = order({ paymentMethod: 5 as unknown as string });
      await expect(recordSaleEarning(odd, "u1")).resolves.toEqual({ written: true });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
      expect(warn).toHaveBeenCalledTimes(1);
      warn.mockRestore();
    });

    it("holds an online method found only in paymentType", async () => {
      seedLegacyOrder();
      await expect(
        recordSaleEarning(order({ paymentMethod: null, paymentType: "card" }), "u1"),
      ).resolves.toEqual({ written: false, reason: "payment_unverified" });
      expect(store.docs.has(ENTRY)).toBe(false);
      expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
    });

    it("paymentMethod wins over paymentType", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { paymentMethod: "cashOnDelivery" });
      await expect(
        recordSaleEarning(order({ paymentMethod: "cashOnDelivery", paymentType: "card" }), "u1"),
      ).resolves.toEqual({ written: true });
    });

    it("credits a method that only contains fawaterak as unknown", async () => {
      seedLegacyOrder();
      store.docs.set(PARENT, { paymentMethod: "fawaterakPay" });
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      await expect(
        recordSaleEarning(order({ paymentMethod: "fawaterakPay" }), "u1"),
      ).resolves.toEqual({ written: true });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
      warn.mockRestore();
    });

    it("PaymentMethod.fawaterak is held", async () => {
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

    it("PaymentMethod.fawaterak credits once verified", async () => {
      seedLegacyOrder();
      store.docs.set(CHECK, { orderId: "order_1", state: "verified" });
      await expect(
        recordSaleEarning(order({ paymentMethod: "PaymentMethod.fawaterak" }), "u1"),
      ).resolves.toEqual({ written: true });
    });

    it("holds an online order whose parent id is malformed", async () => {
      seedLegacyOrder();
      await expect(recordSaleEarning(order({ orderId: "order/1" }), "u1")).resolves.toEqual({
        written: false,
        reason: "payment_unverified",
      });
      expect(store.docs.has(ENTRY)).toBe(false);
      expect(store.docs.has(SUMMARY)).toBe(false);
      expect(store.docs.get(VENDOR_ORDER)).toMatchObject({ ledgerHold: "payment_check" });
    });

    it("credits cash on delivery with a malformed parent id", async () => {
      seedLegacyOrder();
      await expect(
        recordSaleEarning(order({ orderId: "order/1", paymentMethod: "cashOnDelivery" }), "u1"),
      ).resolves.toEqual({ written: true });
    });

    it("holds when the record has no state or another value", async () => {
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

    it("does not hold an order that is already credited", async () => {
      seedLegacyOrder();
      store.docs.set(ENTRY, { type: "sale", vendorOrderId: "vo_1" });
      await expect(recordSaleEarning(order(), "u1")).resolves.toEqual({
        written: false,
        reason: "already_recorded",
      });
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHold");
      expect(store.docs.get(VENDOR_ORDER)).not.toHaveProperty("ledgerHoldAt");
    });

    it("does not hold when a sale row exists under another id", async () => {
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

    it("keeps the first hold time when delivered again", async () => {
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

  it("treats an unreadable switch as off, credits and logs", async () => {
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
