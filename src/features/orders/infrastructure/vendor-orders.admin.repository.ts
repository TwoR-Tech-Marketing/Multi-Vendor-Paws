import "server-only";

import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type DocumentSnapshot,
} from "firebase-admin/firestore";

import { recordSaleEarningForDeliveredOrder } from "@/features/financials/infrastructure/vendor-earnings.admin.repository";
import {
  VENDOR_ORDER_STATUS_VALUES,
  type UpdateVendorOrderStatusInput,
  type VendorOrder,
  type VendorOrderListFilter,
  type VendorOrderListPage,
  type VendorOrderStatus,
} from "@/features/orders/domain/types";
import { parseOrderRole, toOrderHistoryRole } from "@/features/orders/domain/history-role";
import {
  orderMatchesDateFilter,
  orderMatchesSearchQuery,
} from "@/features/orders/lib/orderListFilters";
import { toVendorOrderStatusHistory } from "@/features/orders/infrastructure/vendor-order-history.mapper";
import { syncVendorOrdersForVendor } from "@/features/orders/infrastructure/orders-split.admin.service";
import { assertStoreOpen } from "@/features/vendor/infrastructure/store-access.admin";
import { getAdminFirestore } from "@/lib/firebase-admin";

const VENDOR_ORDERS_COLLECTION = "vendorOrders";
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

type VendorOrderDoc = {
  vendorOrderId?: string;
  orderId: string;
  vendorId: string;
  buyerUid: string;
  buyerDisplayName?: string | null;
  buyerPhone?: string | null;
  status: VendorOrderStatus;
  cancelledByRole?: unknown;
  holdState?: "held" | null;
  heldReason?: string | null;
  statusHistory?: Array<{
    status: VendorOrderStatus;
    at: Timestamp;
    by?: string;
    byRole?: unknown;
    note?: string | null;
  }>;
  lineItems: VendorOrder["lineItems"];
  itemCount: number;
  subtotalPiastres: number;
  deliveryFeePiastres?: number;
  discountPiastres?: number;
  totalPiastres: number;
  commissionRatePercent: number;
  commissionPiastres?: number;
  netPiastres?: number;
  feeBasePiastres?: number | null;
  platformFeePiastres?: number | null;
  vendorNetPiastres?: number | null;
  feeModel?: string | null;
  couponFunding?: string | null;
  dealType?: string | null;
  currency: string;
  placedAt?: Timestamp;
  updatedAt?: Timestamp;
  vendorStoreName?: string | null;
  store?: VendorOrder["store"];
  fulfillmentOwner?: "admin" | "vendor";
  adminEditable?: boolean;
  deliveryAddress?: string | null;
  paymentMethod?: string | null;
  paymentType?: string | null;
  paymentStatus?: string | null;
  isTest?: boolean;
};

function vendorOrdersCollection() {
  return getAdminFirestore().collection(VENDOR_ORDERS_COLLECTION);
}

function clampPageSize(pageSize?: number): number {
  if (!pageSize || pageSize < 1) return DEFAULT_PAGE_SIZE;
  return Math.min(pageSize, MAX_PAGE_SIZE);
}

function toVendorOrder(snap: DocumentSnapshot<DocumentData>): VendorOrder {
  const data = snap.data() as VendorOrderDoc;
  return {
    vendorOrderId: snap.id,
    orderId: data.orderId,
    vendorId: data.vendorId,
    buyerUid: data.buyerUid,
    buyerDisplayName: data.buyerDisplayName ?? null,
    buyerPhone: data.buyerPhone ?? null,
    status: data.status,
    cancelledByRole: parseOrderRole(data.cancelledByRole),
    holdState: data.holdState === "held" ? "held" : null,
    heldReason: data.heldReason ?? null,
    statusHistory: toVendorOrderStatusHistory(data.statusHistory, data.vendorId),
    lineItems: data.lineItems ?? [],
    itemCount: data.itemCount ?? 0,
    subtotalPiastres: data.subtotalPiastres ?? 0,
    deliveryFeePiastres: data.deliveryFeePiastres ?? 0,
    discountPiastres: data.discountPiastres ?? 0,
    totalPiastres: data.totalPiastres ?? 0,
    commissionRatePercent: data.commissionRatePercent ?? 0,
    commissionPiastres: data.commissionPiastres ?? 0,
    netPiastres: data.netPiastres ?? 0,
    feeBasePiastres: data.feeBasePiastres ?? null,
    platformFeePiastres: data.platformFeePiastres ?? null,
    vendorNetPiastres: data.vendorNetPiastres ?? null,
    feeModel: typeof data.feeModel === "string" ? data.feeModel : null,
    couponFunding: typeof data.couponFunding === "string" ? data.couponFunding : null,
    dealType: typeof data.dealType === "string" ? data.dealType : null,
    currency: "EGP",
    placedAt: data.placedAt?.toDate() ?? new Date(0),
    updatedAt: data.updatedAt?.toDate() ?? new Date(0),
    vendorStoreName: data.vendorStoreName ?? null,
    store: data.store ?? null,
    fulfillmentOwner: data.fulfillmentOwner ?? "vendor",
    adminEditable: data.adminEditable ?? data.vendorId === "platformVendor",
    deliveryAddress: data.deliveryAddress ?? null,
    paymentMethod: data.paymentMethod ?? null,
    paymentType: typeof data.paymentType === "string" ? data.paymentType : null,
    paymentStatus: data.paymentStatus ?? null,
    ...(data.isTest === true ? { isTest: true } : {}),
  };
}

export async function listVendorOrders(
  vendorId: string,
  filter: VendorOrderListFilter,
): Promise<VendorOrderListPage> {
  await syncVendorOrdersForVendor(vendorId);

  const pageSize = clampPageSize(filter.pageSize);
  const snap = await vendorOrdersCollection().where("vendorId", "==", vendorId).get();

  let items = snap.docs.map(toVendorOrder);

  if (filter.status && filter.status !== "any") {
    items = items.filter((order) => order.status === filter.status);
  }

  if (filter.query?.trim()) {
    items = items.filter((order) => orderMatchesSearchQuery(order, filter.query!));
  }

  if (filter.datePreset && filter.datePreset !== "any") {
    items = items.filter((order) =>
      orderMatchesDateFilter(order.placedAt, {
        datePreset: filter.datePreset!,
        dateFrom: filter.dateFrom ?? "",
        dateTo: filter.dateTo ?? "",
      }),
    );
  }

  items.sort((a, b) => b.placedAt.getTime() - a.placedAt.getTime());

  const total = items.length;

  if (filter.cursor) {
    const cursorIndex = items.findIndex((order) => order.vendorOrderId === filter.cursor);
    if (cursorIndex >= 0) items = items.slice(cursorIndex + 1);
  }

  const hasMore = items.length > pageSize;
  const pageItems = items.slice(0, pageSize);
  const nextCursor = hasMore
    ? (pageItems[pageItems.length - 1]?.vendorOrderId ?? null)
    : null;

  return { items: pageItems, nextCursor, total };
}

export async function getVendorOrder(
  vendorId: string,
  vendorOrderId: string,
): Promise<VendorOrder | null> {
  const snap = await vendorOrdersCollection().doc(vendorOrderId).get();
  if (!snap.exists) return null;
  const order = toVendorOrder(snap);
  if (order.vendorId !== vendorId) return null;
  return order;
}

export async function countOpenVendorOrders(vendorId: string): Promise<number> {
  await syncVendorOrdersForVendor(vendorId);
  const snap = await vendorOrdersCollection().where("vendorId", "==", vendorId).get();
  return snap.docs
    .map(toVendorOrder)
    .filter((order) => !["delivered", "cancelled"].includes(order.status)).length;
}

export class OrderDeliveredError extends Error {}
export class OrderCancelledError extends Error {}
export class OrderCancelledByBuyerError extends OrderCancelledError {}

export function assertOrderNotCancelled(order: VendorOrder): void {
  if (order.status !== "cancelled") return;
  if (order.cancelledByRole === "buyer") throw new OrderCancelledByBuyerError();
  throw new OrderCancelledError();
}

export async function updateVendorOrderStatus(
  vendorId: string,
  vendorOrderId: string,
  actorUid: string,
  input: UpdateVendorOrderStatusInput,
): Promise<VendorOrder | null> {
  const docRef = vendorOrdersCollection().doc(vendorOrderId);

  const updated = await getAdminFirestore().runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) return null;

    const current = toVendorOrder(snap);
    if (current.vendorId !== vendorId) return null;
    await assertStoreOpen(tx, vendorId);

    assertOrderNotCancelled(current);

    if (current.holdState === "held") {
      return null;
    }

    if (!isValidStatusTransition(current.status, input.status)) {
      if (current.status === "delivered") throw new OrderDeliveredError();
      return null;
    }

    const now = Timestamp.now();
    const storedHistory = (snap.data() as VendorOrderDoc).statusHistory;
    const statusHistory = [
      ...(Array.isArray(storedHistory) ? storedHistory : []),
      {
        status: input.status,
        at: now,
        by: actorUid,
        note: input.note ?? null,
      },
    ];

    tx.update(docRef, {
      status: input.status,
      statusHistory,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      ...current,
      status: input.status,
      statusHistory: [
        ...current.statusHistory,
        {
          status: input.status,
          at: now.toDate(),
          byRole: toOrderHistoryRole(actorUid, current.vendorId),
          note: input.note ?? null,
        },
      ],
      updatedAt: new Date(),
    } satisfies VendorOrder;
  });

  if (!updated) return null;

  if (input.status === "delivered") {
    try {
      await recordSaleEarningForDeliveredOrder(updated, actorUid);
    } catch (error) {
      console.error(
        `Failed to record sale earning for vendor order ${vendorOrderId}:`,
        error,
      );
    }
  }

  const fresh = await docRef.get();
  return fresh.exists ? toVendorOrder(fresh) : updated;
}

export function isValidStatusTransition(
  from: VendorOrderStatus,
  to: VendorOrderStatus,
): boolean {
  return (
    from !== "cancelled" &&
    (from !== "delivered" || to === "cancelled") &&
    from !== to &&
    (VENDOR_ORDER_STATUS_VALUES as readonly string[]).includes(to)
  );
}
