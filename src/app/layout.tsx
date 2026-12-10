import type { Metadata } from "next";

import "@/shared/theme/tokens.generated.css";
import "@/shared/theme/colors.css";
import "@/shared/theme/brand-art.css";
import "./globals.css";

import { getStrings } from "@/shared/i18n/get-strings";
import { PreferencesBootstrap } from "@/shared/preferences/PreferencesBootstrap";
import { plexSans, plexSansArabic } from "@/shared/theme/fonts";

const brand = getStrings("en").brand;

/** Favicon and apple icon come from the `icon.svg` and `apple-icon.png` files beside this layout. */
export const metadata: Metadata = {
  title: brand.metaTitle,
  description: brand.metaDescription,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <PreferencesBootstrap />
      </head>
      <body className={`${plexSans.variable} ${plexSansArabic.variable}`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
