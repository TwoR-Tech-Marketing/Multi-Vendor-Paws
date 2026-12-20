"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { TP_COLOR_VALUES } from "@/shared/theme/tokens.generated";
import { connectCoverageMap } from "../application/coverage-map";
import type { Zone } from "../domain/form";
import { MapSkeleton } from "./CoverageSkeleton";
import styles from "./coverage.module.css";

type Props = Zone & {
  pinLabel?: string;
  deliveryControls?: boolean;
  onPick: (lat: number, lng: number) => void;
};

export function CoverageMap({ lat, lng, radiusMeters, pinLabel, deliveryControls = false, onPick }: Props) {
  const strings = useStrings();
  const t = strings.coverage;
  const { theme, resolvedMode, locale, dir } = usePreferences();
  const pinOnly = !!pinLabel;
  const host = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLDivElement>(null);
  const update = useRef<((zone: Zone) => void) | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [searchError, setSearchError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [location, setLocation] = useState<"locating" | "denied" | "unavailable" | null>(null);
  const request = useRef(0);
  const sync = useEffectEvent(() => update.current?.({ lat, lng, radiusMeters }));
  const pick = useEffectEvent((lat: number, lng: number) => {
    request.current++;
    setLocation(null);
    onPick(lat, lng);
  });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    function fail() {
      if (!signal.aborted) {
        update.current = null;
        setStatus("error");
        controller.abort();
      }
    }
    void connectCoverageMap(host.current!, deliveryControls ? search.current : null, {
      pinOnly, colors: TP_COLOR_VALUES[theme][resolvedMode], locale, placeholder: t.address,
      onPick: (lat, lng) => pick(lat, lng),
      onSearchError: () => setSearchError(true),
      onSearchReady: () => setSearchError(false),
      onMapError: fail,
    }, signal).then(render => {
      if (signal.aborted) return;
      update.current = render;
      sync();
      setStatus("ready");
    }).catch(fail);
    return () => {
      controller.abort();
      update.current = null;
    };
  }, [attempt, pinOnly, deliveryControls, theme, resolvedMode, locale, t.address]);

  useEffect(() => { update.current?.({ lat, lng, radiusMeters }); }, [lat, lng, radiusMeters]);
  useEffect(() => () => { request.current++; }, []);

  function locate() {
    if (!navigator.geolocation) return setLocation("unavailable");
    const id = ++request.current;
    setLocation("locating");
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (id !== request.current) return;
          setLocation(null);
          onPick(coords.latitude, coords.longitude);
        },
        error => {
          if (id === request.current) setLocation(error.code === 1 ? "denied" : "unavailable");
        },
        { timeout: 10000 },
      );
    } catch {
      setLocation("unavailable");
    }
  }

  return (
    <div className={styles.mapBlock} data-preview={pinOnly}>
      {status === "loading" && <MapSkeleton controls={deliveryControls} />}
      <div hidden={status === "loading" || (!deliveryControls && status === "ready")}>
        {deliveryControls && <div className={styles.toolbar}>
          <div ref={search} className={styles.search} dir={dir} hidden={status === "error"} />
          <button type="button" className={styles.modeButton} disabled={location === "locating"} onClick={locate}>
            {location === "locating" ? t.locating : t.location}
          </button>
        </div>}
        {location && location !== "locating" && <p role="alert" className={styles.hint}>{t[location]}</p>}
        {status === "error" ? (
          <div className={styles.mapFallback} role="alert">
            <p className={styles.hint}>{t.mapsLoadError}</p>
            <button type="button" className={styles.modeButton} onClick={() => {
              setStatus("loading");
              setSearchError(false);
              setAttempt(value => value + 1);
            }}>{strings.common.retry}</button>
          </div>
        ) : (
          <p className={styles.hint} role="status">{searchError ? t.placesError : t.mapHint}</p>
        )}
      </div>
      <div ref={host} className={styles.mapFrame} hidden={status === "error"}
        data-loading={status === "loading"} role="region" aria-label={pinLabel ?? t.modeZone} />
    </div>
  );
}
