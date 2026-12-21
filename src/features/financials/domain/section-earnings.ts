import { z } from "zod";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import type { VendorEarningsSummary } from "./types";

const allocation = z.record(z.string(), z.int().positive());
const subtotal = z.object({ salesPiastres: z.int(), feesPiastres: z.int(), balancePiastres: z.int() });
const statement = z.object({
  currentBalancePiastres: z.int(),
  subtotals: z.record(z.string(), subtotal),
});

export function sectionSummary(raw: unknown, type: VendorType): VendorEarningsSummary {
  const { currentBalancePiastres, subtotals } = statement.parse(raw);
  const row = subtotals[type];
  return {
    vendorId: "",
    currency: "EGP",
    updatedAt: new Date(),
    totalSalesPiastres: row?.salesPiastres ?? 0,
    totalCommissionPiastres: row?.feesPiastres ?? 0,
    netEarningsPiastres: row?.balancePiastres ?? 0,
    pendingPayoutPiastres: currentBalancePiastres,
    unallocatedPiastres: subtotals.unallocated?.balancePiastres ?? 0,
  };
}

export function sectionEntries(raw: unknown, type: VendorType) {
  const data = z
    .object({
      items: z.array(
        z.looseObject({
          type: z.string(),
          serviceType: z.string().nullish(),
          allocations: allocation.nullish(),
          netPiastres: z.int(),
        }),
      ),
      nextCursor: z.string().nullish(),
    })
    .parse(raw);
  const items = data.items.flatMap((row) => {
    if (row.type !== "payout" || !row.allocations) return row.serviceType === type ? [row] : [];
    const total = Object.values(row.allocations).reduce((sum, value) => sum + value, 0);
    if (!Number.isSafeInteger(total) || total !== -row.netPiastres) throw new Error();
    const amount = row.allocations[type];
    return amount ? [{ ...row, amountPiastres: -amount, netPiastres: -amount }] : [];
  });
  return { items, nextCursor: data.nextCursor };
}
