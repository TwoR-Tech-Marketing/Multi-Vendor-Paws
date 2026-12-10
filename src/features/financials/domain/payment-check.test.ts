import { describe, expect, it } from "vitest";

import {
  isCashOnDelivery,
  isLedgerGateOn,
  isOnlinePaymentMethod,
  isPaymentVerified,
  isServerOrderPaymentPaid,
  paidHoldPaymentId,
  paymentCheckDecision,
} from "@/features/financials/domain/payment-check";

const LEGACY_PARENT = { paymentMethod: "fawaterak", paymentStatus: "completed" };
const COD_PARENT = { paymentMethod: "cashOnDelivery" };
const CLAIMED_SERVER_PARENT = { checkoutPath: "server_v1", paymentMethod: "fawaterak" };

describe("paymentCheckDecision", () => {
  const cases: Array<{
    name: string;
    vendorOrder: { paymentMethod?: string | null; paymentType?: string | null } | null;
    parent: Record<string, unknown> | null;
    serverPaid?: boolean;
    expected: boolean;
    reason: string;
  }> = [
    { name: "cash on delivery", vendorOrder: { paymentMethod: "cashOnDelivery" }, parent: COD_PARENT, expected: false, reason: "cash_on_delivery" },
    { name: "cash on delivery in paymentType", vendorOrder: { paymentType: "PaymentType.cashOnDelivery" }, parent: null, expected: false, reason: "cash_on_delivery" },
    { name: "cash on delivery of a server checkout order", vendorOrder: { paymentMethod: "cashOnDelivery" }, parent: { checkoutPath: "server_v1", paymentMethod: "cashOnDelivery" }, expected: false, reason: "cash_on_delivery" },
    { name: "server payment proven by server records", vendorOrder: { paymentMethod: "fawaterak" }, parent: CLAIMED_SERVER_PARENT, serverPaid: true, expected: false, reason: "server_payment" },
    { name: "server payment with no method", vendorOrder: { paymentMethod: null }, parent: LEGACY_PARENT, serverPaid: true, expected: false, reason: "server_payment" },
    { name: "legacy fawaterak order", vendorOrder: { paymentMethod: "fawaterak" }, parent: LEGACY_PARENT, expected: true, reason: "online_method" },
    { name: "fawaterak in another case", vendorOrder: { paymentMethod: "Fawaterak" }, parent: null, expected: true, reason: "online_method" },
    { name: "card", vendorOrder: { paymentMethod: "creditCard" }, parent: {}, expected: true, reason: "online_method" },
    { name: "meeza", vendorOrder: { paymentMethod: "MEEZA" }, parent: {}, expected: true, reason: "online_method" },
    { name: "fawry", vendorOrder: { paymentMethod: "fawryPay" }, parent: {}, expected: true, reason: "online_method" },
    { name: "wallet", vendorOrder: { paymentMethod: "mobileWallet" }, parent: {}, expected: true, reason: "online_method" },
    { name: "missing method", vendorOrder: { paymentMethod: null }, parent: {}, expected: false, reason: "unknown_method" },
    { name: "empty method", vendorOrder: { paymentMethod: "" }, parent: {}, expected: false, reason: "unknown_method" },
    { name: "unknown method", vendorOrder: { paymentMethod: "bankTransfer" }, parent: { paymentMethod: "bankTransfer" }, expected: false, reason: "unknown_method" },
    { name: "missing vendor order", vendorOrder: null, parent: null, expected: false, reason: "unknown_method" },
    { name: "other checkout path", vendorOrder: { paymentMethod: "fawaterak" }, parent: { checkoutPath: "client" }, expected: true, reason: "online_method" },
    { name: "vendor order rewritten to cash on delivery", vendorOrder: { paymentMethod: "cashOnDelivery" }, parent: LEGACY_PARENT, expected: true, reason: "online_method" },
    { name: "vendor order method cleared, parent names the card", vendorOrder: { paymentMethod: null }, parent: LEGACY_PARENT, expected: true, reason: "online_method" },
    { name: "online method in the parent breakdown", vendorOrder: {}, parent: { orderBreakdown: { paymentMethod: "fawaterak" } }, expected: true, reason: "online_method" },
    { name: "server checkout only claimed by the parent", vendorOrder: { paymentMethod: "fawaterak" }, parent: CLAIMED_SERVER_PARENT, expected: true, reason: "online_method" },
    { name: "cash on delivery and server checkout only claimed", vendorOrder: { paymentMethod: "cashOnDelivery" }, parent: CLAIMED_SERVER_PARENT, expected: true, reason: "online_method" },
  ];

  it.each(cases)("$name", ({ vendorOrder, parent, serverPaid, expected, reason }) => {
    expect(paymentCheckDecision(vendorOrder, parent, serverPaid)).toEqual({ required: expected, reason });
  });
});

describe("isServerOrderPaymentPaid", () => {
  const hold = { state: "paid", paymentId: "pay_1" };
  const payment = { state: "paid", kind: "order", orderId: "o1" };

  it("accepts a paid reservation with its paid order payment", () => {
    expect(isServerOrderPaymentPaid("o1", hold, payment)).toBe(true);
    expect(paidHoldPaymentId(hold)).toBe("pay_1");
  });

  it.each([
    ["no reservation", null, payment],
    ["reservation still held", { ...hold, state: "held" }, payment],
    ["payment of another order", hold, { ...payment, orderId: "o2" }],
    ["payment not paid", hold, { ...payment, state: "failed" }],
    ["payment of another kind", hold, { ...payment, kind: "appointment" }],
    ["no payment", hold, null],
  ])("refuses %s", (_name, h, p) => {
    expect(isServerOrderPaymentPaid("o1", h, p)).toBe(false);
  });

  it("refuses a malformed order or payment id", () => {
    expect(isServerOrderPaymentPaid("a/b", hold, payment)).toBe(false);
    expect(paidHoldPaymentId({ state: "paid", paymentId: "a/b" })).toBeNull();
    expect(paidHoldPaymentId({ state: "held", paymentId: "pay_1" })).toBeNull();
  });
});

describe("payment check helpers", () => {
  it("detects cash on delivery case-sensitively like the functions helper", () => {
    expect(isCashOnDelivery({ paymentMethod: "cashOnDelivery" })).toBe(true);
    expect(isCashOnDelivery({ paymentMethod: "cashondelivery" })).toBe(false);
    expect(isCashOnDelivery(null)).toBe(false);
  });

  it("detects online methods", () => {
    expect(isOnlinePaymentMethod("fawaterak")).toBe(true);
    expect(isOnlinePaymentMethod("cash")).toBe(false);
    expect(isOnlinePaymentMethod(null)).toBe(false);
  });

  it("PaymentMethod.fawaterak is held", () => {
    expect(isOnlinePaymentMethod("PaymentMethod.fawaterak")).toBe(true);
    expect(isOnlinePaymentMethod("PAYMENTMETHOD.FAWATERAK")).toBe(true);
    expect(paymentCheckDecision({ paymentType: "PaymentMethod.fawaterak" }, null).required).toBe(true);
    expect(isOnlinePaymentMethod("PaymentMethod.fawaterakPay")).toBe(false);
    expect(isOnlinePaymentMethod("fawaterakPay")).toBe(false);
  });

  it("treats the switch as on only when exactly true", () => {
    expect(isLedgerGateOn(null)).toBe(false);
    expect(isLedgerGateOn({})).toBe(false);
    expect(isLedgerGateOn({ legacyCardLedgerGate: "true" })).toBe(false);
    expect(isLedgerGateOn({ legacyCardLedgerGate: true })).toBe(true);
  });

  it("accepts only a verified check", () => {
    expect(isPaymentVerified(null)).toBe(false);
    expect(isPaymentVerified({ state: "unpaid" })).toBe(false);
    expect(isPaymentVerified({ state: "verified" })).toBe(true);
  });
});
