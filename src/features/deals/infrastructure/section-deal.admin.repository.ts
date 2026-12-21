import "server-only";
import { getAdminFirestore } from "@/lib/firebase-admin";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import { DEAL_TYPES } from "../domain/types";
import { z } from "zod";

const terms = z.object({
  type: z.enum(DEAL_TYPES),
  percentage: z.number().min(0).max(100).nullish(),
  fixedFeePerOrderPiastres: z.int().nonnegative().nullish(),
});

export async function readSectionDeal(uid: string, type: VendorType, primary: VendorType) {
  const db = getAdminFirestore();
  const parent = db.collection("vendorDeals").doc(uid);
  const ref = parent.collection("types").doc(type);
  const [root, current, history, branches, config] = await Promise.all([
    parent.get(),
    ref.get(),
    ref.collection("history").get(),
    db.collection("vendors").doc(uid).collection("branches").where("serviceType", "==", type).get(),
    db.doc("commissionConfig/main").get(),
  ]);
  const changes = history.docs.map((doc) => doc.data());
  const versions = [current.data(), ...changes.map((change) => change.next)]
    .filter(
      (row) =>
        row?.serviceType === type &&
        row.vendorId === uid &&
        Number.isSafeInteger(row.effectiveFrom?.toMillis?.()),
    )
    .sort((a, b) => b.effectiveFrom.toMillis() - a.effectiveFrom.toMillis() || b.revision - a.revision);
  const now = Date.now();
  const original =
    changes.find((change) => change.previous && !change.previous.serviceType)?.previous ?? root.data();
  const active =
    versions.find((row) => row.effectiveFrom.toMillis() <= now) ??
    (primary === type &&
    original &&
    !original.serviceType &&
    (original.effectiveFrom?.toMillis?.() ?? 0) <= now
      ? original
      : null);
  const latest = versions[0] ?? active;
  const defaultPercent = z
    .number()
    .min(0)
    .max(100)
    .catch(10)
    .parse(config.data()?.defaultCommissionPercent);
  const base = active
    ? { ...terms.parse(active), source: "vendor" }
    : { type: "percentage", percentage: defaultPercent, source: "default" };
  return {
    typed: true,
    vendorType: type,
    feeModel: "items_only",
    defaultPercent,
    noDeal: type === "doctor" && !active,
    vendorDeal: latest ? terms.parse(latest) : null,
    effectiveFromMs: latest?.effectiveFrom?.toMillis?.() ?? null,
    dealActive: latest === active,
    current: { ...base, feeBase: "items" },
    applyToAllBranches: active?.applyToAllBranches !== false,
    branches: branches.docs.map((doc) => {
      const override = active?.applyToAllBranches === false && active.branchOverrides?.[doc.id];
      return {
        branchId: doc.id,
        name: doc.data().name,
        status: doc.data().status,
        deal: override ? { ...terms.parse(override), source: "branch" } : base,
      };
    }),
  };
}
