import Link from "next/link";

import { Routes } from "@/constants/routes";
import type { AccountDeletionError } from "@/features/account-deletion/domain/errors";
import type { AccountDeletionFormErrors, AccountDeletionFormValues } from "@/features/account-deletion/domain/schemas";
import {
  canStartNewRequest,
  showsStatusCard,
  type AccountDeletionRequestView,
} from "@/features/account-deletion/domain/types";
import { AccountDeletionForm } from "@/features/account-deletion/presentation/AccountDeletionForm";
import { AccountDeletionInfo } from "@/features/account-deletion/presentation/AccountDeletionInfo";
import { AccountDeletionStatusCard } from "@/features/account-deletion/presentation/AccountDeletionStatusCard";
import { accountDeletionErrorMessage } from "@/features/account-deletion/presentation/account-deletion-copy";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

import styles from "./accountDeletion.module.css";

export type AccountDeletionPanelProps = {
  strings: AppStrings;
  locale: AppLocale;
  request: AccountDeletionRequestView | null;
  values: AccountDeletionFormValues;
  fieldErrors: AccountDeletionFormErrors;
  actionError: AccountDeletionError | null;
  isSubmitting: boolean;
  isCancelling: boolean;
  onChange: (patch: Partial<AccountDeletionFormValues>) => void;
  onSubmit: () => void;
  onCancelRequest: () => void;
};

/** Request status, server messages and the request form. Driven by props only. */
export function AccountDeletionPanel({
  strings,
  locale,
  request,
  values,
  fieldErrors,
  actionError,
  isSubmitting,
  isCancelling,
  onChange,
  onSubmit,
  onCancelRequest,
}: AccountDeletionPanelProps) {
  return (
    <div className={styles.stack}>
      <Link href={Routes.vendor.settings} className={styles.backLink}>
        {strings.accountDeletion.backToSettings}
      </Link>

      {actionError ? (
        <p className={styles.alert} role="alert" data-error={actionError.key}>
          {accountDeletionErrorMessage(actionError, strings)}
        </p>
      ) : null}

      {request && showsStatusCard(request) ? (
        <AccountDeletionStatusCard
          strings={strings}
          locale={locale}
          request={request}
          isCancelling={isCancelling}
          onCancel={onCancelRequest}
        />
      ) : null}

      {canStartNewRequest(request) ? (
        <>
          <AccountDeletionInfo strings={strings} />
          <AccountDeletionForm
            strings={strings}
            values={values}
            errors={fieldErrors}
            isSubmitting={isSubmitting}
            onChange={onChange}
            onSubmit={onSubmit}
          />
        </>
      ) : null}
    </div>
  );
}
