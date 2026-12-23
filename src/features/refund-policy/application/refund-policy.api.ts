import {
  REFUND_CHOICES,
  REFUND_PRESETS,
  type MyRefundPolicy,
  type RefundChoiceInput,
  type RefundPreset,
  type RefundRule,
} from "@/features/refund-policy/domain/refund-policy";
import { invokeCallable } from "@/lib/callable";

export const REFUND_POLICY_CALLABLES = {
  get: "refund_policy-getMyRefundPolicy",
  set: "refund_policy-setMyRefundPolicy",
} as const;

type Raw = Record<string, unknown>;

function asObject(value: unknown): Raw {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : {};
}

/** A rule is shown to people and compared by them, so a broken one is an error, not a zero. */
function whole(raw: Raw, key: string): number {
  const value = raw[key];
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new Error("refund policy: " + key);
  }
  return value;
}

export function mapRefundRule(value: unknown): RefundRule {
  const raw = asObject(value);
  return {
    fullRefundHours: whole(raw, "fullRefundHours"),
    lateRefundPercent: whole(raw, "lateRefundPercent"),
  };
}

export function mapMyRefundPolicy(value: unknown): MyRefundPolicy {
  const raw = asObject(value);
  const config = asObject(raw.config);
  const limits = asObject(config.limits);
  const presets = asObject(config.presets);
  return {
    choice: REFUND_CHOICES.find((c) => c === raw.choice) ?? "default",
    custom: raw.custom ? mapRefundRule(raw.custom) : null,
    policy: mapRefundRule(raw.policy),
    config: {
      default: mapRefundRule(config.default),
      limits: {
        minFullRefundHours: whole(limits, "minFullRefundHours"),
        maxFullRefundHours: whole(limits, "maxFullRefundHours"),
        minLateRefundPercent: whole(limits, "minLateRefundPercent"),
        maxLateRefundPercent: whole(limits, "maxLateRefundPercent"),
      },
      presets: Object.fromEntries(
        REFUND_PRESETS.map((name) => [name, mapRefundRule(presets[name])]),
      ) as Record<RefundPreset, RefundRule>,
    },
  };
}

export async function fetchMyRefundPolicy(): Promise<MyRefundPolicy> {
  return mapMyRefundPolicy(await invokeCallable(REFUND_POLICY_CALLABLES.get, {}));
}

export async function saveMyRefundPolicy(input: RefundChoiceInput): Promise<MyRefundPolicy> {
  return mapMyRefundPolicy(await invokeCallable(REFUND_POLICY_CALLABLES.set, input));
}

/** The limits changed while the page was open. */
export function isOutsideLimits(error: unknown): boolean {
  const details = asObject(asObject(error).details);
  return details.reason === "outside_limits";
}
