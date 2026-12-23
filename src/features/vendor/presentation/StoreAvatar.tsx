import Image from "next/image";
import styles from "./portal.module.css";

export function StoreAvatar({ logoUrl, initials }: { logoUrl: string | null; initials: string }) {
  return logoUrl ? (
    <Image src={logoUrl} alt="" width={48} height={48} className={styles.storeAvatarImage} unoptimized />
  ) : (
    <span className={styles.storeAvatarInitials}>{initials}</span>
  );
}
