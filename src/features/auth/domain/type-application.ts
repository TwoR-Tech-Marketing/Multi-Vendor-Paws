import { MIN_RADIUS_METERS, MAX_RADIUS_METERS } from "@/features/coverage/domain/types";
import { z } from "zod";
import { VENDOR_TYPES, type VendorType } from "@/features/vendor/domain/vendor-type-config";
import { providerProfileSchema } from "@/features/vendor/domain/provider-profile-schema";
import { signupOptionsSchema } from "./signup-options";
import { contactPhoneSchema } from "./signup-schema";
import type { TypeSession } from "@/features/vendor/domain/type-session";

const typeKey = z.enum(VENDOR_TYPES);
const id = z
  .string()
  .trim()
  .min(1)
  .regex(/^[^/]+$/);
export const documentSchema = z.object({
  id,
  nameEn: z.string(),
  nameAr: z.string(),
  required: z.boolean(),
  version: z.int(),
  evidence: z
    .object({ status: z.enum(["issued", "approved", "rejected"]), reason: z.string().nullish() })
    .nullish(),
});
export const typeOptionsSchema = signupOptionsSchema
  .extend({
    multiTypeAvailable: z.literal(true),
    signupTypes: z.array(typeKey).min(1),
    requirementsByType: z.partialRecord(
      typeKey,
      z.object({
        fields: z.array(z.string()),
        providerFields: z.array(z.enum(["education", "experience", "specialty"])),
        documents: z.array(documentSchema),
      }),
    ),
  })
  .refine((data) => data.signupTypes.every((t) => data.requirementsByType[t]));
export type TypeOptions = z.infer<typeof typeOptionsSchema>;

export function candidates(options: TypeOptions, session?: TypeSession): VendorType[] {
  if (!session) return options.signupTypes;
  const pending = Object.values(session.typeStatus).some((row) => row?.status === "pending");
  return options.signupTypes.filter((t) => {
    const row = session.typeStatus[t];
    return row
      ? row.status === "rejected" && row.actions.includes("reapply")
      : session.accountStatus === "active" && !pending;
  });
}

const contact = z.object({
  contactPhone: contactPhoneSchema,
  contactEmail: z.email(),
  contactAddress: z.string().trim().min(1).max(1000),
  contactAddressLocation: z.strictObject({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    placeId: id.max(300),
    formattedAddress: z.string().min(1).max(300),
  })
    // A typed address is enough when the address search gives nothing.
    .optional(),
});
const unique = (keys: string[]) => new Set(keys).size === keys.length;
const coverage = z.discriminatedUnion("mode", [
  z.strictObject({
    mode: z.literal("governorates"),
    zone: z.null(),
    governorateIds: z.array(id).min(1),
  }),
  z.strictObject({
    mode: z.literal("zone"),
    governorateIds: z.array(id).length(0),
    zone: z.strictObject({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      radiusMeters: z.int().min(MIN_RADIUS_METERS).max(MAX_RADIUS_METERS),
    }),
  }),
]);

export function applicationSchema(options: TypeOptions) {
  const profiles = z.partialRecord(typeKey, z.unknown());
  return contact
    .extend({
      vendorTypes: z.array(typeKey).min(1).refine(unique),
      primaryType: typeKey,
      types: profiles,
      requestId: id,
      schemaVersion: z.literal(2),
    })
    .strict()
    .refine(
      (v) =>
        (!v.contactAddressLocation ||
          v.contactAddressLocation.formattedAddress.trim() ===
            v.contactAddress.slice(0, 300).trim()) &&
        v.vendorTypes.includes(v.primaryType) &&
        Object.keys(v.types).length === v.vendorTypes.length &&
        v.vendorTypes.every((t) => profileSchema(t, options).safeParse(v.types[t]).success),
    );
}

export function profileSchema(type: VendorType, options: TypeOptions) {
  const rule = options.requirementsByType[type];
  const categories = z
    .array(id)
    .min(1)
    .refine(unique)
    .refine((keys) => keys.every((key) => options.categories.some((c) => c.id === key)));
  return z
    .strictObject({
      storeName: z.string().trim().min(1).max(200),
      storeDescription: z
        .string()
        .trim()
        .min(1)
        .max(type === "doctor" ? 500 : 1000),
      providerProfile: providerProfileSchema(type, "signup"),
      logoUrl: z.url().optional(),
      ...(type === "store" ? { deliveryCoverage: coverage } : {}),
      ...(type === "other"
        ? {
            serviceCategoryIds: categories,
            categorySuggestion: z.string().trim().min(1).max(120).optional(),
          }
        : {}),
    })
    .refine(
      (v) =>
        options.signupTypes.includes(type) &&
        !!rule &&
        Object.keys(v).every((k) => rule.fields.includes(k)) &&
        Object.keys(v.providerProfile).every((k) => rule.providerFields.some((f) => f === k)),
    );
}

export function applicationPayload(
  options: TypeOptions,
  form: FormData,
  requestId: string,
  address: unknown,
  location: unknown,
  deliveryCoverage: unknown,
  session?: TypeSession,
  logos: Partial<Record<VendorType, string>> = {},
) {
  const selected = form.getAll("type").map((t) => typeKey.parse(t));
  const vendorTypes = VENDOR_TYPES.filter((t) => selected.includes(t));
  if (
    !vendorTypes.length ||
    selected.length !== vendorTypes.length ||
    vendorTypes.some((t) => !candidates(options, session).includes(t))
  )
    throw new Error();
  const text = (key: string) => String(form.get(key) ?? "").trim();
  function profile(t: VendorType) {
    const fields = options.requirementsByType[t]?.providerFields ?? [];
    const suggestion = text("categorySuggestion");
    return profileSchema(t, options).parse({
      storeName: text(t + ".storeName"),
      storeDescription: text(t + ".storeDescription"),
      providerProfile: Object.fromEntries(fields.map((f) => [f, text(t + "." + f)])),
      ...(t === "other"
        ? {
            serviceCategoryIds: form.getAll("category"),
            ...(suggestion ? { categorySuggestion: suggestion } : {}),
          }
        : {}),
      ...(t === "store" ? { deliveryCoverage } : {}),
      ...(logos[t] ? { logoUrl: logos[t] } : {}),
    });
  }
  if (session) {
    if (vendorTypes.length !== 1) throw new Error();
    const type = vendorTypes[0];
    return {
      schemaVersion: 2,
      requestId,
      type,
      profile: profile(type),
      expectedRevision: session.typeRevision,
    };
  }
  return applicationSchema(options).parse({
    schemaVersion: 2,
    requestId,
    vendorTypes,
    primaryType: form.get("primary"),
    types: Object.fromEntries(vendorTypes.map((t) => [t, profile(t)])),
    contactAddress: address,
    ...(location ? { contactAddressLocation: location } : {}),
    contactPhone: text("contactPhone"),
    contactEmail: text("contactEmail"),
  });
}
