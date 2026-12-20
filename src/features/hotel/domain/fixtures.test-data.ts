import type { Unit, Policy, Night } from "./schemas";

export const policy: Policy = {
  checkInTime: "14:00", checkOutTime: "12:00", vaccinationProofRequired: true, petTypes: ["dog", "cat"],
};
export const unit: Unit = {
  unitTypeId: "suite", kind: "suite", nameEn: "Garden suite", nameAr: "جناح الحديقة", order: 0,
  nightlyPricePiastres: 10025, unitCount: 3, maxPetsPerUnit: 2, petTypes: ["dog"],
  sizes: ["small"], sizeRatesPiastres: { small: 9876 }, extraPetNightPiastres: 2000, photoUrls: [],
};
export const night: Night = {
  date: "2026-12-20", units: [{ unitTypeId: "suite", capacity: 3, booked: 2, held: 1, blocked: false }],
};
export const stay = {
  stayId: "abc", stayNumber: "#" + "ABC", status: "paid", checkInDate: "2026-12-20",
  checkOutDate: "2026-12-21", nights: 1, units: 1, buyerSnapshot: { name: "Ali" },
  unitSnapshot: unit, totalPiastres: 10025, discountPiastres: 0, lines: [], policySnapshot: policy,
  pets: [{ petId: "pet", name: "Jack", species: "dog", unitIndex: 0, food: "Rice", medicalNotes: "Rest" }],
};
