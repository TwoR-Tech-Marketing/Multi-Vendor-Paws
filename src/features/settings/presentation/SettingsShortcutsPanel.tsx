import Link from "next/link";
import { Routes } from "@/constants/routes";
import { sectionHref } from "@/features/vendor/domain/section-route";
import { canOpen, type TypeSession } from "@/features/vendor/domain/type-session";
import { isScreenVisible, isKnownVendorType, type VendorScreenKey } from "@/features/vendor/domain/vendor-type-config";
import type { AppStrings } from "@/shared/i18n/types";
import portalStyles from "@/features/vendor/presentation/portal.module.css";
import styles from "./settings.module.css";

type SettingsShortcutsPanelProps = {
  strings: AppStrings;
  isActiveVendor: boolean;
  vendorType?: string;
  types?: TypeSession;
  pending?: boolean;
  suspended?: boolean;
};

export function SettingsShortcutsPanel({
  strings, isActiveVendor, vendorType, types, pending, suspended,
}: SettingsShortcutsPanelProps) {
  const t = strings.settings;
  const paths = Routes.vendor;
  const available = (screen: VendorScreenKey) =>
    types ? canOpen(types, vendorType, screen) : isActiveVendor || (pending && screen === "coverage");
  const items: [VendorScreenKey, string, string?][] = [
    ["coverage", t.coverageShortcut, paths.coverage],
    ["earnings", t.shortcutsEarnings, paths.earnings],
    ["earnings", t.payouts, paths.payouts],
    ["earnings", strings.pages.deal.title, paths.deal],
    ["products", t.shortcutsProducts, paths.products],
    ["orders", t.shortcutsOrders, paths.orders],
  ];
  if (!isActiveVendor) {
    items.push(["settings", t.commissionTitle], ["settings", t.snapshotTitle]);
    items.push(["appointments", strings.refundPolicy.title]);
  }

  return (
    <article className={portalStyles.panel} aria-labelledby="settings-shortcuts-title">
      <h2 id="settings-shortcuts-title" className={styles.panelTitle}>
        {t.businessSettings}
      </h2>
      <div className={styles.shortcutsGrid}>
        {items.map(([screen, label, path]) => {
          if (!isScreenVisible(vendorType, screen)) return null;
          if (!path || !available(screen)) {
            return (
              <span key={label} className={styles.shortcutCard} aria-disabled="true">
                {label}<small>{suspended ? strings.accountStatus.suspended : t.afterApproval}</small>
              </span>
            );
          }
          const href = types && isKnownVendorType(vendorType) ? sectionHref(vendorType, path) : path;
          return <Link key={path} href={href} className={styles.shortcutCard}>{label}</Link>;
        })}
      </div>
    </article>
  );
}
