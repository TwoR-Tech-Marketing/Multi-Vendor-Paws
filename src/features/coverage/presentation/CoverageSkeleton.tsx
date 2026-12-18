"use client";

import { SkeletonBox, SkeletonButton, SkeletonField, SkeletonText } from "@/components/ui/skeleton";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { presets } from "../domain/form";
import styles from "./coverage.module.css";

export function MapSkeleton({ controls = true }: { controls?: boolean }) {
  const strings = useStrings();
  return (
    <div role="status" aria-busy="true" aria-label={strings.common.loading}>
      <div hidden={!controls}>
        <div className={styles.toolbar}>
          <SkeletonField width="60%" />
          <SkeletonButton width="30%" />
        </div>
        <SkeletonText size="sm" />
      </div>
      <SkeletonBox className={styles.mapFrame} height="var(--coverage-height)" />
    </div>
  );
}

export function CoverageSkeleton() {
  const strings = useStrings();
  return (
    <div className={styles.panel} role="status" aria-busy="true" aria-label={strings.common.loading}>
      <SkeletonText size="lg" />
      <SkeletonText size="sm" />
      <div className={styles.modeRow}>
        <SkeletonButton width="30%" />
        <SkeletonButton width="30%" />
      </div>
      <MapSkeleton />
      <div className={styles.toolbar}>
        <SkeletonText size="md" />
        <SkeletonText size="sm" />
      </div>
      <SkeletonBox height="var(--tp-space-2)" />
      <div className={styles.govList}>
        {presets.map(value => <SkeletonButton key={value} width="var(--tp-space-16)" />)}
      </div>
      <SkeletonText size="sm" />
      <div className={styles.actions}><SkeletonButton width="30%" /></div>
    </div>
  );
}
