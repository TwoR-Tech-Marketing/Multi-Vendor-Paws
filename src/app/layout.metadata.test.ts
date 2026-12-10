import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

vi.mock("@/shared/theme/fonts", () => ({
  plexSans: { variable: "plex-sans" },
  plexSansArabic: { variable: "plex-sans-arabic" },
}));

import { metadata } from "@/app/layout";
import { getStrings } from "@/shared/i18n/get-strings";

const APP = path.resolve(__dirname);

describe("root layout metadata", () => {
  it("uses the TenderPaws Partner title and description", () => {
    const brand = getStrings("en").brand;
    expect(metadata.title).toBe(brand.metaTitle);
    expect(metadata.description).toBe(brand.metaDescription);
    expect(String(metadata.title)).toContain("TenderPaws Partner");
  });

  it("has no em dash", () => {
    const text = `${String(metadata.title)} ${String(metadata.description)}`;
    expect(text).not.toMatch(/\u2014/);
  });

  it("ships the paw mark favicon and apple icon", () => {
    const icon = readFileSync(path.join(APP, "icon.svg"), "utf8");
    expect(icon).toContain("<ellipse");
    expect(icon).toContain("<path");
    expect(existsSync(path.join(APP, "apple-icon.png"))).toBe(true);
    expect(existsSync(path.join(APP, "icon.png"))).toBe(false);
    expect(metadata.icons).toBeUndefined();
  });
});
