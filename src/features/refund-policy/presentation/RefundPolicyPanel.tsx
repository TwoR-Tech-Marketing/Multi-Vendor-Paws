"use client";

import { useCallback, useEffect, useState } from "react";

import { LoadErrorState } from "@/components/ui/error-state/LoadErrorState";
import { toLoadErrorView } from "@/components/ui/error-state/load-error";
import { SkeletonButton, SkeletonField, SkeletonText } from "@/components/ui/skeleton";
import {
  fetchMyRefundPolicy,
  isOutsideLimits,
  saveMyRefundPolicy,
} from "@/features/refund-policy/application/refund-policy.api";
import type {
  MyRefundPolicy,
  RefundChoiceInput,
} from "@/features/refund-policy/domain/refund-policy";
import { RefundPolicyForm } from "@/features/refund-policy/presentation/RefundPolicyForm";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

import portalStyles from "@/features/vendor/presentation/portal.module.css";
import styles from "./refund-policy.module.css";

function RefundPolicySkeleton({ label }: { label: string }) {
  return (
    <div className={styles.stack} role="status" aria-busy="true" aria-label={label}>
      <SkeletonField />
      <SkeletonField />
      <SkeletonField />
      <SkeletonText width="70%" size="sm" />
      <SkeletonButton width="120px" />
    </div>
  );
}

/** The provider's cancellation rule for new bookings. */
export function RefundPolicyPanel({ strings, locale }: { strings: AppStrings; locale: AppLocale }) {
  const t = strings.refundPolicy;
  const [data, setData] = useState<MyRefundPolicy | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<{ tone: "error" | "success"; message: string } | null>(null);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      setData(await fetchMyRefundPolicy());
    } catch (error) {
      setFailure(error);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function save(input: RefundChoiceInput) {
    setIsSaving(true);
    setStatus(null);
    try {
      setData(await saveMyRefundPolicy(input));
      setStatus({ tone: "success", message: t.saved });
    } catch (error) {
      const outside = isOutsideLimits(error);
      setStatus({ tone: "error", message: outside ? t.limitsChanged : strings.errors.generic });
      if (outside) void load();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <article className={portalStyles.panel} aria-labelledby="refund-policy-title">
      <h2 id="refund-policy-title" className={styles.title}>
        {t.title}
      </h2>
      <p className={styles.muted}>{t.subtitle}</p>
      {data ? (
        <RefundPolicyForm
          data={data}
          strings={strings}
          locale={locale}
          isSaving={isSaving}
          status={status}
          onSave={(input) => void save(input)}
        />
      ) : failure ? (
        <LoadErrorState
          view={toLoadErrorView(failure, strings, t.loadError)}
          strings={strings}
          onRetry={() => void load()}
          compact
        />
      ) : (
        <RefundPolicySkeleton label={strings.common.loading} />
      )}
    </article>
  );
}
