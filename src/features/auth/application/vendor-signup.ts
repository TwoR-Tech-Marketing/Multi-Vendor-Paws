import { listSignupGovernorates } from "../infrastructure/vendor-signup.service";
import type { GovernorateOption } from "@/features/coverage/domain/types";

export { submitVendorSignupRequest, uploadSignupLogo } from "../infrastructure/vendor-signup.service";

export async function loadSignupGovernorates(): Promise<GovernorateOption[]> {
  try {
    return await listSignupGovernorates();
  } catch {
    // An unavailable list leaves map delivery available and offers a retry.
    return [];
  }
}
