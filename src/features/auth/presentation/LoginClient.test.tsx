// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Routes } from "@/constants/routes";
import { getStrings } from "@/shared/i18n/get-strings";
import { LoginClient } from "./LoginClient";

const mocks = vi.hoisted(() => ({ session: vi.fn(), signOut: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  useStrings: () => getStrings("en"),
  usePreferences: () => ({ locale: "en", dir: "ltr", strings: getStrings("en") }),
}));
vi.mock("@/lib/auth", () => ({
  signInVendorForIdToken: async () => "token",
  signOutVendor: mocks.signOut,
}));
vi.mock("@/lib/auth-client", () => ({ createServerSession: mocks.session }));

let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it.each([
  ["unfinished", getStrings("en").sections.unfinished, true],
  ["unsupported", getStrings("en").sections.unsupported, false],
])("explains an %s account", async (messageKey, message, link) => {
  mocks.session.mockRejectedValue(Object.assign(new Error("Forbidden"), { status: 403, messageKey }));
  await act(async () => root.render(<LoginClient />));
  await act(async () =>
    document.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  const alert = document.querySelector("[role=alert]")!;
  expect(alert.textContent).toContain(message);
  expect(alert.querySelector("a")?.getAttribute("href")).toBe(link ? Routes.auth.register : undefined);
  expect(mocks.signOut).toHaveBeenCalled();
});
