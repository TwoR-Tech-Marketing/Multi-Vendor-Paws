import { useId, useRef, useState } from "react";
import { useFocusTrap } from "@/components/ui/dialog/useFocusTrap";
import dialog from "@/components/ui/dialog/dialog.module.css";
import buttons from "@/components/ui/button/button.module.css";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import type { VendorType } from "../domain/vendor-type-config";
import styles from "./MainServiceDialog.module.css";

type Props = {
  choices: VendorType[];
  busy: boolean;
  error?: string;
  onConfirm: (type: VendorType) => void;
  onCancel: () => void;
  onEdit: () => void;
};

export function MainServiceDialog({ choices, busy, error, onConfirm, onCancel, onEdit }: Props) {
  const { sections, common, vendorTypes } = useStrings();
  const [selected, setSelected] = useState<VendorType>();
  const ref = useRef<HTMLDivElement>(null);
  const title = useId();
  useFocusTrap(ref, true);

  return (
    <div className={dialog.scrim}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={title}
        className={`${dialog.dialog} ${styles.mainDialog}`}
        onKeyDown={(event) => { if (event.key === "Escape") onCancel(); }}>
        <h3 id={title} className={dialog.title}>{sections.mainService.change}</h3>
        <button type="button" className={`${buttons.button} ${buttons.ghost} ${styles.cancel}`}
          onClick={onCancel}>{common.cancel}</button>
        <div role="radiogroup" aria-label={sections.choosePrimary}>
          {choices.map((type) => (
            <label key={type} className={styles.choice}>
              <input type="radio" name={title} value={type} checked={selected === type}
                disabled={busy} onChange={() => {
                  if (selected) onEdit();
                  setSelected(type);
                }} />
              {vendorTypes[type].label}
            </label>
          ))}
        </div>
        {error && <span role="alert">{error}</span>}
        <button type="button" className={styles.confirm} disabled={!selected} aria-disabled={busy}
          onClick={() => !busy && selected && onConfirm(selected)}>
          {common.confirm}
        </button>
      </div>
    </div>
  );
}
