import { useState } from "react";
import { VendorPortalLinks } from "@/constants/vendor-portal-links";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { changeMainService } from "../application/change-main-service";
import { mainServiceOptions } from "../domain/main-service";
import type { TypeSession } from "../domain/type-session";
import type { VendorType } from "../domain/vendor-type-config";
import { MainServiceDialog } from "./MainServiceDialog";
import styles from "./BusinessOverview.module.css";

type Props = { types: TypeSession; onChanged?: () => void | Promise<void> };

export function MainService({ types, onChanged }: Props) {
  const { sections: { mainService: copy }, vendorTypes } = useStrings();
  const { choices, support } = mainServiceOptions(types);
  const { primaryType, typeRevision } = types;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState<{ type: VendorType; revision: number; id: string }>();
  const [notice, setNotice] = useState<keyof typeof copy>();
  const service = vendorTypes[primaryType].label;

  async function confirm(type: VendorType) {
    if (busy || !choices.includes(type)) return;
    setBusy(true);
    setNotice(undefined);
    const id = attempt?.type === type && attempt.revision === typeRevision
      ? attempt.id : crypto.randomUUID();
    setAttempt({ type, revision: typeRevision, id });
    try {
      const result = await changeMainService(type, typeRevision, id);
      if (result === "conflict") setAttempt(undefined);
      if (result === "saved" || result === "stale") {
        setAttempt(undefined);
        setOpen(false);
        await onChanged?.();
      }
      setNotice(result === "conflict" ? "retry" : result);
    } catch {
      setNotice("refreshFailed");
    } finally {
      setBusy(false);
    }
  }

  const visible = open && choices.length > 0;
  return (
    <div className={styles.offer}>
      <div className={styles.offerText}>
        <strong>{copy.label.replace("{service}", service)}</strong>
        {!support && types.accountStatus !== "active" && <span className={styles.muted}>{copy.hint}</span>}
        {support && (
          <div className={styles.links}>
            <a href={`mailto:${VendorPortalLinks.supportEmail}`}>{copy.support}</a>
          </div>
        )}
        {!visible && notice && <span role="status">{copy[notice]}</span>}
      </div>
      {choices.length > 0 && (
        <button type="button" className={styles.offerAction} aria-haspopup="dialog"
          aria-disabled={busy} onClick={(event) => {
            if (busy) return;
            event.currentTarget.focus();
            setNotice(undefined);
            setOpen(true);
          }}>
          {copy.change}
        </button>
      )}
      {visible && (
        <MainServiceDialog key={typeRevision} choices={choices} busy={busy}
          error={notice && copy[notice]} onConfirm={confirm}
          onCancel={() => { setOpen(false); setNotice(undefined); }}
          onEdit={() => { setNotice(undefined); setAttempt(undefined); }} />
      )}
    </div>
  );
}
