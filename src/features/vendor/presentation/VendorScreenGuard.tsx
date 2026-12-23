"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { Routes } from "@/constants/routes";
import { canOpen } from "../domain/type-session";
import { ActiveVendorGuard } from "./ActiveVendorGuard";
import {
  getProviderConfig,
  type VendorScreenKey,
} from "@/features/vendor/domain/vendor-type-config";
import { PortalContentSkeleton } from "@/features/vendor/presentation/PortalContentSkeleton";
import { usePortalSession } from "@/features/vendor/presentation/PortalSessionContext";

type VendorScreenGuardProps = {
  screen: VendorScreenKey;
  children: ReactNode;
};

/**
 * Sends a vendor whose type does not have `screen` visible back to the
 * dashboard. UX only: the BFF and callables stay the authorization.
 */
export function VendorScreenGuard({ screen, children }: VendorScreenGuardProps) {
  const router = useRouter();
  const { profile, sessionKind, types } = usePortalSession();
  const config = getProviderConfig(profile.vendorType);
  const allowed = types ? canOpen(types,profile.vendorType,screen) : config.screens[screen] === "visible";

  useEffect(() => {
    if (!allowed) {
      router.replace(Routes.vendor.dashboard);
    }
  }, [allowed, router]);

  if (!allowed) {
    return <PortalContentSkeleton />;
  }

  const suspendedCheckout = screen === "stays" && sessionKind === "suspended";
  if (!types && config.screens.stays === "visible" && config.requiresActive.includes(screen) && !suspendedCheckout) {
    return <ActiveVendorGuard>{children}</ActiveVendorGuard>;
  }
  return children;
}
