import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemedSvgIcon } from "@/components/ui/themed-icon/ThemedIcon";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { sectionHref, sectionScreen } from "../domain/section-route";
import { isKnownVendorType } from "../domain/vendor-type-config";
import { usePortalSession } from "./PortalSessionContext";
import type { PortalNavItem } from "./portal-nav";
import styles from "./sidebar.module.css";

type Props = {
  item: PortalNavItem;
  isLast: boolean;
  onClose: () => void;
};

export function PortalSidebarItem({ item, isLast, onClose }: Props) {
  const pathname = usePathname();
  const strings = useStrings();
  const { types, profile, sessionKind, isActiveVendor } = usePortalSession();
  const currentScreen = sectionScreen(pathname);
  const isActive = types && sessionKind === "pending" ? currentScreen === item.id :
    item.href !== null &&
    (pathname === item.href || pathname.startsWith(`${item.href}/`));
  const isLocked =
    item.comingSoon || (!types && item.requiresActiveAccount && !isActiveVendor &&
      !(item.id === "stays" && sessionKind === "suspended"));
  const iconTone = isActive ? "accent" : "default";

  const itemClassName = [
    styles.navItem,
    isActive ? styles.navItemActive : "",
    isLocked ? styles.navItemLocked : "",
  ]
    .filter(Boolean)
    .join(" ");

  const itemContent = (
    <>
      <ThemedSvgIcon
        src={item.icon}
        className={styles.navIcon}
        tone={iconTone}
        width={22}
        height={22}
      />
      <span className={styles.navLabel}>{item.label}</span>
      {item.comingSoon ? (
        <span className={styles.navBadge}>{strings.nav.comingSoon}</span>
      ) : null}
    </>
  );

  return (
    <div className={styles.navGroup}>
      {isLocked || item.href === null ? (
        <span
          className={itemClassName}
          title={item.comingSoon ? strings.nav.comingSoon : strings.nav.lockedHint}
          aria-disabled="true"
        >
          {itemContent}
        </span>
      ) : (
        <Link
          href={types && isKnownVendorType(profile.vendorType) ? sectionHref(profile.vendorType, item.href) : item.href}
          prefetch
          scroll={false}
          className={itemClassName}
          onClick={onClose}
          aria-current={isActive ? "page" : undefined}
        >
          {itemContent}
        </Link>
      )}

      {!isLast ? <span className={styles.navRule} aria-hidden /> : null}
    </div>
  );
}
