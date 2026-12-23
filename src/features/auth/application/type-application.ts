import { createServerSession } from "@/lib/auth-client";
import { signOutVendor } from "@/lib/auth";
import { sendApplication } from "../infrastructure/type-application";
export {
  verifyOwner,
  sendOwnerVerification,
  ownerIsVerified,
  unfinishedOwner,
  readOptions,
  listEvidence,
  uploadEvidence,
} from "../infrastructure/type-application";

export { uploadSignupLogo } from "../infrastructure/vendor-signup.service";

export async function applyForTypes(payload: object, retry: boolean) {
  const token = await sendApplication(payload, retry);
  if (typeof token === "string") {
    try {
      await createServerSession(token);
    } finally {
      await signOutVendor();
    }
  }
}
