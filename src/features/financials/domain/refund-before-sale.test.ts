import { describe, expect, it } from "vitest";

import {
  buildRefundEarningEntry,
  proportionHalfUp,
  refundEarningEntryId,
  refundedBeforeSalePiastres,
} from "@/features/financials/domain/refund-before-sale";
import type { SaleEarningEntryDoc } from "@/features/financials/domain/sale-earning-entry";

const SALE: SaleEarningEntryDoc = {
  vendorId: "vendor_a",
  type: "sale",
  amountPiastres: 10000,
  commissionPiastres: 1000,
  netPiastres: 9000,
  vendorOrderId: "vo_1",
  orderId: "order_abcdefgh",
  description: "Order ORDER_AB",
  currency: "EGP",
  createdBy: "u1",
};

describe("refundedBeforeSalePiastres", () => {
  it("is zero when the order was not refunded", () => {
    expect(refundedBeforeSalePiastres(null, 10000)).toBe(0);
    expect(refundedBeforeSalePiastres({}, 10000)).toBe(0);
    expect(
      refundedBeforeSalePiastres({ refundStatus: "not_required", refundAmountPiastres: 0 }, 10000),
    ).toBe(0);
  });

  it("returns a partial or full refund, clamped to the sale", () => {
    const refunded = (amount: unknown) =>
      refundedBeforeSalePiastres({ refundStatus: "refunded", refundAmountPiastres: amount }, 10000);
    expect(refunded(2500)).toBe(2500);
    expect(refunded(10000)).toBe(10000);
    expect(refunded(15000)).toBe(10000);
  });

  it("treats a missing or invalid amount as a full refund", () => {
    for (const bad of [undefined, null, "2500", 25.5, -1]) {
      expect(
        refundedBeforeSalePiastres({ refundStatus: "refunded", refundAmountPiastres: bad }, 10000),
      ).toBe(10000);
    }
  });
});

describe("buildRefundEarningEntry", () => {
  it("mirrors a refund made after the credit", () => {
    expect(refundEarningEntryId("vo_1")).toBe("refund_vo_1");
    expect(buildRefundEarningEntry(SALE, 2500, "u1", "Partial")).toEqual({
      vendorId: "vendor_a",
      type: "refund",
      vendorOrderId: "vo_1",
      orderId: "order_abcdefgh",
      amountPiastres: -2500,
      netPiastres: -2250,
      commissionPiastres: -250,
      platformFeePiastres: -250,
      description: "Refund Order ORDER_AB",
      currency: "EGP",
      createdBy: "u1",
      refundNote: "Partial",
    });
  });

  it("uses the deal fee fields when present and keeps the test flag", () => {
    const entry = buildRefundEarningEntry(
      { ...SALE, vendorNetPiastres: 8000, platformFeePiastres: 2000, isTest: true },
      5000,
      "",
      null,
    );
    expect(entry).toMatchObject({
      netPiastres: -4000,
      platformFeePiastres: -1000,
      createdBy: "system",
      refundNote: null,
      isTest: true,
    });
  });

  it("rounds half up with integers", () => {
    expect(proportionHalfUp(9000, 3333, 10000)).toBe(3000);
    expect(proportionHalfUp(1, 1, 2)).toBe(1);
    expect(proportionHalfUp(9000, 10000, 10000)).toBe(9000);
    expect(proportionHalfUp(9000, 1, 0)).toBe(0);
  });
});
