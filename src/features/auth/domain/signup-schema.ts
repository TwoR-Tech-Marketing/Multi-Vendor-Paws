import { categorySchema } from "./signup-options";
import { z } from "zod";

import { providerProfileSchema } from "@/features/vendor/domain/provider-profile-schema";
import {
  PROVIDER_FIELD_LIMITS,
  VENDOR_TYPES,
  type VendorType,
} from "@/features/vendor/domain/vendor-type-config";

export const contactPhoneSchema = z.string()
  .transform(value => value.replace(/[\s-]/g, "").replace(/^01/, "+201"))
  .pipe(z.string().regex(/^\+201[0125]\d{8}$/, "signup_missing_phone"));

/**
 * Store and provider step of the vendor signup. Issue messages are keys
 * of `vendorTypes.errors`. Mirrors the server checks in
 * vendor_signup-submitVendorSignupRequest, which stays the real validation.
 */
function businessSchema<T extends VendorType>(type: T) {
  const description = z.string().trim().min(1, "descriptionRequired");
  return z.object({
    vendorType: z.literal(type),
    storeName: z.string().trim().min(1, "nameRequired"),
    storeDescription:
      type === "doctor"
        ? description.max(PROVIDER_FIELD_LIMITS.doctorDescriptionMax, "descriptionTooLong")
        : description,
    providerProfile:
      type === "doctor"
        ? z.preprocess((value) => value ?? {}, providerProfileSchema(type, "signup"))
        : providerProfileSchema(type, "signup").optional(),
  });
}

export const signupBusinessSchema = z.discriminatedUnion(
  "vendorType",
  [
    businessSchema("other").extend(categorySchema.shape),
    ...VENDOR_TYPES.filter(type => type !== "other").map(type => businessSchema(type)),
  ],
);

export type SignupBusinessInput = z.input<typeof signupBusinessSchema>;
export type SignupBusinessData = z.output<typeof signupBusinessSchema>;

/** First issue as a `vendorTypes.errors` key, or null when valid. */
export function firstSignupBusinessError(input: unknown): string | null {
  const result = signupBusinessSchema.safeParse(input);
  return result.success ? null : (result.error.issues[0]?.message ?? "generic");
}
