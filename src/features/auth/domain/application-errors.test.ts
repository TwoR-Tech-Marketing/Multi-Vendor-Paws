import { expect, it } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { applicationErrorText } from "./application-errors";

const answers = {
  verified_owner_required: "verifyFirst",
  active_converted_owner_required: "notAvailable",
  multi_type_disabled: "closed",
  root_privacy_gate_required: "closed",
  account_restricted: "restricted",
  stale_revision: "changed",
  duplicate_or_pending: "alreadyApplied",
  category_disabled: "categoryUnavailable",
  unexpected_fields: "details",
  invalid_text: "details",
  invalid_categories: "details",
  missing_profile: "details",
  key_conflict: "tryAgain",
  invalid_contact: "contact",
  existing_application: "existing",
} as const;

it.each(["en", "ar"] as const)("gives every server answer a friendly text (%s)", (locale) => {
  const strings = getStrings(locale);
  for (const [message, key] of Object.entries(answers)) {
    const shown = applicationErrorText({ code: "functions/failed-precondition", message }, strings);
    expect(shown, message).toBe(strings.sections.errors[key]);
    expect(shown).not.toContain("_");
  }
  for (const key of ["vendor_type_not_available", "type_restricted", "signup_missing_phone"] as const) {
    expect(applicationErrorText(new Error(key), strings)).toBe(strings.vendorTypes.errors[key]);
  }
});

it("never shows a raw or unknown message", () => {
  const strings = getStrings("en");
  const { errors } = strings.sections;
  expect(applicationErrorText(new Error("INTERNAL at line 3"), strings)).toBe(errors.tryAgain);
  expect(applicationErrorText(undefined, strings)).toBe(errors.tryAgain);
  expect(applicationErrorText(new Error("toString"), strings)).toBe(errors.tryAgain);
  expect(
    applicationErrorText({ code: "functions/invalid-argument", message: "bad zone" }, strings),
  ).toBe(errors.details);
  expect(applicationErrorText({ code: "functions/unavailable" }, strings)).toBe(
    strings.states.offlineDescription,
  );
});
