import "server-only";

import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type DocumentSnapshot,
} from "firebase-admin/firestore";

import { APP_CURRENCY } from "@/features/products/domain/currency";
import {
  LEDGER_HOLD_PAYMENT_CHECK,
  ORDER_HOLDS_COLLECTION,
  PAYMENT_CHECKS_COLLECTION,
  PAYMENT_METHOD_RECORDS_COLLECTION,
  PAYMENTS_COLLECTION,
  PAYMENT_UNVERIFIED_REASON,
  PAYMENTS_CONFIG_COLLECTION,
  PAYMENTS_CONFIG_DOC,
  isLedgerGateOn,
  isPaymentVerified,
  isServerOrderPaymentPaid,
  methodChanged,
  paidHoldPaymentId,
  paymentCheckDecision,
  paymentMethodRecordKey,
  rawMethodOf,
  type PaymentMethodRecords,
} from "@/features/financials/domain/payment-check";
import {
  buildRefundEarningEntry,
  refundEarningEntryId,
  refundedBeforeSalePiastres,
} from "@/features/financials/domain/refund-before-sale";
import {
  buildSaleEarningEntry,
  saleEarningEntryId,
} from "@/features/financials/domain/sale-earning-entry";
import type {
  VendorEarningsEntry,
  VendorEarningsPage,
  VendorEarningsSummary,
} from "@/features/financials/domain/types";
import type { VendorOrder } from "@/features/orders/domain/types";
import { getAdminFirestore } from "@/lib/firebase-admin";

const ENTRIES_SUBCOLLECTION = "entries";
const SUMMARY_COLLECTION = "vendorEarningsSummary";
const MAX_ENTRIES = 50;

type EarningsEntryDoc = {
  vendorId: string;
  type: VendorEarningsEntry["type"];
  amountPiastres: number;
  commissionPiastres: number;
  netPiastres: number;
  vendorOrderId?: string | null;
  orderId?: string | null;
  description?: string | null;
  currency: string;
  createdAt?: Timestamp;
  createdBy?: string;
};

type EarningsSummaryDoc = {
  vendorId: string;
  totalSalesPiastres: number;
  totalCommissionPiastres: number;
  netEarningsPiastres: number;
  pendingPayoutPiastres?: number;
  refundsPiastres?: number;
  currency: string;
  updatedAt?: Timestamp;
};

function earningsEntriesCollection(vendorId: string) {
  return getAdminFirestore()
    .collection("vendorEarnings")
    .doc(vendorId)
    .collection(ENTRIES_SUBCOLLECTION);
}

function toEarningsEntry(snap: DocumentSnapshot<DocumentData>): VendorEarningsEntry {
  const data = snap.data() as EarningsEntryDoc;
  return {
    entryId: snap.id,
    vendorId: data.vendorId,
    type: data.type,
    amountPiastres: data.amountPiastres,
    commissionPiastres: data.commissionPiastres,
    netPiastres: data.netPiastres,
    vendorOrderId: data.vendorOrderId ?? null,
    orderId: data.orderId ?? null,
    description: data.description ?? null,
    currency: APP_CURRENCY,
    createdAt: data.createdAt?.toDate() ?? new Date(0),
  };
}

function emptySummary(vendorId: string): VendorEarningsSummary {
  return {
    vendorId,
    totalSalesPiastres: 0,
    totalCommissionPiastres: 0,
    netEarningsPiastres: 0,
    pendingPayoutPiastres: 0,
    currency: APP_CURRENCY,
    updatedAt: new Date(0),
  };
}

function toSummary(vendorId: string, snap: DocumentSnapshot<DocumentData>): VendorEarningsSummary {
  if (!snap.exists) return emptySummary(vendorId);
  const data = snap.data() as EarningsSummaryDoc;
  return {
    vendorId,
    totalSalesPiastres: data.totalSalesPiastres ?? 0,
    totalCommissionPiastres: data.totalCommissionPiastres ?? 0,
    netEarningsPiastres: data.netEarningsPiastres ?? 0,
    pendingPayoutPiastres: data.pendingPayoutPiastres ?? 0,
    currency: APP_CURRENCY,
    updatedAt: data.updatedAt?.toDate() ?? new Date(0),
  };
}

export async function getVendorEarningsPage(vendorId: string): Promise<VendorEarningsPage> {
  const db = getAdminFirestore();
  const [summarySnap, entriesSnap] = await Promise.all([
    db.collection(SUMMARY_COLLECTION).doc(vendorId).get(),
    earningsEntriesCollection(vendorId).get(),
  ]);

  const summary = toSummary(vendorId, summarySnap);
  const entries = entriesSnap.docs
    .map(toEarningsEntry)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, MAX_ENTRIES);

  return { summary, entries };
}

/** A failed or missing vendor read counts as a normal vendor. */
async function isTestVendor(vendorId: string): Promise<boolean> {
  try {
    const snap = await getAdminFirestore().collection("vendors").doc(vendorId).get();
    return snap.exists && snap.data()?.isTest === true;
  } catch {
    return false;
  }
}

const VENDOR_ORDERS_COLLECTION = "vendorOrders";
const ORDERS_COLLECTION = "orders";

export type SaleEarningResult =
  | { written: true }
  | {
      written: false;
      reason:
        | "test_order"
        | "already_recorded"
        | "refunded_in_full"
        | typeof PAYMENT_UNVERIFIED_REASON;
    };

async function readDocData(
  collection: string,
  id: string | null | undefined,
): Promise<Record<string, unknown> | null> {
  if (typeof id !== "string" || id.length === 0) return null;
  const snap = await getAdminFirestore().collection(collection).doc(id).get();
  return snap.exists ? ((snap.data() as Record<string, unknown>) ?? {}) : null;
}

/** Same id shape the shared functions writer accepts for a parent order. */
const PARENT_ORDER_ID = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Server switch. A missing doc or field, or a read error, means off, so the
 * writer credits as before (same as the shared functions writer).
 */
async function isLedgerGateEnabled(): Promise<boolean> {
  try {
    return isLedgerGateOn(await readDocData(PAYMENTS_CONFIG_COLLECTION, PAYMENTS_CONFIG_DOC));
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error ? String(error.code) : "unknown";
    console.error(`Ledger payment gate: switch read failed (${code}), treated as off`);
    return false;
  }
}

/**
 * A server payment is proven only by the records the server checkout writes
 * (the order reservation and its payment); no client can write them, so the
 * order's own fields are never used for this.
 */
async function hasServerPayment(parentId: string): Promise<boolean> {
  const hold = await readDocData(ORDER_HOLDS_COLLECTION, parentId);
  const paymentId = paidHoldPaymentId(hold);
  if (!paymentId) return false;
  const payment = await readDocData(PAYMENTS_COLLECTION, paymentId);
  return isServerOrderPaymentPaid(parentId, hold, payment);
}

/**
 * Notes a method change on its record for the admin, only when none is noted
 * yet, so the first change is kept. Best effort.
 */
async function logMethodChange(key: string | null, changedTo: string | null, vendorOrderId: string) {
  if (!key) return;
  try {
    const db = getAdminFirestore();
    const ref = db.collection(PAYMENT_METHOD_RECORDS_COLLECTION).doc(key);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.data()?.changedAt) return false;
      tx.set(
        ref,
        {
          changedAt: FieldValue.serverTimestamp(),
          changedTo,
          changedVendorOrderId: vendorOrderId,
        },
        { merge: true },
      );
      return true;
    });
    console.warn(`Ledger payment gate: payment method changed (${key}), held`);
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error ? String(error.code) : "unknown";
    console.error(`Ledger payment gate: change log failed (${code})`);
  }
}

async function logMethodChanges(
  vendorOrder: VendorOrder,
  parentId: string | null,
  parent: Record<string, unknown> | null,
  records: PaymentMethodRecords,
): Promise<void> {
  if (methodChanged(vendorOrder, records.vendorOrder)) {
    await logMethodChange(
      paymentMethodRecordKey("vendorOrders", vendorOrder.vendorOrderId),
      rawMethodOf(vendorOrder),
      vendorOrder.vendorOrderId,
    );
  }
  if (parentId && methodChanged(parent, records.order)) {
    await logMethodChange(
      paymentMethodRecordKey("orders", parentId),
      rawMethodOf(parent),
      vendorOrder.vendorOrderId,
    );
  }
}

/**
 * Payment gate for online orders placed outside the server checkout, used
 * only when the server switch is exactly true. Returns true when the sale may be credited. A parent order id that is not
 * a valid id cannot be verified, so an online order is held.
 */
async function passesPaymentGate(vendorOrder: VendorOrder): Promise<boolean> {
  const parentId =
    typeof vendorOrder.orderId === "string" && PARENT_ORDER_ID.test(vendorOrder.orderId)
      ? vendorOrder.orderId
      : null;
  const parent = parentId ? await readDocData(ORDERS_COLLECTION, parentId) : null;
  const serverPaid = parentId ? await hasServerPayment(parentId) : false;
  // The method each document was created with (server-only records);
  // orders created before those records keep the previous rule.
  const records: PaymentMethodRecords = serverPaid
    ? {}
    : {
        vendorOrder: await readDocData(
          PAYMENT_METHOD_RECORDS_COLLECTION,
          paymentMethodRecordKey("vendorOrders", vendorOrder.vendorOrderId),
        ),
        order: await readDocData(
          PAYMENT_METHOD_RECORDS_COLLECTION,
          paymentMethodRecordKey("orders", parentId),
        ),
      };
  const decision = paymentCheckDecision(vendorOrder, parent, serverPaid, records);
  if (decision.reason === "method_changed") {
    await logMethodChanges(vendorOrder, parentId, parent, records);
  }
  if (decision.reason === "unknown_method") {
    console.warn(
      `Ledger payment gate: unknown payment method on vendor order ${vendorOrder.vendorOrderId}, credited`,
    );
  }
  if (!decision.required) return true;
  if (!parentId) return false;

  const check = await readDocData(PAYMENT_CHECKS_COLLECTION, parentId);
  return isPaymentVerified(check);
}

/**
 * Marks the vendor order as waiting for a payment check. The first hold time
 * is kept when the order is marked delivered again.
 */
async function markLedgerHold(vendorOrderId: string): Promise<void> {
  const ref = getAdminFirestore().collection(VENDOR_ORDERS_COLLECTION).doc(vendorOrderId);
  const snap = await ref.get();
  const current = snap.exists ? (snap.data() as Record<string, unknown> | undefined) : undefined;
  if (current?.ledgerHold === LEDGER_HOLD_PAYMENT_CHECK) return;
  await ref.set(
    {
      ledgerHold: LEDGER_HOLD_PAYMENT_CHECK,
      ledgerHoldAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
}

/**
 * Records the sale for a delivered vendor order once per vendorOrderId.
 * Rows written by the shared functions writer count, and both writers use
 * the entry id `sale_{vendorOrderId}`, so neither path double credits.
 */
export async function recordSaleEarningForDeliveredOrder(
  vendorOrder: VendorOrder,
  actorUid: string,
): Promise<boolean> {
  const result = await recordSaleEarning(vendorOrder, actorUid);
  return result.written;
}

/** Same as `recordSaleEarningForDeliveredOrder`, with the reason when nothing is written. */
export async function recordSaleEarning(
  vendorOrder: VendorOrder,
  actorUid: string,
): Promise<SaleEarningResult> {
  // A test order only reaches the ledger of a test vendor. Test rows carry
  // the flag, and the summary is flagged only for a test vendor.
  const vendorIsTest = await isTestVendor(vendorOrder.vendorId);
  if (vendorOrder.isTest === true && !vendorIsTest) {
    return { written: false, reason: "test_order" };
  }

  const db = getAdminFirestore();
  const entriesRef = earningsEntriesCollection(vendorOrder.vendorId);
  const summaryRef = db.collection(SUMMARY_COLLECTION).doc(vendorOrder.vendorId);
  const entryRef = entriesRef.doc(saleEarningEntryId(vendorOrder.vendorOrderId));
  const existingQuery = entriesRef
    .where("vendorOrderId", "==", vendorOrder.vendorOrderId)
    .where("type", "==", "sale")
    .limit(1);

  const gateOn = await isLedgerGateEnabled();
  if (gateOn && !(await passesPaymentGate(vendorOrder))) {
    // Already credited (for example before the switch was on): nothing to hold.
    const [ownRow, existing] = await Promise.all([entryRef.get(), existingQuery.get()]);
    if (ownRow.exists || !existing.empty) {
      return { written: false, reason: "already_recorded" };
    }
    await markLedgerHold(vendorOrder.vendorOrderId);
    return { written: false, reason: PAYMENT_UNVERIFIED_REASON };
  }

  const entry = buildSaleEarningEntry(vendorOrder, actorUid, vendorIsTest);

  // With the switch on, a refund recorded before the sale is credited
  // reduces it: sale minus refund, nothing after a full refund.
  const refundFields = gateOn
    ? await readDocData(VENDOR_ORDERS_COLLECTION, vendorOrder.vendorOrderId)
    : null;
  const refunded = refundedBeforeSalePiastres(refundFields, entry.amountPiastres);
  if (refunded > 0 && refunded >= entry.amountPiastres) {
    return { written: false, reason: "refunded_in_full" };
  }
  const refundRef =
    refunded > 0 ? entriesRef.doc(refundEarningEntryId(vendorOrder.vendorOrderId)) : null;

  const written = await db.runTransaction(async (tx) => {
    const [existing, ownRow, summarySnap, refundSnap] = await Promise.all([
      tx.get(existingQuery),
      tx.get(entryRef),
      tx.get(summaryRef),
      refundRef ? tx.get(refundRef) : Promise.resolve(null),
    ]);
    if (!existing.empty || ownRow.exists) return false;

    tx.create(entryRef, { ...entry, createdAt: FieldValue.serverTimestamp() });
    const refund =
      refundRef && refundSnap && !refundSnap.exists
        ? buildRefundEarningEntry(entry, refunded, actorUid, refundFields?.refundNote)
        : null;
    if (refundRef && refund) {
      tx.create(refundRef, { ...refund, createdAt: FieldValue.serverTimestamp() });
    }
    const refundNet = refund ? refund.netPiastres : 0;

    const current: Omit<EarningsSummaryDoc, "currency"> = summarySnap.exists
      ? (summarySnap.data() as EarningsSummaryDoc)
      : {
          vendorId: vendorOrder.vendorId,
          totalSalesPiastres: 0,
          totalCommissionPiastres: 0,
          netEarningsPiastres: 0,
          pendingPayoutPiastres: 0,
        };

    tx.set(
      summaryRef,
      {
        vendorId: vendorOrder.vendorId,
        totalSalesPiastres: (current.totalSalesPiastres ?? 0) + entry.amountPiastres,
        totalCommissionPiastres:
          (current.totalCommissionPiastres ?? 0) + entry.commissionPiastres,
        netEarningsPiastres: (current.netEarningsPiastres ?? 0) + entry.netPiastres + refundNet,
        pendingPayoutPiastres:
          (current.pendingPayoutPiastres ?? 0) + entry.netPiastres + refundNet,
        ...(refund ? { refundsPiastres: (current.refundsPiastres ?? 0) + refundNet } : {}),
        currency: APP_CURRENCY,
        updatedAt: FieldValue.serverTimestamp(),
        ...(vendorIsTest ? { isTest: true } : {}),
      },
      { merge: true },
    );
    return true;
  });
  return written ? { written: true } : { written: false, reason: "already_recorded" };
}

export async function getVendorEarningsSummary(
  vendorId: string,
): Promise<VendorEarningsSummary> {
  const snap = await getAdminFirestore().collection(SUMMARY_COLLECTION).doc(vendorId).get();
  return toSummary(vendorId, snap);
}
