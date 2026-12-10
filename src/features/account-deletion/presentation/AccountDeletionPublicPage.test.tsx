import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Routes } from "@/constants/routes";
import { VendorPortalLinks } from "@/constants/vendor-portal-links";
import { getStrings } from "@/shared/i18n/get-strings";

const prefs = vi.hoisted(() => ({ locale: "en" as "en" | "ar" }));

vi.mock("@/shared/preferences/PreferencesContext", async () => {
  const { getStrings: load } = await import("@/shared/i18n/get-strings");
  return {
    useStrings: () => load(prefs.locale),
    usePreferences: () => ({ strings: load(prefs.locale), locale: prefs.locale, setLocale: vi.fn() }),
  };
});

import { AccountDeletionPublicPage } from "@/features/account-deletion/presentation/AccountDeletionPublicPage";
import { config } from "@/middleware";

const SRC = path.resolve(__dirname, "../../..");

describe("AccountDeletionPublicPage", () => {
  it.each(["en", "ar"] as const)("explains the in-app steps, data handling and support contact in %s", (locale) => {
    prefs.locale = locale;
    const t = getStrings(locale).accountDeletionPublic;
    const html = renderToStaticMarkup(<AccountDeletionPublicPage />).replace(/&#x27;/g, "'");
    for (const text of [
      t.title,
      t.buyerStep2,
      t.partnerStep2,
      t.deletedProfile,
      t.deletedDevices,
      t.deletedPoints,
      t.deletedStore,
      t.keptRecords,
      t.keptMessages,
      t.keptPartner,
      t.keptOldUploads,
      t.timingCustomer,
      t.timingPartner,
      t.timingBalance,
      t.subscriptionNote,
      t.switchLanguage,
      getStrings(locale).brand.name,
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain(`mailto:${VendorPortalLinks.supportEmail}`);
    expect(html).not.toContain("{email}");
    expect((html.match(/<h1/g) ?? []).length).toBe(1);
  });

  it("is a public route outside the signed-in portal", () => {
    expect(Routes.accountDeletionInfo).toBe("/account-deletion");
    expect(existsSync(path.join(SRC, "app/account-deletion/page.tsx"))).toBe(true);
    expect(config.matcher.some((m) => m.startsWith(Routes.accountDeletionInfo))).toBe(false);
    const page = readFileSync(path.join(SRC, "app/account-deletion/page.tsx"), "utf8");
    expect(page).toContain("metaTitle");
  });
});
