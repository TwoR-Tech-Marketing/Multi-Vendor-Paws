import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

import { getStrings } from "@/shared/i18n/get-strings";
import { PREFERENCE_STORAGE_KEYS } from "@/shared/preferences/domain/types";

import HomePage from "./page";

afterEach(() => vi.unstubAllGlobals());

it.each(["en", "ar"] as const)("keeps landing markup stable with %s cached", (locale) => {
  const server = renderToString(<HomePage />);
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => key === PREFERENCE_STORAGE_KEYS.locale ? locale : null,
    },
  });

  expect(renderToString(<HomePage />)).toBe(server);
  expect(server).toContain('aria-busy="true"');
  expect(server).not.toContain(getStrings("en").landing.headline);
  expect(server).not.toContain(getStrings("ar").landing.headline);
});
