import type { DeliveryCoverage } from "@/features/coverage/domain/types";
import type { ProviderProfile } from "@/features/vendor/domain/provider-profile-schema";

export type VendorAccountStatus = "pending" | "rejected" | "active" | "suspended";

export type ContactAddressLocation = {
  lat: number;
  lng: number;
  placeId: string;
  formattedAddress: string;
};

export type VendorSignupPayload = {
  ownerName: string;
  /** Business email — used for Firebase Auth sign-in (not contactEmail). */
  email: string;
  phone: string;
  password: string;
  storeName: string;
  storeDescription: string;
  contactPhone: string;
  /** Store-facing contact email for buyers — not used for vendor login. */
  contactEmail: string;
  contactAddress: string;
  contactAddressLocation?: ContactAddressLocation;
  deliveryCoverage?: DeliveryCoverage;
  logoUrl?: string | null;
  /** Store when omitted. */
  vendorType?: string;
  serviceCategoryId?: string;
  categorySuggestion?: string;
  providerProfile?: ProviderProfile;
};

export type VendorRestrictionType = "ban" | "suspend";

export type VendorProfile = {
  vendorId: string;
  ownerName: string;
  email: string;
  storeName: string;
  status: VendorAccountStatus;
  approvalStatus?: string;
  logoUrl?: string | null;
  isBanned?: boolean;
  restrictionType?: VendorRestrictionType;
  restrictionReason?: string;
  restrictionExpiresAt?: Date | null;
  isPermanentRestriction?: boolean;
  /** hidden | view_only when suspended */
  suspensionMode?: "hidden" | "view_only" | null;
  rejectionReason?: string | null;
  rejectedAt?: Date | null;
  signupRequestId?: string | null;
  /** Normalized; "store" when the vendor and signup docs have none. */
  vendorType: string;
  /** True only for a test account; false when the session omits it. */
  isTest?: boolean;
};

export type VendorSignupRequestStatus = "pending" | "approved" | "rejected";
