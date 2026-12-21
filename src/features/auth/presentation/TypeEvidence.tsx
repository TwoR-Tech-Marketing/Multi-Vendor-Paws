import { useEffect, useState } from "react";
import { SkeletonField, SkeletonText } from "@/components/ui/skeleton";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import { listEvidence, uploadEvidence } from "../application/type-application";

export function TypeEvidence({ type }: { type: VendorType }) {
  const {
    locale,
    strings: { sections, errors, common },
  } = usePreferences();
  const [docs, setDocs] = useState<Awaited<ReturnType<typeof listEvidence>>>();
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
      setDone((prev) => [...prev, id]);
    } catch {
      setError(errors.generic);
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
  return (
    <div>
      {error && <p role="alert">{error}</p>}
      {docs?.map((d) => (
        <div key={d.id}>
          <label>
            {locale === "ar" ? d.nameAr : d.nameEn} {d.required ? "*" : ""}
            {d.evidence?.status !== "approved" && (
              <input
                type="file"
                disabled={busy}
                accept={
                  "image/jpeg,image/png,image/webp" +
                  (d.id === "profile_photo" ? "" : ",application/pdf")
                }
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void upload(d.id, file);
                }}
              />
            )}
          </label>
          <span role="status">
            {done.includes(d.id)
              ? sections.uploaded
              : d.evidence?.status === "approved"
                ? sections.approved
                : d.evidence?.status === "rejected"
                  ? d.evidence.reason || sections.rejected
                  : d.evidence
                    ? sections.pending
                    : null}
          </span>
        </div>
      ))}
    </div>
  );
}
