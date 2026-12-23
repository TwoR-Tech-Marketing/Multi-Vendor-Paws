"use client";

import Link from "next/link";

import { Routes } from "@/constants/routes";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import { pendingService, type AddServiceOffer } from "../domain/add-service";
import { VENDOR_TYPES, type VendorType } from "../domain/vendor-type-config";
import { usePortalSession } from "./PortalSessionContext";
import styles from "./BusinessOverview.module.css";

function rejectedService(offer: AddServiceOffer) {
  return VENDOR_TYPES.find((type) => offer.typeStatus[type]?.status === "rejected");
}

/**
 * Dashboard entry for a second service: the offer, or where the application
 * stands. Shows nothing when the account cannot add one.
 */
export function AddServiceCard() {
  const { sections: t, vendorTypes } = useStrings();
  const { addService } = usePortalSession();
  if (!addService) return null;

  const pending = pendingService(addService);
  const rejected = rejectedService(addService);
  const named = (text: string, type: VendorType) =>
    text.replace("{service}", vendorTypes[type].label);
  const view = pending
    ? { title: named(t.pendingTitle, pending), text: t.pendingText, action: t.pendingOpen }
    : rejected
      ? { title: named(t.rejectedTitle, rejected), text: t.rejectedText, action: t.rejectedOpen }
      : { title: t.add, text: t.addText, action: t.add };

  return (
    <section className={`${styles.card} ${styles.offer}`} aria-label={view.title}>
      <div className={styles.offerText}>
        <h2 className={styles.cardTitle}>{view.title}</h2>
        <p className={styles.text}>{view.text}</p>
      </div>
      <Link href={Routes.vendor.services} className={styles.offerAction}>
        {view.action}
      </Link>
    </section>
  );
}
