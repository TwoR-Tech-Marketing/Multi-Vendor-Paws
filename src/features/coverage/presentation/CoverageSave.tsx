import type { AppStrings } from "@/shared/i18n/types";
import styles from "./coverage.module.css";

type Props = {
  copy: AppStrings["coverage"];
  dirty: boolean;
  saving: boolean;
  error?: string;
  invalid: boolean;
  onSave: () => void;
};

export function CoverageSave({ copy, dirty, saving, error, invalid, onSave }: Props) {
  return (
    <div className={styles.actions}>
      {error ? <span role="alert" className={styles.alertError}>{error}</span> :
        dirty && !saving && <span role="status">{copy.dirty}</span>}
      <button type="button" className={styles.primaryButton}
        disabled={!dirty || saving || invalid} aria-busy={saving} onClick={onSave}>
        {saving ? copy.saving : copy.save}
      </button>
    </div>
  );
}
