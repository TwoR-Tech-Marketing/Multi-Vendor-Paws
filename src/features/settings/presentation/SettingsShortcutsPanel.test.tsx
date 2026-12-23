import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Routes } from "@/constants/routes";
import { getStrings } from "@/shared/i18n/get-strings";

import { SettingsShortcutsPanel } from "./SettingsShortcutsPanel";

const en = getStrings("en");

function hrefs(vendorType?: string) {
  const html = renderToStaticMarkup(
    <SettingsShortcutsPanel strings={en} isActiveVendor vendorType={vendorType} />,
  );
  return [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
}

describe("SettingsShortcutsPanel", () => {
  it("shows quick links for active vendors", () => {
    const html = renderToStaticMarkup(<SettingsShortcutsPanel strings={en} isActiveVendor />);
    expect(html).toContain(en.settings.businessSettings);
    expect(html).toContain(`href="${Routes.vendor.orders}"`);
  });

  it("shows unavailable items without links for pending, rejected or suspended vendors", () => {
    const html = renderToStaticMarkup(
      <SettingsShortcutsPanel strings={en} isActiveVendor={false} vendorType="clinic" />,
    );
    expect(html).toContain(en.settings.afterApproval);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain(en.refundPolicy.title);
    expect(html).not.toContain("href=");
  });

  it("keeps every shortcut for store vendors", () => {
    const expected = ["/settings/coverage", "/earnings", "/earnings/payouts", "/earnings/deal", "/products", "/orders"];
    expect(hrefs("store")).toEqual(expected);
    expect(hrefs(undefined)).toEqual(expected);
  });

  it("hides store shortcuts for providers", () => {
    expect(hrefs("clinic")).toEqual(["/earnings", "/earnings/payouts", "/earnings/deal"]);
    expect(hrefs("doctor")).toEqual(["/earnings", "/earnings/payouts", "/earnings/deal"]);
  });
});

it("keeps setup coverage for pending stores without a type session", () => {
  const html = renderToStaticMarkup(
    <SettingsShortcutsPanel strings={en} isActiveVendor={false} pending vendorType="store" />,
  );
  expect(html).toContain(`href="${Routes.vendor.coverage}"`);
  expect(html).not.toContain('href="/earnings');
});
