import { useState } from "react";
import { requestPasswordReset } from "@/features/auth/application/request-password-reset";
import { authErrorMessage } from "@/features/auth/presentation/auth-copy";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import portalStyles from "@/features/vendor/presentation/portal.module.css";
import styles from "./settings.module.css";

export function SettingsAccountOverviewPanel({ email }: { email: string }) {
  const { locale, strings } = usePreferences();
  const t = strings.settings;
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string>();

  async function resetPassword() {
    setSending(true);
    setMessage(undefined);
    try {
      await requestPasswordReset(email, locale);
      setMessage(strings.auth.resetSent);
    } catch (error) {
      setMessage(authErrorMessage(error, strings));
    } finally {
      setSending(false);
    }
  }

  return (
    <article className={portalStyles.panel} aria-labelledby="settings-account-title">
      <h2 id="settings-account-title" className={styles.panelTitle}>{t.accountTitle}</h2>
      <dl className={styles.metaList}>
        <div className={styles.metaRow}>
          <dt>{t.signInEmail}</dt>
          <dd dir="auto">{email}</dd>
        </div>
      </dl>
      <button type="button" className={styles.panelAction} disabled={sending || !email}
        onClick={resetPassword}>
        {t.changePassword}
      </button>
      <div role="status">{message}</div>
    </article>
  );
}
