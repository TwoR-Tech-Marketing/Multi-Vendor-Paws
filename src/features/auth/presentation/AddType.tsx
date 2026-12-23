"use client";

import { useCallback, useEffect, useState } from "react";

import { LoadErrorState } from "@/components/ui/error-state/LoadErrorState";
import { toLoadErrorView } from "@/components/ui/error-state/load-error";
import { SkeletonButton, SkeletonText } from "@/components/ui/skeleton";
import type { TypeSession } from "@/features/vendor/domain/type-session";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import { readOptions } from "../application/type-application";
import { candidates, type TypeOptions } from "../domain/type-application";
import { TypeApplication, type TypeApplicationProps } from "./TypeApplication";
import styles from "./auth.module.css";

type AddTypeProps = Pick<TypeApplicationProps, "email" | "onSubmitted" | "onChanged"> & {
  session: TypeSession;
};

/** Lets an approved vendor apply for one more service, or again after a refusal. */
export function AddType({ session, ...application }: AddTypeProps) {
  const [options, setOptions] = useState<TypeOptions>();
  const [failure, setFailure] = useState<{ error: unknown }>();
  const [open, setOpen] = useState(false);
  const { strings } = usePreferences();
  const t = strings.sections;

  const load = useCallback(
    () =>
      readOptions(true).then(
        (next) => {
          setOptions(next);
          setFailure(undefined);
        },
        (error: unknown) => setFailure({ error }),
      ),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  if (failure) {
    return (
      <LoadErrorState
        view={toLoadErrorView(failure.error, strings)}
        strings={strings}
        onRetry={() => void load()}
      />
    );
  }
  if (!options) {
    return (
      <div role="status" aria-busy="true" aria-label={strings.common.loading}>
        <SkeletonText />
        <SkeletonButton />
      </div>
    );
  }
  if (!candidates(options, session).length) return null;
  return (
    <section className={styles.formStack} aria-label={t.add}>
      <div>
        <h3 className={styles.serviceTitle}>{t.add}</h3>
        <p className={styles.verifyText}>{t.addText}</p>
      </div>
      {open ? (
        <TypeApplication session={session} options={options} {...application} />
      ) : (
        <div>
          <button type="button" className={styles.btnPrimary} onClick={() => setOpen(true)}>
            {t.add}
          </button>
        </div>
      )}
    </section>
  );
}
