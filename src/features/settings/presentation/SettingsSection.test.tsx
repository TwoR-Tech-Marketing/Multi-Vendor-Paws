// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { UnreadCount } from "@/features/vendor/presentation/NotificationBellButton";
import { SettingsSection } from "./SettingsSection";

const state = vi.hoisted(() => ({
  locale: "en" as "en" | "ar",
  session: {} as Record<string, unknown>,
  summary: vi.fn(),
  profile: vi.fn(),
  refund: vi.fn(),
  reset: vi.fn(),
}));
vi.mock("@/features/vendor/presentation/PortalSessionContext", () => ({
  usePortalSession: () => state.session,
}));
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  useStrings: () => getStrings(state.locale),
  usePreferences: () => ({
    strings: getStrings(state.locale), locale: state.locale, mode: "system",
    theme: "tenderpaws", resolvedMode: "light", dir: state.locale === "ar" ? "rtl" : "ltr",
  }),
}));
vi.mock("../application/settings.api", () => ({ fetchVendorSettingsFromApi: state.summary }));
vi.mock("../application/vendor-preferences.api", () => ({}));
vi.mock("@/features/vendor/application/vendor-profile.api", () => ({ fetchVendorProfileFromApi: state.profile }));
vi.mock("@/features/auth/application/request-password-reset", () => ({ requestPasswordReset: state.reset }));
vi.mock("@/features/notifications/application/notifications.api", () => ({}));
vi.mock("@/features/refund-policy/presentation/RefundPolicyPanel", () => ({ RefundPolicyPanel: state.refund }));

let root: Root;
const pending = { status: "pending", effective: "pending", actions: ["onboarding"] };
const approved = { status: "approved", effective: "approved", actions: ["setup", "history"] };
const email = "owner@example.test";
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  state.locale = "en";
  state.summary.mockResolvedValue({ productCount: 1, openOrders: 0, netEarningsPiastres: 50, commissionRatePercent: 1 });
  state.profile.mockImplementation(async type => ({
    profile: { storeName: type, storeDescription: type + " details", contactPhone: "123",
      contactEmail: type + "@example.test", contactAddress: type + " address" },
  }));
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function render(vendorType: string, typeStatus: Record<string, typeof pending>) {
  state.session = {
    user: { email }, profile: { vendorType }, storeBranding: { storeName: vendorType },
    types: { primaryType: Object.keys(typeStatus)[0], typeStatus,
      accountStatus: Object.values(typeStatus).includes(approved) ? "active" : "pending" },
    isActiveVendor: typeStatus[vendorType] === approved,
  };
  await act(async () => root.render(<UnreadCount.Provider value={3}><SettingsSection /></UnreadCount.Provider>));
  await act(async () => vi.runOnlyPendingTimersAsync());
}

it.each(["en", "ar"] as const)("renders the pending groups without restricted reads in %s", async locale => {
  state.locale = locale;
  await render("clinic", { clinic: pending });
  const strings = getStrings(locale);
  const t = strings.settings;
  expect([...document.querySelectorAll("h2")].map(h => h.textContent)).toEqual([
    t.businessProfile, t.accountTitle, t.appearanceTitle, strings.pages.notifications.title,
    t.businessSettings, t.helpTitle, t.legalTitle, t.dangerZoneTitle,
  ]);
  expect(document.querySelector('[href="/notifications"]')).toBeNull();
  expect(document.querySelector('[href^="/earnings"]')).toBeNull();
  expect(document.querySelector('[href^="/settings/coverage"]')).toBeNull();
  const locked = [...document.querySelectorAll('[aria-disabled="true"]')];
  expect(locked.some(node => node.textContent?.includes(strings.refundPolicy.title))).toBe(true);
  expect(locked.every(node => !node.closest("a") && node.textContent?.includes(t.afterApproval))).toBe(true);
  expect(state.profile).not.toHaveBeenCalled();
  expect(state.summary).not.toHaveBeenCalled();
  expect(state.refund).not.toHaveBeenCalled();
  const reset = [...document.querySelectorAll("button")].find(b => b.textContent === t.changePassword);
  await act(async () => reset?.click());
  expect(state.reset).toHaveBeenCalledWith(email, locale);
});

it("keeps coverage during onboarding and respects the selected pending type", async () => {
  await render("store", { clinic: approved, store: pending });
  expect(document.querySelector('[href="/settings/coverage?serviceType=store"]')).toBeTruthy();
  expect(document.querySelector('[href^="/earnings"]')).toBeNull();
  expect(state.profile).toHaveBeenCalledExactlyOnceWith("clinic");
  expect(state.summary).not.toHaveBeenCalled();
  expect(state.refund).not.toHaveBeenCalled();
});

it("shows each approved profile and links to the selected service's finances", async () => {
  await render("clinic", { store: approved, clinic: approved });
  for (const type of ["store", "clinic"]) {
    const row = document.querySelector('[href="/profile?serviceType=' + type + '"]');
    expect(row?.textContent).toContain(type + "@example.test");
    expect(row?.textContent).toContain(type + " address");
  }
  expect(document.querySelector('[href="/earnings/payouts?serviceType=clinic"]')).toBeTruthy();
  expect(document.querySelector('[href="/earnings/deal?serviceType=clinic"]')).toBeTruthy();
  expect(document.querySelector('[aria-disabled="true"]')).toBeNull();
  expect(document.querySelector('[href="/notifications"]')?.textContent).toContain("3");
  expect(state.summary).toHaveBeenCalledOnce();
  expect(state.refund).toHaveBeenCalled();
});
