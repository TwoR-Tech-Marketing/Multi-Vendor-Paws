import type { AppStrings } from "@/shared/i18n/types";
import { isNetworkError } from "@/shared/lib/network-error";
import { vendorMessageKey } from "./vendor-messages";

export type ApplicationErrorKey = keyof AppStrings["sections"]["errors"];

/** Server answers to an application, and the friendly text each one gets. */
const APPLICATION_ERRORS: Readonly<Record<string, ApplicationErrorKey>> = {
  verified_owner_required: "verifyFirst",
  active_converted_owner_required: "notAvailable",
  unbound_branch: "notAvailable",
  invalid_application: "notAvailable",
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
  unknown_type: "details",
  invalid_key: "tryAgain",
  key_conflict: "tryAgain",
  invalid_contact: "contact",
  existing_application: "existing",
};

function read(error: unknown, field: "message" | "code"): string {
  const value =
    error && typeof error === "object" ? (error as Record<string, unknown>)[field] : undefined;
  return typeof value === "string" ? value : "";
}

/** True when the server answered with this message. */
export function isServerAnswer(error: unknown, message: string): boolean {
  return read(error, "message") === message;
}

export function applicationErrorKey(error: unknown): ApplicationErrorKey | undefined {
  const message = read(error, "message");
  return Object.hasOwn(APPLICATION_ERRORS, message) ? APPLICATION_ERRORS[message] : undefined;
}

/** Localized text for a failed application. Never the raw server message. */
export function applicationErrorText(error: unknown, strings: AppStrings): string {
  if (isNetworkError(error)) return strings.states.offlineDescription;
  const { errors } = strings.sections;
  const key = applicationErrorKey(error);
  if (key) return errors[key];
  const vendorKey = vendorMessageKey(error);
  const vendorErrors: Record<string, string> = strings.vendorTypes.errors;
  if (vendorKey && vendorErrors[vendorKey]) return vendorErrors[vendorKey];
  return /(^|\/)invalid-argument$/.test(read(error, "code")) ? errors.details : errors.tryAgain;
}

/** Localized text for a failed step of creating or confirming the owner account. */
export function ownerAccountErrorText(error: unknown, strings: AppStrings): string {
  if (isNetworkError(error)) return strings.states.offlineDescription;
  switch (read(error, "code")) {
    case "auth/email-already-in-use":
      return strings.sections.errors.emailInUse;
    case "auth/invalid-email":
      return strings.signup.errors.emailInvalid;
    case "auth/weak-password":
      return strings.signup.errors.passwordShort;
    case "auth/too-many-requests":
      return strings.auth.tooManyAttempts;
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
      return strings.auth.loginFailed;
    default:
      return strings.errors.generic;
  }
}
