import type { AppStrings } from "@/shared/i18n/types";

import styles from "./providerDashboard.module.css";

type ProviderStatCardsProps = {
  visits: number;
  newPatients: number;
  /** Groomers see customers; clinics see patients. */
  newClientsKind?: "patients" | "customers";
  strings: AppStrings;
};

/** Visits and new patients for the selected range. */
export function ProviderStatCards({ visits, newPatients, newClientsKind = "patients", strings }: ProviderStatCardsProps) {
  const t = strings.dashboard.provider;
  const isCustomers = newClientsKind === "customers";
  return (
    <div className={styles.statsGrid}>
      <div className={styles.card}>
        <span className={styles.statLabel}>{t.visits}</span>
        <p className={styles.statValue}>{visits}</p>
      </div>
      <div className={styles.card}>
        <span className={styles.statLabel}>{isCustomers ? t.newCustomers : t.newPatients}</span>
        <p className={styles.statValue}>{newPatients}</p>
        <p className={styles.muted}>{isCustomers ? t.newCustomersHint : t.newPatientsHint}</p>
      </div>
    </div>
  );
}
