import "server-only";

import { Timestamp } from "firebase-admin/firestore";

import { getAdminFirestore } from "@/lib/firebase-admin";

const COMMISSION_CONFIG_DOC = "main";
const DEFAULT_COMMISSION_PERCENT = 10;

type CommissionConfigDoc = {
  itemsOnlyFrom?: Timestamp;
  defaultCommissionPercent?: number;
  vendorOverrides?: Record<string, number>;
};

export async function resolveCommissionRatePercent(vendorId: string): Promise<number> {
  const snap = await getAdminFirestore()
    .collection("commissionConfig")
    .doc(COMMISSION_CONFIG_DOC)
    .get();

  if (!snap.exists) return DEFAULT_COMMISSION_PERCENT;

  const data = snap.data() as CommissionConfigDoc;
  const override = data.vendorOverrides?.[vendorId];
  if (typeof override === "number" && override >= 0 && override <= 100) {
    return override;
  }

  const defaultRate = data.defaultCommissionPercent;
  if (typeof defaultRate === "number" && defaultRate >= 0 && defaultRate <= 100) {
    return defaultRate;
  }

  return DEFAULT_COMMISSION_PERCENT;
}

function validPercent(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= 100;
}

function timeMillis(value: unknown): number | null {
  let ms: number;
  if (typeof value === "number" || typeof value === "string" || value instanceof Date) {
    ms = new Date(value).getTime();
  } else if (value && typeof value === "object" && "toMillis" in value &&
    typeof value.toMillis === "function") {
    ms = value.toMillis();
  } else {
    return null;
  }
  return Number.isFinite(ms) ? ms : null;
}

export async function resolveSettingsCommissionRatePercent(vendorId: string): Promise<number> {
  const db = getAdminFirestore();
  const snap = await db.collection("commissionConfig").doc(COMMISSION_CONFIG_DOC).get();
  const config = snap.data() as CommissionConfigDoc | undefined;
  const fallback = validPercent(config?.defaultCommissionPercent)
    ? config.defaultCommissionPercent
    : DEFAULT_COMMISSION_PERCENT;
  const now = Date.now();
  const from = timeMillis(config?.itemsOnlyFrom);
  if (from === null || from > now) {
    const override = config?.vendorOverrides?.[vendorId];
    return validPercent(override) ? override : fallback;
  }

  const deal = (await db.collection("vendorDeals").doc(vendorId).get()).data();
  if (!deal || (timeMillis(deal.effectiveFrom) ?? 0) > now) return fallback;
  if (deal.type !== "percentage" && deal.type !== "both" && deal.type !== "fixed") {
    return fallback;
  }
  if (deal.type !== "percentage") {
    const fixed = Number(deal.fixedFeePerOrderPiastres || 0);
    if (!Number.isFinite(fixed) || fixed < 0) return fallback;
    if (deal.type === "fixed") return 0;
  }
  const percentage = Number(deal.percentage);
  return validPercent(percentage) ? percentage : fallback;
}

export async function ensureDefaultCommissionConfig(): Promise<void> {
  const ref = getAdminFirestore().collection("commissionConfig").doc(COMMISSION_CONFIG_DOC);
  const snap = await ref.get();
  if (snap.exists) return;

  await ref.set({
    defaultCommissionPercent: DEFAULT_COMMISSION_PERCENT,
    vendorOverrides: {},
    updatedAt: Timestamp.now(),
  });
}

export function computeCommissionPiastres(
  totalPiastres: number,
  commissionRatePercent: number,
): number {
  return Math.round((totalPiastres * commissionRatePercent) / 100);
}
