"use client";

import { useCallback, useEffect, useState } from "react";

import { LoadErrorState } from "@/components/ui/error-state/LoadErrorState";
import { toLoadErrorView } from "@/components/ui/error-state/load-error";
import { MissingCoverageBanner } from "@/features/coverage/presentation/MissingCoverageBanner";
import { PendingBranchesHint } from "@/features/branches/presentation/PendingBranchesHint";
import {
  fetchVendorProfileFromApi,
  isProfileHistoryAvailable,
} from "@/features/vendor/application/vendor-profile.api";
import type {
  VendorProfileChangeRequest,
  VendorStoreProfile,
} from "@/features/vendor/domain/types";
import { AccountStatusBanner } from "@/features/vendor/presentation/AccountStatusBanner";
import { AddServicePanel } from "@/features/vendor/presentation/AddServicePanel";
import { ProfileActiveSessionCard } from "@/features/vendor/presentation/ProfileActiveSessionCard";
import { ProfileHistorySection } from "@/features/vendor/presentation/ProfileHistorySection";
import { ProfileStoreForm } from "@/features/vendor/presentation/ProfileStoreForm";
import { RejectedReapplyForm } from "@/features/vendor/presentation/RejectedReapplyForm";
import { VendorDocumentsSection } from "@/features/vendor/presentation/VendorDocumentsSection";
import { usePortalSession } from "@/features/vendor/presentation/PortalSessionContext";
import { ProfileSkeleton } from "@/features/vendor/presentation/ProfileSkeleton";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import portalStyles from "./portal.module.css";
import styles from "./profile.module.css";

export function ProfileSection() {
  const strings = useStrings();
  const { profile, types, sessionKind, refreshStoreBranding } = usePortalSession();
  const [storeProfile, setStoreProfile] = useState<VendorStoreProfile | null>(null);
  const [pendingChange, setPendingChange] =
    useState<VendorProfileChangeRequest | null>(null);
  const [lastRejectedChange, setLastRejectedChange] =
    useState<VendorProfileChangeRequest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadFailure, setLoadFailure] = useState<unknown>(null);

  const needsStoreProfile =
    sessionKind === "active" ||
    sessionKind === "pending" ||
    sessionKind === "rejected" ||
    sessionKind === "suspended";

  const loadProfile = useCallback(async () => {
    if (!needsStoreProfile) {
      setIsLoading(false);
      return;
    }

    setLoadError(null);
    setLoadFailure(null);

    try {
      const {
        profile: nextProfile,
        pendingChange: pending,
        lastRejectedChange: rejected,
      } = await fetchVendorProfileFromApi();

      setStoreProfile(nextProfile);
      setPendingChange(pending);
      setLastRejectedChange(rejected);
      await refreshStoreBranding();
    } catch (failure) {
      setLoadFailure(failure);
      setLoadError(strings.errors.generic);
    } finally {
      setIsLoading(false);
    }
  }, [needsStoreProfile, refreshStoreBranding, strings.errors.generic]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProfile();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadProfile]);

  if (isLoading) {
    return <ProfileSkeleton />;
  }

  if (sessionKind === "rejected") {
    return (
      <div className={styles.profileStack}>
        <AccountStatusBanner sessionKind={sessionKind} profile={profile} />
        <PendingBranchesHint showLink />
        <RejectedReapplyForm
          profile={profile}
          storedProviderProfile={storeProfile?.providerProfile}
        />
        <VendorDocumentsSection />
        <ProfileActiveSessionCard />
      </div>
    );
  }

  if (sessionKind === "banned") {
    return (
      <div className={styles.profileStack}>
        <AccountStatusBanner sessionKind={sessionKind} profile={profile} />
        <ProfileActiveSessionCard />
      </div>
    );
  }

  if (loadError || !storeProfile) {
    const view = toLoadErrorView(loadFailure, strings, loadError ?? strings.errors.generic);
    return (
      <div className={portalStyles.panel}>
        {sessionKind === "pending" && <MissingCoverageBanner />}
        <LoadErrorState
          view={view}
          strings={strings}
          onRetry={() => void loadProfile()}
        />
      </div>
    );
  }

  const isSuspended = sessionKind === "suspended";
  const canSubmit = sessionKind === "active";

  return (
    <div className={styles.profileStack}>
      <AccountStatusBanner sessionKind={sessionKind} profile={profile} />
      {sessionKind === "pending" && <MissingCoverageBanner />}
      <PendingBranchesHint showLink />
      <AddServicePanel />

      <ProfileStoreForm
        strings={strings}
        profile={storeProfile}
        pendingChange={pendingChange}
        lastRejectedChange={lastRejectedChange}
        disabled={!canSubmit}
        lockedReason={canSubmit ? null : isSuspended ? "suspended" : "notApproved"}
        onSubmitted={loadProfile}
      />

      {isProfileHistoryAvailable() ? (
        <ProfileHistorySection
          reloadKey={`${pendingChange?.id ?? ""}:${lastRejectedChange?.id ?? ""}`}
        />
      ) : null}

      {!types && !isSuspended ? <VendorDocumentsSection /> : null}

      <ProfileActiveSessionCard />
    </div>
  );
}
