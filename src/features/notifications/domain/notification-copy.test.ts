import { describe, expect, it } from "vitest";

import { resolveNotificationHref } from "./notification-link";
import { resolveNotificationCopy } from "@/features/notifications/domain/notification-copy";
import type { VendorNotification } from "@/features/notifications/domain/types";
import { formatEgp } from "@/features/products/domain/currency";
import { getStrings } from "@/shared/i18n/get-strings";

const en = getStrings("en");
const ar = getStrings("ar");

function payout(amount: number): VendorNotification {
  return {
    notificationId: "payout_recorded_v1_M2026-10",
    type: "payout_recorded",
    params: { amount, periodKey: "M2026-10" },
    titleFallback: null,
    bodyFallback: null,
    link: { target: "earnings", id: null },
    isRead: false,
    readAt: null,
    createdAt: new Date(0),
  };
}

it.each(["stay_new", "stay_cancelled", "stay_arrivals_tomorrow", "stay_no_show_late",
  "stay_no_show_review", "stay_no_show_resolved", "refund_recorded"])("localizes %s and scopes links", type => {
  const link = { target: "stay", id: "abc123456" } as const;
  const item = { ...payout(1), type, link, params: { checkInDate: "2026-12-20", checkOutDate: "2026-12-22",
    nights: 2, count: 2, outcome: "confirmed" } };
  const english = resolveNotificationCopy(item, en);
  const arabic = resolveNotificationCopy(item, ar, "ar");
  expect(english.title).not.toEqual(arabic.title);
  expect(english.body).not.toMatch(/2026-12|\{|\}/);
  expect(arabic.body).toContain(type === "stay_arrivals_tomorrow" ? "2" : "#ABC12345");
  expect(resolveNotificationHref(link, "hotel")).toBe("/stays/abc123456");
  expect(resolveNotificationHref(link, "clinic")).toBeNull();
});

describe("resolveNotificationCopy payout_recorded", () => {
  it("formats the payout amount in EGP in both languages", () => {
    expect(resolveNotificationCopy(payout(250000), en, "en").body).toContain(formatEgp(250000));
    expect(resolveNotificationCopy(payout(250000), ar, "ar").body).toContain(formatEgp(250000, "ar"));
  });

  it("does not throw on a negative or fractional amount", () => {
    expect(() => resolveNotificationCopy(payout(-250000), en, "en")).not.toThrow();
    expect(resolveNotificationCopy(payout(-250000), en, "en").body).toContain(formatEgp(-250000));
    expect(resolveNotificationCopy(payout(199.9), en, "en").body).toContain(formatEgp(199));
  });
});

function appointment(type: string): VendorNotification {
  return {
    notificationId: `appt_${type}_a1_1`,
    type,
    params: { appointmentNumber: "#ABCD1234", date: "2026-11-14", time: "09:30" },
    titleFallback: null,
    bodyFallback: null,
    link: { target: "appointment", id: "a1" },
    isRead: false,
    readAt: null,
    createdAt: new Date(0),
  };
}

describe("resolveNotificationCopy appointments", () => {
  it.each([
    ["appointment_new", "appointmentNew"],
    ["appointment_cancelled", "appointmentCancelled"],
    ["appointment_rescheduled", "appointmentRescheduled"],
  ] as const)("renders %s in English and Arabic with a formatted date and time", (type, key) => {
    const copyEn = resolveNotificationCopy(appointment(type), en, "en");
    expect(copyEn.title).toBe(en.notifications.types[key].title);
    expect(copyEn.body).toContain("#ABCD1234");
    expect(copyEn.body).toContain("9:30 AM");
    expect(copyEn.body).not.toContain("2026-11-14");
    expect(copyEn.body).not.toContain("{");
    const copyAr = resolveNotificationCopy(appointment(type), ar, "ar");
    expect(copyAr.title).toBe(ar.notifications.types[key].title);
    expect(copyAr.body).toContain("9:30 ص");
    expect(copyAr.body).not.toContain("{");
  });
});

describe("resolveNotificationCopy review_new", () => {
  const review: VendorNotification = {
    notificationId: "review_new_a1",
    type: "review_new",
    params: { rating: "4.3" },
    titleFallback: null,
    bodyFallback: null,
    link: { target: "review", id: "a1" },
    isRead: false,
    readAt: null,
    createdAt: new Date(0),
  };

  it("renders the rating with Western digits in English and Arabic", () => {
    const copyEn = resolveNotificationCopy(review, en, "en");
    expect(copyEn.title).toBe(en.notifications.types.reviewNew.title);
    expect(copyEn.body).toBe("A customer rated their visit 4.3 out of 5.");
    const copyAr = resolveNotificationCopy(review, ar, "ar");
    expect(copyAr.title).toBe(ar.notifications.types.reviewNew.title);
    expect(copyAr.body).toContain("4.3");
    expect(copyAr.body).not.toContain("{");
  });
});

describe("resolveNotificationCopy no-show types", () => {
  it.each([
    ["appointment_no_show_late", "appointmentNoShowLate"],
    ["appointment_no_show_review", "appointmentNoShowReview"],
  ] as const)("renders %s with the appointment number in both languages", (type, key) => {
    const copyEn = resolveNotificationCopy(appointment(type), en, "en");
    expect(copyEn.title).toBe(en.notifications.types[key].title);
    expect(copyEn.body).toContain("#ABCD1234");
    expect(copyEn.body).not.toContain("{");
    const copyAr = resolveNotificationCopy(appointment(type), ar, "ar");
    expect(copyAr.title).toBe(ar.notifications.types[key].title);
    expect(copyAr.body).toContain("#ABCD1234");
    expect(copyAr.body).not.toContain("{");
  });

  it("uses the exact late arrival and review wording", () => {
    expect(resolveNotificationCopy(appointment("appointment_no_show_late"), en, "en").body).toBe(
      "Please mark appointment #ABCD1234 as completed or no-show.",
    );
    expect(resolveNotificationCopy(appointment("appointment_no_show_review"), ar, "ar").body).toBe(
      "اعترض العميل على تسجيل عدم الحضور للموعد #ABCD1234. فريقنا يراجعه.",
    );
  });

  it("fills the resolved outcome from its key", () => {
    const resolved = (outcome: string) => ({
      ...appointment("appointment_no_show_resolved"),
      params: { appointmentNumber: "#ABCD1234", date: "2026-11-14", time: "09:30", outcome },
    });
    expect(resolveNotificationCopy(resolved("confirmed"), en, "en")).toEqual({
      title: "No-show update",
      body: "The no-show for #ABCD1234 was confirmed.",
    });
    expect(resolveNotificationCopy(resolved("overturned"), en, "en").body).toBe(
      "The no-show for #ABCD1234 was removed.",
    );
    expect(resolveNotificationCopy(resolved("confirmed"), ar, "ar")).toEqual({
      title: "تحديث عدم الحضور",
      body: "تم تأكيد عدم الحضور للموعد #ABCD1234.",
    });
    expect(resolveNotificationCopy(resolved("overturned"), ar, "ar").body).toBe(
      "تم إلغاء عدم الحضور للموعد #ABCD1234.",
    );
  });

  it("falls back to the generic body for an unknown outcome", () => {
    const odd = {
      ...appointment("appointment_no_show_resolved"),
      params: { appointmentNumber: "#ABCD1234", outcome: "raw_code" },
    };
    const copy = resolveNotificationCopy(odd, en, "en");
    expect(copy.title).toBe(en.notifications.types.appointmentNoShowResolved.title);
    expect(copy.body).toBe(en.notifications.fallbackBody);
    expect(copy.body).not.toContain("raw_code");
  });
});

describe("resolveNotificationCopy cancellations", () => {
  const orderCancelled: VendorNotification = {
    notificationId: "hold_cancel_order_v1",
    type: "order_cancelled_by_admin",
    params: { orderNumber: "#ORD12345" },
    titleFallback: "Fallback title",
    bodyFallback: "Fallback body",
    link: { target: "order", id: "v1" },
    isRead: false,
    readAt: null,
    createdAt: new Date(0),
  };

  it("renders customer cancellations in English and Arabic", () => {
    const notification = { ...orderCancelled, type: "order_cancelled_by_buyer" };
    expect(resolveNotificationCopy(notification, en, "en")).toEqual({
      title: "Order cancelled",
      body: "The customer cancelled order #ORD12345.",
    });
    expect(resolveNotificationCopy(notification, ar, "ar")).toEqual({
      title: "تم إلغاء الطلب",
      body: "ألغى العميل الطلب #ORD12345.",
    });
  });

  it("renders a cancelled order in English and Arabic", () => {
    expect(resolveNotificationCopy(orderCancelled, en, "en")).toEqual({
      title: "Order cancelled",
      body: "Order #ORD12345 was cancelled by Tender Paws support.",
    });
    expect(resolveNotificationCopy(orderCancelled, ar, "ar")).toEqual({
      title: "تم إلغاء الطلب",
      body: "ألغى فريق دعم تندر باوز الطلب #ORD12345.",
    });
  });

  it("renders a cancelled appointment in English and Arabic", () => {
    const appt = {
      ...appointment("appointment_cancelled_by_admin"),
      titleFallback: "Fallback title",
      bodyFallback: "Fallback body",
    };
    expect(resolveNotificationCopy(appt, en, "en")).toEqual({
      title: "Appointment cancelled",
      body: "Appointment #ABCD1234 was cancelled by Tender Paws support.",
    });
    expect(resolveNotificationCopy(appt, ar, "ar")).toEqual({
      title: "تم إلغاء الموعد",
      body: "ألغى فريق دعم تندر باوز الموعد #ABCD1234.",
    });
  });

  it("keeps the stored fallback text for an unknown type", () => {
    const unknown = { ...orderCancelled, type: "something_new" };
    expect(resolveNotificationCopy(unknown, en, "en")).toEqual({
      title: "Fallback title",
      body: "Fallback body",
    });
    expect(resolveNotificationCopy(unknown, ar, "ar")).toEqual({
      title: "Fallback title",
      body: "Fallback body",
    });
  });
});

describe("resolveNotificationCopy refund_recorded", () => {
  function refund(params: VendorNotification["params"]): VendorNotification {
    return {
      notificationId: "refund_recorded_r1",
      type: "refund_recorded",
      params,
      titleFallback: "Fallback title",
      bodyFallback: "Fallback body",
      link: null,
      isRead: false,
      readAt: null,
      createdAt: new Date(0),
    };
  }

  it("renders an order refund in English and Arabic", () => {
    const n = refund({ orderNumber: "#ORD12345", amountPiastres: 15000 });
    expect(resolveNotificationCopy(n, en, "en")).toEqual({
      title: "Refund recorded",
      body: "Refund recorded for order #ORD12345.",
    });
    expect(resolveNotificationCopy(n, ar, "ar")).toEqual({
      title: "تم تسجيل الاسترداد",
      body: "تم تسجيل استرداد للطلب #ORD12345.",
    });
  });

  it("renders an appointment refund in English and Arabic", () => {
    const n = refund({ appointmentNumber: "#ABCD1234", amountPiastres: 15000 });
    expect(resolveNotificationCopy(n, en, "en")).toEqual({
      title: "Refund recorded",
      body: "Refund recorded for appointment #ABCD1234.",
    });
    expect(resolveNotificationCopy(n, ar, "ar")).toEqual({
      title: "تم تسجيل الاسترداد",
      body: "تم تسجيل استرداد للموعد #ABCD1234.",
    });
  });

  it("treats an empty order number as an appointment refund", () => {
    const n = refund({ orderNumber: "  ", appointmentNumber: "#ABCD1234", amountPiastres: 100 });
    expect(resolveNotificationCopy(n, en, "en").body).toBe(
      "Refund recorded for appointment #ABCD1234.",
    );
    expect(resolveNotificationCopy(n, ar, "ar").body).toBe("تم تسجيل استرداد للموعد #ABCD1234.");
  });

  it("leaves the unknown type fallback unchanged", () => {
    const n = { ...refund({ orderNumber: "#ORD12345" }), type: "refund_other" };
    expect(resolveNotificationCopy(n, en, "en")).toEqual({
      title: "Fallback title",
      body: "Fallback body",
    });
    expect(resolveNotificationCopy(n, ar, "ar")).toEqual({
      title: "Fallback title",
      body: "Fallback body",
    });
  });
});

describe("resolveNotificationCopy account deletion", () => {
  const cases = [
    ["account_deletion_received", "accountDeletionReceived"],
    ["account_deletion_deferred", "accountDeletionDeferred"],
    ["account_deletion_rejected", "accountDeletionRejected"],
  ] as const;

  it.each(cases)("renders %s in English and Arabic", (type, key) => {
    const n: VendorNotification = {
      notificationId: `${type}_v1`,
      type,
      params: {},
      titleFallback: "Fallback title",
      bodyFallback: "Fallback body",
      link: null,
      isRead: false,
      readAt: null,
      createdAt: new Date(0),
    };
    expect(resolveNotificationCopy(n, en, "en")).toEqual(en.notifications.types[key]);
    expect(resolveNotificationCopy(n, ar, "ar")).toEqual(ar.notifications.types[key]);
    expect(ar.notifications.types[key].title).not.toBe(en.notifications.types[key].title);
  });

  it.each([
    [{ direction: "owed" }, "accountDeletionDeferredOwed"],
    [{ direction: "payout" }, "accountDeletionDeferred"],
    [{}, "accountDeletionDeferred"],
    [{ direction: "other" }, "accountDeletionDeferred"],
  ] as const)("picks the deferred copy for params %j", (params, key) => {
    const n: VendorNotification = {
      notificationId: "account_deletion_deferred_v2",
      type: "account_deletion_deferred",
      params: { ...params },
      titleFallback: null,
      bodyFallback: null,
      link: null,
      isRead: false,
      readAt: null,
      createdAt: new Date(0),
    };
    expect(resolveNotificationCopy(n, en, "en")).toEqual(en.notifications.types[key]);
    expect(resolveNotificationCopy(n, ar, "ar")).toEqual(ar.notifications.types[key]);
  });
});

describe("account notifications", () => {
  it.each([
    ["clinic", "the clinic", "العيادة"],
    ["groomer", "the groomer", "الجرومر"],
    ["doctor", "the doctor", "الطبيب"],
    ["walker", "your dog walker", "مرافق الكلاب"],
    ["trainer", "your trainer", "المدرّب"],
    ["store", "the store", "المتجر"],
    ["hotel", "the provider", "مقدّم الخدمة"],
    ["", "the provider", "مقدّم الخدمة"],
  ])("localizes approval and suspension for %s", (vendorType, english, arabic) => {
    const notice = { ...appointment("account_approved"), params: {} };
    for (const locale of ["en", "ar"] as const) {
      const strings = getStrings(locale);
      const noun = locale === "en" ? english : arabic;
      expect(resolveNotificationCopy(notice, strings, locale, { vendorType, storeName: "Your store" }).body).toContain(noun);
      const suspended = { ...notice, type: "account_suspended", params: { vendorType } };
      expect(resolveNotificationCopy(suspended, strings, locale).body).toContain(noun);
      const profile = { vendorType, storeName: "  iPaws  " };
      expect(resolveNotificationCopy(notice, strings, locale, profile).body).toBe(
        locale === "en" ? "The account for iPaws is now active." : "تم تفعيل حساب iPaws.",
      );
    }
  });
});

describe("a suspended or lifted service", () => {
  const notice = (type: string, params: VendorNotification["params"]) => ({ ...appointment(type), params });
  it.each(["service_suspended", "account_suspended"])("%s with a service names only that service", (type) => {
    const enCopy = resolveNotificationCopy(notice(type, { serviceType: "store" }), en, "en", { storeName: "iPaws" });
    expect(enCopy.title).toBe("One service suspended");
    expect(enCopy.body).toContain("Pet store");
    expect(enCopy.body).not.toContain("The account for");
    const arCopy = resolveNotificationCopy(notice(type, { serviceType: "store" }), ar, "ar", { storeName: "iPaws" });
    expect(arCopy.title).toBe("تم تعليق خدمة واحدة");
    expect(arCopy.body).toContain(ar.vendorTypes.store.label);
  });
  it.each(["service_reactivated", "account_reactivated"])("%s with a service says it is active again", (type) => {
    expect(resolveNotificationCopy(notice(type, { serviceType: "clinic" }), en, "en").body).toBe(
      "Active again: Veterinary clinic.",
    );
    expect(resolveNotificationCopy(notice(type, { serviceType: "clinic" }), ar, "ar").title).toBe("عادت الخدمة للعمل");
  });
  it("the whole account keeps the account text", () => {
    const profile = { storeName: "iPaws" };
    expect(resolveNotificationCopy(notice("account_suspended", {}), en, "en", profile).body).toContain(
      "The account for iPaws is suspended",
    );
    expect(resolveNotificationCopy(notice("account_reactivated", {}), en, "en", profile).body).toBe(
      "The account for iPaws is active again.",
    );
  });
});
