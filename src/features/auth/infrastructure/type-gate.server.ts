import "server-only";
import { getAdminFirestore } from "@/lib/firebase-admin";

export function portalTypesEnabled(): boolean {
  return process.env.MULTI_TYPE_VENDORS_ENABLED === "true";
}

export async function intakeEnabled(linked = false): Promise<boolean> {
  if (!portalTypesEnabled()) return false;
  try {
    const config = await getAdminFirestore().doc("multiTypeConfig/main").get();
    return config.data()?.enabled === true && (!linked || config.data()?.rootPrivacyGateProven === true);
  } catch {
    return false;
  }
}

export async function verifyMembership(
  uid: string,
  session: import("@/features/vendor/domain/type-session").TypeSession,
) {
  const db = getAdminFirestore();
  const [vendor, owner, pointer] = await db.getAll(
    db.doc("vendors/" + uid),
    db.doc("users/" + uid),
    db.doc("vendorTypeApplicants/" + uid),
  );
  const v = vendor.data();
  const user = owner.data();
  if (user?.is_banned || user?.isBanned || user?.accountStatus === "banned") return false;
  if (v) {
    return (
      v.multiTypeEnabled === true &&
      v.typeSchemaVersion === 1 &&
      v.typeRevision === session.typeRevision &&
      v.primaryType === session.primaryType &&
      v.ownerUid === uid &&
      !v.isBanned &&
      user?.vendorId === uid &&
      user.role === "vendor" &&
      (session.accountStatus === "suspended" ||
        (session.accountStatus === "active" &&
          v.status === "active" &&
          !v.isSuspended &&
          !user.isSuspended &&
          (!user.accountStatus || user.accountStatus === "active")))
    );
  }
  if (user?.vendorId || user?.isSuspended || user?.accountStatus === "suspended") return false;
  const id = pointer.data()?.requestId;
  if (!id || !["pending", "rejected"].includes(session.accountStatus)) return false;
  const request = (await db.collection("vendor_signup_requests").doc(id).get()).data();
  return (
    request?.authUid === uid &&
    request.schemaVersion === 2 &&
    request.typeRevision === session.typeRevision &&
    request.primaryType === session.primaryType
  );
}
