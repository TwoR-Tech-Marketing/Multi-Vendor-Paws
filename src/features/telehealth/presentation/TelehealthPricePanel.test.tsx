// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { TelehealthPricePanel } from "@/features/telehealth/presentation/TelehealthPricePanel";
import { makePrice } from "@/features/telehealth/presentation/test-fixtures";
import { getStrings } from "@/shared/i18n/get-strings";

const onSave = vi.fn();
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.body.appendChild(document.createElement("div")));
  act(() =>
    root.render(
      <TelehealthPricePanel
        price={makePrice()}
        strings={getStrings("en")}
        locale="en"
        isSaving={false}
        result={null}
        onSave={onSave}
      />,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const radio = (index: number) => document.querySelectorAll<HTMLInputElement>('[type="radio"]')[index];
const button = () => document.querySelector<HTMLButtonElement>("button")!;

function type(value: string) {
  const input = document.querySelector<HTMLInputElement>("#telehealth-own-price")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

it("saves an own price in piastres, blocks one outside the range, then the default", () => {
  act(() => radio(1).click());
  type("1000.01");
  expect(button().disabled).toBe(true);
  type("350");
  act(() => button().click());
  expect(onSave).toHaveBeenLastCalledWith(35000);
  act(() => radio(0).click());
  act(() => button().click());
  expect(onSave).toHaveBeenLastCalledWith(null);
  expect(onSave).toHaveBeenCalledTimes(2);
});
