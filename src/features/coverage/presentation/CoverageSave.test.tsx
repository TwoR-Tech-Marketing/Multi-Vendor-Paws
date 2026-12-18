import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { CoverageSave } from "./CoverageSave";
import { warnBeforeUnload } from "./useCoverageWarning";

const copy = getStrings("en").coverage;
function render(dirty: boolean, saving = false, invalid = false) {
  return renderToStaticMarkup(
    <CoverageSave copy={copy} dirty={dirty} saving={saving} invalid={invalid} onSave={() => {}} />,
  );
}

it("enables save only for valid changed coverage and warns about unsaved edits", () => {
  expect(render(false)).toContain("disabled");
  expect(render(false)).not.toContain(copy.dirty);
  expect(render(true)).not.toContain("disabled");
  expect(render(true)).toContain(copy.dirty);
  expect(render(true, false, true)).toContain("disabled");
});

it("prevents repeat saves while showing progress", () => {
  expect(render(true, true)).toContain("disabled");
  expect(render(true, true)).toContain(copy.saving);
});

it("requests a browser warning on unload", () => {
  const event = { preventDefault() { this.prevented = true; }, prevented: false, returnValue: false };
  warnBeforeUnload(event as unknown as BeforeUnloadEvent);
  expect(event.prevented).toBe(true);
  expect(event.returnValue).toBe(true);
});
