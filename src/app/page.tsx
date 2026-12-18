import type { Metadata } from "next";

import { LandingSkeleton } from "@/features/auth/presentation/LandingSkeleton";
import { LandingClient } from "@/features/auth/presentation/LandingClient";
import { getStrings } from "@/shared/i18n/get-strings";
import { PreferencesProvider } from "@/shared/preferences/PreferencesContext";

export function generateMetadata(): Metadata {
  const { brand, landing } = getStrings("en");
  const title = brand.metaTitle;
  const description = landing.lead;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: brand.name }],
    },
  };
}

export default function HomePage() {
  return (
    <PreferencesProvider hydrationFallback={<LandingSkeleton />}>
      <LandingClient />
    </PreferencesProvider>
  );
}
