import "server-only";
import { intakeEnabled, verifyMembership } from "@/features/auth/infrastructure/type-gate.server";

import { cookies } from "next/headers";

import { isAllowedPortalSessionKind } from "@/features/auth/domain/portal-account-gate";
import type { VendorSessionDto } from "@/features/auth/domain/session-dto";
import { resolveVendorSessionViaCallableForUid } from "@/features/auth/infrastructure/resolve-vendor-session.callable";
import { getVendorStoreProfileAdmin } from "@/features/vendor/infrastructure/vendor-store-profile.admin.repository";
import { SESSION_COOKIE_NAME } from "@/lib/auth-cookies";
import { getAdminAuth } from "@/lib/firebase-admin";
import { mapSessionPreferences } from "@/shared/preferences/domain/session-preferences";

export type VerifiedSession = {
  uid: string;
  email: string;
};

export async function verifySessionCookie(sessionCookie: string): Promise<VerifiedSession> {
  const decoded = await getAdminAuth().verifySessionCookie(sessionCookie, true);
  const email = decoded.email?.trim().toLowerCase() ?? "";

  if (!email) {
    throw new Error("INVALID_SESSION");
  }

  return {
    uid: decoded.uid,
    email,
  };
}

export async function getVerifiedSessionFromCookies(): Promise<VerifiedSession | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) return null;

  try {
    return await verifySessionCookie(sessionCookie);
  } catch {
    return null;
  }
}

export async function requireVerifiedSession(): Promise<VerifiedSession> {
  const session = await getVerifiedSessionFromCookies();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  // Typed (multi-type) accounts are denied with a cheap Admin read; legacy accounts keep the old path.
  const profile = await getVendorStoreProfileAdmin(session.uid, session.email);
  if (profile?.typed) throw new Error("UNAUTHORIZED");
  return session;
}

export async function buildVendorSessionDto(
  verified: VerifiedSession,
): Promise<VendorSessionDto | null> {
  // Kind and profile come from the shared callable, not the local Admin mirror.
  const [resolution, authUser, storeProfile] = await Promise.all([
    resolveVendorSessionViaCallableForUid(verified.uid),
    getAdminAuth().getUser(verified.uid),
    getVendorStoreProfileAdmin(verified.uid, verified.email),
  ]);

  if (!isAllowedPortalSessionKind(resolution.kind) || !resolution.profile) {
    return null;
  }

  if (
    resolution.types &&
    (resolution.profile.vendorId !== verified.uid ||
      !authUser.emailVerified ||
      !(await verifyMembership(verified.uid, resolution.types)))
  )
    return null;
  if (storeProfile?.typed && !resolution.types) throw new Error("UNSUPPORTED_ACCOUNT");
  const intake = resolution.types && (await intakeEnabled(resolution.kind === "active"));
  return {
    ...(resolution.types ? { types: { ...resolution.types, servicingOnly: !intake }, intake } : {}),
    ...(resolution.addService && !resolution.types ? { addService: resolution.addService } : {}),
    user: {
      uid: verified.uid,
      email: verified.email,
      metadata: {
        lastSignInTime: authUser.metadata.lastSignInTime ?? null,
        creationTime: authUser.metadata.creationTime ?? null,
      },
    },
    sessionKind: resolution.kind,
    profile: resolution.profile,
    storeBranding: {
      storeName: storeProfile?.storeName ?? resolution.profile.storeName,
      logoUrl: storeProfile?.logoUrl ?? resolution.profile.logoUrl ?? null,
    },
    // Preferences come from the session callable; absent fields mean local only.
    ...(resolution.sessionPreferences ?? mapSessionPreferences(null)),
  };
}

export async function getVendorSessionFromCookies(): Promise<VendorSessionDto | null> {
  const verified = await getVerifiedSessionFromCookies();
  if (!verified) return null;
  return buildVendorSessionDto(verified);
}
