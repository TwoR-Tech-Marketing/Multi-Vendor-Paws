import { DEFAULT_OPTIONS, type SignupOptions } from "../domain/signup-options";
import { listSignupGovernorates, listSignupOptions } from "../infrastructure/vendor-signup.service";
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

export async function loadSignupOptions(): Promise<SignupOptions> {
  try {
    return await listSignupOptions();
  } catch {
    return DEFAULT_OPTIONS;
  }
}

export { reapplyVendorSignupRequest } from "../infrastructure/vendor-reapply.service";
