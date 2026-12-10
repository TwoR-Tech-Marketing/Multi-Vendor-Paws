import type { FormEvent } from "react";

import type { AccountDeletionFormErrors, AccountDeletionFormValues } from "@/features/account-deletion/domain/schemas";
import { ACCOUNT_DELETION_NOTE_MAX, ACCOUNT_DELETION_REASONS } from "@/features/account-deletion/domain/types";
import type { AppStrings } from "@/shared/i18n/types";

import styles from "./accountDeletion.module.css";

type AccountDeletionFormProps = {
  strings: AppStrings;
  values: AccountDeletionFormValues;
  errors: AccountDeletionFormErrors;
  isSubmitting: boolean;
  onChange: (patch: Partial<AccountDeletionFormValues>) => void;
  onSubmit: () => void;
};

export function AccountDeletionForm({
  strings,
  values,
  errors,
  isSubmitting,
  onChange,
  onSubmit,
}: AccountDeletionFormProps) {
  const t = strings.accountDeletion;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form className={styles.dangerCard} onSubmit={handleSubmit} noValidate aria-labelledby="account-deletion-form-title">
      <h2 id="account-deletion-form-title" className={styles.title}>
        {t.formTitle}
      </h2>

      <fieldset className={styles.fieldset} aria-describedby={errors.reason ? "account-deletion-reason-error" : undefined}>
        <legend className={styles.legend}>{t.reasonLabel}</legend>
        {ACCOUNT_DELETION_REASONS.map((reason) => (
          <label key={reason} className={styles.choice}>
            <input
              type="radio"
              name="account-deletion-reason"
              value={reason}
              checked={values.reason === reason}
              onChange={() => onChange({ reason })}
              disabled={isSubmitting}
            />
            <span>{t.reasons[reason]}</span>
          </label>
        ))}
        {errors.reason ? (
          <p id="account-deletion-reason-error" className={styles.fieldError}>
            {t[errors.reason]}
          </p>
        ) : null}
      </fieldset>

      <div className={styles.field}>
        <label htmlFor="account-deletion-note" className={styles.label}>
          {t.noteLabel}
        </label>
        <textarea
          id="account-deletion-note"
          className={styles.textarea}
          value={values.note}
          placeholder={t.notePlaceholder}
          maxLength={ACCOUNT_DELETION_NOTE_MAX}
          aria-invalid={errors.note ? true : undefined}
          aria-describedby="account-deletion-note-hint"
          onChange={(event) => onChange({ note: event.target.value })}
          disabled={isSubmitting}
        />
        <p id="account-deletion-note-hint" className={errors.note ? styles.fieldError : styles.hint}>
          {errors.note ? t[errors.note] : t.noteHint}
        </p>
      </div>

      <label className={styles.choice}>
        <input
          type="checkbox"
          checked={values.acknowledged}
          onChange={(event) => onChange({ acknowledged: event.target.checked })}
          aria-invalid={errors.acknowledged ? true : undefined}
          disabled={isSubmitting}
        />
        <span>{t.acknowledge}</span>
      </label>
      {errors.acknowledged ? <p className={styles.fieldError}>{t[errors.acknowledged]}</p> : null}

      <div className={styles.actions}>
        <button type="submit" className={styles.dangerButton} disabled={isSubmitting}>
          {isSubmitting ? t.submitting : t.submit}
        </button>
      </div>
    </form>
  );
}
