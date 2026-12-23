import type { VendorSessionDto } from "@/features/auth/domain/session-dto";
import { getProviderConfig } from "@/features/vendor/domain/vendor-type-config";
import { vendorMessageResponse } from "@/lib/api/vendor-message";

export function productWriteGuard(session: VendorSessionDto) {
  const { type } = getProviderConfig(session.profile.vendorType);
  if (type === "walker" || type === "trainer" || type === "other" || type === "hotel") {
    return vendorMessageResponse(session, "products_not_available_for_type", 403);
  }
  return null;
}
