import { SkeletonButton, SkeletonField, SkeletonText } from "@/components/ui/skeleton";
import { Strings } from "@/constants/strings";

import styles from "./accountDeletion.module.css";

export function AccountDeletionSkeleton() {
  return (
    <div className={styles.stack} role="status" aria-busy="true" aria-label={Strings.common.loading}>
      <SkeletonText width="120px" size="sm" />
      <section className={styles.card}>
        <SkeletonText width="55%" size="md" />
        <SkeletonText width="100%" size="sm" />
        <SkeletonText width="90%" size="sm" />
        <SkeletonText width="95%" size="sm" />
        <SkeletonText width="70%" size="sm" />
        <SkeletonText width="85%" size="sm" />
      </section>
      <section className={styles.card}>
        <SkeletonText width="30%" size="md" />
        <SkeletonText width="45%" size="sm" />
        <SkeletonText width="60%" size="sm" />
        <SkeletonText width="50%" size="sm" />
        <SkeletonText width="55%" size="sm" />
        <SkeletonText width="40%" size="sm" />
        <SkeletonField />
        <SkeletonText width="65%" size="sm" />
        <SkeletonButton width="180px" />
      </section>
    </div>
  );
}
