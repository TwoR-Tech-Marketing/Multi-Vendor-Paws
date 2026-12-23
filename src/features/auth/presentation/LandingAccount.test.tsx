// @vitest-environment jsdom
import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Routes } from "@/constants/routes";
import { AccountDeletionPublicPage } from "@/features/account-deletion/presentation/AccountDeletionPublicPage";
import { getStrings } from "@/shared/i18n/get-strings";
import { LandingClient } from "./LandingClient";

const api = vi.hoisted(() => ({ fetchCurrentSession: vi.fn(), endPortalSession: vi.fn() }));
vi.mock("@/lib/auth-client", () => api);
vi.mock("@/features/vendor/presentation/PortalSessionContext", () => api);
let locale: "en" | "ar";
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  useStrings: () => getStrings(locale),
  usePreferences: () => ({ locale, strings: getStrings(locale) }),
}));

let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  locale = "en";
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

const render = (hasSession = true) => act(async () => {
  root.render(<StrictMode><LandingClient hasSession={hasSession} /></StrictMode>);
});
const trigger = () => document.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!;
const key = (value: string) => act(() => {
  document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true }));
});
function signedOut() {
  expect(trigger()).toBeNull();
  expect(document.querySelectorAll(`a[href="${Routes.auth.register}"]`)).toHaveLength(2);
  expect(document.querySelector(`a[href="${Routes.auth.login}"]`)).toBeTruthy();
}

it("skips the session request without a cookie and links both public logos home", async () => {
  await render(false);
  signedOut();
  expect(api.fetchCurrentSession).not.toHaveBeenCalled();
  for (const deletion of [false, true]) {
    if (deletion) await act(async () => root.render(<AccountDeletionPublicPage />));
    const link = document.querySelector('[data-testid="brand-mark"]')?.closest("a");
    expect(link?.getAttribute("href")).toBe(Routes.home);
    expect(link?.getAttribute("aria-label")).toBe(getStrings(locale).common.backToHome);
  }
});

it("checks once, showing skeletons until the expired session resolves", async () => {
  let resolve!: () => void;
  api.fetchCurrentSession.mockReturnValue(new Promise(done => { resolve = () => done(null); }));
  await render();
  expect(document.querySelectorAll('[aria-busy="true"]')).toHaveLength(3);
  expect(api.fetchCurrentSession).toHaveBeenCalledTimes(1);
  await act(async () => resolve());
  signedOut();
});

it("falls back to the public actions on a failed request", async () => {
  api.fetchCurrentSession.mockRejectedValue(new Error());
  await render();
  signedOut();
});

it("uses the session logo and falls back to the profile name", async () => {
  api.fetchCurrentSession.mockResolvedValue({
    storeBranding: { storeName: "Your store", logoUrl: "/logo.png" },
    profile: { storeName: "AB" },
  });
  await render();
  expect(trigger().getAttribute("aria-label")).toBe("AB");
  expect(trigger().querySelector("img")?.getAttribute("src")).toBe("/logo.png");
});

it.each(["en", "ar"] as const)("opens the %s menu by keyboard and confirms logout in place", async language => {
  locale = language;
  const s = getStrings(locale);
  const storeName = locale === "ar" ? "Your store" : "AB";
  api.fetchCurrentSession.mockResolvedValue({ storeBranding: { storeName }, profile: { vendorType: "doctor" } });
  await render();
  expect(trigger().getAttribute("aria-label")).toBe(locale === "ar" ? s.landing.account : storeName);
  expect(document.body.textContent).not.toContain("Your store");
  expect(document.body.textContent).toContain(s.landing.signedInHeading);
  expect(Array.from(document.querySelectorAll(`main a[href="${Routes.vendor.dashboard}"]`), a => a.textContent))
    .toEqual([s.landing.dashboard, s.landing.dashboard]);
  trigger().focus();
  key("ArrowDown");
  expect(document.activeElement?.textContent).toBe(s.nav.dashboard);
  key("ArrowDown");
  expect(document.activeElement?.getAttribute("href")).toBe(Routes.vendor.settings);
  key("Escape");
  expect(document.activeElement).toBe(trigger());
  act(() => trigger().click());
  act(() => { document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
  expect(trigger().getAttribute("aria-expanded")).toBe("false");
  key("ArrowUp");
  expect(document.activeElement?.textContent).toBe(s.nav.logOut);
  act(() => (document.activeElement as HTMLElement).click());
  expect(api.endPortalSession).not.toHaveBeenCalled();
  const confirm = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'))
    .find(button => button.textContent === s.signOut.confirmAction)!;
  await act(async () => {
    confirm.click();
    await vi.dynamicImportSettled();
  });
  expect(api.endPortalSession).toHaveBeenCalledWith(true);
  signedOut();
});
