import { expect, it } from "vitest";
import { applicationSchema, profileSchema, typeOptionsSchema } from "./type-application";

const common = {
  fields: ["storeName", "storeDescription", "providerProfile"],
  providerFields: [],
  documents: [],
};
const options = typeOptionsSchema.parse({
  signupTypes: ["other", "doctor"],
  multiTypeAvailable: true,
  requirementsByType: {
    doctor: { ...common, providerFields: ["specialty"] },
    other: { ...common, fields: [...common.fields, "serviceCategoryIds", "categorySuggestion"] },
  },
  categories: ["care", "travel"].map((id, order) => ({ id, nameAr: id, nameEn: id, order })),
});
const profile = { storeName: "Care", storeDescription: "Pet care", providerProfile: {} };
const other = { ...profile, serviceCategoryIds: ["care", "travel"] };
const doctor = { ...profile, providerProfile: { specialty: "Pets" } };
const body = {
  requestId: "key",
  schemaVersion: 2,
  contactAddress: "Cairo",
  contactEmail: "a@example.org",
  contactAddressLocation: { lat: 30, lng: 31, placeId: "cairo", formattedAddress: "Cairo" },
  contactPhone: "01000000000",
  vendorTypes: ["doctor", "other"],
  primaryType: "other",
  types: { doctor, other },
};
const schema = applicationSchema(options);

it("accepts the enabled set, normalizes the phone and preserves the nominated primary", () => {
  expect(schema.parse(body)).toMatchObject({ contactPhone: "+201000000000", primaryType: "other" });
});
it.each([
  { vendorId: "forged" },
  { isTest: true },
  { vendorType: "other" },
  { vendorTypes: ["doctor", "doctor"] },
  { primaryType: "clinic" },
  { types: { doctor } },
  { types: { doctor, other, hotel: profile } },
  { types: { other, doctor: profile } },
  { contactAddressLocation: { lat: 93, lng: 30 } },
  { types: { doctor: { ...doctor, status: "approved" }, other } },
])("rejects conflicting or forged fields %#", (patch) => {
  expect(schema.safeParse({ ...body, ...patch }).success).toBe(false);
});
it.each([[], ["care", "care"], ["disabled"]])("requires unique enabled categories %#", (...ids) => {
  expect(profileSchema("other", options).safeParse({ ...other, serviceCategoryIds: ids }).success).toBe(
    false,
  );
});
it("rejects overlong suggestions and photo URLs", () => {
  expect(
    profileSchema("other", options).safeParse({ ...other, categorySuggestion: "x".repeat(121) }).success,
  ).toBe(false);
  expect(
    profileSchema("other", options).safeParse({ ...other, providerProfile: { photoUrls: [] } }).success,
  ).toBe(false);
});
it("requires an explicit capability", () => {
  expect(typeOptionsSchema.safeParse({ ...options, multiTypeAvailable: "true" }).success).toBe(false);
});
