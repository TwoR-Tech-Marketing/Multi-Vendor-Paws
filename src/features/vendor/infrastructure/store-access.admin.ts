import "server-only";

import type { Transaction } from "firebase-admin/firestore";

import { getAdminFirestore } from "@/lib/firebase-admin";

/** The vendor offers several services and the store is not open right now. */
export class StoreRestrictedError extends Error {
  readonly messageKey = "type_restricted" as const;

  constructor() {
    super("type_restricted");
  }
}

/**
 * Checks, inside the same transaction as the write, that a vendor with several
 * services has an approved and unrestricted store. Single-service vendors keep
 * the checks they already had.
 */
export async function assertStoreOpen(tx: Transaction, vendorId: string): Promise<void> {
  const db = getAdminFirestore();
  const vendor = (await tx.get(db.collection("vendors").doc(vendorId))).data();
  if (
    !vendor ||
    (vendor.multiTypeEnabled !== true &&
      (vendor.typeSchemaVersion == null || vendor.typeSchemaVersion === 1))
  )
    return;

  const owner = (await tx.get(db.collection("users").doc(String(vendor.ownerUid ?? vendorId)))).data();
  const open =
    vendor.typeStatus?.store?.status === "approved" &&
    vendor.status === "active" &&
    !vendor.isBanned &&
    !vendor.isSuspended &&
    !owner?.is_banned &&
    !owner?.isBanned &&
    !owner?.isSuspended &&
    (!owner?.accountStatus || owner.accountStatus === "active");
  if (!open) throw new StoreRestrictedError();
}
