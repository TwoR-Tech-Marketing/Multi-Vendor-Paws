"use client";

import { useCallback, useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/ui/LogoutConfirmDialog";
import { LoadErrorState } from "@/components/ui/error-state/LoadErrorState";
import { toLoadErrorView } from "@/components/ui/error-state/load-error";
import {
  cancelMyAccountDeletionRequest,
  fetchMyAccountDeletionRequest,
  requestAccountDeletion,
} from "@/features/account-deletion/application/account-deletion.api";
import { mapAccountDeletionError, type AccountDeletionError } from "@/features/account-deletion/domain/errors";
import {
  validateAccountDeletionForm,
  type AccountDeletionFormErrors,
  type AccountDeletionFormValues,
} from "@/features/account-deletion/domain/schemas";
import { newClientRequestId, type AccountDeletionRequestView } from "@/features/account-deletion/domain/types";
import { AccountDeletionPanel } from "@/features/account-deletion/presentation/AccountDeletionPanel";
import { AccountDeletionSkeleton } from "@/features/account-deletion/presentation/AccountDeletionSkeleton";
import { usePreferences } from "@/shared/preferences/PreferencesContext";

const EMPTY_FORM: AccountDeletionFormValues = { reason: null, note: "", acknowledged: false };

export function AccountDeletionSection() {
  const { strings, locale } = usePreferences();
  const t = strings.accountDeletion;

  const [isLoading, setIsLoading] = useState(true);
  const [loadFailure, setLoadFailure] = useState<unknown>(null);
  const [request, setRequest] = useState<AccountDeletionRequestView | null>(null);
  const [values, setValues] = useState<AccountDeletionFormValues>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<AccountDeletionFormErrors>({});
  const [actionError, setActionError] = useState<AccountDeletionError | null>(null);
  // Kept for the life of one form so a retried submit replays the same request.
  const [clientRequestId, setClientRequestId] = useState<string>(() => newClientRequestId());
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadFailure(null);
    try {
      setRequest(await fetchMyAccountDeletionRequest());
    } catch (failure) {
      setLoadFailure(failure);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function onChange(patch: Partial<AccountDeletionFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setFieldErrors({});
  }

  function onSubmit() {
    setActionError(null);
    const result = validateAccountDeletionForm(values);
    if (!result.ok) {
      setFieldErrors(result.errors);
      return;
    }
    setConfirmSubmit(true);
  }

  async function submit() {
    const result = validateAccountDeletionForm(values);
    if (!result.ok) return;
    setIsSubmitting(true);
    try {
      const { request: created } = await requestAccountDeletion({
        clientRequestId,
        reason: result.reason,
        note: result.note,
      });
      setRequest(created);
      setValues(EMPTY_FORM);
      setClientRequestId(newClientRequestId());
    } catch (failure) {
      const mapped = mapAccountDeletionError(failure);
      setActionError(mapped);
      if (mapped.key === "alreadyOpen") void load();
    } finally {
      setIsSubmitting(false);
      setConfirmSubmit(false);
    }
  }

  async function cancelRequest() {
    if (!request) return;
    setIsCancelling(true);
    setActionError(null);
    try {
      const { request: cancelled } = await cancelMyAccountDeletionRequest(request.requestId);
      setRequest(cancelled);
    } catch (failure) {
      setActionError(mapAccountDeletionError(failure));
    } finally {
      setIsCancelling(false);
      setConfirmCancel(false);
    }
  }

  if (isLoading) return <AccountDeletionSkeleton />;

  if (loadFailure) {
    return (
      <LoadErrorState
        view={toLoadErrorView(loadFailure, strings, t.errors.load)}
        strings={strings}
        onRetry={() => void load()}
      />
    );
  }

  return (
    <>
      <AccountDeletionPanel
        strings={strings}
        locale={locale}
        request={request}
        values={values}
        fieldErrors={fieldErrors}
        actionError={actionError}
        isSubmitting={isSubmitting}
        isCancelling={isCancelling}
        onChange={onChange}
        onSubmit={onSubmit}
        onCancelRequest={() => setConfirmCancel(true)}
      />
      <ConfirmDialog
        open={confirmSubmit}
        title={t.confirmTitle}
        message={t.confirmMessage}
        confirmLabel={isSubmitting ? t.submitting : t.confirmAction}
        cancelLabel={strings.common.cancel}
        isConfirming={isSubmitting}
        onCancel={() => setConfirmSubmit(false)}
        onConfirm={submit}
      />
      <ConfirmDialog
        open={confirmCancel}
        title={t.cancelConfirmTitle}
        message={t.cancelConfirmMessage}
        confirmLabel={isCancelling ? t.cancelling : t.cancelRequest}
        cancelLabel={t.keepRequest}
        isConfirming={isCancelling}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={cancelRequest}
      />
    </>
  );
}
