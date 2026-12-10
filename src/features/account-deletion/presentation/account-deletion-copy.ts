import type { AccountDeletionError } from "@/features/account-deletion/domain/errors";
import type { AccountDeletionRequestView } from "@/features/account-deletion/domain/types";
import { formatCairoDate } from "@/features/financials/domain/statement-dates";
import { formatEgp } from "@/features/products/domain/currency";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

type CountedKey = "openOrders" | "openAppointments" | "openConsultations";

const COUNTED_KEYS: Record<CountedKey, true> = {
  openOrders: true,
  openAppointments: true,
  openConsultations: true,
};

function isCountedKey(key: string): key is CountedKey {
  return key in COUNTED_KEYS;
}

/**
 * Localized message for a mapped callable error, with the blocking count
 * filled in. Picks the singular, dual, few (3 to 10) or general form so the
 * Arabic wording is grammatical; English shares one plural text.
 */
export function accountDeletionErrorMessage(error: AccountDeletionError, strings: AppStrings): string {
  const t = strings.accountDeletion.errors;
  if (!isCountedKey(error.key)) return t[error.key as Exclude<typeof error.key, CountedKey>];
  const key = error.key;
  const count = error.count;
  if (count === null) return t[`${key}Few`].replace("{count} ", "");
  let text: string = t[key];
  if (count === 1) text = t[`${key}One`];
  else if (count === 2) text = t[`${key}Two`];
  else if (count >= 3 && count <= 10) text = t[`${key}Few`];
  return text.replace("{count}", String(count));
}

/** Body text of the status card for the request's status. */
export function accountDeletionStatusBody(
  request: AccountDeletionRequestView,
  strings: AppStrings,
  locale: AppLocale,
): string {
  const t = strings.accountDeletion;
  if (request.status !== "deferred") return t.statusBody[request.status];
  const balance = request.balancePiastres ?? 0;
  const body = balance < 0 ? t.deferredOwedBody : t.statusBody.deferred;
  return body.replace("{amount}", formatEgp(Math.abs(balance), locale));
}

export function accountDeletionRequestedOn(
  request: AccountDeletionRequestView,
  strings: AppStrings,
  locale: AppLocale,
): string | null {
  if (request.createdAtMs === null) return null;
  return strings.accountDeletion.requestedOn.replace("{date}", formatCairoDate(request.createdAtMs, locale));
}
