import { CoverageMap } from "@/features/coverage/presentation/CoverageMap";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import type { ContactAddressLocation } from "../domain/types";
import { invalidProps, SignupFieldError } from "./SignupFieldError";
import { useBusinessAddress } from "./useBusinessAddress";
import styles from "./auth.module.css";

type Props = {
  value: string;
  location?: ContactAddressLocation;
  error?: string;
  setPending: (pending: boolean) => void;
  change: (address: string, location?: ContactAddressLocation) => void;
};

export function BusinessAddress({ value, location, error, setPending, change }: Props) {
  const { signup: t, coverage } = useStrings();
  const { locale, dir } = usePreferences();
  const { options, active, setActive, status, edit, pick, dismiss, move } = useBusinessAddress(locale, change, setPending);
  const open = options.length > 0;
  const busy = status === "locating" || status === "selecting";

  function navigate(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") dismiss();
    else if (event.key === "Enter" && options[active]) void pick(options[active]);
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const next = event.key === "ArrowDown" ? (active + 1) % options.length :
        active <= 0 ? options.length - 1 : active - 1;
      setActive(next);
      document.getElementById("address-option-" + next)?.scrollIntoView({ block: "nearest" });
    } else return;
    event.preventDefault();
  }

  return (
    <div className={styles.field} dir={dir}>
      <label htmlFor="contactAddress">{t.fields.contactAddress} *</label>
      <div className={styles.addressSearch}>
        <input id="contactAddress" required value={value} placeholder={t.placeholders.contactAddress}
          {...invalidProps("contactAddress", error)}
          role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open}
          aria-controls={open ? "address-options" : undefined} aria-busy={busy}
          aria-activedescendant={active >= 0 ? "address-option-" + active : undefined}
          onChange={event => edit(event.target.value)} onBlur={dismiss} onKeyDown={navigate} />
        {open && (
          <div className={styles.suggestions}>
            <div id="address-options" role="listbox" aria-label={t.addressSuggestions}>
              {options.map((option, index) => (
                <div key={index} id={"address-option-" + index} role="option"
                  aria-selected={active === index} onMouseDown={event => event.preventDefault()}
                  onClick={() => void pick(option)}>
                  {option.label}
                </div>
              ))}
            </div>
            <small translate="no">{t.mapsAttribution}</small>
          </div>
        )}
      </div>
      <SignupFieldError field="contactAddress" message={error} />
      <button type="button" className={styles.btnSecondary} disabled={busy} onClick={() => void pick()}>
        {status === "locating" ? coverage.locating : coverage.location}
      </button>
      {(status === "addressFallback" || status === "locationFailed") &&
        <span className={styles.fieldHint} role="status">{t[status]}</span>}
      {location && (
        <>
          <span className={styles.fieldHint}>{t.pinHint}</span>
          <CoverageMap lat={location.lat} lng={location.lng} radiusMeters={0}
            pinLabel={t.fields.contactAddress} onPick={(lat, lng) => move({ ...location, lat, lng })} />
        </>
      )}
    </div>
  );
}
