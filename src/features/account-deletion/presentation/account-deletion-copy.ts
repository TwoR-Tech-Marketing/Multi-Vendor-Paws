import type { AccountDeletionError } from "@/features/account-deletion/domain/errors";
import type { AccountDeletionRequestView } from "@/features/account-deletion/domain/types";
import { formatCairoDate } from "@/features/financials/domain/statement-dates";
import { formatEgp } from "@/features/products/domain/currency";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

/** Localized message for a mapped callable error, with the blocking count filled in. */
export function accountDeletionErrorMessage(error: AccountDeletionError, strings: AppStrings): string {
  const t = strings.accountDeletion.errors;
  const counted = (one: string, many: string) =>
    error.count === 1 ? one : many.replace("{count}", String(error.count ?? ""));
  switch (error.key) {
    case "openOrders":
      return error.count === null ? t.openOrders.replace("{count} ", "") : counted(t.openOrdersOne, t.openOrders);
    case "openAppointments":
      return error.count === null
        ? t.openAppointments.replace("{count} ", "")
        : counted(t.openAppointmentsOne, t.openAppointments);
    case "openConsultations":
      return error.count === null
        ? t.openConsultations.replace("{count} ", "")
        : counted(t.openConsultationsOne, t.openConsultations);
    default:
      return t[error.key];
  }
}

/** Body text of the status card for the request's status. */
export function accountDeletionStatusBody(
  request: AccountDeletionRequestView,
  strings: AppStrings,
  locale: AppLocale,
): string {
  const body = strings.accountDeletion.statusBody[request.status];
  if (request.status !== "deferred") return body;
  return body.replace("{amount}", formatEgp(request.balancePiastres ?? 0, locale));
}

export function accountDeletionRequestedOn(
  request: AccountDeletionRequestView,
  strings: AppStrings,
  locale: AppLocale,
): string | null {
  if (request.createdAtMs === null) return null;
  return strings.accountDeletion.requestedOn.replace("{date}", formatCairoDate(request.createdAtMs, locale));
}
