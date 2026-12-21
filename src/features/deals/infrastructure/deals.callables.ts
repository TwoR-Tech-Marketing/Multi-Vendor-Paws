import {currentSection,sectionUrl} from "@/features/vendor/application/section-scope";
import {vendorApiGet} from "@/lib/auth-client";
import { invokeCallable } from "@/lib/callable";

/** Callable of the `vendor_deals` export group (vendor side, read only). */
export const DEAL_CALLABLE = "vendor_deals-getMyVendorDeal";

/** Calls the deal callable and returns its raw data. Errors propagate. */
export async function invokeGetMyVendorDeal(): Promise<unknown> {
  if (currentSection()) return vendorApiGet(sectionUrl("deal"));
  return invokeCallable(DEAL_CALLABLE, {});
}
