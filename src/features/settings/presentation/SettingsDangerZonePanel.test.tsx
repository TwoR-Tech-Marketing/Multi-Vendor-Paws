import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Routes } from "@/constants/routes";
import { SettingsDangerZonePanel } from "@/features/settings/presentation/SettingsDangerZonePanel";
import { getStrings } from "@/shared/i18n/get-strings";

vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

describe("SettingsDangerZonePanel", () => {
  it.each(["en", "ar"] as const)("links to the deletion request in %s", (locale) => {
    const t = getStrings(locale).settings;
    const html = renderToStaticMarkup(<SettingsDangerZonePanel strings={getStrings(locale)} />);
    expect(Routes.vendor.accountDeletion).toBe("/settings/delete-account");
    expect(html).toContain(`href="${Routes.vendor.accountDeletion}"`);
    expect(html).toContain(t.dangerZoneTitle);
    expect(html).toContain(t.dangerZoneAction);
  });
});
