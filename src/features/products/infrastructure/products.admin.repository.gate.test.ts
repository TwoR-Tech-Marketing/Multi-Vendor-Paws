import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const store = vi.hoisted(() => ({
  deleted: Symbol("deleted"),
  docs: new Map<string, Doc>(),
  outside: [] as string[],
}));

vi.mock("server-only", () => ({}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    delete: () => store.deleted,
    serverTimestamp: () => ({ toDate: () => new Date(0) }),
    increment: (n: number) => n,
  },
  Timestamp: class {},
}));

function ref(path: string) {
  const id = path.split("/").at(-1)!;
  return {
    id,
    path,
    get: async () => snap(path),
    set: async (data: Doc) => {
      store.outside.push(path);
      store.docs.set(path, data);
    },
    update: async (data: Doc) => {
      store.outside.push(path);
      store.docs.set(path, { ...store.docs.get(path), ...data });
    },
    collection: (name: string) => collection(`${path}/${name}`),
  };
}
function snap(path: string) {
  const data = store.docs.get(path);
  return { id: path.split("/").at(-1)!, exists: data !== undefined, data: () => data, ref: ref(path) };
}
let created = 0;
function collection(name: string) {
  return {
    doc: (id = "new" + ++created) => ref(`${name}/${id}`),
    where: (field: string, op: string, value: unknown) => ({
      get: async () => ({
        docs: [...store.docs]
          .filter(([path, data]) => path.startsWith(`${name}/`) && op === "==" && data[field] === value)
          .map(([path]) => snap(path)),
      }),
    }),
  };
}

vi.mock("@/lib/firebase-admin", () => ({
  getAdminFirestore: () => ({
    collection,
    runTransaction: async (run: (tx: unknown) => Promise<unknown>) => {
      const writes: Array<() => void> = [];
      const queue = (target: { path: string }, data: Doc) =>
        writes.push(() => {
          const next = { ...store.docs.get(target.path), ...data };
          for (const key of Object.keys(data)) {
            if (data[key] === store.deleted) delete next[key];
          }
          store.docs.set(target.path, next);
        });
      const result = await run({
        get: async (target: { path: string }) => snap(target.path),
        set: queue,
        create: queue,
        update: queue,
      });
      writes.forEach((write) => write());
      return result;
    },
  }),
}));

import {
  adjustVendorProductStock,
  archiveVendorProduct,
  createVendorProduct,
  listVendorProducts,
  updateVendorProduct,
} from "./products.admin.repository";

const context = { vendorId: "v1", vendorStoreName: "Paws", actorUid: "v1" };
const input = {
  name: "Food",
  imageUrls: ["https://files.example/a.png"],
  primaryImageUrl: "https://files.example/a.png",
  categoryIds: ["c1"],
  primaryCategoryId: "c1",
  pricePiastres: 1000,
  stock: 3,
  status: "active" as const,
};
const writes = {
  create: () => createVendorProduct(context, input, ["Food"]),
  update: () => updateVendorProduct(context, "p1", { name: "New" }, undefined),
  archive: () => archiveVendorProduct(context, "p1"),
  stock: () => adjustVendorProductStock(context, "p1", 9, "set"),
} as Record<string, () => Promise<unknown>>;
const names = Object.keys(writes);

function vendor(patch: Doc = {}) {
  store.docs.set("vendors/v1", { status: "active", ownerUid: "v1", vendorType: "store", ...patch });
}
function products() {
  return [...store.docs].filter(([path]) => path.startsWith("products/"));
}
const before = { vendorId: "v1", name: "Food", stock: 3, status: "active", imageUrls: [] };

beforeEach(() => {
  store.docs.clear();
  store.outside.length = 0;
  store.docs.set("products/p1", before);
  store.docs.set("users/v1", { role: "vendor" });
});

describe("product writes", () => {
  it.each(names)("lets a single-service store %s as before", async (name) => {
    vendor();
    await writes[name]();
    expect(products()).not.toEqual([["products/p1", before]]);
  });

  it.each(names)("lets a vendor with several services and an open store %s", async (name) => {
    vendor({ multiTypeEnabled: true, typeStatus: { clinic: { status: "approved" }, store: { status: "approved" } } });
    await writes[name]();
    expect(products()).not.toEqual([["products/p1", before]]);
    expect(store.outside).toEqual([]);
  });

  const closed: Array<[string, Doc, Doc]> = [
    ["the store is pending", { typeStatus: { store: { status: "pending" } } }, {}],
    ["the store is suspended", { typeStatus: { store: { status: "suspended" } } }, {}],
    ["there is no store", { typeStatus: { clinic: { status: "approved" } } }, {}],
    ["the account is suspended", { isSuspended: true }, {}],
    ["the owner is banned", {}, { is_banned: true }],
  ];
  it.each(closed.flatMap(([title, root, user]) => names.map((name) => [name, title, root, user] as const)))(
    "refuses to %s when %s",
    async (name, _title, root, user) => {
      vendor({ multiTypeEnabled: true, typeStatus: { store: { status: "approved" } }, ...root });
      store.docs.set("users/v1", { role: "vendor", ...user });
      await expect(writes[name]()).rejects.toMatchObject({ messageKey: "type_restricted" });
      expect(products()).toEqual([["products/p1", before]]);
      expect(store.outside).toEqual([]);
    },
  );
});

describe("hidden products", () => {
  const hidden = { status: "inactive", testHiddenStatus: "active" };

  beforeEach(() => {
    vendor();
    store.docs.set("products/p1", { ...before, ...hidden });
  });

  it("filters by the vendor status", async () => {
    const active = await listVendorProducts("v1", { status: "active" });
    expect(active.items).toMatchObject([{ productId: "p1", status: "active" }]);
    expect((await listVendorProducts("v1", { status: "inactive" })).items).toEqual([]);
  });

  it.each(["active", undefined] as const)("preserves visibility when saving status %s", async (status) => {
    const saved = await updateVendorProduct(context, "p1", { name: "New", status }, undefined);
    expect(saved).toMatchObject({ name: "New", status: "active" });
    expect(store.docs.get("products/p1")).toMatchObject(hidden);
  });

  it.each(["inactive", "out_of_stock"] as const)("clears the override on %s", async (status) => {
    const saved = await updateVendorProduct(context, "p1", { status }, undefined);
    expect(saved?.status).toBe(status);
    expect(store.docs.get("products/p1")).not.toHaveProperty("testHiddenStatus");
  });

  it("clears the override on archive", async () => {
    await writes.archive();
    expect(store.docs.get("products/p1")).toMatchObject({ status: "archived" });
    expect(store.docs.get("products/p1")).not.toHaveProperty("testHiddenStatus");
  });
});
