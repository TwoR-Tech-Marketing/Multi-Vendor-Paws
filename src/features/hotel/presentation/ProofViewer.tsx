import Image from "next/image";
import { useEffect, useState } from "react";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { SkeletonField } from "@/components/ui/skeleton";
import s from "@/features/branches/presentation/branches.module.css";
import { readProof } from "../application/hotel.api";
import type { Proof } from "../domain/stay";
import styles from "./ProofViewer.module.css";

export function ProofViewer({ stayId, proof }: { stayId: string; proof: Proof }) {
  const { hotel: t, common } = useStrings();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let src: string | undefined;
    readProof(stayId, proof).then(blob => {
      if (!active) return;
      src = URL.createObjectURL(blob);
      setUrl(src);
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [open, proof, stayId]);

  return <>
    <div className={s.actions}>
      <button className={s.secondaryButton} aria-expanded={open} onClick={() => {
        setUrl(undefined);
        setFailed(false);
        setOpen(!open);
      }}>{open ? common.cancel : t.proof}</button>
    </div>
    {open && (failed ? <p role="alert">{t.errors.proof}</p> :
      !url ? <div role="status" aria-busy="true" aria-label={common.loading}><SkeletonField /></div> :
        <>
          {proof.contentType === "application/pdf" ?
            <iframe className={styles.pdf} title={t.proof} src={url} /> :
            <Image className={styles.image} unoptimized
              width={800} height={600} alt={t.proof} src={url} />}
          <a href={url} target="_blank" rel="noopener noreferrer">{t.proof}</a>
        </>)}
  </>;
}
