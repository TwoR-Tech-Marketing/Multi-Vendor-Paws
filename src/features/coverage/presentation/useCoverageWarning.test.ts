import { afterEach, expect, it, vi } from "vitest";
import { watchCoverageNavigation } from "./useCoverageWarning";

afterEach(() => vi.unstubAllGlobals());

it("guards route changes while leaving hash links and new tabs alone", () => {
  const navigation = new EventTarget();
  const confirm = vi.fn(() => false);
  vi.stubGlobal("window", Object.assign(new EventTarget(), {
    location: new URL("https://example.test/coverage"), navigation, confirm,
  }));
  class Anchor extends EventTarget {
    target = "";
    href = "#radius";
    closest() { return this; }
    hasAttribute() { return false; }
  }
  const link = new Anchor();
  vi.stubGlobal("document", link);
  vi.stubGlobal("Element", Anchor);
  vi.stubGlobal("HTMLAnchorElement", Anchor);
  const stop = watchCoverageNavigation("Leave?");
  const click = () => link.dispatchEvent(Object.assign(new Event("click", { cancelable: true }), { button: 0 }));
  expect(click()).toBe(true);
  link.href = "/orders";
  link.target = "_blank";
  expect(click()).toBe(true);
  expect(confirm).not.toHaveBeenCalled();
  link.target = "";
  expect(click()).toBe(false);
  expect(confirm).toHaveBeenCalledWith("Leave?");
  const back = () => navigation.dispatchEvent(Object.assign(new Event("navigate", { cancelable: true }), {
    navigationType: "traverse", destination: { url: "/orders", sameDocument: true },
  }));
  expect(back()).toBe(false);
  confirm.mockReturnValue(true);
  expect(click()).toBe(true);
  stop();
  confirm.mockReturnValue(false);
  expect(back()).toBe(true);
  expect(click()).toBe(true);
});
