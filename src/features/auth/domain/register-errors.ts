import { vendorMessageKey } from "./vendor-messages";
import { contactPhoneSchema, signupBusinessSchema, type SignupBusinessInput } from "./signup-schema";
import type { AppStrings } from "@/shared/i18n/types";

/** Largest signup logo the Storage rules accept (under 5 MB). */
export const SIGNUP_LOGO_MAX_BYTES = 5 * 1024 * 1024;

export type SignupErrorKey = keyof AppStrings["signup"]["errors"];

/**
 * A register page error kept as a key, so the alert follows the active locale.
 * Copy is resolved at render time by `resolveRegisterError`.
 */
export type RegisterError =
  | { source: "signup"; key: SignupErrorKey }
  | { source: "terms" }
  | { source: "vendorType"; key: string }
  | { source: "generic" }
  | { source: "network" };

type AccountStepInput = {
  ownerName: string;
  email: string;
  /** Left out when the form does not ask for it. */
  phone?: string;
  password: string;
  confirmPassword: string;
};

type ContactStepInput = {
  contactPhone: string;
  contactEmail: string;
  contactAddress: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signupError(key: SignupErrorKey): RegisterError {
  return { source: "signup", key };
}

function isBlank(value: string): boolean {
  return value.trim().length === 0;
}

export function accountStepError(input: AccountStepInput): RegisterError | null {
  if ([input.ownerName, input.email, input.phone ?? input.email].some(isBlank)) {
    return signupError("required");
  }
  if (!EMAIL_PATTERN.test(input.email.trim())) return signupError("emailInvalid");
  if (input.password.length < 8) return signupError("passwordShort");
  if (input.password !== input.confirmPassword) return signupError("passwordMismatch");
  return null;
}

export function contactPhoneError(value: string): RegisterError | null {
  if (isBlank(value)) return signupError("phoneRequired");
  if (!contactPhoneSchema.safeParse(value).success) {
    return { source: "vendorType", key: "signup_missing_phone" };
  }
  return null;
}

export function businessFieldErrors(business: SignupBusinessInput, contact: ContactStepInput) {
  const errors: Partial<Record<string, RegisterError>> = {};
  const result = signupBusinessSchema.safeParse(business);
  for (const issue of result.error?.issues ?? []) {
    const field = String(issue.path.at(-1));
    errors[field] ??= { source: "vendorType", key: issue.message };
  }
  if (isBlank(contact.contactAddress)) errors.contactAddress = signupError("addressRequired");
  const phoneError = contactPhoneError(contact.contactPhone);
  if (phoneError) errors.contactPhone = phoneError;
  if (isBlank(contact.contactEmail)) errors.contactEmail = signupError("emailRequired");
  else if (!EMAIL_PATTERN.test(contact.contactEmail.trim())) errors.contactEmail = signupError("emailInvalid");
  return errors;
}

export function logoFileError(file: { size: number; type: string }): RegisterError | null {
  if (!file.type.startsWith("image/") || file.size >= SIGNUP_LOGO_MAX_BYTES) {
    return signupError("logoTooLarge");
  }
  return null;
}

function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) return null;
  const { code } = error as { code: unknown };
  return typeof code === "string" ? code : null;
}

/** Maps a signup upload or callable failure to a localized error, never the raw message. */
export function signupSubmitError(error: unknown): RegisterError {
  const key = vendorMessageKey(error);
  if (key) return { source: "vendorType", key };
  const code = errorCode(error);
  if (code === "functions/already-exists" || code === "already-exists") {
    return signupError("emailInUse");
  }
  if (code === "functions/invalid-argument" || code === "invalid-argument") {
    return signupError("invalid");
  }
  if (code === "auth/network-request-failed" || code === "storage/retry-limit-exceeded") {
    return { source: "network" };
  }
  if (error instanceof TypeError) return { source: "network" };
  return { source: "generic" };
}

export function resolveRegisterError(error: RegisterError, strings: AppStrings): string {
  switch (error.source) {
    case "signup":
      return strings.signup.errors[error.key];
    case "terms":
      return strings.signup.termsRequired;
    case "vendorType": {
      const messages: Record<string, string> = strings.vendorTypes.errors;
      return messages[error.key] ?? strings.errors.generic;
    }
    case "network":
      return strings.errors.networkError;
    default:
      return strings.errors.generic;
  }
}
