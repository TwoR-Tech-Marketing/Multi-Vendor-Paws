import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { VendorOrder } from "@/features/orders/domain/types";
import { OrderDetailMeta } from "@/features/orders/presentation/OrderDetailSection";
import { OrderStatusUpdate } from "./OrderStatusUpdate";
import { OrderDetailSkeleton } from "@/features/orders/presentation/OrderDetailSkeleton";
import { OrdersListPanel } from "@/features/orders/presentation/OrdersListPanel";
import { getStrings } from "@/shared/i18n/get-strings";

vi.mock("@/features/orders/application/orders.api", () => ({
  fetchVendorOrderFromApi: vi.fn(),
  recoverOrderCancellation: vi.fn(),
  updateVendorOrderStatusFromApi: vi.fn(),
}));

vi.mock("@/components/ui/select/PortalSelect", () => ({
  PortalSelect: ({ options }: { options: { label: string }[] }) => (
    <span>{options.map(({ label }) => label).join("|")}</span>
  ),
}));

const en = getStrings("en");
const ar = getStrings("ar");
const esc = (text: string) => text.replace(/'/g, "&#x27;");
const noop = () => {};

function order(overrides: Partial<VendorOrder> = {}): VendorOrder {
  return {
    vendorOrderId: "vo1",
    orderId: "TP-1048",
    vendorId: "v1",
    buyerUid: "b1",
    buyerDisplayName: "Omar Hassan",
    buyerPhone: null,
    status: "pending",
    cancelledByRole: null,
    holdState: null,
    heldReason: null,
    statusHistory: [],
    lineItems: [],
    itemCount: 3,
    subtotalPiastres: 0,
    deliveryFeePiastres: 0,
    discountPiastres: 0,
    totalPiastres: 45900,
    commissionRatePercent: 10,
    commissionPiastres: 0,
    netPiastres: 0,
    currency: "EGP",
    placedAt: new Date("2026-11-13T08:30:00Z"),
    updatedAt: new Date("2026-11-13T08:30:00Z"),
    vendorStoreName: null,
    store: null,
    fulfillmentOwner: "vendor",
    adminEditable: false,
    deliveryAddress: null,
    paymentMethod: null,
    paymentStatus: null,
    ...overrides,
  };
}

function render(props: Partial<Parameters<typeof OrdersListPanel>[0]> = {}) {
  return renderToStaticMarkup(
    <OrdersListPanel
      orders={[]}
      error={null}
      isFiltered={false}
      strings={en}
      locale="en"
      onRetry={noop}
      onClearFilters={noop}
      {...props}
    />,
  );
}

const ERROR = { kind: "error" as const, title: en.orders.loadError };

describe("OrdersListPanel", () => {
  it("shows the empty state with the new copy", () => {
    const html = render();
    expect(html).toContain(en.orders.emptyTitle);
    expect(html).toContain(en.orders.emptyDescription);
  });

  it("offers clear filters on a filtered empty list", () => {
    const html = render({ isFiltered: true });
    expect(html).toContain(en.orders.emptyFilteredTitle);
    expect(html).toContain(`>${en.orders.clearFilters}</button>`);
  });

  it("shows the error state with retry instead of the empty state", () => {
    const html = render({ error: ERROR });
    expect(html).toContain('role="alert"');
    expect(html).toContain(esc(en.orders.loadError));
    expect(html).toContain(`>${en.common.retry}</button>`);
    expect(html).not.toContain(en.orders.emptyTitle);
  });

  it("keeps loaded rows and shows a compact error above them", () => {
    const html = render({ error: ERROR, orders: [order()] });
    expect(html).toContain('role="alert"');
    expect(html).toContain("<table");
  });

  it("shows the offline copy for a lost connection", () => {
    const html = render({
      error: { kind: "offline", title: en.states.offlineTitle, description: en.states.offlineDescription },
    });
    expect(html).toContain('data-kind="offline"');
    expect(html).toContain(en.states.offlineTitle);
  });

  it("end aligns money, isolates the order id and falls back to a guest name", () => {
    const html = render({ orders: [order({ buyerDisplayName: null })] });
    expect(html).toContain("<bdi>#TP-1048</bdi>");
    expect(html).toContain("459.00 EGP");
    expect(html).toContain(en.orders.guestCustomer);
  });

  it("formats Arabic rows with the unit after isolated figures and a held badge", () => {
    const html = renderToStaticMarkup(
      <OrdersListPanel
        orders={[order({ holdState: "held", totalPiastres: 99999999999 })]}
        error={null}
        isFiltered={false}
        strings={ar}
        locale="ar"
        onRetry={noop}
        onClearFilters={noop}
      />,
    );
    expect(html).toContain("⁦999,999,999.99⁩ ج.م");
    expect(html).toContain(`>${ar.orders.heldLabel}</span>`);
    expect(html).toContain('data-tone="hold"');
  });
});

describe.each(["en", "ar"] as const)("OrderDetailMeta (%s)", (locale) => {
  const strings = getStrings(locale);
  const phone = "+201000000000";
  const address = locale === "ar" ? "١٢ شارع النيل، القاهرة" : "12 Nile Street, Cairo";

  function renderMeta(fields: Partial<VendorOrder>) {
    return renderToStaticMarkup(
      <OrderDetailMeta order={order(fields)} strings={strings} placedAt="2026-11-13" />,
    );
  }

  it("shows the customer, a left-to-right phone link and the delivery address", () => {
    const html = renderMeta({ buyerPhone: phone, deliveryAddress: address });
    expect(html).toContain("Omar Hassan");
    expect(html).not.toContain(strings.orders.guestCustomer);
    expect(html).toContain(strings.appointments.detail.phone);
    expect(html).toContain(`href="tel:${phone}"`);
    expect(html).toMatch(/<a [^>]*dir="ltr"[^>]*>/);
    expect(html).toContain(`>${phone}</a>`);
    expect(html).toContain(strings.orders.deliveryAddress);
    expect(html).toContain(address);
  });

  it("omits both contact fields when null", () => {
    const html = renderMeta({ buyerPhone: null, deliveryAddress: null });
    expect(html).not.toContain(strings.appointments.detail.phone);
    expect(html).not.toContain("tel:");
    expect(html).not.toContain(strings.orders.deliveryAddress);
  });

  it("hides blank fields independently and keeps contact details for guests", () => {
    const guest = renderMeta({ buyerDisplayName: null, buyerPhone: phone, deliveryAddress: " " });
    expect(guest).toContain(strings.orders.guestCustomer);
    expect(guest).toContain(`href="tel:${phone}"`);
    expect(guest).not.toContain(strings.orders.deliveryAddress);

    const addressOnly = renderMeta({ buyerPhone: "", deliveryAddress: address });
    expect(addressOnly).not.toContain(strings.appointments.detail.phone);
    expect(addressOnly).toContain(address);
  });
});

describe("OrderDetailSkeleton", () => {
  it("is a busy status region built from shimmer primitives", () => {
    const html = renderToStaticMarkup(<OrderDetailSkeleton />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toMatch(/shimmer/);
  });
});

describe("OrderStatusUpdate", () => {
  function renderUpdate(current: VendorOrder, strings = en) {
    return renderToStaticMarkup(
      <OrderStatusUpdate
        order={current}
        isHeld={false}
        strings={strings}
        nextStatus="cancelled"
        note=""
        disabled={false}
        onStatusChange={noop}
        onNoteChange={noop}
        onSubmit={noop}
      />,
    );
  }

  it("offers only delivery and cancellation after delivery", () => {
    expect(renderUpdate(order({ status: "delivered" }))).toContain(
      "<span>Delivered|Cancelled</span>",
    );
  });

  it("offers all statuses after confirmation", () => {
    expect(renderUpdate(order({ status: "confirmed" }))).toContain(
      "<span>Pending|Confirmed|Shipped|Delivered|Cancelled</span>",
    );
  });

  it("keeps cancellation selectable on an open order without a dialog", () => {
    const html = renderUpdate(order());
    expect(html).toContain(en.orders.statusLabels.cancelled);
    expect(html).toContain(en.orders.updateStatus);
    expect(html).not.toContain("dialog");
  });

  it.each([
    ["en", "buyer", "The customer cancelled this order. It can no longer be changed."],
    ["ar", "buyer", "ألغى العميل هذا الطلب. لا يمكن تغييره بعد الآن."],
    ["en", null, "This order is cancelled. It can no longer be changed."],
    ["ar", "admin", "تم إلغاء هذا الطلب. لا يمكن تغييره بعد الآن."],
  ] as const)("replaces the form in %s for role %s", (locale, cancelledByRole, notice) => {
    const strings = getStrings(locale);
    const html = renderUpdate(order({ status: "cancelled", cancelledByRole }), strings);
    expect(html).toContain(notice);
    expect(html).not.toContain(strings.orders.updateStatus);
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain("<button");
  });
});
