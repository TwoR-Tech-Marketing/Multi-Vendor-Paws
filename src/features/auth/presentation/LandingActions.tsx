import Link from "next/link";
import { SkeletonBox } from "@/components/ui/skeleton";
import { Routes } from "@/constants/routes";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import type { VendorSessionDto } from "../domain/session-dto";
import styles from "./landing.module.css";

export function LandingActions({ session, hero }: { session?: VendorSessionDto | null; hero?: boolean }) {
  const { landing, auth, common } = useStrings();
  if (session === undefined) {
    return (
      <div className={styles.actions} role="status" aria-busy="true" aria-label={common.loading}>
        <SkeletonBox height="var(--space-12)" borderRadius="var(--radius-control)" width="11rem" />
        {hero && <SkeletonBox height="var(--space-12)" borderRadius="var(--radius-control)" width="6rem" />}
      </div>
    );
  }
  if (session) {
    return <Link className={styles.primary} href={Routes.vendor.dashboard}>{landing.dashboard}</Link>;
  }
  return (
    <>
      <Link className={styles.primary} href={Routes.auth.register}>{landing.partner}</Link>
      {hero && <Link className={styles.secondary} href={Routes.auth.login}>{auth.signIn}</Link>}
    </>
  );
}
