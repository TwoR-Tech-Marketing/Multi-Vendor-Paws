import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { getStrings } from "@/shared/i18n/get-strings";

const prefs = vi.hoisted(() => ({ locale: "en" as "en" | "ar" }));

vi.mock("@/shared/preferences/PreferencesContext", async () => {
  const { getStrings: load } = await import("@/shared/i18n/get-strings");
  return { useStrings: () => load(prefs.locale) };
});

import { BrandLockup, BrandMark } from "@/shared/components/BrandLogo";

describe("BrandMark", () => {
  it("offers the three exported densities at the header size", () => {
    const html = renderToStaticMarkup(<BrandMark />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('alt=""');
    expect(html).toContain('width="40"');
    expect(html).toContain('height="32"');
    expect(html).toContain('src="/brand/logo-1x.png"');
    expect(html).toContain('srcSet="/brand/logo-1x.png 1x, /brand/logo-2x.png 2x, /brand/logo-3x.png 3x"');
  });
});

describe("BrandLockup", () => {
  it.each([
    ["en", "Tender Paws Partner"],
    ["ar", "تندر باوز للشركاء"],
  ] as const)("shows the wordmark from %s strings", (locale, name) => {
    prefs.locale = locale;
    const html = renderToStaticMarkup(<BrandLockup />);
    expect(getStrings(locale).brand.name).toBe(name);
    expect(html).toContain(name);
    expect(html).toContain('data-testid="brand-mark"');
  });
});
