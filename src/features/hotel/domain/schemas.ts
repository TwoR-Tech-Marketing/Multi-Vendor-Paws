import { z } from "zod";
import { egpToPiastres } from "@/features/products/domain/currency";
import { WEEKDAYS } from "@/features/availability/domain/types";
import { addDays, daysBetween, isIsoDate, weekdayOf } from "@/features/availability/domain/time";

export const species = ["dog", "cat", "other"] as const;
export const sizes = ["small", "medium", "large"] as const;
const pets = z.array(z.enum(species)).min(1).max(3);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const text = (max: number) => z.string().trim().max(max).nullish();
const price = z.int().min(100).max(10_000_000);
export const policy = z.object({
  checkInTime: time, checkOutTime: time, petTypes: pets,
  vaccinationProofRequired: z.boolean(), houseRulesEn: text(1000), houseRulesAr: text(1000),
});
const name = z.string().trim().min(2).max(80);
const base = z.object({ nameEn: name, nameAr: name, order: z.int32() });
export const unit = base.extend({
  unitTypeId: z.string().optional(),
  kind: z.enum(["room", "kennel", "cage", "suite", "shared"]),
  unitCount: z.int().min(1).max(200), maxPetsPerUnit: z.int().min(1).max(6),
  descriptionEn: text(500), descriptionAr: text(500), petTypes: pets,
  sizes: z.array(z.enum(sizes)).min(1).nullable(),
  nightlyPricePiastres: price, extraPetNightPiastres: z.int().min(0).max(5_000_000),
  sizeRatesPiastres: z.partialRecord(z.enum(sizes), price).nullable(),
  photoUrls: z.array(z.string().max(2048)).max(6),
});
export const extra = base.extend({
  extraId: z.string().optional(),
  category: z.enum(["food", "walk", "grooming", "care", "other"]),
  unit: z.enum(["per_stay", "per_night", "per_pet_night", "per_pet_stay"]),
  pricePiastres: price.max(5_000_000),
});
export const catalog = z.object({
  stayPolicy: policy.nullable(),
  units: z.array(unit.required({ unitTypeId: true })),
  extras: z.array(extra.required({ extraId: true })),
});
export type Catalog = z.infer<typeof catalog>;
export type Unit = Catalog["units"][number];
export type Extra = Catalog["extras"][number];
export type Policy = z.infer<typeof policy>;
export type Editor = "policy" | "unit" | "extra";

function amount(value: FormDataEntryValue | null) {
  return typeof value === "string" && Number.isFinite(Number(value)) && /^\d+(\.\d{1,2})?$/.test(value)
    ? egpToPiastres(Number(value)) : NaN;
}

export function parseSetup(editor: Editor, data: FormData, photos: string[], accepted: readonly string[]) {
  const fields = Object.fromEntries(data);
  const petTypes = data.getAll("petTypes");
  if (editor === "policy") return policy.parse({
    ...fields, petTypes, vaccinationProofRequired: data.has("vaccinationProofRequired"),
  });
  const common = { ...fields, order: Number(fields.order) };
  if (editor === "extra") return extra.parse({
    ...common, pricePiastres: amount(fields.pricePiastres),
  });
  const selected = data.getAll("sizes");
  const rates = sizes.filter(size => fields[size]).map(size => [size, amount(fields[size])]);
  return unit.extend({
    petTypes: pets.refine(values => values.every(value => accepted.includes(value))),
  }).parse({
    ...common, unitCount: Number(fields.unitCount), maxPetsPerUnit: Number(fields.maxPetsPerUnit),
    petTypes, sizes: selected.length ? selected : null,
    sizeRatesPiastres: rates.length ? Object.fromEntries(rates) : null,
    nightlyPricePiastres: amount(fields.nightlyPricePiastres),
    extraPetNightPiastres: amount(fields.extraPetNightPiastres), photoUrls: photos,
  });
}

const day = z.string().refine(isIsoDate);
export const calendar = z.object({ days: z.array(z.object({
  date: day, units: z.array(z.object({
    unitTypeId: z.string(), capacity: z.int(), booked: z.int(), held: z.int(), blocked: z.boolean(),
  })),
})) });
export type Night = z.infer<typeof calendar>["days"][number];

export function weekStart(date: string) {
  return addDays(date, -WEEKDAYS.indexOf(weekdayOf(date)));
}

export function nightDates(from: string, to: string, today: string) {
  if (!isIsoDate(from) || !isIsoDate(to) || from < today || to < from ||
      daysBetween(from, to) >= 92 || daysBetween(today, to) > 365) return [];
  return Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => addDays(from, i));
}
