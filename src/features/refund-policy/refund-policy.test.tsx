import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sectionPayload, setSection } from "@/features/vendor/application/section-scope";
import { getStrings } from "@/shared/i18n/get-strings";

import {
  fetchMyRefundPolicy,
  isOutsideLimits,
  mapMyRefundPolicy,
  saveMyRefundPolicy,
} from "./application/refund-policy.api";
import { checkCustomRule, refundRuleSentence, ruleOfChoice } from "./domain/refund-policy";
import { RefundPolicyForm } from "./presentation/RefundPolicyForm";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/lib/callable", () => ({ invokeCallable: invoke }));

const rule = (fullRefundHours: number, lateRefundPercent: number) => ({
  fullRefundHours,
  lateRefundPercent,
});

const RAW = {
  ok: true,
  vendorType: "clinic",
  choice: "custom",
  custom: rule(40, 10),
  policy: rule(24, 20),
  config: {
    default: rule(12, 50),
    limits: {
      minFullRefundHours: 0,
      maxFullRefundHours: 24,
      minLateRefundPercent: 20,
      maxLateRefundPercent: 100,
    },
    presets: { flexible: rule(4, 75), moderate: rule(12, 50), strict: rule(24, 0) },
  },
};

const en = getStrings("en");
const ar = getStrings("ar");

afterEach(() => {
  invoke.mockReset();
  setSection();
});

describe("refund policy callables", () => {
  it("reads and saves only the choice", async () => {
    invoke.mockResolvedValue(RAW);
    expect((await fetchMyRefundPolicy()).choice).toBe("custom");
    await saveMyRefundPolicy({ choice: "strict" });
    await saveMyRefundPolicy({ choice: "custom", ...rule(6, 30) });
    expect(invoke.mock.calls).toEqual([
      ["refund_policy-getMyRefundPolicy", {}],
      ["refund_policy-setMyRefundPolicy", { choice: "strict" }],
      ["refund_policy-setMyRefundPolicy", { choice: "custom", ...rule(6, 30) }],
    ]);
  });

  it("sends the open section for accounts with several types", () => {
    setSection("groomer", 3, "u1");
    expect(sectionPayload("refund_policy-setMyRefundPolicy", { choice: "strict" })).toEqual({
      choice: "strict",
      schemaVersion: 2,
      serviceType: "groomer",
    });
  });

  it("never shows a broken rule as zero", () => {
    expect(() => mapMyRefundPolicy({ ...RAW, policy: { fullRefundHours: "4" } })).toThrow();
  });

  it("knows when the limits changed", () => {
    expect(isOutsideLimits({ details: { reason: "outside_limits" } })).toBe(true);
    expect(isOutsideLimits(new Error("x"))).toBe(false);
  });
});

describe("refund rule", () => {
  it("reads as one sentence in English and Arabic", () => {
    expect(refundRuleSentence(rule(1, 50), en, "en")).toBe(
      "Full refund for a cancellation at least 1 hour before the visit. After that, 50% is refunded.",
    );
    expect(refundRuleSentence(rule(24, 0), en, "en")).toContain("No refund after that.");
    expect(refundRuleSentence(rule(0, 0), en, "en")).toBe(en.refundPolicy.rule.always);
    expect(refundRuleSentence(rule(24, 100), en, "en")).toBe(en.refundPolicy.rule.always);
    expect(refundRuleSentence(rule(2, 50), ar, "ar")).toContain("ساعتين");
    expect(refundRuleSentence(rule(4, 50), ar, "ar")).toContain("4 ساعات");
    expect(refundRuleSentence(rule(12, 50), ar, "ar")).toContain("12 ساعة");
  });

  it("moves a stored rule to the nearest allowed value", () => {
    const data = mapMyRefundPolicy(RAW);
    expect(ruleOfChoice(data, "custom", data.custom)).toEqual(rule(24, 20));
    expect(ruleOfChoice(data, "strict", null)).toEqual(rule(24, 20));
    expect(ruleOfChoice(data, "custom", null)).toBeNull();
  });

  it("accepts whole numbers inside the limits only", () => {
    const { limits } = mapMyRefundPolicy(RAW).config;
    expect(checkCustomRule({ hours: " 6 ", percent: "30" }, limits).rule).toEqual(rule(6, 30));
    for (const [hours, percent] of [
      ["25", "30"],
      ["6", "19"],
      ["6.5", "30"],
      ["", "30"],
      ["-1", "30"],
    ]) {
      expect(checkCustomRule({ hours, percent }, limits).rule).toBeNull();
    }
  });
});

describe("RefundPolicyForm", () => {
  const render = (raw: unknown, locale: "en" | "ar" = "en") =>
    renderToStaticMarkup(
      <RefundPolicyForm
        data={mapMyRefundPolicy(raw)}
        strings={getStrings(locale)}
        locale={locale}
        isSaving={false}
        status={null}
        onSave={() => undefined}
      />,
    );

  it("shows every choice with its rule, and the number fields for own rules", () => {
    const html = render({ ...RAW, custom: rule(6, 30), policy: rule(6, 30) });
    for (const name of Object.values(en.refundPolicy.choices)) expect(html).toContain(name);
    expect(html).toContain("at least 6 hours before the visit. After that, 30% is refunded.");
    expect(html).toContain('id="refund-policy-hours"');
    expect(html).toContain("From 20 to 100.");
    expect(html).not.toContain('aria-invalid="true"');
  });

  it("flags stored numbers outside new limits so the provider can fix them", () => {
    expect(render(RAW).match(/aria-invalid="true"/g)).toHaveLength(2);
  });

  it("hides the number fields for a ready-made rule", () => {
    const html = render({ ...RAW, choice: "strict", custom: null }, "ar");
    expect(html).not.toContain('id="refund-policy-hours"');
    expect(html).toContain(ar.refundPolicy.customHint);
  });
});
