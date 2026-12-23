"use client";

import {
  SkeletonAvatar,
  SkeletonBox,
  SkeletonFormField,
  SkeletonText,
} from "@/components/ui/skeleton";
import { PreferencesProvider, useStrings } from "@/shared/preferences/PreferencesContext";

import { publicPalette } from "./publicPalette";
import styles from "./auth.module.css";
import skeletonStyles from "./authSkeleton.module.css";

export function AuthPageSkeleton() {
  return (
    <PreferencesProvider>
      <AuthPlaceholder />
    </PreferencesProvider>
  );
}

function AuthPlaceholder() {
  const strings = useStrings();
  return (
    <main className={styles.page} style={publicPalette} role="status" aria-busy="true" aria-label={strings.common.loading}>
      <section className={`${styles.card} ${skeletonStyles.card}`}>
        <div className={skeletonStyles.brand}>
          <div className={skeletonStyles.lockup}>
            <SkeletonAvatar />
            <SkeletonText width="45%" />
          </div>
          <SkeletonText size="xl" width="60%" className={skeletonStyles.title} />
          <SkeletonText size="sm" width="85%" />
        </div>

        <SkeletonFormField labelWidth="28%" className={skeletonStyles.fieldGroup} />
        <SkeletonFormField labelWidth="32%" className={skeletonStyles.fieldGroup} />

        <SkeletonBox className={skeletonStyles.submit} height="var(--space-12)" borderRadius="var(--radius-full)" />
        <SkeletonText size="sm" width="70%" className={skeletonStyles.footer} />
      </section>
    </main>
  );
}
