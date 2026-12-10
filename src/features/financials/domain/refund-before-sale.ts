import type { SaleEarningEntryDoc } from "@/features/financials/domain/sale-earning-entry";

/**
 * Refund recorded on a vendor order before its sale reached the ledger.
 * When the sale is credited later, the vendor receives the sale minus the
 * refunded amount (never below zero): the sale row plus a refund row with
 * the same proportional amounts as a refund made after the credit. A full
 * refund credits nothing. Mirrors the shared functions writer. Money is
 * integer piastres. Pure.
 */

/** Vendor order fields written by the refund action (server side only). */
export type VendorOrderRefundFields = {
  refundStatus?: unknown;
  refundAmountPiastres?: unknown;
  refundNote?: unknown;
};

/** Deterministic refund entry id, shared with the functions writer. */
export function refundEarningEntryId(vendorOrderId: string): string {
  return `refund_${vendorOrderId}`;
}

function piastres(value: unknown): number {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Amount already refunded, clamped to [0, sale]. A refunded order with no
 * valid amount counts as a full refund, so it never over-credits.
 */
export function refundedBeforeSalePiastres(
  order: VendorOrderRefundFields | null | undefined,
  saleAmountPiastres: number,
): number {
  const sale = Math.max(0, piastres(saleAmountPiastres));
  if (!order || order.refundStatus !== "refunded") return 0;
  const raw = order.refundAmountPiastres;
  if (typeof raw !== "number" || !Number.isSafeInteger(raw) || raw < 0) return sale;
  return Math.min(raw, sale);
}

/** value * part / whole, rounded half up with integer math only. */
export function proportionHalfUp(value: number, part: number, whole: number): number {
  const v = Math.max(0, piastres(value));
  const p = Math.max(0, piastres(part));
  const w = piastres(whole);
  if (w <= 0) return 0;
  if (p === w) return v;
  return Math.floor((2 * v * p + w) / (2 * w));
}

function negate(n: number): number {
  return n === 0 ? 0 : -n;
}

export type RefundEarningEntryDoc = {
  vendorId: string;
  type: "refund";
  vendorOrderId: string;
  orderId: string | null;
  amountPiastres: number;
  netPiastres: number;
  commissionPiastres: number;
  platformFeePiastres: number;
  description: string;
  currency: "EGP";
  createdBy: string;
  refundNote: string | null;
  isTest?: true;
};

/** Refund row for a sale row, every money field a negative integer. */
export function buildRefundEarningEntry(
  sale: SaleEarningEntryDoc,
  refundedPiastres: number,
  actorUid: string,
  note: unknown,
): RefundEarningEntryDoc {
  const amount = Math.max(0, piastres(refundedPiastres));
  const saleNet =
    typeof sale.vendorNetPiastres === "number" ? piastres(sale.vendorNetPiastres) : sale.netPiastres;
  const saleFee =
    typeof sale.platformFeePiastres === "number"
      ? piastres(sale.platformFeePiastres)
      : sale.commissionPiastres;
  const net = proportionHalfUp(saleNet, amount, sale.amountPiastres);
  const fee = proportionHalfUp(saleFee, amount, sale.amountPiastres);
  const label = (sale.orderId ?? sale.vendorOrderId).slice(0, 8).toUpperCase();
  return {
    vendorId: sale.vendorId,
    type: "refund",
    vendorOrderId: sale.vendorOrderId,
    orderId: sale.orderId,
    amountPiastres: negate(amount),
    netPiastres: negate(net),
    commissionPiastres: negate(fee),
    platformFeePiastres: negate(fee),
    description: `Refund Order ${label}`,
    currency: "EGP",
    createdBy: actorUid || "system",
    refundNote: typeof note === "string" && note ? note : null,
    ...(sale.isTest ? { isTest: true as const } : {}),
  };
}
