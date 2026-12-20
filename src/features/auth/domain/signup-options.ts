import { z } from "zod";
import { BASE_VENDOR_TYPES, VENDOR_TYPES } from "@/features/vendor/domain/vendor-type-config";

export const signupOptionsSchema = z.object({
  signupTypes: z.array(z.string()),
  categories: z.array(z.object({
    id: z.string().min(1),
    nameEn: z.string(),
    nameAr: z.string(),
    order: z.number(),
  })),
});

export type SignupOptions = z.infer<typeof signupOptionsSchema>;
export const DEFAULT_OPTIONS: SignupOptions = { signupTypes: [...BASE_VENDOR_TYPES], categories: [] };

export function visibleSignupTypes(signupTypes: readonly string[] = []) {
  const available = new Set([...BASE_VENDOR_TYPES, ...signupTypes]);
  return VENDOR_TYPES.filter(type => available.has(type));
}

export const SUGGESTION_LIMIT = 120;
export const categorySchema = z.object({
  serviceCategoryId: z.string("signup_missing_category").trim().min(1, "signup_missing_category"),
  categorySuggestion: z.string().trim().max(SUGGESTION_LIMIT, "suggestionTooLong").optional(),
});

