import type { Metadata } from "next";

import "@/shared/theme/tokens.generated.css";
import "@/shared/theme/colors.css";
import "./globals.css";

import { getStrings } from "@/shared/i18n/get-strings";
import { buildPreferencesBootstrapScript } from "@/shared/preferences/domain/bootstrap-script";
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
        <script dangerouslySetInnerHTML={{ __html: buildPreferencesBootstrapScript() }} />
      </head>
      <body className={`${plexSans.variable} ${plexSansArabic.variable}`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
