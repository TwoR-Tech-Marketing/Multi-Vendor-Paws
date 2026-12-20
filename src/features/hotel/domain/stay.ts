import { z } from "zod";
import { isIsoDate } from "@/features/availability/domain/time";
import { species, sizes } from "./schemas";

export const views = ["arrivals", "departures", "in_house", "upcoming", "past"] as const;
export type View = typeof views[number];
const action = z.enum(["checkIn", "checkOut", "cancel", "markNoShow", "resolveLateArrival"]);
export type Action = z.infer<typeof action>;
const pet = z.object({ petId: z.string(), name: z.string(), species: z.enum(species) });
const localized = z.object({ nameEn: z.string(), nameAr: z.string() });
const day = z.string().refine(isIsoDate);
const row = z.object({
  stayId: z.string(), stayNumber: z.string(),
  status: z.enum(["paid", "checked_in", "completed", "cancelled_by_buyer", "cancelled_by_provider",
    "no_show", "refund_pending", "refunded", "pending_payment", "payment_expired"]),
  checkInDate: day, checkOutDate: day, nights: z.int(), units: z.int(),
  buyerSnapshot: z.object({ name: z.string().nullish(), phone: z.string().nullish(), firstName: z.string().nullish() }),
  unitSnapshot: localized, pets: z.array(pet), totalPiastres: z.int(),
  holdState: z.string().nullish(),
});
export const page = z.object({ items: z.array(row), nextCursor: z.string().nullable() });
export type StayRow = z.infer<typeof row>;
export const proof = z.object({
  petId: z.string(), path: z.string(),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"]),
});
export type Proof = z.infer<typeof proof>;
export const detail = z.object({
  stay: row.extend({
    pets: z.array(pet.extend({
      unitIndex: z.int(), size: z.enum(sizes).nullish(), food: z.string().nullish(),
      specialNeeds: z.string().nullish(), medicalNotes: z.string().nullish(),
    })),
    policySnapshot: z.object({ checkInTime: z.string(), checkOutTime: z.string() }),
    lines: z.array(localized.extend({ quantity: z.int(), lineTotalPiastres: z.int() })),
    discountPiastres: z.int(), refundDuePiastres: z.int().nullish(), retainedPiastres: z.int().nullish(),
    noShow: z.object({
      state: z.enum(["awaiting_buyer", "late_returned", "disputed", "confirmed", "overturned"]),
      buyerNote: z.string().nullish(),
    }).nullish(),
    cancelReason: z.string().nullish(),
    checkInNote: z.object({ vaccinationChecked: z.boolean(), note: z.string().nullish() }).nullish(),
  }),
  allowedActions: z.array(z.string()).transform(values =>
    values.filter((v): v is Action => action.safeParse(v).success)),
  vaccinationProofs: z.array(proof),
});
export type Detail = z.infer<typeof detail>;

export function actionFields(key: Action, data: FormData) {
  if (key === "cancel") return { reason: z.string().trim().min(3).max(300).parse(data.get("reason")) };
  if (key === "resolveLateArrival") return { outcome: z.enum(["completed", "no_show"]).parse(data.get("outcome")) };
  if (key === "markNoShow") return {};
  const note = z.string().trim().max(500).parse(data.get("note") ?? "");
  return key === "checkIn" ? { note, vaccinationChecked: data.has("vaccinationChecked") } : { note };
}

export function stayView(value: unknown): View {
  return views.find(view => view === value) ?? "arrivals";
}
