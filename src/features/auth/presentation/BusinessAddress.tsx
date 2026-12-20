import { useEffect, useEffectEvent, useRef, useState } from "react";
import { SkeletonField } from "@/components/ui/skeleton";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { attachAddressSearch } from "../application/signup-places";
import type { ContactAddressLocation } from "../domain/types";
import styles from "./auth.module.css";

type Props = {
  value: string;
  change: (address: string, location?: ContactAddressLocation) => void;
};

export function BusinessAddress({ value, change }: Props) {
  const strings = useStrings();
  const t = strings.signup;
  const { locale, dir } = usePreferences();
  const host = useRef<HTMLDivElement>(null);
  const cancel = useRef<() => void>(undefined);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const select = useEffectEvent((location: ContactAddressLocation) => change(location.formattedAddress, location));

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fail = () => {
      if (!signal.aborted) setStatus("error");
    };
    void attachAddressSearch(host.current!, locale, t.addressSearch, signal, select, fail)
      .then(invalidate => {
        if (signal.aborted) return;
        cancel.current = invalidate;
        setStatus("ready");
      }).catch(fail);
    return () => controller.abort();
  }, [locale, t.addressSearch]);

  return (
    <div className={styles.field}>
      {status === "loading" && (
        <div role="status" aria-busy="true" aria-label={strings.common.loading}><SkeletonField /></div>
      )}
      <div ref={host} dir={dir} className={styles.addressSearch} hidden={status !== "ready"} />
      {status === "error" && <span className={styles.fieldHint} role="status">{t.addressFallback}</span>}
      <label htmlFor="contactAddress">{t.fields.contactAddress} *</label>
      <input id="contactAddress" required value={value} placeholder={t.placeholders.contactAddress}
        onChange={event => {
          cancel.current?.();
          change(event.target.value);
        }} />
    </div>
  );
}
