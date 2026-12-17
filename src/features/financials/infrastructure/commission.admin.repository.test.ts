import { Timestamp } from "firebase-admin/firestore";
import { afterEach, describe, expect, it, vi } from "vitest";

import { resolveSettingsCommissionRatePercent } from "./commission.admin.repository";

type Doc = Record<string, unknown>;
const docs = vi.hoisted(() => new Map<string, Doc>());

vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase-admin", () => ({
  getAdminFirestore: () => ({
    collection: (name: string) => ({
      doc: (id: string) => ({
        get: async () => ({ data: () => docs.get(`${name}/${id}`) }),
      }),
    }),
  }),
}));

const now = Timestamp.fromMillis(1000);
const future = Timestamp.fromMillis(1001);
const deal = { type: "percentage", percentage: 7.5 };
const config = { vendorOverrides: { v1: 6 }, defaultCommissionPercent: 12 };

afterEach(() => {
  docs.clear();
  vi.restoreAllMocks();
});

describe("resolveSettingsCommissionRatePercent", () => {
  it.each<[string, Doc, Doc | undefined, number]>([
    ["no start date", {}, deal, 6],
    ["future start date", { itemsOnlyFrom: future }, deal, 6],
    ["percentage", { itemsOnlyFrom: now }, deal, 7.5],
    ["both", { itemsOnlyFrom: now }, { ...deal, type: "both", effectiveFrom: now }, 7.5],
    ["fixed", { itemsOnlyFrom: now }, { type: "fixed", fixedFeePerOrderPiastres: 500 }, 0],
    ["future deal", { itemsOnlyFrom: now }, { ...deal, effectiveFrom: future }, 12],
    ["no deal", { itemsOnlyFrom: now }, undefined, 12],
    ["invalid type", { itemsOnlyFrom: now }, { ...deal, type: "other" }, 12],
    ["invalid percentage", { itemsOnlyFrom: now }, { ...deal, percentage: 101 }, 12],
    ["invalid default", { itemsOnlyFrom: now, defaultCommissionPercent: -1 }, undefined, 10],
  ])("%s", async (_, fields, terms, expected) => {
    vi.spyOn(Date, "now").mockReturnValue(now.toMillis());
    docs.set("commissionConfig/main", { ...config, ...fields });
    if (terms) docs.set("vendorDeals/v1", terms);

    expect(await resolveSettingsCommissionRatePercent("v1")).toBe(expected);
  });
});
