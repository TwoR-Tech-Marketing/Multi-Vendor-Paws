"use client";

import { PartnerHomeLink } from "@/features/auth/presentation/PartnerHomeLink";
import { VendorPortalLinks } from "@/constants/vendor-portal-links";
import { usePreferences } from "@/shared/preferences/PreferencesContext";

import styles from "./accountDeletionPublic.module.css";

/** Public page that explains how to request account deletion and what happens to the data. */
export function AccountDeletionPublicPage() {
  const { strings, locale, setLocale } = usePreferences();
  const t = strings.accountDeletionPublic;
  const email = VendorPortalLinks.supportEmail;
  const [before, after] = t.noAccess.split("{email}");

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <PartnerHomeLink />
        <button
          type="button"
          className={styles.langSwitch}
          onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
          lang={locale === "ar" ? "en" : "ar"}
        >
          {t.switchLanguage}
        </button>
      </header>

      <article className={styles.content}>
        <h1 className={styles.title}>{t.title}</h1>
        <p className={styles.text}>{t.intro}</p>

        <section className={styles.section} aria-labelledby="deletion-in-app">
          <h2 id="deletion-in-app" className={styles.sectionTitle}>
            {t.inAppTitle}
          </h2>
          <div className={styles.columns}>
            <div>
              <h3 className={styles.subTitle}>{t.buyerTitle}</h3>
              <ol className={styles.list}>
                <li>{t.buyerStep1}</li>
                <li>{t.buyerStep2}</li>
                <li>{t.buyerStep3}</li>
              </ol>
            </div>
            <div>
              <h3 className={styles.subTitle}>{t.partnerTitle}</h3>
              <ol className={styles.list}>
                <li>{t.partnerStep1}</li>
                <li>{t.partnerStep2}</li>
                <li>{t.partnerStep3}</li>
              </ol>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="deletion-deleted">
          <h2 id="deletion-deleted" className={styles.sectionTitle}>
            {t.deletedTitle}
          </h2>
          <ul className={styles.list}>
            <li>{t.deletedProfile}</li>
            <li>{t.deletedContent}</li>
            <li>{t.deletedDevices}</li>
            <li>{t.deletedPoints}</li>
            <li>{t.deletedStore}</li>
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="deletion-kept">
          <h2 id="deletion-kept" className={styles.sectionTitle}>
            {t.keptTitle}
          </h2>
          <ul className={styles.list}>
            <li>{t.keptRecords}</li>
            <li>{t.keptMessages}</li>
            <li>{t.keptPartner}</li>
            <li>{t.keptOldUploads}</li>
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="deletion-timing">
          <h2 id="deletion-timing" className={styles.sectionTitle}>
            {t.timingTitle}
          </h2>
          <ul className={styles.list}>
            <li>{t.timingCustomer}</li>
            <li>{t.timingPartner}</li>
            <li>{t.timingBalance}</li>
          </ul>
          <p className={styles.note}>{t.subscriptionNote}</p>
        </section>

        <section className={styles.section} aria-labelledby="deletion-no-access">
          <h2 id="deletion-no-access" className={styles.sectionTitle}>
            {t.noAccessTitle}
          </h2>
          <p className={styles.text}>
            {before}
            <a href={`mailto:${email}`} className={styles.link} dir="ltr">
              {email}
            </a>
            {after}
          </p>
        </section>
      </article>
    </main>
  );
}
