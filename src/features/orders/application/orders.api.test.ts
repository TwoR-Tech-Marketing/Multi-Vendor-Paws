import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ensureClientAuth: vi.fn(async () => undefined),
  source: "bff" as "bff" | "callable",
  vendorApiGet: vi.fn(),
  callable: vi.fn(),
  httpsCallable: vi.fn(),
}));

vi.mock("firebase/functions", () => ({
  httpsCallable: (...args: unknown[]) => {
    mocks.httpsCallable(...args);
    return mocks.callable;
  },
}));
vi.mock("@/lib/client-auth", () => ({ ensureClientAuth: mocks.ensureClientAuth }));
vi.mock("@/lib/firebase", () => ({ firebaseFunctions: {} }));
vi.mock("@/lib/auth-client", () => ({
  vendorApiGet: mocks.vendorApiGet,
  vendorApiPatch: vi.fn(),
}));
vi.mock("@/lib/vendor-data-source", () => ({
  getOrdersDataSource: () => mocks.source,
}));

import {
  fetchVendorOrderFromApi,
  fetchVendorOrdersFromApi,
  recoverOrderCancellation,
  updateVendorOrderStatusFromApi,
} from "@/features/orders/application/orders.api";

import { setSection } from "@/features/vendor/application/section-scope";

const filter = {
  status: "pending" as const,
  query: "abc",
  datePreset: "custom" as const,
  dateFrom: "2026-11-01",
  dateTo: "2026-11-05",
  pageSize: 20,
};

describe("fetchVendorOrdersFromApi", () => {
  beforeEach(() => {
    mocks.vendorApiGet.mockReset();
    mocks.callable.mockReset();
    mocks.httpsCallable.mockReset();
  });

  it("keeps the default bff path and its query string", async () => {
    mocks.source = "bff";
    mocks.vendorApiGet.mockResolvedValue({ items: [], nextCursor: null, total: 0 });

    await fetchVendorOrdersFromApi(filter);

    expect(mocks.callable).not.toHaveBeenCalled();
    expect(mocks.vendorApiGet).toHaveBeenCalledWith(
      "/api/vendor/orders?status=pending&q=abc&datePreset=custom&dateFrom=2026-11-01&dateTo=2026-11-05&pageSize=20",
    );
  });

  it("forwards date params to the callable and normalizes items", async () => {
    mocks.source = "callable";
    const placedAtMs = Date.UTC(2026, 10, 2, 10, 0, 0);
    mocks.callable.mockResolvedValue({
      data: {
        items: [
          {
            vendorOrderId: "vo-1",
            vendorId: "vendor-1",
            status: "pending",
            placedAt: { _seconds: 0, _nanoseconds: 0 },
            placedAtMs,
            updatedAtMs: placedAtMs,
          },
        ],
        nextCursor: null,
        total: 1,
        dateRange: { fromMs: 1, toMs: null },
      },
    });

    const page = await fetchVendorOrdersFromApi(filter);

    expect(mocks.httpsCallable).toHaveBeenCalledWith({}, "vendor_orders-listVendorOrders");
    expect(mocks.callable).toHaveBeenCalledWith({
      status: "pending",
      pageSize: 20,
      cursor: undefined,
      datePreset: "custom",
      dateFrom: "2026-11-01",
      dateTo: "2026-11-05",
    });
    expect(mocks.vendorApiGet).not.toHaveBeenCalled();
    expect(page.total).toBe(1);
    expect(page.items[0].placedAt.getTime()).toBe(placedAtMs);
    expect(page.items[0].statusHistory).toEqual([]);
    expect(page.items[0].cancelledByRole).toBeNull();
  });
});

describe("order cancellations", () => {
  const pending = { vendorOrderId: "vo-1", status: "pending", statusHistory: [] };
  const cancelled = {
    ...pending,
    status: "cancelled",
    cancelledByRole: "buyer",
    statusHistory: [{ status: "cancelled", byRole: "buyer", atMs: 1000 }],
  };
  const refusal = { details: { reason: "cancelled_by_buyer" } };

  beforeEach(() => {
    mocks.source = "callable";
    mocks.callable.mockReset();
    mocks.httpsCallable.mockReset();
  });

  it("reads the customer role and defaults missing roles to null on the server route", async () => {
    mocks.source = "bff";
    mocks.vendorApiGet.mockResolvedValueOnce({ order: pending }).mockResolvedValueOnce({
      order: { ...cancelled, statusHistory: [{ byRole: "buyer", at: new Date(1000).toISOString() }] },
    });
    expect((await fetchVendorOrderFromApi("vo-1")).cancelledByRole).toBeNull();
    expect(await fetchVendorOrderFromApi("vo-1")).toMatchObject({
      cancelledByRole: "buyer",
      statusHistory: [{ byRole: "buyer", at: new Date(1000) }],
    });
  });

  it("reloads the cancelled order and history after a callable refusal", async () => {
    mocks.callable
      .mockResolvedValueOnce({ data: { order: pending } })
      .mockRejectedValueOnce(refusal)
      .mockResolvedValueOnce({ data: { order: cancelled } });
    const order = await fetchVendorOrderFromApi("vo-1");
    const result = await updateVendorOrderStatusFromApi("vo-1", "confirmed")
      .catch((error: unknown) => recoverOrderCancellation(error, order));
    expect(mocks.httpsCallable).toHaveBeenLastCalledWith({}, "vendor_orders-getVendorOrder");
    expect(mocks.callable).toHaveBeenLastCalledWith({ vendorOrderId: "vo-1" });
    expect(result).toMatchObject({
      status: "cancelled",
      cancelledByRole: "buyer",
      statusHistory: [{ byRole: "buyer", at: new Date(1000) }],
    });
  });

  it("reloads a non-customer cancellation and stays final if the reload fails", async () => {
    const error = { details: { reason: "order_cancelled" } };
    const finalOrder = { ...pending, status: "cancelled", cancelledByRole: "vendor" };
    mocks.callable
      .mockResolvedValueOnce({ data: { order: pending } })
      .mockResolvedValueOnce({ data: { order: finalOrder } })
      .mockRejectedValueOnce(new Error());
    const order = await fetchVendorOrderFromApi("vo-1");
    expect(await recoverOrderCancellation(error, order)).toMatchObject(finalOrder);
    expect(await recoverOrderCancellation(error, order)).toMatchObject({
      status: "cancelled",
      cancelledByRole: null,
    });
    expect(mocks.callable).toHaveBeenCalledTimes(3);
  });

  it("keeps a refused order final if the refresh fails and ignores other errors", async () => {
    mocks.callable.mockResolvedValueOnce({ data: { order: pending } }).mockRejectedValueOnce(new Error());
    const order = await fetchVendorOrderFromApi("vo-1");
    expect(await recoverOrderCancellation({ details: { reason: "held" } }, order)).toBeNull();
    expect(await recoverOrderCancellation(refusal, order)).toMatchObject({
      status: "cancelled",
      cancelledByRole: "buyer",
    });
    expect(mocks.callable).toHaveBeenCalledTimes(2);
  });
});

describe("orders of a vendor with several services", () => {
  beforeEach(() => {
    mocks.source = "bff";
    mocks.vendorApiGet.mockReset();
    mocks.callable.mockReset();
    setSection("store", 3, "owner");
  });
  afterEach(() => setSection());

  const order = (id: string, orderNumber: string) => ({
    vendorOrderId: id,
    orderId: orderNumber,
    vendorId: "owner",
    status: "pending",
    lineItems: [],
    statusHistory: [],
    createdAt: "2026-11-01T00:00:00.000Z",
  });

  it("reads the shared list and never the store-only route", async () => {
    mocks.callable.mockResolvedValue({ data: { items: [], nextCursor: null, total: 0 } });
    await fetchVendorOrdersFromApi({ ...filter, query: undefined });
    expect(mocks.vendorApiGet).not.toHaveBeenCalled();
    expect(mocks.callable).toHaveBeenCalledTimes(1);
  });

  it("searches every page of the shared list", async () => {
    mocks.callable
      .mockResolvedValueOnce({
        data: { items: [order("vo1", "zzz111")], nextCursor: "vo1", total: 2 },
      })
      .mockResolvedValueOnce({
        data: { items: [order("vo2", "abc222")], nextCursor: null, total: 2 },
      });
    const page = await fetchVendorOrdersFromApi(filter);
    expect(page.items.map((item) => item.vendorOrderId)).toEqual(["vo2"]);
    expect(page).toMatchObject({ nextCursor: null, total: 1 });
    expect(mocks.callable.mock.calls[1][0]).toMatchObject({ cursor: "vo1" });
  });
});
