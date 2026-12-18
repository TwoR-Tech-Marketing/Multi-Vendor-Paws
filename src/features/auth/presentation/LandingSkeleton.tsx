"use client";

import { SkeletonAvatar, SkeletonButton, SkeletonIcon, SkeletonText } from "@/components/ui/skeleton";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import { PortalPreview } from "./PortalPreview";
import { publicPalette } from "./publicPalette";
import styles from "./landing.module.css";

export function LandingSkeleton() {
  const { common } = useStrings();
  return (
    <div className={styles.page} style={publicPalette} role="status" aria-busy="true" aria-label={common.loading}>
      <div className={styles.header}>
        <SkeletonAvatar />
        <SkeletonText width="35%" />
        <SkeletonIcon />
        <SkeletonIcon />
      </div>
      <div className={styles.hero}>
        <div>
          <SkeletonText size="xl" width="90%" />
          <SkeletonText size="xl" width="75%" />
          <p>
            <SkeletonText />
            <SkeletonText width="80%" />
          </p>
          <div className={styles.actions}>
            <SkeletonButton width="40%" />
            <SkeletonButton width="30%" />
          </div>
          <ul className={styles.proof}>
            {[1, 2, 3].map((key) => <li key={key}><SkeletonText width="65%" /></li>)}
          </ul>
        </div>
        <PortalPreview loading />
      </div>
    </div>
  );
}
