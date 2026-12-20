import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { getStrings } from "@/shared/i18n/get-strings";

const locale = vi.hoisted(() => ({ current: "en" as "en" | "ar" }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/features/auth/infrastructure/vendor-signup.service", () => ({
  submitVendorSignupRequest: vi.fn(),
  uploadSignupLogo: vi.fn(),
}));
vi.mock("@/shared/preferences/PreferencesContext", async () => {
  const { getStrings: load } = await import("@/shared/i18n/get-strings");
  return {
    useStrings: () => load(locale.current),
    usePreferences: () => ({ locale: locale.current, strings: load(locale.current) }),
  };
});

import { SignupLocationReview } from "./SignupLocationReview";
import { RegisterClient } from "@/features/auth/presentation/RegisterClient";

describe("RegisterClient", () => {
  it.each(["en", "ar"] as const)("renders the account step from %s strings", (lang) => {
    locale.current = lang;
    const strings = getStrings(lang);
    const html = renderToStaticMarkup(<RegisterClient />);

    expect(html.replace(/<[^>]+>/g, "")).toContain(strings.signup.title);
    expect(html).toContain(strings.signup.steps.account);
    expect(html).toContain(strings.signup.steps.business);
    expect(html).toContain(strings.signup.sections.account);
    expect(html).toContain(strings.signup.fields.ownerName);
    expect(html).toContain(strings.signup.fields.confirmPassword);
    expect(html).toContain(strings.signup.continue);
  });

  it("shows the Tender Paws Partner title in en and ar", () => {
    const expected = {
      en: { title: "Become a Tender Paws Partner", terms: "the Tender Paws Partner terms" },
      ar: { title: "انضم إلى تندر باوز كشريك", terms: "شروط شركاء تندر باوز" },
    } as const;
    for (const lang of ["en", "ar"] as const) {
      locale.current = lang;
      const strings = getStrings(lang);
      expect(strings.signup.title).toBe(expected[lang].title);
      expect(strings.signup.terms).toContain(expected[lang].terms);
      expect(strings.landing.brand).toBe(strings.brand.name);
      expect(strings.landing.join).toContain(strings.brand.shortName);
      expect(strings.deals.branch.hint).toContain(strings.brand.shortName);
      expect(strings.earnings.emptyDescriptionProvider).toContain(strings.brand.shortName);
      const html = renderToStaticMarkup(<RegisterClient />);
      if (lang === "ar") {
        expect(html).toMatch(/انضم إلى <bdi[^>]*>تندر باوز<\/bdi> كشريك/);
      } else {
        expect(html).toContain(expected[lang].title);
      }
      expect(html).toContain('data-testid="brand-mark"');
    }
  });

  it("shows no English copy in Arabic", () => {
    locale.current = "ar";
    const html = renderToStaticMarkup(<RegisterClient />);
    const en = getStrings("en");
    for (const text of [
      en.signup.title,
      en.signup.fields.ownerName,
      en.signup.hints.email,
      en.signup.continue,
      "Owner",
      "Password",
    ]) {
      expect(html).not.toContain(text);
    }
  });
});

describe("signup location review", () => {
  const items = [
    { id: "one", nameAr: "القاهرة", nameEn: "Cairo" },
    { id: "two", nameAr: "الجيزة", nameEn: "Giza" },
  ];

  it.each(["en", "ar"] as const)("shows only selected governorate names in %s", lang => {
    locale.current = lang;
    const html = renderToStaticMarkup(<SignupLocationReview address="Street 1" items={items}
      coverage={{ mode: "governorates", zone: null, governorateIds: ["one"] }} />);
    expect(html).toContain("Street 1");
    expect(html).toContain(getStrings(lang).signup.deliveryArea);
    expect(html).toContain(lang === "en" ? "Cairo" : "القاهرة");
    expect(html).not.toMatch(/Giza|الجيزة/);
  });

  it("shows the radius while resolving the center independently of the business address", () => {
    locale.current = "en";
    const html = renderToStaticMarkup(<SignupLocationReview address="Street 1" items={items}
      coverage={{ mode: "zone", zone: { lat: 30, lng: 31, radiusMeters: 2500 }, governorateIds: [] }} />);
    expect(html).toContain("Street 1");
    expect(html).toContain("2.5 km");
    expect(html).toContain('aria-busy="true"');
  });

  it("shows just the address for a provider", () => {
    locale.current = "ar";
    const html = renderToStaticMarkup(<SignupLocationReview address="شارع النيل" items={items} />);
    expect(html).toContain("شارع النيل");
    expect(html).not.toContain(getStrings("ar").signup.deliveryArea);
  });
});
