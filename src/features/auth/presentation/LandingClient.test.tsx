import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Routes } from "@/constants/routes";
import { VendorPortalLinks } from "@/constants/vendor-portal-links";
import { getStrings } from "@/shared/i18n/get-strings";

import { LandingClient } from "./LandingClient";

const state = vi.hoisted(() => ({ locale: "en" as "en" | "ar" }));

vi.mock("@/shared/preferences/PreferencesContext", () => ({
  useStrings: () => getStrings(state.locale),
  usePreferences: () => ({ locale: state.locale, strings: getStrings(state.locale), resolvedMode: "light" }),
}));

describe("Partner landing", () => {
  it.each([
    ["en", "Reach more pet owners", "Join as a partner", "Sign in"],
    ["ar", "وسّع دائرة عملائك", "انضم كشريك", "تسجيل الدخول"],
  ] as const)("renders the %s hero and partner information", (locale, title, join, login) => {
    state.locale = locale;
    const html = renderToStaticMarkup(<LandingClient />);
    const copy = getStrings(locale).landing;
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain(`<h1>${title}</h1>`);
    const links = Array.from(html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g));
    const destinations = links.map(([, href, label]) => [href, label]);
    expect(destinations.filter(([href]) => href === Routes.auth.register)).toEqual([
      [Routes.auth.register, join],
      [Routes.auth.register, join],
    ]);
    expect(destinations).toContainEqual([Routes.auth.login, login]);
    if (locale === "ar") {
      expect(html).toContain("<bdi>تندر باوز للشركاء</bdi>");
      expect(html).not.toContain("Tender Paws");
    }
    expect(copy.proof).toHaveLength(3);
    for (const point of copy.proof) expect(html).toContain(`<li>${point}</li>`);
    expect(copy.steps).toHaveLength(4);
    expect(html).toContain(copy.local);
    expect(html).toContain(Routes.accountDeletionInfo);
    expect(html).toContain(VendorPortalLinks.storeUrl);
    expect(html).toContain(VendorPortalLinks.privacyUrl || copy.requestPrivacy);
    expect(html).not.toContain(getStrings(locale).settings.termsOfService);
    expect(html).not.toContain('viewBox="0 0 520 410"');
    expect(html).toContain(copy.preview.label);
    expect(html).toContain(copy.preview.orders);
    expect(html).toContain(copy.preview.coverage);
    for (const row of copy.preview.rows) expect(html).toContain(row.status);
    expect(html.match(/<details>/g)).toHaveLength(4);
    for (const { question, answer } of copy.faq) {
      expect(html).toContain(`<summary>${question}</summary>`);
      expect(html).toContain(answer);
    }
    for (const item of [...copy.tools, ...copy.steps]) {
      expect(html).toContain(item.title);
    }
  });
});
