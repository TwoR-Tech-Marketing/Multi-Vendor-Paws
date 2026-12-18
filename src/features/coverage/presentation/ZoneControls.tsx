import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { clampRadius, formatKm, presets, type Zone } from "../domain/form";
import { MAX_RADIUS_METERS, MIN_RADIUS_METERS } from "../domain/types";
import styles from "./coverage.module.css";

type Props = { zone: Zone; change: (patch: Partial<Zone>) => void };

export function ZoneControls({ zone, change }: Props) {
  const { locale, dir } = usePreferences();
  const t = useStrings().coverage;
  const km = (meters: number) => formatKm(meters, locale, t.radiusKm);
  return (
    <>
      <div className={styles.toolbar}>
        <label htmlFor="radius">{t.radiusLabel}</label>
        <output htmlFor="radius" className={styles.distance}>{km(zone.radiusMeters)}</output>
      </div>
      <input type="range" id="radius" dir={dir} className={styles.slider}
        min={MIN_RADIUS_METERS} max={MAX_RADIUS_METERS} step={500}
        value={zone.radiusMeters} aria-valuetext={km(zone.radiusMeters)}
        onChange={event => change({ radiusMeters: clampRadius(event.target.valueAsNumber) })} />
      <div className={styles.govList}>
        {presets.map(radiusMeters => (
          <button type="button" key={radiusMeters} className={styles.chip}
            aria-pressed={zone.radiusMeters === radiusMeters}
            onClick={() => change({ radiusMeters })}>{km(radiusMeters)}</button>
        ))}
      </div>
      <details className={styles.coordinates}>
        <summary>{t.coordinates}</summary>
        <div className={styles.fieldGrid}>
          {(["lat", "lng"] as const).map(key => (
            <label key={key}>
              {key === "lat" ? t.latLabel : t.lngLabel}
              <input type="number" step="any" dir="ltr" className={styles.input}
                value={Number.isFinite(zone[key]) ? zone[key] : ""}
                onChange={event => change({ [key]: event.target.valueAsNumber })} />
            </label>
          ))}
        </div>
      </details>
    </>
  );
}
