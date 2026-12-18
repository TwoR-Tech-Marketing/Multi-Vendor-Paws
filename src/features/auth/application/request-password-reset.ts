import { sendVendorPasswordResetEmail } from "../infrastructure/password-reset";

export function requestPasswordReset(email: string): Promise<void> {
  return sendVendorPasswordResetEmail(email.trim());
}
