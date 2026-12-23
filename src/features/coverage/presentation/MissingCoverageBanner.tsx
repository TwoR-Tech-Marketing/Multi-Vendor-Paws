"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { fetchMyDeliveryCoverage } from "@/features/coverage/application/coverage.api";
import { Routes } from "@/constants/routes";
import { usePortalSession } from "@/features/vendor/presentation/PortalSessionContext";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import styles from "./coverage.module.css";

export function MissingCoverageBanner() {
  const strings = useStrings();
  const { sessionKind, profile } = usePortalSession();
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (profile.vendorType !== "store" || (sessionKind !== "active" && sessionKind !== "pending")) return;
    let active = true;
    void fetchMyDeliveryCoverage().then(result => {
      if (active) setMissing(result.vendorType === "store" && !result.deliveryCoverage?.mode);
    }).catch(() => {
      if (active) setMissing(false);
    });
    return () => { active = false; };
  }, [sessionKind, profile.vendorType, profile.vendorId]);

  if (!missing || profile.vendorType !== "store") return null;

  return (
    <div className={styles.banner} role="status">
      <strong>{sessionKind === "pending" ? strings.coverage.pendingBanner : strings.coverage.missingBannerTitle}</strong>{" "}
      {sessionKind === "active" && <p>{strings.coverage.missingBannerMessage}</p>}
      <Link href={Routes.vendor.coverage}>{strings.coverage.missingBannerCta}</Link>
    </div>
  );
}
