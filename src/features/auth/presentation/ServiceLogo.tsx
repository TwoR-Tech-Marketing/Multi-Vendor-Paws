import { useState } from "react";

import { useStrings } from "@/shared/preferences/PreferencesContext";
import { logoFileError } from "../domain/register-errors";
import { SignupFieldError } from "./SignupFieldError";
import styles from "./auth.module.css";

/** Optional logo for one service. A file that cannot be used is refused at once. */
export function ServiceLogo({
  label,
  change,
}: {
  label: string;
  change: (file: File | null) => void;
}) {
  const { signup } = useStrings();
  const [fileName, setFileName] = useState("");
  const [refused, setRefused] = useState(false);

  function pick(file: File | null) {
    const usable = file && !logoFileError(file) ? file : null;
    setRefused(!!file && !usable);
    setFileName(usable?.name ?? "");
    change(usable);
  }

  return (
    <div className={styles.field}>
      {label}
      <label className={styles.uploadBox}>
        <input
          type="file"
          accept="image/*"
          onChange={(event) => pick(event.target.files?.[0] ?? null)}
        />
        {fileName || signup.logoUpload}
      </label>
      <SignupFieldError
        field="logo"
        message={refused ? signup.errors.logoTooLarge : undefined}
      />
    </div>
  );
}
