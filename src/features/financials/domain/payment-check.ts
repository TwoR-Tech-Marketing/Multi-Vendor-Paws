/**
 * Payment check rule for the sale ledger. Mirrors the shared server rule with the
 * same decisions. Pure: no reads, no writes.
 *
 * When the server switch is on and the rule says a check is required, a
 * delivered vendor order is credited only after the server-only payment
 * verification record for its parent order says `verified`.
 */

/** Value of `ledgerHold` on a vendor order waiting for a payment check. */
export const LEDGER_HOLD_PAYMENT_CHECK = "payment_check";

/** Reason returned by the writer when it holds the sale. */
export const PAYMENT_UNVERIFIED_REASON = "payment_unverified";

/** Server switch document and field (missing means off). */
export const PAYMENTS_CONFIG_COLLECTION = "paymentsConfig";
export const PAYMENTS_CONFIG_DOC = "main";
export const LEDGER_GATE_FIELD = "legacyCardLedgerGate";

const DOC_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const DOC_ID = DOC_ID_PATTERN;

/** Server-only verification records, keyed by parent order id. */
export const PAYMENT_CHECKS_COLLECTION = "legacyPaymentChecks";

/**
 * Server-only records written by the server checkout (no client can write
 * them): the order reservation, keyed by parent order id, and the payment.
 */
export const ORDER_HOLDS_COLLECTION = "orderHolds";
export const PAYMENTS_COLLECTION = "payments";

/**
 * Server-only copy of the payment method each order and vendor order was
 * created with, keyed `{collection}__{id}`.
 */
export const PAYMENT_METHOD_RECORDS_COLLECTION = "orderPaymentMethods";

export type PaymentMethodRecord = {
  paymentMethod?: unknown;
  breakdownMethod?: unknown;
  [field: string]: unknown;
};

export type PaymentMethodRecords = {
  vendorOrder?: PaymentMethodRecord | null;
  order?: PaymentMethodRecord | null;
};

/** Record id for a document, null for an id that is not valid. */
export function paymentMethodRecordKey(
  collection: "orders" | "vendorOrders",
  id: string | null | undefined,
): string | null {
  return typeof id === "string" && DOC_ID_PATTERN.test(id) ? `${collection}__${id}` : null;
}

const ONLINE_METHOD_PARTS = ["card", "meeza", "fawry", "wallet"] as const;

export type PaymentCheckVendorOrder = {
  paymentMethod?: string | null;
  paymentType?: string | null;
};

export type PaymentCheckParent = Record<string, unknown> | null | undefined;

export type PaymentCheckReason =
  | "method_changed"
  | "cash_on_delivery"
  | "server_payment"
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

/** The method string a document names (`paymentMethod`, else `paymentType`). */
export function rawMethodOf(doc: Record<string, unknown> | PaymentCheckVendorOrder | null | undefined): string | null {
  if (!doc) return null;
  const method = doc.paymentMethod || doc.paymentType;
  return typeof method === "string" && method.length > 0 ? method : null;
}

/** True when a record exists and the document no longer names its method. */
export function methodChanged(
  doc: Record<string, unknown> | PaymentCheckVendorOrder | null | undefined,
  record: PaymentMethodRecord | null | undefined,
): boolean {
  if (!record || !doc) return false;
  const recorded = typeof record.paymentMethod === "string" ? record.paymentMethod : null;
  return rawMethodOf(doc) !== recorded;
}

function recordedDecision(
  vendorOrder: PaymentCheckVendorOrder | null | undefined,
  parent: PaymentCheckParent,
  records: PaymentMethodRecords,
): PaymentCheckDecision {
  if (methodChanged(vendorOrder, records.vendorOrder) || methodChanged(parent, records.order)) {
    return { required: true, reason: "method_changed" };
  }
  const recorded = [records.vendorOrder, records.order].filter(
    (r): r is PaymentMethodRecord => !!r,
  );
  const methods = recorded.flatMap((r) => [r.paymentMethod, r.breakdownMethod]);
  if (methods.some((m) => typeof m === "string" && isOnlinePaymentMethod(m))) {
    return { required: true, reason: "online_method" };
  }
  const main = recorded[0]?.paymentMethod;
  if (typeof main === "string" && main.includes("cashOnDelivery")) {
    return { required: false, reason: "cash_on_delivery" };
  }
  return { required: false, reason: "unknown_method" };
}

function parentMethodOf(parent: PaymentCheckParent): string | null {
  if (!parent) return null;
  const breakdown =
    parent.orderBreakdown && typeof parent.orderBreakdown === "object"
      ? (parent.orderBreakdown as Record<string, unknown>)
      : {};
  const method = parent.paymentMethod || parent.paymentType || breakdown.paymentMethod;
  return typeof method === "string" && method.length > 0 ? method : null;
}

/**
 * Decision with its reason. Order matters:
 * 1. a server payment, proven only by server-only records (`serverPaid`),
 *    never by the order's own fields;
 * 1b. when the server-only method records exist, the recorded method
 *    decides, and a later difference on either document holds the order
 *    (`method_changed`); orders created before the records keep 2 to 4;
 * 2. an online method named by the vendor order or by its parent order
 *    (both can be edited by clients, so either one naming an online method
 *    keeps the check);
 * 3. cash on delivery named by the vendor order;
 * 4. otherwise a missing or unknown method, credited as before (the writer
 *    logs it).
 */
export function paymentCheckDecision(
  vendorOrder: PaymentCheckVendorOrder | null | undefined,
  parent: PaymentCheckParent,
  serverPaid = false,
  records: PaymentMethodRecords = {},
): PaymentCheckDecision {
  if (serverPaid === true) {
    return { required: false, reason: "server_payment" };
  }
  if (records.vendorOrder || records.order) {
    return recordedDecision(vendorOrder, parent, records);
  }
  if (
    isOnlinePaymentMethod(methodOf(vendorOrder)) ||
    isOnlinePaymentMethod(parentMethodOf(parent))
  ) {
    return { required: true, reason: "online_method" };
  }
  if (isCashOnDelivery(vendorOrder)) {
    return { required: false, reason: "cash_on_delivery" };
  }
  return { required: false, reason: "unknown_method" };
}


/**
 * Server payment proof of a parent order from the server-only records: the
 * reservation is `paid` and names a payment that is `paid`, of kind
 * `order`, for this order.
 */
export function isServerOrderPaymentPaid(
  orderId: string,
  hold: Record<string, unknown> | null | undefined,
  payment: Record<string, unknown> | null | undefined,
): boolean {
  if (!DOC_ID.test(orderId) || !hold || hold.state !== "paid") return false;
  if (typeof hold.paymentId !== "string" || !DOC_ID.test(hold.paymentId)) return false;
  return (
    !!payment &&
    payment.state === "paid" &&
    payment.kind === "order" &&
    payment.orderId === orderId
  );
}

/** The payment id a paid reservation names, when it is a valid id. */
export function paidHoldPaymentId(
  hold: Record<string, unknown> | null | undefined,
): string | null {
  if (!hold || hold.state !== "paid") return null;
  return typeof hold.paymentId === "string" && DOC_ID.test(hold.paymentId)
    ? hold.paymentId
    : null;
}

/** The switch is on only when the field is exactly `true`. */
export function isLedgerGateOn(config: Record<string, unknown> | null | undefined): boolean {
  return !!config && config[LEDGER_GATE_FIELD] === true;
}

/** A verification record lets the sale through only when it says verified. */
export function isPaymentVerified(check: Record<string, unknown> | null | undefined): boolean {
  return !!check && check.state === "verified";
}
