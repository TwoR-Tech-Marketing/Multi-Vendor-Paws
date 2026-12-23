import { getStrings } from "@/shared/i18n/get-strings";
import { describe, expect, it } from "vitest";

import {
  noShowAvailableAtMs,
  noShowQuestion,
  showNoShowTooEarly,
} from "@/features/appointments/domain/no-show";

const booked = { status: "paid" as const, held: false, noShow: null };

describe("no-show rules", () => {
  it("opens the flag 120 minutes after the start", () => {
    expect(noShowAvailableAtMs(0)).toBe(120 * 60_000);
  });

  it.each([
    ["clinic", "the clinic", "العيادة"],
    ["groomer", "the groomer", "الجرومر"],
    ["doctor", "the doctor", "الطبيب"],
    ["walker", "your dog walker", "مرافق الكلاب"],
    ["trainer", "your trainer", "المدرّب"],
    ["store", "the store", "المتجر"],
    ["hotel", "the provider", "مقدّم الخدمة"],
    ["", "the provider", "مقدّم الخدمة"],
  ])("uses localized provider wording for %s", (vendorType, en, ar) => {
    for (const locale of ["en", "ar"] as const) {
      const strings = getStrings(locale);
      const noun = locale === "en" ? en : ar;
      expect(noShowQuestion(strings, vendorType)).toContain(noun[0].toUpperCase() + noun.slice(1));
    }
  });

  it("explains the wait only after the start, while the server offers complete but not the flag", () => {
    expect(showNoShowTooEarly(booked, ["complete"])).toBe(true);
    expect(showNoShowTooEarly({ ...booked, status: "rescheduled" }, ["complete", "reschedule"])).toBe(true);
    expect(showNoShowTooEarly(booked, ["cancel", "reschedule"])).toBe(false);
    expect(showNoShowTooEarly(booked, ["complete", "flagNoShow"])).toBe(false);
    expect(showNoShowTooEarly(booked, [])).toBe(false);
    expect(showNoShowTooEarly({ ...booked, held: true }, ["complete"])).toBe(false);
    expect(showNoShowTooEarly({ ...booked, status: "completed" }, ["createExtraInvoice"])).toBe(false);
  });
});
