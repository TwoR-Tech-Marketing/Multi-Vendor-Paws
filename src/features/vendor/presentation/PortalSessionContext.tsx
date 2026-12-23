"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

import { setSection } from "../application/section-scope";
import { chooseSection } from "../domain/section-route";
import { readLastSection, rememberSection } from "../application/last-section";
import { isKnownVendorType } from "../domain/vendor-type-config";
import { Routes } from "@/constants/routes";
import type { PortalUserDto, VendorSessionDto } from "@/features/auth/domain/session-dto";
import type { VendorProfile } from "@/features/auth/domain/types";
import type { VendorSessionKind } from "@/features/auth/infrastructure/resolve-vendor-session";
import { goOfflineQuietly } from "@/features/telehealth/application/telehealth.api";
import { normalizeVendorType } from "@/features/vendor/domain/vendor-type-config";
import { PortalShellSkeleton } from "@/features/vendor/presentation/PortalShellSkeleton";
import { signOutVendor } from "@/lib/auth";
import { fetchCurrentSession, logoutServerSession } from "@/lib/auth-client";
import {
  saveVendorPreferences,
  syncSessionPreferences,
} from "@/features/settings/application/vendor-preferences.api";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import { mapSessionPreferences } from "@/shared/preferences/domain/session-preferences";
import type { PreferencesScope } from "@/shared/preferences/domain/types";
import { readCachedPreferences } from "@/shared/preferences/preferences-cache";

export type PortalSessionContextValue = {
  types?: VendorSessionDto["types"];
  intake?: boolean;
  invalidSection?: boolean;
  /** Set only for a single-type vendor who may add a second service. */
  addService?: VendorSessionDto["addService"];
  user: PortalUserDto;
  profile: VendorProfile;
  sessionKind: VendorSessionKind;
  isActiveVendor: boolean;
  /** True only when the session profile marks a test account. */
  isTestAccount: boolean;
  isLoggingOut: boolean;
  storeBranding: {
    storeName: string;
    logoUrl: string | null;
  };
  /** "account" when appearance and language changes are saved on the account. */
  preferencesScope: PreferencesScope;
  /** True once the account stores preferences. */
  preferencesSet: boolean;
  refreshStoreBranding: () => Promise<void>;
  signOut: () => Promise<void>;
};

const PortalSessionContext = createContext<PortalSessionContextValue | null>(null);

export function usePortalSession(): PortalSessionContextValue {
  const value = useContext(PortalSessionContext);
  if (!value) {
    throw new Error("usePortalSession must be used within PortalSessionProvider");
  }
  return value;
}

/** Replaces the session for one part of the page, such as setting up a new service. */
export function PortalSessionOverride({
  value,
  children,
}: {
  value: PortalSessionContextValue;
  children: ReactNode;
}) {
  return <PortalSessionContext.Provider value={value}>{children}</PortalSessionContext.Provider>;
}

type PortalSessionProviderProps = {
  children: ReactNode;
};

function mapSessionDto(dto: VendorSessionDto, current?: string): PortalSessionContextValue {
  const types = dto.types;
  const requested = types ? new URLSearchParams(window.location.search).get("serviceType") : null;
  const selected =
    types && chooseSection(types, window.location.pathname, current ?? requested, readLastSection(dto.user.uid));
  const type = isKnownVendorType(selected) && types?.typeStatus[selected] ? selected : undefined;
  const row = type && types?.typeStatus[type];
  const kind =
    row && row.status !== "approved" && types?.accountStatus !== "suspended" ? row.status : dto.sessionKind;
  return {
    types,
    intake: dto.intake,
    invalidSection: !!types && !type,
    ...(!types && dto.addService ? { addService: dto.addService } : {}),
    user: dto.user,
    profile: type ? { ...dto.profile, vendorType: type } : dto.profile,
    sessionKind: kind,
    isActiveVendor: kind === "active" && (!types || row?.effective === "approved"),
    isTestAccount: dto.profile.isTest === true,
    isLoggingOut: false,
    storeBranding: dto.storeBranding,
    preferencesScope: mapSessionPreferences(dto).preferencesScope,
    preferencesSet: mapSessionPreferences(dto).preferencesSet,
    refreshStoreBranding: async () => {},
    signOut: async () => {},
  };
}

/**
 * Reads the server session. Without one, also signs out any client Firebase
 * user left from an earlier account.
 */
export async function loadPortalSession(): Promise<VendorSessionDto | null> {
  const dto = await fetchCurrentSession();
  if (!dto) await signOutVendor().catch(() => undefined);
  return dto;
}

/** Ends the server session, then always signs the client Firebase user out. */
export async function endPortalSession(isDoctor: boolean): Promise<void> {
  try {
    // Doctors leave the telehealth queue before the session ends.
    if (isDoctor) await goOfflineQuietly();
    await logoutServerSession();
  } finally {
    await signOutVendor().catch(() => undefined);
  }
}

export function PortalSessionProvider({ children }: PortalSessionProviderProps) {
  const router = useRouter();
  const { applyAccountPreferences } = usePreferences();
  const [session, setSession] = useState<PortalSessionContextValue | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const bootstrap = useCallback(async () => {
    const dto = await loadPortalSession();

    if (!dto) {
      router.replace(Routes.auth.login);
      return null;
    }

    const next = mapSessionDto(dto);
    // Session-load rule: keep device, apply account, or save device values once.
    const sessionPreferences = mapSessionPreferences(dto);
    void syncSessionPreferences(sessionPreferences, {
      applyAccount: applyAccountPreferences,
      readDevice: () => readCachedPreferences(),
      save: saveVendorPreferences,
    }).then((stored) => {
      if (stored && !sessionPreferences.preferencesSet) {
        setSession((current) => (current ? { ...current, preferencesSet: true } : current));
      }
    });

    return next;
  }, [router, applyAccountPreferences]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const next = await bootstrap();
      if (cancelled) return;
      if (next) {
        setSection(
          next.types && !next.invalidSection && isKnownVendorType(next.profile.vendorType)
            ? next.profile.vendorType
            : undefined,
          next.types?.typeRevision,
          next.types ? next.user.uid : undefined,
        );
        if (next.types && next.isActiveVendor) {
          rememberSection(next.user.uid, next.profile.vendorType);
        }
        setSession(next);
      }
      setIsBootstrapping(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [bootstrap]);

  const selectedType = session?.profile.vendorType;
  const uid = session?.user.uid;
  const typed = !!session?.types;
  const refreshId = useRef(0);
  const refreshStoreBranding = useCallback(async () => {
    const id = ++refreshId.current;
    const dto = await fetchCurrentSession();
    if (!dto || id !== refreshId.current) return;
    if (dto.types || typed) {
      const type = selectedType;
      if (!dto.types || dto.user.uid !== uid || !isKnownVendorType(type) ||
          !dto.types.typeStatus[type]) {
        window.location.reload();
        return;
      }
      const next = mapSessionDto(dto, type);
      setSection(type, dto.types.typeRevision, dto.user.uid);
      setSession(next);
      return;
    }

    setSession((current) =>
      current
        ? {
            ...current,
            addService: dto.addService,
            storeBranding: dto.storeBranding,
            profile: dto.profile,
            sessionKind: dto.sessionKind,
            isActiveVendor: dto.sessionKind === "active",
            isTestAccount: dto.profile.isTest === true,
            preferencesScope: mapSessionPreferences(dto).preferencesScope,
            preferencesSet: current.preferencesSet || mapSessionPreferences(dto).preferencesSet,
          }
        : current,
    );
  }, [typed, selectedType, uid]);

  // An application can be decided while the portal is open. Coming back to the
  // page shows the answer, and an approval opens the portal with both services.
  const offered = !!session?.addService;
  useEffect(() => {
    if (!offered) return;
    async function recheck() {
      const dto = await fetchCurrentSession().catch(() => null);
      if (!dto) return;
      if (dto.types) {
        window.location.reload();
        return;
      }
      setSession((current) =>
        current && JSON.stringify(current.addService) !== JSON.stringify(dto.addService)
          ? { ...current, addService: dto.addService }
          : current,
      );
    }
    const onFocus = () => void recheck();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [offered]);

  const isDoctor = session?.types
    ? !!session.types.typeStatus.doctor
    : normalizeVendorType(session?.profile.vendorType) === "doctor";

  const signOut = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await endPortalSession(isDoctor);
    } finally {
      setSection();
      if (session?.types) window.location.replace(Routes.auth.login);
      else router.replace(Routes.auth.login);
    }
  }, [router, isDoctor, session?.types]);

  if (isBootstrapping || !session) return <PortalShellSkeleton />;
  const value = { ...session, isLoggingOut, refreshStoreBranding, signOut };
  return <PortalSessionContext.Provider value={value}>{children}</PortalSessionContext.Provider>;
}
