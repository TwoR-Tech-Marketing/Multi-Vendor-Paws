import { z } from "zod";
import { typeSessionSchema } from "./type-session";
import {
  isKnownVendorType,
  normalizeVendorType,
  VENDOR_TYPES,
  type VendorType,
} from "./vendor-type-config";

const offerSchema = z
  .object({
    available: z.boolean(),
    reason: z.enum(["verify_email", "pending_application"]).nullable(),
  })
  .refine((offer) => offer.available === (offer.reason === null));

/**
 * What a single-type vendor may do about a second service. It only feeds the
 * "Add a service" card and never decides which screens the portal shows.
 */
export type AddServiceOffer = z.infer<typeof offerSchema> & z.infer<typeof typeSessionSchema>;

/** Reads the optional block strictly. Anything missing or unexpected means no card. */
export function readAddService(
  value: unknown,
  kind: string,
  vendorType: unknown,
): AddServiceOffer | undefined {
  if (kind !== "active") return undefined;
  const offer = offerSchema.safeParse(value);
  const summary = typeSessionSchema.safeParse(value);
  if (!offer.success || !summary.success) return undefined;
  const { accountStatus, primaryType, typeStatus } = summary.data;
  if (
    accountStatus !== "active" ||
    primaryType !== normalizeVendorType(vendorType) ||
    typeStatus[primaryType]?.status !== "approved"
  )
    return undefined;
  return { ...summary.data, ...offer.data };
}

/** The service that waits for a decision, if any. */
export function pendingService(offer: AddServiceOffer): VendorType | undefined {
  return VENDOR_TYPES.find((type) => offer.typeStatus[type]?.status === "pending");
}

/** Services that need a branch, so its setup can start before approval. */
const BRANCH_FIRST: readonly VendorType[] = ["clinic", "groomer", "walker"];

/** True when the vendor can prepare branches for this service before approval. */
export function canSetUpService(offer: AddServiceOffer | undefined, type: unknown): type is VendorType {
  if (!offer || !isKnownVendorType(type) || type === offer.primaryType) return false;
  const row = offer.typeStatus[type];
  return (
    BRANCH_FIRST.includes(type) &&
    row?.status === "pending" &&
    row.effective === "pending" &&
    row.actions.includes("onboarding")
  );
}
