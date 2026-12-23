import { describe, expect, it } from "vitest";

import {
  branchesErrorMessage,
  canOpenAvailability,
} from "@/features/branches/presentation/branch-copy";
import { makeBranch } from "@/features/branches/presentation/test-fixtures";
import { getStrings } from "@/shared/i18n/get-strings";

describe("canOpenAvailability", () => {
  it("links availability from active clinic and groomer branches only", () => {
    expect(canOpenAvailability(makeBranch(), "clinic")).toBe(true);
    expect(canOpenAvailability(makeBranch(), "groomer")).toBe(true);
    expect(canOpenAvailability(makeBranch({ status: "archived" }), "clinic")).toBe(false);
    expect(canOpenAvailability(makeBranch(), "store")).toBe(false);
    expect(canOpenAvailability(makeBranch(), "doctor")).toBe(false);
  });
});

it.each(["en", "ar"] as const)("asks to reload when the account got another service (%s)", (locale) => {
  const strings = getStrings(locale);
  const failure = (message: string) => ({ code: "functions/failed-precondition", message });
  expect(branchesErrorMessage(failure("type_required"), strings)).toBe(strings.errors.accountChanged);
  expect(branchesErrorMessage(failure("type_required"), strings, true)).toBe(
    strings.errors.accountChanged,
  );
  expect(branchesErrorMessage(failure("limit reached"), strings)).toBe(strings.errors.branches.limit);
});
