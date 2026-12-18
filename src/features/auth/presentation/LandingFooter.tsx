import Link from "next/link";

import { Routes } from "@/constants/routes";
import { VendorPortalLinks } from "@/constants/vendor-portal-links";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import styles from "./landing.module.css";

export function LandingFooter() {
  const { landing: copy, settings, accountDeletion } = useStrings();
  const { supportEmail, privacyUrl, storeUrl } = VendorPortalLinks;

  return (
    <footer className={styles.footer}>
      <div className={styles.trust}>
        <div>
          <h2>{copy.egypt}</h2>
          <p>{copy.local}</p>
        </div>
        <div>
          <p>{copy.support}</p>
          <a href={`mailto:${supportEmail}`} dir="ltr">{supportEmail}</a>
        </div>
      </div>
      <div className={styles.legal}>
        <strong dir="ltr">{copy.brand}</strong>
        <a href={storeUrl} dir="ltr">{new URL(storeUrl).hostname}</a>
        {privacyUrl ? (
          <a href={privacyUrl}>{settings.privacyPolicy}</a>
        ) : (
          <a href={`mailto:${supportEmail}?subject=${encodeURIComponent(settings.privacyPolicy)}`}>
            {copy.requestPrivacy}
          </a>
        )}
        <Link href={Routes.accountDeletionInfo}>{accountDeletion.title}</Link>
      </div>
    </footer>
  );
}
