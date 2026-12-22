import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

/** Hours before the visit for a full refund, and the percent given back after that. */
export type RefundRule = { fullRefundHours: number; lateRefundPercent: number };

export const REFUND_PRESETS = ["flexible", "moderate", "strict"] as const;

export type RefundPreset = (typeof REFUND_PRESETS)[number];

/** "default" follows the platform rule; "custom" uses the provider's own numbers. */
export const REFUND_CHOICES = ["default", ...REFUND_PRESETS, "custom"] as const;

export type RefundChoice = (typeof REFUND_CHOICES)[number];

export type RefundLimits = {
  minFullRefundHours: number;
  maxFullRefundHours: number;
  minLateRefundPercent: number;
  maxLateRefundPercent: number;
};

export type MyRefundPolicy = {
  choice: RefundChoice;
  custom: RefundRule | null;
  /** The rule new bookings get right now, already inside the limits. */
  policy: RefundRule;
  config: {
    default: RefundRule;
    limits: RefundLimits;
    presets: Record<RefundPreset, RefundRule>;
  };
};

export type RefundChoiceInput =
  | { choice: Exclude<RefundChoice, "custom"> }
  | ({ choice: "custom" } & RefundRule);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The rule a choice gives today. The server uses the same steps and has the last word. */
export function ruleOfChoice(
  data: MyRefundPolicy,
  choice: RefundChoice,
  custom: RefundRule | null,
): RefundRule | null {
  const { config } = data;
  const base =
    choice === "custom" ? custom : choice === "default" ? config.default : config.presets[choice];
  if (!base) return null;
  const { limits } = config;
  return {
    fullRefundHours: clamp(
      base.fullRefundHours,
      limits.minFullRefundHours,
      limits.maxFullRefundHours,
    ),
    lateRefundPercent: clamp(
      base.lateRefundPercent,
      limits.minLateRefundPercent,
      limits.maxLateRefundPercent,
    ),
  };
}

function parseWhole(raw: string): number | null {
  return /^\d{1,3}$/.test(raw.trim()) ? Number(raw.trim()) : null;
}

export type CustomRuleForm = { hours: string; percent: string };

/** Checks the two typed numbers against the limits. */
export function checkCustomRule(form: CustomRuleForm, limits: RefundLimits) {
  const hours = parseWhole(form.hours);
  const percent = parseWhole(form.percent);
  const hoursValid =
    hours !== null && hours >= limits.minFullRefundHours && hours <= limits.maxFullRefundHours;
  const percentValid =
    percent !== null &&
    percent >= limits.minLateRefundPercent &&
    percent <= limits.maxLateRefundPercent;
  return {
    hoursValid,
    percentValid,
    rule:
      hoursValid && percentValid ? { fullRefundHours: hours, lateRefundPercent: percent } : null,
  };
}

/** The rule in one sentence, the same words the customer reads. */
export function refundRuleSentence(
  rule: RefundRule,
  strings: AppStrings,
  locale: AppLocale,
): string {
  const t = strings.refundPolicy.rule;
  if (rule.fullRefundHours === 0 || rule.lateRefundPercent === 100) return t.always;
  const hours = t.hours[new Intl.PluralRules(locale).select(rule.fullRefundHours)].replace(
    "{count}",
    String(rule.fullRefundHours),
  );
  const sentence = rule.lateRefundPercent === 0 ? t.noneAfter : t.partAfter;
  return sentence.replace("{hours}", hours).replace("{percent}", String(rule.lateRefundPercent));
}
