import { FilePicker } from "@/components/ui/file-picker/FilePicker";
import { useSetupProgress } from "@/features/vendor/presentation/useSetupProgress";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/ui/badge/StatusBadge";
import { SkeletonField, SkeletonText } from "@/components/ui/skeleton";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import { listEvidence, uploadEvidence } from "../application/type-application";
import styles from "./TypeEvidence.module.css";

export function TypeEvidence({ type }: { type: VendorType }) {
  const { refresh: refreshSetup } = useSetupProgress();
  const {
    locale,
    strings: { sections, errors, common, accountStatus },
  } = usePreferences();
  const [docs, setDocs] = useState<Awaited<ReturnType<typeof listEvidence>>>();
  const [pickedId, setPickedId] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    void listEvidence(type).then(
      (rows) => {
        if (active) setDocs(rows);
      },
      () => {
        if (active) setError(errors.generic);
      },
    );
    return () => {
      active = false;
    };
  }, [type, errors.generic]);

  async function upload(id: string, file: File) {
    setError("");
    if (
      !file.size ||
      file.size > 5 * 1024 * 1024 ||
      !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type) ||
      (id === "profile_photo" && file.type === "application/pdf")
    ) {
      setError(sections.fileError);
      return;
    }
    setBusy(true);
    try {
      await uploadEvidence(type, id, file);
      refreshSetup();
      setDone((prev) => [...prev, id]);
    } catch {
      setError(sections.uploadFailed);
      // The new file replaced the old one on the server: show what is there now.
      setDone((prev) => prev.filter((done) => done !== id));
      await listEvidence(type).then(setDocs, () => undefined);
    } finally {
      setBusy(false);
    }
  }

  if (!docs && !error)
    return (
      <div role="status" aria-busy="true" aria-label={common.loading}>
        <SkeletonText />
        <SkeletonField />
      </div>
    );
  if (docs && !docs.length) return error ? <p role="alert">{error}</p> : null;
  return (
    <div>
      <h4 className={styles.title}>{sections.documents}</h4>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <ul className={styles.list}>
        {docs?.map((d) => {
          const status = done.includes(d.id) ? "uploaded" : d.evidence?.status;
          const badge =
            status === "uploaded"
              ? { tone: "info" as const, label: sections.uploaded }
              : status === "approved"
                ? { tone: "success" as const, label: sections.approved }
                : status === "rejected"
                  ? { tone: "danger" as const, label: accountStatus.documentRejected }
                  : status
                    ? { tone: "warning" as const, label: sections.pending }
                    : null;
          const name = locale === "ar" ? d.nameAr : d.nameEn;
          return (
            <li key={d.id} className={styles.row}>
              <div className={styles.name}>
                <span>
                  {name} {d.required ? "*" : ""}
                </span>
                {badge && <StatusBadge tone={badge.tone} label={badge.label} status={status} />}
              </div>
              {status === "rejected" && d.evidence?.reason && (
                <p className={styles.reason}>{d.evidence.reason}</p>
              )}
              {status !== "approved" && (
                <FilePicker
                  existing={!!status}
                  invalid={pickedId === d.id && !!error}
                  label={sections.upload + ": " + name}
                  disabled={busy}
                  accept={
                    "image/jpeg,image/png,image/webp" +
                    (d.id === "profile_photo" ? "" : ",application/pdf")
                  }
                  onPick={(file) => {
                    setPickedId(d.id);
                    if (file) void upload(d.id, file);
                    else setError("");
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
