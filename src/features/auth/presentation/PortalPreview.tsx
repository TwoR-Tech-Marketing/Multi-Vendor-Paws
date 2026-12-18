import { SkeletonText } from "@/components/ui/skeleton";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import { CoverageMapIcon } from "./landing-icons";
import styles from "./PortalPreview.module.css";

export function PortalPreview({ loading = false }: { loading?: boolean }) {
  const { landing: { preview } } = useStrings();
  const label = (text: string) => loading ? <SkeletonText size="sm" width="75%" /> : text;

  return (
    <div className={styles.laptop} role="img" aria-label={preview.label} aria-hidden={loading}>
      <div className={styles.screen}>
        <div className={styles.heading}>
          <strong>{label(preview.title)}</strong>
          <span>{label(preview.today)}</span>
        </div>
        <div className={styles.stats}>
          {preview.stats.map(({ label: name, value }) => (
            <div key={name}>
              <span>{label(name)}</span>
              <strong>{label(value)}</strong>
            </div>
          ))}
        </div>
        <div className={styles.panels}>
          <div>
            <strong>{label(preview.orders)}</strong>
            {preview.rows.map(({ id, status }) => (
              <div className={styles.row} key={id}>
                <bdi dir="ltr">{label(id)}</bdi>
                <span>{label(status)}</span>
              </div>
            ))}
          </div>
          <div className={styles.map}>
            <strong>{label(preview.coverage)}</strong>
            <CoverageMapIcon />
            <span>{label(preview.radius)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
