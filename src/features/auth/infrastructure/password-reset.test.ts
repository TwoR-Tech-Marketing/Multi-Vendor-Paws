import { sendPasswordResetEmail } from "firebase/auth";
import { expect, it, vi } from "vitest";

import { firebaseAuth } from "@/lib/firebase";
import { requestPasswordReset } from "../application/request-password-reset";

vi.mock("@/lib/firebase", () => ({ firebaseAuth: {} }));
vi.mock("firebase/auth", () => ({ sendPasswordResetEmail: vi.fn() }));

it.each(["en", "ar"] as const)("sends a web password reset in %s that continues to the vendor login", async (locale) => {
  vi.clearAllMocks();
  await requestPasswordReset("  vendor@example.com  ", locale);

  expect(firebaseAuth.languageCode).toBe(locale);

  expect(sendPasswordResetEmail).toHaveBeenCalledExactlyOnceWith(
    firebaseAuth,
    "vendor@example.com",
    { url: "https://vendor.tenderpaws.store/login", handleCodeInApp: false },
  );
});
