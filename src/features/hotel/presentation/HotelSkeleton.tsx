"use client";

import { SkeletonText, SkeletonButton, SkeletonFormField } from "@/components/ui/skeleton";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import s from "@/features/branches/presentation/branches.module.css";

export type Screen = "setup" | "calendar" | "stays" | "detail" | "overview";

export function HotelSkeleton({ screen }: { screen: Screen }) {
  const strings = useStrings();
  const tabs = screen === "stays" ? 5 : screen === "overview" ? 3 : 2;
  return <section className={s.panel} role="status" aria-busy="true" aria-label={strings.common.loading}>
    <div className={s.actions}>
      {Array.from({ length: tabs }, (_, i) => <SkeletonButton key={i} />)}
    </div>
    {screen !== "overview" && Array.from({ length: screen === "calendar" ? 7 : 3 }, (_, i) =>
      <div className={s.card} key={i}>
        <SkeletonText size="lg" width="40%" />
        <SkeletonText width="65%" />
        <SkeletonText width="50%" />
        {screen === "setup" && <SkeletonButton />}
      </div>)}
    {screen === "calendar" && <div className={s.fieldGrid}>
      {Array.from({ length: 4 }, (_, i) => <SkeletonFormField key={i} />)}
    </div>}
  </section>;
}

export function HotelLoading({ screen, error, retry }: {
  screen: Screen; error: string | null; retry: () => void;
}) {
  const strings = useStrings();
  return error ? <div className={s.panel}>
    <p className={s.alertError} role="alert">{error}</p>
    <button className={s.secondaryButton} onClick={retry}>{strings.common.retry}</button>
  </div> : <HotelSkeleton screen={screen} />;
}
