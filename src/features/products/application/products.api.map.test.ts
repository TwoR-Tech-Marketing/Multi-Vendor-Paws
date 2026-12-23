import { describe, expect, it } from "vitest";

import { callableProductToSerialized } from "./products.api";

describe("a product from the shared functions", () => {
  it("keeps its category in the edit form", () => {
    expect(callableProductToSerialized({ categoryIds: ["food", "dogs"] }).primaryCategoryId).toBe("food");
    expect(callableProductToSerialized({ primaryCategoryId: "dogs", categoryIds: ["food"] }).primaryCategoryId).toBe("dogs");
    expect(callableProductToSerialized({}).primaryCategoryId).toBe("");
  });
});
