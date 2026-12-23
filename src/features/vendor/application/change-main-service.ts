import { applyForTypes } from "@/features/auth/application/type-application";
import { applicationErrorKey, isServerAnswer } from "@/features/auth/domain/application-errors";
import type { VendorType } from "../domain/vendor-type-config";

export async function changeMainService(type: VendorType, expectedRevision: number, requestId: string) {
  try {
    await applyForTypes({ schemaVersion: 2, action: "main", type, expectedRevision, requestId }, false);
    return "saved";
  } catch (error) {
    if (isServerAnswer(error, "active_account")) return "support";
    if (isServerAnswer(error, "type_not_pending")) return "unavailable";
    if (isServerAnswer(error, "already_main")) return "already";
    if (isServerAnswer(error, "key_conflict")) return "conflict";
    switch (applicationErrorKey(error)) {
      case "changed": return "stale";
      case "restricted": return "restricted";
      case "verifyFirst": return "verify";
      default: return "retry";
    }
  }
}
