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
  it("uses the Tender Paws Partner title and description", () => {
    const brand = getStrings("en").brand;
    expect(metadata.title).toBe(brand.metaTitle);
    expect(metadata.description).toBe(brand.metaDescription);
    expect(String(metadata.title)).toContain("Tender Paws Partner");
  });

  it("has no em dash", () => {
    const text = `${String(metadata.title)} ${String(metadata.description)}`;
    expect(text).not.toMatch(/\u2014/);
  });

  it("ships the official mark favicon, ico and apple icon", () => {
    const icon = readFileSync(path.join(APP, "icon.svg"), "utf8");
    expect(icon).toContain("<path");
    expect(icon).toContain("#F45726");
    expect(existsSync(path.join(APP, "favicon.ico"))).toBe(true);
    expect(existsSync(path.join(APP, "apple-icon.png"))).toBe(true);
    expect(existsSync(path.join(APP, "icon.png"))).toBe(false);
    expect(metadata.icons).toBeUndefined();
  });

  it("ships a web manifest whose icons exist and match the brand strings", () => {
    const manifest = JSON.parse(readFileSync(path.join(APP, "manifest.webmanifest"), "utf8"));
    const brand = getStrings("en").brand;
    expect(manifest.name).toBe(brand.name);
    expect(manifest.description).toBe(brand.metaDescription);
    expect(manifest.icons.some((i: { purpose: string }) => i.purpose === "maskable")).toBe(true);
    for (const icon of manifest.icons as { src: string }[]) {
      expect(existsSync(path.resolve(APP, "../../public", icon.src.replace(/^\//, "")))).toBe(true);
    }
  });
});
