import Link from "next/link";

import { Routes } from "@/constants/routes";
import type { AppStrings } from "@/shared/i18n/types";

import portalStyles from "@/features/vendor/presentation/portal.module.css";
import styles from "./settings.module.css";

type SettingsDangerZonePanelProps = {
  strings: AppStrings;
};

/** Entry to the account deletion request, at the end of Settings. */
export function SettingsDangerZonePanel({ strings }: SettingsDangerZonePanelProps) {
  const t = strings.settings;
  return (
    <article
      className={`${portalStyles.panel} ${styles.dangerZone}`}
      aria-labelledby="settings-danger-zone-title"
      data-testid="settings-danger-zone"
    >
      <h2 id="settings-danger-zone-title" className={styles.panelTitle}>
        {t.dangerZoneTitle}
      </h2>
      <p className={styles.helpDescription}>{t.dangerZoneDescription}</p>
      <Link href={Routes.vendor.accountDeletion} className={styles.dangerAction}>
        {t.dangerZoneAction}
      </Link>
    </article>
  );
}
