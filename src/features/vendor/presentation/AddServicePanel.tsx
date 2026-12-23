"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { Routes } from "@/constants/routes";
import { AddType } from "@/features/auth/presentation/AddType";
import { VerifyEmail } from "@/features/auth/presentation/VerifyEmail";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import { canSetUpService, pendingService, type AddServiceOffer } from "../domain/add-service";
import { sectionHref } from "../domain/section-route";
import { VENDOR_TYPES } from "../domain/vendor-type-config";
import { usePortalSession } from "./PortalSessionContext";
import { ServiceCard } from "./ServiceCard";
import styles from "./BusinessOverview.module.css";

/** Every service of a single-type vendor, and the way to add one more. */
function ServiceList({ offer }: { offer: AddServiceOffer }) {
  const strings = useStrings();
  const { user, refreshStoreBranding } = usePortalSession();
  const t = strings.sections;
  const panel = useRef<HTMLElement>(null);
  const pending = pendingService(offer);

  // The page shows a skeleton first, so the browser cannot jump here by itself.
  useEffect(() => {
    if (window.location.hash === "#services") panel.current?.scrollIntoView?.({ block: "start" });
  }, []);

  return (
    <section ref={panel} id="services" className={styles.stack} aria-label={t.title}>
      <h2 className={styles.title}>{t.title}</h2>
      <div className={styles.cards}>
        {VENDOR_TYPES.map((type) => {
          const row = offer.typeStatus[type];
          if (!row) return null;
          return (
            <ServiceCard
              key={type}
              type={type}
              row={row}
              primary={type === offer.primaryType}
              documents={row.status === "pending"}
            >
              {canSetUpService(offer, type) && (
                <>
                  <p className={styles.text}>{t.pendingSetup}</p>
                  <div className={styles.links}>
                    <Link href={sectionHref(type, Routes.vendor.branches)}>{t.setup}</Link>
                  </div>
                </>
              )}
            </ServiceCard>
          );
        })}
      </div>
      {pending && (
        <p className={styles.text} role="status">
          {t.pendingText}
        </p>
      )}
      {offer.reason === "verify_email" && (
        <section className={styles.card} aria-label={t.verifyTitle}>
          <h3 className={styles.cardTitle}>{t.verifyTitle}</h3>
          <VerifyEmail email={user.email} onVerified={refreshStoreBranding} />
        </section>
      )}
      {offer.available && (
        <section className={styles.card}>
          <AddType
            session={offer}
            email={user.email}
            onSubmitted={refreshStoreBranding}
            onChanged={refreshStoreBranding}
          />
        </section>
      )}
    </section>
  );
}

/** Profile page entry for one more service. Shows nothing when it is not offered. */
export function AddServicePanel() {
  const strings = useStrings();
  const { addService, types, intake, isActiveVendor } = usePortalSession();
  if (addService) return <ServiceList offer={addService} />;
  if (!types || types.servicingOnly || !intake || !isActiveVendor) return null;
  return (
    <section className={`${styles.card} ${styles.offer}`}>
      <div className={styles.offerText}>
        <h2 className={styles.cardTitle}>{strings.sections.add}</h2>
        <p className={styles.text}>{strings.sections.addText}</p>
      </div>
      <Link href={Routes.vendor.dashboard} className={styles.offerAction}>
        {strings.sections.title}
      </Link>
    </section>
  );
}
