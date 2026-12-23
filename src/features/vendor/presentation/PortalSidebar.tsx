"use client";

import Link from "next/link";
import { Routes } from "@/constants/routes";
import { PortalSidebarItem } from "./PortalSidebarItem";
import { useSetupProgress } from "./useSetupProgress";
import { SectionPicker } from "./SectionPicker";
import { canOpenPage } from "./can-open-page";
import { canOpen } from "../domain/type-session";

import { ThemedSvgIcon } from "@/components/ui/themed-icon/ThemedIcon";
import { portalNavAssets } from "@/features/vendor/presentation/portal-assets";
import { getPortalSidebarNavItems } from "@/features/vendor/presentation/portal-nav";
import { usePortalSignOut } from "@/features/vendor/presentation/PortalSignOutContext";
import { usePortalSession } from "@/features/vendor/presentation/PortalSessionContext";
import { IconClose } from "@/features/vendor/presentation/PortalNavIcons";
import { BrandMark } from "@/shared/components/BrandLogo";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import styles from "./sidebar.module.css";

type PortalSidebarProps = {
  isOpen: boolean;
  onClose: () => void;
};

export function PortalSidebar({ isOpen, onClose }: PortalSidebarProps) {
  const strings = useStrings();
  const { sessionKind, isLoggingOut, profile, types } = usePortalSession();
  const { branchId } = useSetupProgress();
  const navItems = getPortalSidebarNavItems(strings, profile.vendorType, !!types,
    types && sessionKind === "pending" ? { branchId } : undefined)
    .filter(item => !types || (item.id === "settings" && item.href
      ? canOpenPage(types, profile.vendorType, item.href)
      : canOpen(types, profile.vendorType, item.id)));
  const { requestSignOut } = usePortalSignOut();

  const settings = navItems.find(item => item.id === "settings");
  const scrollItems = navItems.filter(item => item.id !== "settings");

  function onSignOutClick() {
    onClose();
    requestSignOut();
  }

  return (
    <aside
      className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ""}`}
      aria-label={strings.portal.navigationLabel}
    >
      <div className={styles.sidebarBg} aria-hidden />

      <div className={styles.sidebarInner}>
        <button
          type="button"
          className={styles.drawerClose}
          onClick={onClose}
          aria-label={strings.portal.closeMenu}
        >
          <IconClose />
        </button>

        <Link href={Routes.home} className={styles.logo} onClick={onClose} aria-label={strings.common.backToHome}>
          <BrandMark />
        </Link>

        <nav className={styles.navScroll}>
          {types && <SectionPicker types={types} selected={profile.vendorType} />}
          {scrollItems.map((item, index) => (
            <PortalSidebarItem key={item.id} item={item} isLast={index === scrollItems.length - 1} onClose={onClose} />
          ))}
        </nav>
        {settings && <PortalSidebarItem item={settings} isLast onClose={onClose} />}

        <button
          type="button"
          className={styles.logout}
          onClick={onSignOutClick}
          disabled={isLoggingOut}
        >
          <ThemedSvgIcon
            src={portalNavAssets.logout}
            className={styles.logoutIcon}
            tone="logout"
            width={18}
            height={18}
          />
          <span>
            {isLoggingOut ? strings.common.signingOut : strings.nav.logOut}
          </span>
        </button>
      </div>
    </aside>
  );
}
