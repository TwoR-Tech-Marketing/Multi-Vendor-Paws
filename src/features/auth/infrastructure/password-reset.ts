import { sendPasswordResetEmail } from "firebase/auth";

import { PORTAL_ORIGIN, Routes } from "@/constants/routes";
import { firebaseAuth } from "@/lib/firebase";

export function sendVendorPasswordResetEmail(email: string): Promise<void> {
  return sendPasswordResetEmail(firebaseAuth, email, {
    url: new URL(Routes.auth.login, PORTAL_ORIGIN).href,
    handleCodeInApp: false,
  });
}
