import { formatDealPercent } from "@/features/deals/domain/percent";
import type { BranchDealSource, DealTerms } from "@/features/deals/domain/types";
import { formatEgp } from "@/features/products/domain/currency";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

/** Keep the existing deal cards and use the fee basis for stays throughout. */
export function stayDealStrings(strings: AppStrings): AppStrings {
  const { deals, hotel } = strings;
  return {
    ...strings,
    deals: {
      ...deals,
      branch: { ...deals.branch, ...hotel.fees },
      fixedFee: hotel.fixedFee,
      itemsOnlyNote: hotel.feeNote,
      legacyNote: hotel.feeNote,
    },
  };
}

type SourceKey = keyof AppStrings["deals"]["source"];

const SOURCE_KEYS: Record<BranchDealSource, SourceKey> = {
  branch: "branch",
  apply_all: "applyAll",
  vendor: "vendor",
  default: "default",
  legacy: "legacy",
};

/** Localized label of where a fee comes from. */
export function dealSourceLabel(source: BranchDealSource, strings: AppStrings): string {
  return strings.deals.source[SOURCE_KEYS[source]];
}

/** Localized one line summary of deal terms, for example "10.00 EGP plus 8% per order". */
export function formatDealTermsLine(
  terms: DealTerms,
  strings: AppStrings,
  locale: AppLocale,
): string {
  const copy = strings.deals.branch;
  const amount = formatEgp(terms.fixedFeePerOrderPiastres, locale);
  const percent = formatDealPercent(terms.percentage);
  if (terms.type === "fixed") return copy.fixed.replace("{amount}", amount);
  if (terms.type === "both") return copy.both.replace("{amount}", amount).replace("{percent}", percent);
  return copy.percentage.replace("{percent}", percent);
}

/** Percentage with its sign, Western digits in both languages. */
export function formatPercentValue(percentage: number): string {
  return `${formatDealPercent(percentage)}%`;
}
