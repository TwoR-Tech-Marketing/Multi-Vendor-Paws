import type { ReactNode } from "react";

import { StatusBadge, type StatusTone } from "@/components/ui/badge/StatusBadge";
import { TypeEvidence } from "@/features/auth/presentation/TypeEvidence";
import { formatDateTime } from "@/shared/lib/format-date";
import { usePreferences } from "@/shared/preferences/PreferencesContext";

import type { TypeSession } from "../domain/type-session";
import type { VendorType } from "../domain/vendor-type-config";
import styles from "./BusinessOverview.module.css";

type ServiceRow = NonNullable<TypeSession["typeStatus"][VendorType]>;

type ServiceCardProps = {
  type: VendorType;
  row: ServiceRow;
  primary: boolean;
  /** Shows the documents that the review asks for. */
  documents?: boolean;
  children?: ReactNode;
};

const TONES: Record<ServiceRow["status"], StatusTone> = {
  approved: "success",
  pending: "warning",
  rejected: "danger",
  suspended: "hold",
};

/** One service of the vendor: its status, the reason behind it and what comes next. */
export function ServiceCard({ type, row, primary, documents, children }: ServiceCardProps) {
  const {
    strings: { sections, vendorTypes, accountStatus },
    locale,
  } = usePreferences();
  const reason = row.reason && row.reason !== row.status ? row.reason : null;
  return (
    <article className={styles.card} aria-label={vendorTypes[type].label}>
      <header className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>{vendorTypes[type].label}</h3>
        {primary && <span className={styles.muted}>{sections.primary}</span>}
        <StatusBadge tone={TONES[row.status]} label={sections[row.status]} status={row.status} />
      </header>
      {reason && (
        <p className={styles.text}>
          <strong>{accountStatus.reason}: </strong>
          {reason}
        </p>
      )}
      {row.expiresAt && (
        <p className={styles.text}>
          {sections.ends} {formatDateTime(new Date(row.expiresAt), locale)}
        </p>
      )}
      {documents && <TypeEvidence type={type} />}
      {children}
    </article>
  );
}
