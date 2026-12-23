"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useMemo, type ReactNode } from "react";

import { Routes } from "@/constants/routes";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import { setPreparing } from "../application/section-scope";
import { canSetUpService } from "../domain/add-service";
import { isKnownVendorType, type VendorType } from "../domain/vendor-type-config";
import { PortalSessionOverride, usePortalSession } from "./PortalSessionContext";
import { PreparedServiceContext } from "./useServiceLink";
import styles from "./BusinessOverview.module.css";

/** Branch pages of the service a single-type vendor has applied for. */
function PreparedService({ type, children }: { type: VendorType; children: ReactNode }) {
  const session = usePortalSession();
  const { sections, vendorTypes } = useStrings();
  // Runs before the pages below load their data.
  useLayoutEffect(() => {
    setPreparing(type);
    return () => setPreparing();
  }, [type]);
  const value = useMemo(
    () => ({
      ...session,
      profile: { ...session.profile, vendorType: type },
      sessionKind: "pending" as const,
      isActiveVendor: false,
    }),
    [session, type],
  );
  return (
    <PortalSessionOverride value={value}>
      <div className={styles.page}>
        <section className={`${styles.card} ${styles.offer}`} role="status">
          <div className={styles.offerText}>
            <h2 className={styles.cardTitle}>
              {sections.settingUp.replace("{service}", vendorTypes[type].label)}
            </h2>
            <p className={styles.text}>{sections.settingUpText}</p>
          </div>
          <div className={styles.links}>
            <Link href={Routes.vendor.services}>{sections.settingUpBack}</Link>
          </div>
        </section>
        {children}
      </div>
    </PortalSessionOverride>
  );
}

/**
 * Opens the branch pages for the service named in the address while it waits
 * for approval. Without one the pages belong to the vendor's own service.
 */
export function ServiceSetupScope({ children }: { children: ReactNode }) {
  const requested = useSearchParams().get("serviceType");
  const { types, addService, profile, isActiveVendor } = usePortalSession();
  if (!types && canSetUpService(addService, requested)) {
    return (
      <PreparedServiceContext.Provider value={requested}>
        <PreparedService key={requested} type={requested}>
          {children}
        </PreparedService>
      </PreparedServiceContext.Provider>
    );
  }
  const waiting =
    types && !isActiveVendor && isKnownVendorType(profile.vendorType) ? profile.vendorType : undefined;
  return (
    <PreparedServiceContext.Provider value={waiting}>{children}</PreparedServiceContext.Provider>
  );
}
