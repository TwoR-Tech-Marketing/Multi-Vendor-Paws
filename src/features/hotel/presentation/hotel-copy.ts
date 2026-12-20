import type { AppStrings } from "@/shared/i18n/types";
import { mapHotelError } from "../domain/errors";

export function hotelError(error: unknown, strings: AppStrings) {
  const { key, dates, field } = mapHotelError(error);
  if (key === "hotel_missing_location" || key === "hotel_missing_times" || key === "hotel_missing_units") {
    return strings.vendorTypes.errors[key];
  }
  const t = strings.hotel;
  const label = typeof field === "string" && Object.hasOwn(t, field) ? t[field as keyof typeof t] : null;
  if (typeof label === "string" && key === "invalid-argument") return label + ": " + t.errors["invalid-argument"];
  if (!Object.hasOwn(t.errors, key)) return strings.errors.generic;
  const message = t.errors[key as keyof typeof t.errors];
  if (!dates.length && message.includes("{dates}")) return t.errors["failed-precondition"];
  return message.replace("{dates}", dates.join(", "));
}

export function localizedName(item: { nameEn: string; nameAr: string }, locale: string) {
  return locale === "ar" ? item.nameAr : item.nameEn;
}
