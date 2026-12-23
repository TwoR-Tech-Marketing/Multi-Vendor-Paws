import { sendPasswordResetEmail } from "firebase/auth";

import { PORTAL_ORIGIN, Routes } from "@/constants/routes";
import { firebaseAuth } from "@/lib/firebase";
import type { AppLocale } from "@/shared/preferences/domain/types";

export function sendVendorPasswordResetEmail(email: string, locale: AppLocale): Promise<void> {
  // The email and the page behind its link use this language.
  firebaseAuth.languageCode = locale;
  return sendPasswordResetEmail(firebaseAuth, email, {
    url: new URL(Routes.auth.login, PORTAL_ORIGIN).href,
    handleCodeInApp: false,
  });
}
