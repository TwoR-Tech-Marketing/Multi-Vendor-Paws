import Link from "next/link";

import { Routes } from "@/constants/routes";
import { formatEgp } from "@/features/products/domain/currency";
import { sectionHref } from "@/features/vendor/domain/section-route";
import { canOpen, type TypeSession } from "@/features/vendor/domain/type-session";
import { isKnownVendorType, isScreenVisible } from "@/features/vendor/domain/vendor-type-config";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

import portalStyles from "@/features/vendor/presentation/portal.module.css";
import styles from "./settings.module.css";

type SettingsStoreSnapshotPanelProps = {
  strings: AppStrings;
  productCount: number;
  openOrders: number;
  netEarningsPiastres: number;
  isActiveVendor: boolean;
  /** Store when omitted. Providers have no products or orders cards. */
  vendorType?: string;
  types?: TypeSession;
  /** Portal language for money formatting. Defaults to English. */
  locale?: AppLocale;
};

export function SettingsStoreSnapshotPanel({
  strings,
  productCount,
  openOrders,
  netEarningsPiastres,
  isActiveVendor,
  vendorType,
  types,
  locale = "en",
}: SettingsStoreSnapshotPanelProps) {
  const t = strings.settings;
  const href = (screen: "products" | "orders" | "earnings") => {
    if (!types) return Routes.vendor[screen];
    return isKnownVendorType(vendorType) && canOpen(types, vendorType, screen)
      ? sectionHref(vendorType, Routes.vendor[screen]) : undefined;
  };
  const productsHref = href("products");
  const ordersHref = href("orders");
  const earningsHref = href("earnings");
  const showProducts = isScreenVisible(vendorType, "products");
  const showOrders = isScreenVisible(vendorType, "orders");

  return (
    <article className={portalStyles.panel} aria-labelledby="settings-snapshot-title">
      <h2 id="settings-snapshot-title" className={styles.panelTitle}>
        {t.snapshotTitle}
      </h2>

      <div className={styles.snapshotGrid}>
        {showProducts && productsHref ? (
          <Link href={productsHref} className={styles.snapshotCard}>
            <span className={styles.snapshotLabel}>{t.snapshotProducts}</span>
            <p className={styles.snapshotValue}>{productCount}</p>
          </Link>
        ) : null}
        {!showOrders ? null : isActiveVendor && ordersHref ? (
          <Link href={ordersHref} className={styles.snapshotCard}>
            <span className={styles.snapshotLabel}>{t.snapshotOpenOrders}</span>
            <p className={styles.snapshotValue}>{openOrders}</p>
          </Link>
        ) : (
          <div className={styles.snapshotCard}>
            <span className={styles.snapshotLabel}>{t.snapshotOpenOrders}</span>
            <p className={styles.snapshotValue}>{openOrders}</p>
          </div>
        )}
        {isActiveVendor && earningsHref ? (
          <Link
            href={earningsHref}
            className={`${styles.snapshotCard} ${styles.snapshotCardHighlight}`}
          >
            <span className={styles.snapshotLabel}>{t.snapshotNetEarnings}</span>
            <p className={styles.snapshotValue}>{formatEgp(netEarningsPiastres, locale)}</p>
          </Link>
        ) : (
          <div className={`${styles.snapshotCard} ${styles.snapshotCardHighlight}`}>
            <span className={styles.snapshotLabel}>{t.snapshotNetEarnings}</span>
            <p className={styles.snapshotValue}>{formatEgp(netEarningsPiastres, locale)}</p>
          </div>
        )}
      </div>

      {!isActiveVendor ? (
        <p className={styles.hint}>{t.snapshotInactiveHint}</p>
      ) : null}
    </article>
  );
}
