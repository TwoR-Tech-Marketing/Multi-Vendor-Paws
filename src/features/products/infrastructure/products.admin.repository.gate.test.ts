import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const store = vi.hoisted(() => ({
  docs: new Map<string, Doc>(),
  outside: [] as string[],
}));

vi.mock("server-only", () => ({}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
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
  return { doc: (id = "new" + ++created) => ref(`${name}/${id}`) };
}

vi.mock("@/lib/firebase-admin", () => ({
  getAdminFirestore: () => ({
    collection,
    runTransaction: async (run: (tx: unknown) => Promise<unknown>) => {
      const writes: Array<() => void> = [];
      const queue = (target: { path: string }, data: Doc) =>
        writes.push(() => store.docs.set(target.path, { ...store.docs.get(target.path), ...data }));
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
