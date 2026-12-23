import { expect, it } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { addDays } from "@/features/availability/domain/time";
import { hotelError } from "../presentation/hotel-copy";
import { nightDates } from "./schemas";
import { stayView } from "./stay";

it("expands Cairo nights across DST and enforces date boundaries", () => {
  const day = "2026-04-23";
  expect(nightDates(day, "2026-04-25", day)).toEqual([day, "2026-04-24", "2026-04-25"]);
  expect(nightDates(day, addDays(day, 91), day)).toHaveLength(92);
  expect(nightDates(day, addDays(day, 92), day)).toEqual([]);
  expect(nightDates(addDays(day, 365), addDays(day, 366), day)).toEqual([]);
  expect(nightDates(day, day, addDays(day, 1))).toEqual([]);
  expect(stayView("unknown")).toBe("arrivals");
});

it.each(["en", "ar"] as const)("maps callable and setup failures safely in %s", locale => {
  const strings = getStrings(locale);
  for (const code of ["unauthenticated", "permission-denied", "invalid-argument", "not-found",
    "failed-precondition", "aborted", "internal"] as const) {
    expect(hotelError({ code: "functions/" + code, message: "private" }, strings)).toBe(strings.hotel.errors[code]);
  }
  for (const reason of ["hotel_missing_times", "hotel_missing_location", "hotel_missing_units"] as const) {
    expect(hotelError({ details: { reason } }, strings)).toBe(strings.vendorTypes.errors[reason]);
  }
  for (const reason of ["capacity_below_booked", "has_future_stays", "no_availability"] as const) {
    const error = { details: { reason, dates: ["2026-11-03", "private", "2026-11-04"] } };
    expect(hotelError(error, strings)).toBe(strings.hotel.errors[reason].replace("{dates}", "2026-11-03, 2026-11-04"));
  }
  expect(hotelError({ message: "private" }, strings)).toBe(strings.errors.generic);
});
