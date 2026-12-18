import { readFileSync } from "node:fs";
import path from "node:path";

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
  it("renders the official mark as a decorative inline SVG at the given size", () => {
    const html = renderToStaticMarkup(<BrandMark size={40} />);
    expect(html).toContain('data-testid="brand-mark"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("<svg");
    expect((html.match(/<path/g) ?? []).length).toBe(1);
    expect(html).toContain('viewBox="0 0 912 726"');
    expect(html).toContain("width:40px");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe("BrandLockup", () => {
  it.each(["en", "ar"] as const)("shows the wordmark from %s strings", (locale) => {
    prefs.locale = locale;
    const html = renderToStaticMarkup(<BrandLockup />);
    expect(getStrings(locale).brand.name).toBe("Tender Paws Partner");
    expect(html).toContain(getStrings(locale).brand.name);
    expect(html).toContain('data-testid="brand-mark"');
  });
});

describe("BrandLogo styles", () => {
  it("colours the mark from theme tokens with no literal colours", () => {
    const css = readFileSync(path.join(__dirname, "BrandLogo.module.css"), "utf8");
    expect(css).toMatch(/color:\s*var\(--color-primary\)/);
    expect(css).toMatch(/fill:\s*currentColor/);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
});
