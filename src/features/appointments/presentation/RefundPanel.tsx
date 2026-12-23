import type { Appointment } from "@/features/appointments/domain/types";
import { formatInstant } from "@/features/appointments/presentation/appointments-copy";
import { formatEgp } from "@/features/products/domain/currency";
import { refundRuleSentence } from "@/features/refund-policy/domain/refund-policy";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

import branchStyles from "@/features/branches/presentation/branches.module.css";
import styles from "./appointments.module.css";

type RefundPanelProps = { appointment: Appointment; strings: AppStrings; locale: AppLocale };

/** The booking's cancellation rule and, once cancelled, who gets what. */
export function RefundPanel({ appointment: a, strings, locale }: RefundPanelProps) {
  const t = strings.appointments.refund;
  const { refund, refundPolicy } = a;
  if (!refund && !refundPolicy) return null;
  return (
    <section className={branchStyles.panel} data-panel="refund">
      <h2 className={branchStyles.panelTitle}>{t.title}</h2>
      {refundPolicy ? (
        <p className={branchStyles.muted}>{refundRuleSentence(refundPolicy, strings, locale)}</p>
      ) : null}
      {refund ? (
        <>
          {refund.rule ? <p>{t.rules[refund.rule]}</p> : null}
          <ul className={styles.lines}>
            <li className={styles.line}>
              <span>{t.toCustomer}</span>
              <span>{formatEgp(refund.duePiastres, locale)}</span>
            </li>
            <li className={styles.line}>
              <span>{t.kept}</span>
              <span>{formatEgp(refund.keptPiastres, locale)}</span>
            </li>
            {refund.gatewayFeePiastres > 0 ? (
              <li className={styles.line}>
                <span>{t.fee}</span>
                <span className={styles.negative}>
                  {formatEgp(-refund.gatewayFeePiastres, locale)}
                </span>
              </li>
            ) : null}
          </ul>
          {refund.keptPiastres > 0 ? <p className={branchStyles.muted}>{t.keptHint}</p> : null}
          {refund.duePiastres > 0 ? (
            <p className={branchStyles.muted}>
              {refund.refundedAtMs !== null
                ? t.returned
                    .replace("{amount}", formatEgp(refund.refundedPiastres, locale))
                    .replace("{time}", formatInstant(refund.refundedAtMs, locale))
                : t.waiting}
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
