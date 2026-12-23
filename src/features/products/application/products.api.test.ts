import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ensureClientAuth: vi.fn(async () => undefined),
  callableFn: vi.fn(),
  httpsCallable: vi.fn(),
  vendorApiGet: vi.fn(),
}));

vi.mock("firebase/functions", () => ({
  httpsCallable: mocks.httpsCallable,
}));

vi.mock("@/lib/client-auth", () => ({ ensureClientAuth: mocks.ensureClientAuth }));
vi.mock("@/lib/firebase", () => ({
  firebaseFunctions: {},
}));

vi.mock("@/lib/auth-client", () => ({
  vendorApiGet: mocks.vendorApiGet,
  vendorApiPost: vi.fn(),
  vendorApiPatch: vi.fn(),
  vendorApiDelete: vi.fn(),
}));

import { setSection } from "@/features/vendor/application/section-scope";
import {
  fetchProductCategoriesFromApi,
  fetchVendorProductsFromApi,
  importVendorProductsFromApi,
  updateVendorProductFromApi,
} from "@/features/products/application/products.api";

const FLAG = "NEXT_PUBLIC_VENDOR_PRODUCTS_DATA_SOURCE";

beforeEach(() => {
  mocks.callableFn.mockReset();
  mocks.httpsCallable.mockReset();
  mocks.vendorApiGet.mockReset();
  mocks.httpsCallable.mockReturnValue(mocks.callableFn);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("fetchVendorProductsFromApi", () => {
  it("callable mode forwards categoryId to listVendorProducts", async () => {
    vi.stubEnv(FLAG, "callable");
    mocks.callableFn.mockResolvedValue({
      data: {
        items: [{ productId: "p1", name: "Food", categoryIds: ["cat-1"] }],
        nextCursor: null,
      },
    });

    const result = await fetchVendorProductsFromApi({
      status: "active",
      categoryId: "cat-1",
      pageSize: 20,
    });

    expect(mocks.httpsCallable).toHaveBeenCalledWith(
      {},
      "vendor_products-listVendorProducts",
    );
    expect(mocks.callableFn).toHaveBeenCalledWith({
      status: "active",
      pageSize: 20,
      categoryId: "cat-1",
    });
    expect(result.items.map((item) => item.productId)).toEqual(["p1"]);
    expect(mocks.vendorApiGet).not.toHaveBeenCalled();
  });

  it("callable mode omits categoryId when the filter has none", async () => {
    vi.stubEnv(FLAG, "callable");
    mocks.callableFn.mockResolvedValue({ data: { items: [], nextCursor: null } });

    await fetchVendorProductsFromApi({ status: "any" });

    const payload = mocks.callableFn.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.categoryId).toBeUndefined();
  });

  it("default bff mode keeps the BFF query and never calls the callable", async () => {
    vi.stubEnv(FLAG, "");
    mocks.vendorApiGet.mockResolvedValue({ items: [], nextCursor: null, total: 0 });

    await fetchVendorProductsFromApi({ status: "active", categoryId: "cat-1" });

    expect(mocks.vendorApiGet).toHaveBeenCalledWith(
      "/api/vendor/products?status=active&categoryId=cat-1",
    );
    expect(mocks.httpsCallable).not.toHaveBeenCalled();
  });
});

describe("fetchProductCategoriesFromApi", () => {
  it("callable mode maps listVendorProductCategories items", async () => {
    vi.stubEnv(FLAG, "callable");
    mocks.callableFn.mockResolvedValue({
      data: {
        ok: true,
        items: [
          { categoryId: "cat-1", name: "Food", nameAr: "طعام", order: 1 },
          { categoryId: "cat-2", name: "", nameAr: null },
        ],
      },
    });

    const items = await fetchProductCategoriesFromApi();

    expect(mocks.httpsCallable).toHaveBeenCalledWith(
      {},
      "vendor_products-listVendorProductCategories",
    );
    expect(mocks.callableFn).toHaveBeenCalledWith({});
    expect(items).toEqual([
      { categoryId: "cat-1", name: "Food", nameAr: "طعام", order: 1, isActive: true },
      { categoryId: "cat-2", name: "cat-2", nameAr: null, order: 0, isActive: true },
    ]);
    expect(mocks.vendorApiGet).not.toHaveBeenCalled();
  });

  it("callable mode keeps includeInactive on the BFF", async () => {
    vi.stubEnv(FLAG, "callable");
    mocks.vendorApiGet.mockResolvedValue({ items: [] });

    await fetchProductCategoriesFromApi({ includeInactive: true });

    expect(mocks.vendorApiGet).toHaveBeenCalledWith(
      "/api/vendor/categories?includeInactive=true",
    );
    expect(mocks.httpsCallable).not.toHaveBeenCalled();
  });

  it("default bff mode loads categories from the BFF", async () => {
    vi.stubEnv(FLAG, "");
    const bffItems = [{ categoryId: "cat-1", name: "Food", isActive: true }];
    mocks.vendorApiGet.mockResolvedValue({ items: bffItems });

    const items = await fetchProductCategoriesFromApi();

    expect(mocks.vendorApiGet).toHaveBeenCalledWith("/api/vendor/categories");
    expect(items).toEqual(bffItems);
    expect(mocks.httpsCallable).not.toHaveBeenCalled();
  });
});

describe("catalog of a vendor with several services", () => {
  const byName: Record<string, (input: Record<string, unknown>) => unknown> = {};
  beforeEach(() => {
    setSection("store", 3, "owner");
    for (const name of Object.keys(byName)) delete byName[name];
    byName["vendor_products-listVendorProducts"] = () => ({
      items: [
        { productId: "p1", name: "Cat food", categoryIds: ["c1"], status: "active" },
        { productId: "p2", name: "Dog toy", categoryIds: [], status: "active" },
        { productId: "p3", name: "Old cat food", categoryIds: [], status: "archived" },
      ],
      nextCursor: null,
      total: 3,
    });
    mocks.httpsCallable.mockImplementation((_functions: unknown, name: string) => (input: Record<string, unknown>) => {
      const answer = byName[name];
      return answer
        ? Promise.resolve().then(() => ({ data: answer(input) }))
        : Promise.reject(new Error(name));
    });
  });
  afterEach(() => setSection());

  it("hides archived products and searches in the page", async () => {
    const page = await fetchVendorProductsFromApi({ query: "CAT" });
    expect(page.items.map((item) => item.productId)).toEqual(["p1"]);
    expect(mocks.vendorApiGet).not.toHaveBeenCalled();
  });

  it("clears an optional text", async () => {
    const update = vi.fn((input: Record<string, unknown>) => ({ product: { productId: "p1", ...input } }));
    byName["vendor_products-updateVendorProduct"] = update;
    await updateVendorProductFromApi("p1", { description: null, name: "Cat food" }).catch(() => undefined);
    expect(update.mock.calls[0][0]).toMatchObject({ description: "", name: "Cat food" });
  });

  it("stops an import when the store closes", async () => {
    const create = vi.fn((input: Record<string, unknown>) => {
      if (input.name === "blocked") throw Object.assign(new Error("type_restricted"), { code: "functions/permission-denied" });
      return { product: { productId: "new" } };
    });
    byName["vendor_products-createVendorProduct"] = create;
    const row = (name: string) => ({ name }) as Parameters<typeof importVendorProductsFromApi>[0][number];
    await expect(
      importVendorProductsFromApi(["a", "blocked", "b", "c", "d", "never"].map(row)),
    ).resolves.toEqual({ createdCount: 4, failedCount: 2 });
    expect(create.mock.calls.some(([input]) => input.name === "never")).toBe(false);
    await expect(importVendorProductsFromApi([row("blocked")])).rejects.toThrow("type_restricted");
  });
});
