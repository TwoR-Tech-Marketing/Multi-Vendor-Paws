import { PROVIDER_FIELD_LIMITS, type VendorType } from "@/features/vendor/domain/vendor-type-config";
import type { AppStrings } from "@/shared/i18n/types";
import { contactPhoneSchema } from "./signup-schema";
import type { TypeOptions } from "./type-application";

type IssueInput = {
  form: FormData;
  options: TypeOptions;
  selected: VendorType[];
  /** True when an existing vendor adds one service, so no contact details are asked. */
  adding: boolean;
  /** The address matches a place picked from the search or the map. */
  placed: boolean;
  /** A store has a complete delivery area. */
  covered: boolean;
  coverageMode: "governorates" | "zone";
  address: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One localized message per field that still needs attention, keyed by field name. */
export function applicationIssues(input: IssueInput, strings: AppStrings): Record<string, string> {
  const { form, options, selected, adding } = input;
  const { sections, signup, coverage } = strings;
  const errors = strings.vendorTypes.errors;
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const issues: Record<string, string> = {};

  if (!selected.length) issues.type = adding ? sections.chooseOne : sections.chooseService;
  if (!adding && selected.length > 1 && !form.get("primary")) {
    issues.primary = sections.choosePrimary;
  }
  for (const type of selected) {
    if (!text(type + ".storeName")) issues[type + ".storeName"] = errors.nameRequired;
    if (!text(type + ".storeDescription")) {
      issues[type + ".storeDescription"] = errors.descriptionRequired;
    }
    if (options.requirementsByType[type]?.providerFields.includes("specialty")) {
      const specialty = text(type + ".specialty");
      if (!specialty) issues[type + ".specialty"] = errors.specialtyRequired;
      else if (specialty.length < PROVIDER_FIELD_LIMITS.specialtyMin) {
        issues[type + ".specialty"] = errors.specialtyLength;
      }
    }
  }
  if (selected.includes("other") && !form.has("category")) {
    issues.category = errors.signup_missing_category;
  }
  if (selected.includes("store") && !input.covered) {
    issues.coverage =
      input.coverageMode === "governorates" ? coverage.governoratesRequired : signup.deliveryRequired;
  }
  if (adding) return issues;

  const email = text("contactEmail");
  if (!email) issues.contactEmail = signup.errors.emailRequired;
  else if (!EMAIL.test(email)) issues.contactEmail = signup.errors.emailInvalid;
  if (!text("contactPhone")) issues.contactPhone = signup.errors.phoneRequired;
  else if (!contactPhoneSchema.safeParse(form.get("contactPhone")).success) {
    issues.contactPhone = errors.signup_missing_phone;
  }
  if (!input.address.trim()) issues.contactAddress = signup.errors.addressRequired;
  else if (!input.placed) issues.contactAddress = sections.choosePlace;
  return issues;
}
