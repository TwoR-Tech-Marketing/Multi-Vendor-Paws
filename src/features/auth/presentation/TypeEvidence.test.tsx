// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { Progress } from "@/features/vendor/presentation/useSetupProgress";
import { TypeEvidence } from "./TypeEvidence";

const mocks = vi.hoisted(() => ({ list: vi.fn(), upload: vi.fn(), refresh: vi.fn() }));
vi.mock("../application/type-application", () => ({ listEvidence: mocks.list, uploadEvidence: mocks.upload }));
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  useStrings: () => getStrings("en"),
  usePreferences: () => ({ locale: "en", strings: getStrings("en") }),
}));

const { sections } = getStrings("en");
const licence = { id: "licence", nameEn: "Clinic licence", nameAr: "ترخيص العيادة", required: true };
const issued = { ...licence, evidence: { status: "issued" } };
const file = new File(["proof"], "licence.pdf", { type: "application/pdf" });
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function choose() {
  await act(async () => root.render(
    <Progress.Provider value={{ refresh: mocks.refresh }}><TypeEvidence type="clinic" /></Progress.Provider>,
  ));
  const input = host.querySelector("input")!;
  Object.defineProperty(input, "files", { value: [file] });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
}

it("a failed upload shows what the server has, never a document under review", async () => {
  mocks.list.mockResolvedValueOnce([issued]).mockResolvedValueOnce([{ ...licence, evidence: null }]);
  mocks.upload.mockRejectedValue(new Error("refused"));
  await choose();
  expect(mocks.refresh).not.toHaveBeenCalled();
  expect(host.querySelector("[role=alert]")?.textContent).toBe(sections.uploadFailed);
  expect(host.textContent).not.toContain(sections.pending);
  expect(host.querySelector("input")?.disabled).toBe(false);
});

it("keeps the page when the second read fails too", async () => {
  mocks.list.mockResolvedValueOnce([{ ...licence, evidence: null }]).mockRejectedValueOnce(new Error("offline"));
  mocks.upload.mockRejectedValue(new Error("offline"));
  await choose();
  expect(host.textContent).toContain("Clinic licence");
  expect(host.textContent).not.toContain(sections.pending);
});

it("a sent document shows as uploaded", async () => {
  mocks.list.mockResolvedValue([{ ...licence, evidence: null }]);
  mocks.upload.mockResolvedValue(undefined);
  await choose();
  expect(host.textContent).toContain(sections.uploaded);
  expect(mocks.refresh).toHaveBeenCalledOnce();
});
