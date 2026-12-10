import { describe, expect, it } from "vitest";

import {
  isCashOnDelivery,
  isLedgerGateOn,
  isOnlinePaymentMethod,
  isPaymentVerified,
  paymentCheckDecision,
  requiresPaymentCheck,
} from "@/features/financials/domain/payment-check";

const LEGACY_PARENT = { paymentMethod: "fawaterak", paymentStatus: "completed" };
const SERVER_PARENT = { checkoutPath: "server_v1" };

describe("requiresPaymentCheck", () => {
  const cases: Array<{
    name: string;
    vendorOrder: { paymentMethod?: string | null; paymentType?: string | null } | null;
    parent: Record<string, unknown> | null;
    expected: boolean;
    reason: string;
  }> = [
    { name: "cash on delivery", vendorOrder: { paymentMethod: "cashOnDelivery" }, parent: LEGACY_PARENT, expected: false, reason: "cash_on_delivery" },
    { name: "cash on delivery in paymentType", vendorOrder: { paymentType: "PaymentType.cashOnDelivery" }, parent: null, expected: false, reason: "cash_on_delivery" },
    { name: "cash on delivery with a server parent", vendorOrder: { paymentMethod: "cashOnDelivery" }, parent: SERVER_PARENT, expected: false, reason: "cash_on_delivery" },
    { name: "server checkout card order", vendorOrder: { paymentMethod: "fawaterak" }, parent: SERVER_PARENT, expected: false, reason: "server_checkout" },
    { name: "legacy fawaterak order", vendorOrder: { paymentMethod: "fawaterak" }, parent: LEGACY_PARENT, expected: true, reason: "online_method" },
    { name: "fawaterak in another case", vendorOrder: { paymentMethod: "Fawaterak" }, parent: null, expected: true, reason: "online_method" },
    { name: "card", vendorOrder: { paymentMethod: "creditCard" }, parent: {}, expected: true, reason: "online_method" },
    { name: "meeza", vendorOrder: { paymentMethod: "MEEZA" }, parent: {}, expected: true, reason: "online_method" },
    { name: "fawry", vendorOrder: { paymentMethod: "fawryPay" }, parent: {}, expected: true, reason: "online_method" },
    { name: "wallet", vendorOrder: { paymentMethod: "mobileWallet" }, parent: {}, expected: true, reason: "online_method" },
    { name: "missing method", vendorOrder: { paymentMethod: null }, parent: LEGACY_PARENT, expected: false, reason: "unknown_method" },
    { name: "empty method", vendorOrder: { paymentMethod: "" }, parent: {}, expected: false, reason: "unknown_method" },
    { name: "unknown method", vendorOrder: { paymentMethod: "bankTransfer" }, parent: {}, expected: false, reason: "unknown_method" },
    { name: "missing vendor order", vendorOrder: null, parent: null, expected: false, reason: "unknown_method" },
    { name: "other checkout path", vendorOrder: { paymentMethod: "fawaterak" }, parent: { checkoutPath: "client" }, expected: true, reason: "online_method" },
  ];

  it.each(cases)("$name", ({ vendorOrder, parent, expected, reason }) => {
    expect(requiresPaymentCheck(vendorOrder, parent)).toBe(expected);
    expect(paymentCheckDecision(vendorOrder, parent)).toEqual({ required: expected, reason });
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

  it("case 19b: PaymentMethod.fawaterak is held", () => {
    expect(isOnlinePaymentMethod("PaymentMethod.fawaterak")).toBe(true);
    expect(isOnlinePaymentMethod("PAYMENTMETHOD.FAWATERAK")).toBe(true);
    expect(requiresPaymentCheck({ paymentType: "PaymentMethod.fawaterak" }, null)).toBe(true);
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
