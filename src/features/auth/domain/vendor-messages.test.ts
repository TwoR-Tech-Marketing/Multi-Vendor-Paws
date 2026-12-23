import { expect, it } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { resolveRegisterError, signupSubmitError } from "./register-errors";

it.each([
  "hotel_missing_location", "hotel_missing_units", "hotel_missing_times",
  "walker_home_visit_only",
  "vendor_type_immutable",
  "signup_request_changed",
  "vendor_type_not_available", "signup_missing_category", "signup_missing_service_area",
  "signup_missing_name", "signup_missing_description", "signup_missing_phone",
  "signup_missing_email", "signup_missing_address", "products_not_available_for_type",
] as const)("localizes %s before generic callable errors", message => {
  const error = signupSubmitError({ code: "functions/invalid-argument", message });
  for (const locale of ["en", "ar"] as const) {
    const strings = getStrings(locale);
    const text = resolveRegisterError(error, strings);
    expect(text).toBe(strings.vendorTypes.errors[message]);
    expect(text).not.toContain(message);
  }
});
