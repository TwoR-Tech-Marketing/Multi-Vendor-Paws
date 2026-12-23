import { describe, expect, it } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import {
  buildPayload, clampRadius, filterGovernorates, formatKm, initialDraft,
  isDirty, presets, selectAll, toggleSelection,
} from "./form";

const items = [
  { id: "1", nameEn: "Cairo", nameAr: "القاهرة" },
  { id: "2", nameEn: "Giza", nameAr: "الجيزة" },
];
const draft = initialDraft(null);
const gov = initialDraft({ mode: "governorates", governorateIds: ["1", "2"], zone: null });

describe("coverage draft", () => {
  it("clamps to the supported range and keeps presets in meters", () => {
    expect([0, 500, 1234.7, 100001].map(clampRadius)).toEqual([500, 500, 1234, 100000]);
    expect(presets).toEqual([2000, 5000, 10000, 20000]);
  });

  it("selects stable ids, toggles and clears", () => {
    expect(selectAll(items)).toEqual(["1", "2"]);
    expect(toggleSelection(["1"], "2")).toEqual(["1", "2"]);
    expect(toggleSelection(["1", "2"], "1")).toEqual(["2"]);
    expect(selectAll([])).toEqual([]);
  });

  it("filters both names without changing the selection", () => {
    expect(filterGovernorates(items, " AIr ")).toEqual([items[0]]);
    expect(filterGovernorates(items, "جيز")).toEqual([items[1]]);
    expect(filterGovernorates(items, " ")).toEqual(items);
    expect(filterGovernorates(items, "none")).toEqual([]);
  });

  it("compares only active settings and ignores selection order", () => {
    expect(isDirty(draft, initialDraft(null))).toBe(false);
    expect(isDirty({ ...draft, governorateIds: ["1"] }, draft)).toBe(false);
    expect(isDirty({ ...gov, governorateIds: ["2", "1"] }, gov)).toBe(false);
    expect(isDirty({ ...gov, governorateIds: [] }, gov)).toBe(true);
    expect(isDirty(gov, draft)).toBe(true);
    expect(isDirty({ ...draft, zone: { ...draft.zone, lat: 31 } }, draft)).toBe(true);
    expect(isDirty({ ...draft, zone: { ...draft.zone, radiusMeters: 1000 } }, draft)).toBe(true);
  });

  it("sends exactly one mode with the existing empty counterpart", () => {
    expect(buildPayload({ ...draft, governorateIds: ["1"] })).toEqual({
      mode: "zone", zone: { lat: 30.0444, lng: 31.2357, radiusMeters: 5000 }, governorateIds: [],
    });
    expect(buildPayload(gov)).toEqual({ mode: "governorates", zone: null, governorateIds: ["1", "2"] });
    expect(buildPayload({ ...gov, governorateIds: [] })).toBeNull();
    expect(buildPayload({ ...draft, zone: { ...draft.zone, lat: NaN } })).toBeNull();
    expect(buildPayload({ ...draft, zone: { ...draft.zone, radiusMeters: 499 } })).toBeNull();
  });

  it("localizes kilometers with the portal's Western digits", () => {
    expect(formatKm(500, "en", getStrings("en").coverage.radiusKm)).toBe("0.5 km");
    expect(formatKm(5500, "ar", getStrings("ar").coverage.radiusKm)).toBe("5.5 كم");
  });
});
