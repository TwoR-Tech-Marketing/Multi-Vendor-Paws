import type { AppLocale } from "@/shared/preferences/domain/types";
import { sendVendorPasswordResetEmail } from "../infrastructure/password-reset";

export function requestPasswordReset(email: string, locale: AppLocale): Promise<void> {
  return sendVendorPasswordResetEmail(email.trim(), locale);
}
