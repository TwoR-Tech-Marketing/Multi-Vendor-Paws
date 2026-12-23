import { z } from "zod";

import {
  buildListCallableRequest,
  normalizeCallableOrder,
  type VendorOrderResponse,
} from "@/features/orders/application/orders-callable.mapper";
import type {
  VendorOrder,
  VendorOrderListFilter,
  VendorOrderStatus,
} from "@/features/orders/domain/types";
import { vendorApiGet, vendorApiPatch } from "@/lib/auth-client";
import { orderMatchesSearchQuery } from "@/features/orders/lib/orderListFilters";
import { currentSection } from "@/features/vendor/application/section-scope";
import { invokeCallable } from "@/lib/callable";
import { getOrdersDataSource } from "@/lib/vendor-data-source";

/** Vendors with several services always use the shared functions. */
function usesCallables(): boolean {
  return !!currentSection() || getOrdersDataSource() === "callable";
}

/** Upper limit of pages read for one search, 50 orders each. */
const MAX_SEARCH_PAGES = 20;

type VendorOrderListResponse = {
  items: VendorOrderResponse[];
  nextCursor: string | null;
  total: number;
};

function deserializeVendorOrder(order: VendorOrderResponse): VendorOrder {
  return {
    ...order,
    cancelledByRole: order.cancelledByRole ?? null,
    placedAt: new Date(order.placedAt),
    updatedAt: new Date(order.updatedAt),
    statusHistory: order.statusHistory.map((event) => ({
      ...event,
      at: new Date(event.at),
    })),
  };
}

function buildListQuery(filter: VendorOrderListFilter): string {
  const params = new URLSearchParams();
  if (filter.status && filter.status !== "any") params.set("status", filter.status);
  if (filter.query?.trim()) params.set("q", filter.query.trim());
  if (filter.datePreset && filter.datePreset !== "any") {
    params.set("datePreset", filter.datePreset);
  }
  if (filter.dateFrom) params.set("dateFrom", filter.dateFrom);
  if (filter.dateTo) params.set("dateTo", filter.dateTo);
  if (filter.cursor) params.set("cursor", filter.cursor);
  if (filter.pageSize) params.set("pageSize", String(filter.pageSize));
  const query = params.toString();
  return query ? `?${query}` : "";
}

type OrdersPage = { items: VendorOrder[]; nextCursor: string | null; total: number };

/** The shared list has no text search, so matching orders are picked here. */
async function searchOrders(filter: VendorOrderListFilter, query: string): Promise<OrdersPage> {
  const items: VendorOrder[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_SEARCH_PAGES; page += 1) {
    const result = await fetchVendorOrdersFromApi({
      ...filter,
      query: undefined,
      pageSize: 50,
      cursor,
    });
    items.push(...result.items.filter((order) => orderMatchesSearchQuery(order, query)));
    if (!result.nextCursor || result.nextCursor === cursor) break;
    cursor = result.nextCursor;
  }
  return { items, nextCursor: null, total: items.length };
}

export async function fetchVendorOrdersFromApi(
  filter: VendorOrderListFilter = {},
): Promise<OrdersPage> {
  const query = filter.query?.trim();
  if (query && currentSection()) return searchOrders(filter, query);
  if (usesCallables()) {
    const result = await invokeCallable(
      "vendor_orders-listVendorOrders",
      buildListCallableRequest(filter),
    );
    const data = result as {
      items: Record<string, unknown>[];
      nextCursor: string | null;
      total: number;
    };
    return {
      items: data.items.map((item) => deserializeVendorOrder(normalizeCallableOrder(item))),
      nextCursor: data.nextCursor,
      total: data.total,
    };
  }

  const data = await vendorApiGet<VendorOrderListResponse>(
    `/api/vendor/orders${buildListQuery(filter)}`,
  );

  return {
    items: data.items.map(deserializeVendorOrder),
    nextCursor: data.nextCursor,
    total: data.total,
  };
}

export async function fetchVendorOrderFromApi(vendorOrderId: string): Promise<VendorOrder> {
  if (usesCallables()) {
    const result = await invokeCallable("vendor_orders-getVendorOrder", { vendorOrderId });
    const data = result as { order: Record<string, unknown> };
    return deserializeVendorOrder(normalizeCallableOrder(data.order));
  }

  const data = await vendorApiGet<{ order: VendorOrderResponse }>(
    `/api/vendor/orders/${vendorOrderId}`,
  );
  return deserializeVendorOrder(data.order);
}

const cancellationRefusal = z.object({
  details: z.object({ reason: z.enum(["cancelled_by_buyer", "order_cancelled"]) }),
});

export async function recoverOrderCancellation(
  error: unknown,
  order: VendorOrder,
): Promise<VendorOrder | null> {
  const refusal = cancellationRefusal.safeParse(error);
  if (!refusal.success) return null;

  // The refusal is final even if refreshing the history fails.
  const latest = await fetchVendorOrderFromApi(order.vendorOrderId).catch(() => order);
  const byBuyer = refusal.data.details.reason === "cancelled_by_buyer";
  return { ...latest, status: "cancelled", cancelledByRole: byBuyer ? "buyer" : latest.cancelledByRole };
}

export async function updateVendorOrderStatusFromApi(
  vendorOrderId: string,
  status: VendorOrderStatus,
  note?: string,
): Promise<VendorOrder> {
  if (usesCallables()) {
    const result = await invokeCallable("vendor_orders-updateVendorOrderStatus", {
      vendorOrderId,
      status,
      note,
    });
    const data = result as { order: Record<string, unknown> };
    return deserializeVendorOrder(normalizeCallableOrder(data.order));
  }

  const data = await vendorApiPatch<{ order: VendorOrderResponse }>(
    `/api/vendor/orders/${vendorOrderId}`,
    { status, note },
  );
  return deserializeVendorOrder(data.order);
}
