import { z } from "zod";
import {
  getProviderConfig,
  isKnownVendorType,
  VENDOR_TYPES,
  type VendorScreenKey,
  type VendorType,
} from "./vendor-type-config";

const type = z.enum(VENDOR_TYPES);
const status = z.enum(["approved", "pending", "rejected", "suspended"]);
const summary = z.object({
  status,
  effective: z.enum(["approved", "pending", "rejected", "hidden", "view_only", "banned"]),
  missing: z.array(z.string()).optional(),
  ready: z.boolean(),
  reason: z.string().nullable(),
  expiresAt: z.iso.datetime().nullable(),
  actions: z.array(z.enum(["setup", "history", "operate", "onboarding", "reapply"])),
});
export const typeSessionSchema = z
  .object({
    primaryType: type,
    accountStatus: z.enum(["active", "pending", "rejected", "suspended"]),
    typeRevision: z.int().nonnegative(),
    typeStatus: z.partialRecord(type, summary),
    schemaVersion: z.literal(2).optional(),
    typeSchemaVersion: z.literal(1).optional(),
  })
  .refine((s) => !!s.typeStatus[s.primaryType]);

export type TypeSession = z.infer<typeof typeSessionSchema> & { servicingOnly?: boolean };

export function readTypeSession(data: object, kind: string, primary: unknown) {
  if (
    ![
      "typeRevision",
      "typeStatus",
      "primaryType",
      "typeSchemaVersion",
      "schemaVersion",
      "vendorTypes",
    ].some((key) => key in data)
  )
    return undefined;
  const parsed = typeSessionSchema.safeParse(data);
  if (!parsed.success || parsed.data.accountStatus !== kind || primary !== parsed.data.primaryType)
    return null;
  return parsed.data;
}

export function canOpen(s: TypeSession, selected: unknown, screen: VendorScreenKey): boolean {
  if (!isKnownVendorType(selected)) return false;
  const row = s.typeStatus[selected];
  const config = getProviderConfig(selected);
  if (!row || config.screens[screen] !== "visible" || row.effective === "banned") return false;
  if (screen === "dashboard" || screen === "profile") return true;
  if (
    s.servicingOnly &&
    !["stays", "telehealth", "appointments", "earnings", "notifications", "orders", "settings"].includes(
      screen,
    )
  )
    return false;
  if (screen === "settings") return s.accountStatus === "active" && row.status === "approved";
  if (s.accountStatus === "suspended" || row.status === "suspended") {
    if (row.status !== "approved" && row.status !== "suspended") return false;
    return (
      (screen === "stays" || screen === "telehealth") &&
      ["hidden", "view_only"].includes(row.effective) &&
      row.actions.includes("history")
    );
  }
  if (row.status === "pending" && row.effective === "pending") {
    return (
      ["documents", "branches", "availability", "stayUnits", "stayCalendar", "coverage"].includes(screen) &&
      row.actions.includes("onboarding")
    );
  }
  if (s.accountStatus !== "active" || row.status !== "approved" || row.effective !== "approved")
    return false;
  if (
    ["appointments", "stays", "telehealth", "orders", "reviews", "earnings", "notifications"].includes(
      screen,
    )
  ) {
    return row.actions.includes("history");
  }
  if (screen === "coupons") return row.ready && row.actions.includes("operate");
  return row.actions.includes("setup");
}

export function defaultSection(s: TypeSession): VendorType {
  return (
    (s.typeStatus[s.primaryType]?.effective === "approved" ? s.primaryType : undefined) ??
    VENDOR_TYPES.find((t) => s.typeStatus[t]?.effective === "approved") ??
    VENDOR_TYPES.find((t) => canOpen(s, t, "dashboard")) ?? s.primaryType
  );
}
