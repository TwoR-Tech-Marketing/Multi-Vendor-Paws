import { vendorApiGet } from "@/lib/auth-client";
import { sectionUrl } from "@/features/vendor/application/section-scope";
import { signupOptionsSchema } from "@/features/auth/domain/signup-options";

export async function loadCategories() {
  return signupOptionsSchema.shape.categories.parse(await vendorApiGet(sectionUrl("categories")));
}
