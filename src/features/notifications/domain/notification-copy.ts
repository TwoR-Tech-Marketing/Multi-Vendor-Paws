import { notificationProvider } from "@/features/notifications/domain/notification-provider";
import { formatDayLabel, formatTime12, isIsoDate } from "@/features/availability/domain/time";
import { formatEgp } from "@/features/products/domain/currency";
import { isKnownVendorType } from "@/features/vendor/domain/vendor-type-config";
import type { VendorNotification } from "@/features/notifications/domain/types";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

type NotificationTypeCopy = AppStrings["notifications"]["types"];
type TypeKey = keyof NotificationTypeCopy;

const TYPE_TO_KEY: Record<string, TypeKey> = {
  stay_new: "stay_new",
  stay_cancelled: "stay_cancelled",
  stay_arrivals_tomorrow: "stay_arrivals_tomorrow",
  stay_no_show_late: "stay_no_show_late",
  stay_no_show_review: "stay_no_show_review",
  stay_no_show_resolved: "stay_no_show_resolved",
  order_new: "orderNew",
  order_hold: "orderHold",
  order_released: "orderReleased",
  account_approved: "accountApproved",
  account_rejected: "accountRejected",
  document_reviewed: "documentReviewed",
  account_suspended: "accountSuspended",
  account_reactivated: "accountReactivated",
  service_suspended: "serviceSuspended",
  service_reactivated: "serviceReactivated",
  payout_recorded: "payoutRecorded",
  appointment_new: "appointmentNew",
  appointment_cancelled: "appointmentCancelled",
  appointment_rescheduled: "appointmentRescheduled",
  review_new: "reviewNew",
  appointment_no_show_late: "appointmentNoShowLate",
  appointment_no_show_review: "appointmentNoShowReview",
  appointment_no_show_resolved: "appointmentNoShowResolved",
  order_cancelled_by_buyer: "orderCancelledByBuyer",
  order_cancelled_by_admin: "orderCancelledByAdmin",
  appointment_cancelled_by_admin: "appointmentCancelledByAdmin",
  account_deletion_received: "accountDeletionReceived",
  account_deletion_deferred: "accountDeletionDeferred",
  account_deletion_rejected: "accountDeletionRejected",
};

/** Refund notices carry an order number for orders and none for appointments. */
function refundTypeKey(params: VendorNotification["params"]): TypeKey {
  const orderNumber = String(params.orderNumber ?? "").trim();
  return orderNumber ? "refundRecordedOrder"
    : "refundRecordedAppointment";
}

function typeKeyFor(notification: VendorNotification): TypeKey | undefined {
  if (notification.type === "refund_recorded" && notification.link?.target === "stay") return "stayRefund";
  if (notification.type === "refund_recorded") return refundTypeKey(notification.params);
  if (notification.type === "account_deletion_deferred" && notification.params.direction === "owed") {
    return "accountDeletionDeferredOwed";
  }
  // Notices written before the service types existed carry only the service.
  if (notification.params.serviceType && notification.type === "account_suspended") return "serviceSuspended";
  if (notification.params.serviceType && notification.type === "account_reactivated") return "serviceReactivated";
  return TYPE_TO_KEY[notification.type];
}

function fillTemplate(template: string, params: Record<string, string>): string {
  return template
    .replace(/\{(\w+)\}/g, (_, key: string) => params[key] ?? "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function paramsForDisplay(
  notification: VendorNotification,
  strings: AppStrings,
  locale: AppLocale,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(notification.params)) {
    out[key] = String(value);
  }
  const { amount, status, documentNameAr, outcome } = notification.params;
  if (notification.type === "payout_recorded" && typeof amount === "number") {
    out.amount = formatEgp(Math.trunc(amount), locale);
  }
  if (notification.type.startsWith("appointment_")) {
    if (out.date && isIsoDate(out.date)) out.date = formatDayLabel(out.date, locale);
    if (out.time) out.time = formatTime12(out.time, strings.availability);
  }
  if (notification.type.startsWith("stay_")) {
    for (const key of ["checkInDate", "checkOutDate"]) {
      if (out[key] && isIsoDate(out[key])) out[key] = formatDayLabel(out[key], locale);
    }
  }
  if (!out.stayNumber && notification.link?.target === "stay" && notification.link.id) {
    out.stayNumber = "#" + notification.link.id.slice(0, 8).toUpperCase();
  }
  if (notification.type === "appointment_no_show_resolved" || notification.type === "stay_no_show_resolved") {
    const outcomes = strings.notifications.noShowOutcome;
    if (outcome === "confirmed" || outcome === "overturned") out.outcome = outcomes[outcome];
    else delete out.outcome;
  }
  if (notification.type === "document_reviewed") {
    if (status === "approved" || status === "rejected") {
      out.status = strings.notifications.documentStatus[status];
    }
    if (locale === "ar" && typeof documentNameAr === "string" && documentNameAr.trim()) {
      out.documentName = documentNameAr;
    }
  }
  return out;
}

export type NotificationCopy = { title: string; body: string };

/** Localized title and body from `type` and `params`, with fallback text. */
export function resolveNotificationCopy(
  notification: VendorNotification,
  strings: AppStrings,
  locale: AppLocale = "en",
  profile?: { vendorType?: string; storeName?: string },
): NotificationCopy {
  const t = strings.notifications;
  const key = typeKeyFor(notification);
  if (key) {
    const params = paramsForDisplay(notification, strings, locale);
    if (key === "serviceSuspended" || key === "serviceReactivated") {
      const type = params.serviceType;
      params.service = strings.vendorTypes[isKnownVendorType(type) ? type : "other"].label;
    }
    if (key === "accountApproved" || key === "accountSuspended" || key === "accountReactivated") {
      params.provider = notificationProvider(
        strings,
        params.vendorType || profile?.vendorType,
        params.providerName?.trim() || params.displayName?.trim() || profile?.storeName,
      );
    }
    const template = t.types[key].body;
    const missing = template.includes("{outcome}") && params.outcome === undefined;
    return {
      title: fillTemplate(t.types[key].title, params),
      body: missing
        ? notification.bodyFallback?.trim() || t.fallbackBody
        : fillTemplate(template, params),
    };
  }
  return {
    title: notification.titleFallback?.trim() || t.fallbackTitle,
    body: notification.bodyFallback?.trim() || t.fallbackBody,
  };
}
