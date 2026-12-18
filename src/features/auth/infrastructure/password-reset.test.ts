import { sendPasswordResetEmail } from "firebase/auth";
import { expect, it, vi } from "vitest";

import { firebaseAuth } from "@/lib/firebase";
import { requestPasswordReset } from "../application/request-password-reset";

vi.mock("@/lib/firebase", () => ({ firebaseAuth: {} }));
vi.mock("firebase/auth", () => ({ sendPasswordResetEmail: vi.fn() }));

it("sends a web password reset that continues to the vendor login", async () => {
  await requestPasswordReset("  vendor@example.com  ");

  expect(sendPasswordResetEmail).toHaveBeenCalledExactlyOnceWith(
    firebaseAuth,
    "vendor@example.com",
    { url: "https://vendor.tenderpaws.store/login", handleCodeInApp: false },
  );
});
