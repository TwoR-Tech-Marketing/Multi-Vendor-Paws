"use client";

import { useState } from "react";

import {
  REFUND_CHOICES,
  checkCustomRule,
  refundRuleSentence,
  ruleOfChoice,
  type MyRefundPolicy,
  type RefundChoice,
  type RefundChoiceInput,
} from "@/features/refund-policy/domain/refund-policy";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

import styles from "./refund-policy.module.css";

type RefundPolicyFormProps = {
  data: MyRefundPolicy;
  strings: AppStrings;
  locale: AppLocale;
  isSaving: boolean;
  status: { tone: "error" | "success"; message: string } | null;
  onSave: (input: RefundChoiceInput) => void;
};

/** Pick the platform rule, a ready-made rule or own numbers. Pure: driven by props. */
export function RefundPolicyForm({
  data,
  strings,
  locale,
  isSaving,
  status,
  onSave,
}: RefundPolicyFormProps) {
  const t = strings.refundPolicy;
  const { limits } = data.config;
  const [choice, setChoice] = useState<RefundChoice>(data.choice);
  const start = data.custom ?? data.policy;
  const [form, setForm] = useState({
    hours: String(start.fullRefundHours),
    percent: String(start.lateRefundPercent),
  });
  const custom = checkCustomRule(form, limits);

  function submit() {
    if (choice !== "custom") onSave({ choice });
    else if (custom.rule) onSave({ choice, ...custom.rule });
  }

  const range = (min: number, max: number) =>
    t.range.replace("{min}", String(min)).replace("{max}", String(max));

  return (
    <form
      className={styles.stack}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <fieldset className={styles.choices} disabled={isSaving} aria-label={t.title}>
        {REFUND_CHOICES.map((option) => {
          const rule = ruleOfChoice(data, option, custom.rule);
          return (
            <label
              key={option}
              data-choice={option}
              className={`${styles.choice} ${option === choice ? styles.choiceSelected : ""}`}
            >
              <input
                type="radio"
                name="refund-policy"
                value={option}
                checked={option === choice}
                onChange={() => setChoice(option)}
              />
              <span className={styles.choiceText}>
                <span className={styles.choiceName}>{t.choices[option]}</span>
                <span className={styles.muted}>
                  {option === "custom" && choice !== "custom"
                    ? t.customHint
                    : rule
                      ? refundRuleSentence(rule, strings, locale)
                      : t.customHint}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>

      {choice === "custom" ? (
        <div className={styles.numbers}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="refund-policy-hours">
              {t.hoursLabel}
            </label>
            <input
              id="refund-policy-hours"
              className={styles.input}
              type="text"
              inputMode="numeric"
              value={form.hours}
              disabled={isSaving}
              aria-invalid={!custom.hoursValid}
              aria-describedby="refund-policy-hours-hint"
              onChange={(event) => setForm({ ...form, hours: event.target.value })}
            />
            <p
              id="refund-policy-hours-hint"
              className={custom.hoursValid ? styles.hint : styles.error}
            >
              {range(limits.minFullRefundHours, limits.maxFullRefundHours)}
            </p>
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="refund-policy-percent">
              {t.percentLabel}
            </label>
            <input
              id="refund-policy-percent"
              className={styles.input}
              type="text"
              inputMode="numeric"
              value={form.percent}
              disabled={isSaving}
              aria-invalid={!custom.percentValid}
              aria-describedby="refund-policy-percent-hint"
              onChange={(event) => setForm({ ...form, percent: event.target.value })}
            />
            <p
              id="refund-policy-percent-hint"
              className={custom.percentValid ? styles.hint : styles.error}
            >
              {range(limits.minLateRefundPercent, limits.maxLateRefundPercent)}
            </p>
          </div>
        </div>
      ) : null}

      <p className={styles.muted}>{t.note}</p>
      {status ? (
        <p
          className={status.tone === "error" ? styles.error : styles.muted}
          role={status.tone === "error" ? "alert" : "status"}
        >
          {status.message}
        </p>
      ) : null}
      <button
        type="submit"
        className={styles.save}
        disabled={isSaving || (choice === "custom" && !custom.rule)}
      >
        {isSaving ? t.saving : t.save}
      </button>
    </form>
  );
}
