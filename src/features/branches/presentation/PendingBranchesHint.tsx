"use client";

import Link from "next/link";
import { Routes } from "@/constants/routes";
import { sectionHref, sectionScreen } from "@/features/vendor/domain/section-route";
import { canOpen } from "@/features/vendor/domain/type-session";
import { isKnownVendorType } from "@/features/vendor/domain/vendor-type-config";
import { usePortalSession } from "@/features/vendor/presentation/PortalSessionContext";
import { useSetupProgress } from "@/features/vendor/presentation/useSetupProgress";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import styles from "./branches.module.css";

export function PendingBranchesHint() {
  const { sections } = useStrings();
  const { profile, types, invalidSection } = usePortalSession();
  const { branchId } = useSetupProgress();
  const type = profile.vendorType;
  if (!types || invalidSection || !isKnownVendorType(type)) return null;
  const row = types.typeStatus[type];
  if (!row?.missing || !canOpen(types, type, "documents") || row.status !== "pending") return null;
  if (!row.missing.length) return <div className={styles.hint} role="status">{sections.reviewing}</div>;

  const paths = Routes.vendor;
  const detail = branchId ? paths.branchDetail(branchId) : paths.branches;
  const units = branchId ? paths.stayUnits(branchId) : paths.branches;
  const targets = {
    branch: paths.branches, service: detail, serviceArea: detail,
    hours: branchId ? paths.branchAvailability(branchId) : paths.branches,
    unit: units, stayPolicy: units, coverage: paths.coverage, document: paths.profile,
  };
  const links = (Object.keys(targets) as Array<keyof typeof targets>).flatMap(key => {
    const target = targets[key];
    const screen = sectionScreen(target);
    if (!row.missing?.includes(key) || !screen || !canOpen(types, type, screen)) return [];
    return [<Link key={key} href={sectionHref(type, target)}>{sections.missing[key]}</Link>];
  });
  return links.length ? <div className={styles.hint} role="status"><strong>{sections.finish}</strong>{links}</div> : null;
}
