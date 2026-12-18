import Link from "next/link";

import { ThemedSvgIcon } from "@/components/ui/themed-icon/ThemedIcon";
import { Routes } from "@/constants/routes";
import { portalNavAssets } from "@/features/vendor/presentation/portal-assets";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";

import styles from "./landing.module.css";

export function LandingHeader() {
  const { landing: copy, settings } = useStrings();
  const { locale, setLocale, resolvedMode, setMode } = usePreferences();
  const language = locale === "ar" ? "en" : "ar";
  const dark = resolvedMode === "dark";

  return (
    <header className={styles.header}>
      <Link href={Routes.home}>
        <ThemedSvgIcon src={portalNavAssets.logo} tone="accent" width={46} height={46} />
        <bdi dir="ltr">{copy.brand}</bdi>
      </Link>
      <nav>
        <a href="#tools">{copy.features}</a>
        <a href="#join">{copy.how}</a>
        <a href="#faq">{copy.faqHeading}</a>
      </nav>
      <button type="button" lang={language} onClick={() => setLocale(language)}>
        {copy.languageSwitch}
      </button>
      <button
        type="button"
        aria-label={copy.switchMode.replace("{mode}", dark ? settings.modeLight : settings.modeDark)}
        onClick={() => setMode(dark ? "light" : "dark")}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {dark ? (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
            </>
          ) : (
            <path d="M21 14A9 9 0 0 1 10 3a8 8 0 0 0 11 11Z" />
          )}
        </svg>
      </button>
    </header>
  );
}
