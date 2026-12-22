import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RefundPanel } from "@/features/appointments/presentation/RefundPanel";
import { makeAppointment } from "@/features/appointments/presentation/test-fixtures";
import type { Appointment } from "@/features/appointments/domain/types";
import { formatEgp } from "@/features/products/domain/currency";
import { getStrings } from "@/shared/i18n/get-strings";

const en = getStrings("en");
const POLICY = { fullRefundHours: 12, lateRefundPercent: 50 };

function render(overrides: Partial<Appointment>, locale: "en" | "ar" = "en") {
  return renderToStaticMarkup(
    <RefundPanel
      appointment={makeAppointment(overrides)}
      strings={getStrings(locale)}
      locale={locale}
    />,
  );
}

describe("RefundPanel", () => {
  it("stays hidden for older bookings without a saved rule", () => {
    expect(render({})).toBe("");
  });

  it("shows only the rule while the booking is active", () => {
    const html = render({ refundPolicy: POLICY });
    expect(html).toContain("at least 12 hours before the visit. After that, 50% is refunded.");
    expect(html).not.toContain(en.appointments.refund.toCustomer);
  });

  it("splits a late cancellation, with the payment fee taken from the kept part", () => {
    const html = render({
      refundPolicy: POLICY,
      refund: {
        duePiastres: 12_500,
        keptPiastres: 12_500,
        rule: "late",
        gatewayFeePiastres: 82,
        refundedPiastres: 0,
        refundedAtMs: null,
      },
    });
    expect(html).toContain(en.appointments.refund.rules.late);
    expect(html.split(formatEgp(12_500, "en"))).toHaveLength(3);
    expect(html).toContain(formatEgp(-82, "en"));
    expect(html).toContain(en.appointments.refund.keptHint);
    expect(html).toContain(en.appointments.refund.waiting);
  });

  it("says when a full refund was returned, in Arabic", () => {
    const ar = getStrings("ar");
    const html = render(
      {
        refund: {
          duePiastres: 25_000,
          keptPiastres: 0,
          rule: "provider_moved",
          gatewayFeePiastres: 0,
          refundedPiastres: 25_000,
          refundedAtMs: 1_766_400_000_000,
        },
      },
      "ar",
    );
    expect(html).toContain(ar.appointments.refund.rules.provider_moved);
    expect(html).toContain("تم رد");
    expect(html).not.toContain(ar.appointments.refund.waiting);
    expect(html).not.toContain(ar.appointments.refund.keptHint);
    expect(html).not.toContain(ar.appointments.refund.fee);
  });
});
