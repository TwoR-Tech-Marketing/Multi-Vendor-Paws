import type { AppStrings } from "@/shared/i18n/types";

import styles from "./accountDeletion.module.css";

type AccountDeletionInfoProps = {
  strings: AppStrings;
};

/** What happens to the account, its data and any pending payout. */
export function AccountDeletionInfo({ strings }: AccountDeletionInfoProps) {
  const t = strings.accountDeletion;
  return (
    <section className={styles.card} aria-labelledby="account-deletion-info-title">
      <h2 id="account-deletion-info-title" className={styles.title}>
        {t.whatHappensTitle}
      </h2>
      <ul className={styles.bullets}>
        <li>{t.bulletReview}</li>
        <li>{t.bulletProfile}</li>
        <li>{t.bulletRecords}</li>
        <li>{t.bulletListing}</li>
        <li>{t.bulletOpenItems}</li>
        <li>{t.bulletBalance}</li>
      </ul>
    </section>
  );
}
