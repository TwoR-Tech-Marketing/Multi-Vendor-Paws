"use client";

import { useState } from "react";

import { usePreferences } from "@/shared/preferences/PreferencesContext";
import { ownerIsVerified, sendOwnerVerification } from "../application/type-application";
import { ownerAccountErrorText } from "../domain/application-errors";
import styles from "./auth.module.css";

type VerifyEmailProps = {
  email: string;
  /** False during registration, where there is no portal session yet. */
  portal?: boolean;
  /** True when an email was sent just before this step. */
  sentBefore?: boolean;
  onVerified: () => void | Promise<void>;
};

/** Text with the email kept left to right in both languages. */
function EmailText({ text, email }: { text: string; email: string }) {
  const [before, after = ""] = text.split("{email}");
  return (
    <>
      {before}
      <bdi dir="ltr">{email}</bdi>
      {after}
    </>
  );
}

/** Sends the confirmation email and checks whether the link was opened. */
export function VerifyEmail({ email, portal = true, sentBefore, onVerified }: VerifyEmailProps) {
  const { strings, locale } = usePreferences();
  const t = strings.sections;
  const [sent, setSent] = useState(!!sentBefore);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(ownerAccountErrorText(failure, strings));
    } finally {
      setBusy(false);
    }
  }

  const send = () =>
    run(async () => {
      await sendOwnerVerification(locale, portal);
      setSent(true);
    });
  const check = () =>
    run(async () => {
      if (await ownerIsVerified(portal)) await onVerified();
      else setError(t.verifyNotYet);
    });

  return (
    <div className={styles.formStack}>
      <p className={styles.verifyText} role="status">
        <EmailText
          email={email}
          text={sent ? t.verifySent : portal ? t.verifyText : t.verifyNotSent}
        />
      </p>
      {error && (
        <p role="alert" className={`${styles.alert} ${styles.alertError}`}>
          {error}
        </p>
      )}
      <div className={styles.verifyActions}>
        <button
          type="button"
          className={sent ? styles.btnPrimary : styles.btnSecondary}
          disabled={busy}
          onClick={() => void check()}
        >
          {t.verified}
        </button>
        <button
          type="button"
          className={sent ? styles.btnSecondary : styles.btnPrimary}
          disabled={busy}
          onClick={() => void send()}
        >
          {sent ? t.verifyAgain : t.verifySend}
        </button>
      </div>
    </div>
  );
}
