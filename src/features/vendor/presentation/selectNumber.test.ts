// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { selectNumber } from "./selectNumber";

it.each(["numeric", "decimal", "number", "text"])("selects prefilled %s fields on focus", mode => {
  const input = document.createElement("input");
  if (mode === "number") input.type = mode;
  else input.inputMode = mode;
  input.value = "30";
  const select = vi.spyOn(input, "select");
  input.addEventListener("focus", selectNumber);
  input.dispatchEvent(new FocusEvent("focus"));
  expect(select).toHaveBeenCalledTimes(mode === "text" ? 0 : 1);
  expect(input.value).toBe("30");
});
