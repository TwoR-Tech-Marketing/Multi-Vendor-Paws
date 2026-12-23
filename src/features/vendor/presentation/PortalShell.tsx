"use client";

import { PendingBranchesHint } from "@/features/branches/presentation/PendingBranchesHint";
import { selectNumber } from "./selectNumber";
import { SetupProgress } from "./SetupProgress";
import { UnreadCount, useUnreadCount } from "./NotificationBellButton";
import { canOpen } from "../domain/type-session";
import { SectionBoundary } from "./SectionBoundary";
import { usePortalSession } from "./PortalSessionContext";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { resolvePortalPageMeta } from "@/features/vendor/presentation/portal-nav";
import { PortalHeaderActionsProvider } from "@/features/vendor/presentation/PortalHeaderActionsContext";
import { PortalSidebar } from "@/features/vendor/presentation/PortalSidebar";
import { PortalTopbar } from "@/features/vendor/presentation/PortalTopbar";
import { usePortalCanGoBack } from "@/features/vendor/presentation/usePortalCanGoBack";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import styles from "./portal.module.css";

type PortalShellProps = {
  children: ReactNode;
};

export function PortalShell({ children }: PortalShellProps) {
  const pathname = usePathname();
  const strings = useStrings();
  const canGoBack = usePortalCanGoBack();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const { profile, types } = usePortalSession();
  const unread = useUnreadCount(!types || canOpen(types, profile.vendorType, "notifications"));
  const pageMeta = resolvePortalPageMeta(pathname, strings, profile.vendorType);

  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);
  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const [drawerPath, setDrawerPath] = useState(pathname);
  if (drawerPath !== pathname) {
    setDrawerPath(pathname);
    setIsDrawerOpen(false);
  }

  useEffect(() => {
    document.body.style.overflow = isDrawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isDrawerOpen]);

  return (
    <div className={styles.shell} onFocusCapture={selectNumber}>
      <a href="#portal-main" className={styles.skipLink}>
        {strings.portal.skipToContent}
      </a>
      <div
        className={`${styles.backdrop} ${isDrawerOpen ? styles.backdropVisible : ""}`}
        onClick={closeDrawer}
        aria-hidden="true"
      />

      <UnreadCount.Provider value={unread}>
        <SetupProgress>
          <PortalHeaderActionsProvider>
            <PortalSidebar isOpen={isDrawerOpen} onClose={closeDrawer} />

            <div className={styles.main}>
              <PortalTopbar
                title={pageMeta.title}
                subtitle={pageMeta.subtitle}
                showBack={canGoBack}
                onMenuOpen={openDrawer}
                isMenuOpen={isDrawerOpen}
              />
              <main id="portal-main" className={styles.content} tabIndex={-1}>
                {types && <PendingBranchesHint />}
                {types ? <SectionBoundary types={types} pathname={pathname}>{children}</SectionBoundary> : children}
              </main>
            </div>
          </PortalHeaderActionsProvider>
        </SetupProgress>
      </UnreadCount.Provider>
    </div>
  );
}
