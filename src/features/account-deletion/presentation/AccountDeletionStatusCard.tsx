import type { AccountDeletionRequestView } from "@/features/account-deletion/domain/types";
import {
  accountDeletionRequestedOn,
  accountDeletionStatusBody,
} from "@/features/account-deletion/presentation/account-deletion-copy";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

import styles from "./accountDeletion.module.css";

type AccountDeletionStatusCardProps = {
  strings: AppStrings;
  locale: AppLocale;
  request: AccountDeletionRequestView;
  isCancelling: boolean;
  onCancel: () => void;
};

export function AccountDeletionStatusCard({
  strings,
  locale,
  request,
  isCancelling,
  onCancel,
}: AccountDeletionStatusCardProps) {
  const t = strings.accountDeletion;
  const requestedOn = accountDeletionRequestedOn(request, strings, locale);
  const isRejected = request.status === "rejected";

  return (
    <section
      className={styles.card}
      aria-labelledby="account-deletion-status-title"
      data-testid="account-deletion-status"
      data-status={request.status}
    >
      <div className={styles.statusHeader}>
        <h2 id="account-deletion-status-title" className={styles.title}>
          {t.statusTitle}
        </h2>
        <span className={isRejected ? styles.statusBadgeRejected : styles.statusBadge}>
          {t.statusLabels[request.status]}
        </span>
      </div>
      <p className={styles.text} role="status">
        {accountDeletionStatusBody(request, strings, locale)}
      </p>
      {isRejected && request.reviewNote ? (
        <p className={styles.text}>{t.rejectedNote.replace("{note}", request.reviewNote)}</p>
      ) : null}
      {isRejected ? <p className={styles.text}>{t.newRequestHint}</p> : null}
      {requestedOn ? <p className={styles.meta}>{requestedOn}</p> : null}
      {request.canCancel ? (
        <div className={styles.actions}>
          <button type="button" className={styles.secondaryButton} onClick={onCancel} disabled={isCancelling}>
            {isCancelling ? t.cancelling : t.cancelRequest}
          </button>
        </div>
      ) : null}
    </section>
  );
}
