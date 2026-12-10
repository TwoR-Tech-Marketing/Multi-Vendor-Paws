/**
 * Payment check rule for the sale ledger. Mirrors the shared functions rule
 * (`functions/lib/order_payment.js` `requiresPaymentCheck`) with the same
 * table of cases. Pure: no reads, no writes.
 *
 * When the server switch is on and the rule says a check is required, a
 * delivered vendor order is credited only after the server-only payment
 * verification record for its parent order says `verified`.
 */

/** Parent orders created by the server checkout carry this path. */
export const SERVER_CHECKOUT_PATH = "server_v1";

/** Value of `ledgerHold` on a vendor order waiting for a payment check. */
export const LEDGER_HOLD_PAYMENT_CHECK = "payment_check";

/** Reason returned by the writer when it holds the sale. */
export const PAYMENT_UNVERIFIED_REASON = "payment_unverified";

/** Server switch document and field (missing means off). */
export const PAYMENTS_CONFIG_COLLECTION = "paymentsConfig";
export const PAYMENTS_CONFIG_DOC = "main";
export const LEDGER_GATE_FIELD = "legacyCardLedgerGate";

/** Server-only verification records, keyed by parent order id. */
export const PAYMENT_CHECKS_COLLECTION = "legacyPaymentChecks";

const ONLINE_METHOD_PARTS = ["card", "meeza", "fawry", "wallet"] as const;

export type PaymentCheckVendorOrder = {
  paymentMethod?: string | null;
  paymentType?: string | null;
};

export type PaymentCheckParent = {
  checkoutPath?: unknown;
  [field: string]: unknown;
} | null | undefined;

export type PaymentCheckReason =
  | "cash_on_delivery"
  | "server_checkout"
  | "online_method"
  | "unknown_method";

export type PaymentCheckDecision = {
  required: boolean;
  reason: PaymentCheckReason;
};

function methodOf(order: PaymentCheckVendorOrder | null | undefined): string | null {
  const method = order ? order.paymentMethod || order.paymentType : null;
  return typeof method === "string" && method.length > 0 ? method : null;
}

/** Same test as the functions helper: the method names cash on delivery. */
export function isCashOnDelivery(order: PaymentCheckVendorOrder | null | undefined): boolean {
  const method = methodOf(order);
  return method !== null && method.includes("cashOnDelivery");
}

/** Exact names of the old online card method (older builds wrote the enum name). */
const FAWATERAK_METHODS = ["fawaterak", "paymentmethod.fawaterak"] as const;

/**
 * `fawaterak` or `PaymentMethod.fawaterak` (exact, any case), or a method
 * naming card, meeza, fawry or wallet (any case).
 */
export function isOnlinePaymentMethod(method: string | null | undefined): boolean {
  if (typeof method !== "string" || method.length === 0) return false;
  const lower = method.toLowerCase();
  if ((FAWATERAK_METHODS as readonly string[]).includes(lower)) return true;
  return ONLINE_METHOD_PARTS.some((part) => lower.includes(part));
}

/**
 * Decision with its reason. Order matters: cash on delivery first, then the
 * server checkout path, then online methods. A missing or unknown method is
 * credited as before (the writer logs it).
 */
export function paymentCheckDecision(
  vendorOrder: PaymentCheckVendorOrder | null | undefined,
  parent: PaymentCheckParent,
): PaymentCheckDecision {
  if (isCashOnDelivery(vendorOrder)) {
    return { required: false, reason: "cash_on_delivery" };
  }
  if (parent && parent.checkoutPath === SERVER_CHECKOUT_PATH) {
    return { required: false, reason: "server_checkout" };
  }
  if (isOnlinePaymentMethod(methodOf(vendorOrder))) {
    return { required: true, reason: "online_method" };
  }
  return { required: false, reason: "unknown_method" };
}

export function requiresPaymentCheck(
  vendorOrder: PaymentCheckVendorOrder | null | undefined,
  parent: PaymentCheckParent,
): boolean {
  return paymentCheckDecision(vendorOrder, parent).required;
}

/** The switch is on only when the field is exactly `true`. */
export function isLedgerGateOn(config: Record<string, unknown> | null | undefined): boolean {
  return !!config && config[LEDGER_GATE_FIELD] === true;
}

/** A verification record lets the sale through only when it says verified. */
export function isPaymentVerified(check: Record<string, unknown> | null | undefined): boolean {
  return !!check && check.state === "verified";
}
