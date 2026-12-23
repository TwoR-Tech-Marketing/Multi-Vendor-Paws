import { expect, it } from "vitest";
import { getStoreInitials } from "./store-branding";

it("uses real session names and skips placeholder initials", () => {
  expect(getStoreInitials("A B", "C D")).toBe("AB");
  expect(getStoreInitials("Your store", "C D", "A B")).toBe("AB");
  expect(getStoreInitials("Your store", "C D")).toBe("CD");
  expect(getStoreInitials("Your store")).toBe("TP");
});
