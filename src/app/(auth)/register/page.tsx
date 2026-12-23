import { Suspense } from "react";

import { AuthPageSkeleton } from "@/features/auth/presentation/AuthPageSkeleton";
import { RegisterClient } from "@/features/auth/presentation/RegisterClient";
import { PreferencesProvider } from "@/shared/preferences/PreferencesContext";

import { intakeEnabled } from "@/features/auth/application/type-gate.server";
import { VerifiedRegistration } from "@/features/auth/presentation/VerifiedRegistration";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const enabled = await intakeEnabled();
  return (
    <PreferencesProvider>
      <Suspense fallback={<AuthPageSkeleton />}>
        {enabled ? <VerifiedRegistration /> : <RegisterClient />}
      </Suspense>
    </PreferencesProvider>
  );
}
