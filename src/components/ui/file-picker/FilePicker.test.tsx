// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { FilePicker } from "./FilePicker";

vi.mock("@/shared/preferences/PreferencesContext", () => ({ useStrings: () => getStrings("en") }));

it("previews dropped images, releases replaced URLs and clears a PDF selection", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const revoke = vi.fn();
  const original = URL;
  vi.stubGlobal("URL", class extends original {
    static createObjectURL = () => "blob:preview";
    static revokeObjectURL = revoke;
  });
  const host = document.createElement("div");
  const root = createRoot(host);
  const pick = vi.fn();
  try {
    act(() => root.render(<FilePicker label="File" existing invalid onPick={pick} />));
    expect(host.textContent).toContain(getStrings("en").filePicker.existing);
    expect(host.querySelector("input")?.getAttribute("aria-invalid")).toBe("true");
    function drop(name: string, type: string) {
      const file = new File(["data"], name, { type });
      const event = Object.assign(new Event("drop", { bubbles: true }), { dataTransfer: { files: [file] } });
      act(() => { host.firstChild!.dispatchEvent(event); });
      expect(pick).toHaveBeenLastCalledWith(file);
      expect(host.textContent).toContain(name);
    }
    drop("image.png", "image/png");
    expect(host.querySelector("img")).toBeTruthy();
    drop("file.pdf", "application/pdf");
    expect(revoke).toHaveBeenCalledWith("blob:preview");
    expect(host.querySelector("svg")).toBeTruthy();
    act(() => host.querySelectorAll("button")[1].click());
    expect(pick).toHaveBeenLastCalledWith(null);
    expect(host.textContent).not.toContain("file.pdf");
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
