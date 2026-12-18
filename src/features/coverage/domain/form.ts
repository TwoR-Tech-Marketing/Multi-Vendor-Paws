import type { AppLocale } from "@/shared/preferences/domain/types";
import {
  MAX_RADIUS_METERS, MIN_RADIUS_METERS,
  type DeliveryCoverage, type GovernorateOption,
} from "./types";

export type Zone = NonNullable<DeliveryCoverage["zone"]>;
export type Draft = Omit<DeliveryCoverage, "zone"> & { zone: Zone };

export const presets = [2000, 5000, 10000, 20000] as const;

export function clampRadius(meters: number): number {
  return Number.isNaN(meters) ? MIN_RADIUS_METERS :
    Math.max(MIN_RADIUS_METERS, Math.min(MAX_RADIUS_METERS, Math.trunc(meters)));
}

export function initialDraft(saved: DeliveryCoverage | null): Draft {
  return {
    mode: saved?.mode ?? "zone",
    zone: saved?.zone ?? { lat: 30.0444, lng: 31.2357, radiusMeters: 5000 },
    governorateIds: saved?.governorateIds ?? [],
  };
}

export function validCenter({ lat, lng }: Zone): boolean {
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

export function buildPayload({ mode, zone, governorateIds }: Draft): DeliveryCoverage | null {
  if (mode === "governorates") {
    return governorateIds.length ? { mode, zone: null, governorateIds } : null;
  }
  const { lat, lng, radiusMeters } = zone;
  if (!validCenter(zone) || !Number.isFinite(radiusMeters) ||
      radiusMeters < MIN_RADIUS_METERS || radiusMeters > MAX_RADIUS_METERS) return null;
  return { mode, zone: { lat, lng, radiusMeters: Math.trunc(radiusMeters) }, governorateIds: [] };
}

export function isDirty(draft: Draft, saved: Draft): boolean {
  if (draft.mode !== saved.mode) return true;
  if (draft.mode === "zone") {
    return draft.zone.lat !== saved.zone.lat || draft.zone.lng !== saved.zone.lng ||
      draft.zone.radiusMeters !== saved.zone.radiusMeters;
  }
  return draft.governorateIds.length !== saved.governorateIds.length ||
    draft.governorateIds.some(id => !saved.governorateIds.includes(id));
}

export function selectAll(items: GovernorateOption[]): string[] {
  return items.map(item => item.id);
}

export function toggleSelection(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id];
}

export function filterGovernorates(items: GovernorateOption[], search: string): GovernorateOption[] {
  const term = search.trim().toLowerCase();
  return items.filter(item => item.nameEn.toLowerCase().includes(term) || item.nameAr.includes(term));
}

export function formatKm(meters: number, locale: AppLocale, template: string): string {
  const km = (meters / 1000).toLocaleString(locale === "ar" ? "ar-EG-u-nu-latn" : "en-EG", {
    maximumFractionDigits: 3,
  });
  return template.replace("{km}", km);
}
