import { buildPayload, initialDraft, type Zone } from "@/features/coverage/domain/form";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import type { ContactAddressLocation, VendorSignupPayload } from "./types";

export function initialSignupArea() {
  return { draft: initialDraft(null), centerChosen: false };
}

export type SignupArea = ReturnType<typeof initialSignupArea>;

export function updateSignupZone(area: SignupArea, patch: Partial<Zone>): SignupArea {
  return {
    centerChosen: area.centerChosen || "lat" in patch || "lng" in patch,
    draft: { ...area.draft, zone: { ...area.draft.zone, ...patch } },
  };
}

export function signupLocationFields(
  type: VendorType, { draft, centerChosen }: SignupArea,
  address: string, location?: ContactAddressLocation,
): Pick<VendorSignupPayload, "deliveryCoverage" | "contactAddressLocation"> | null {
  const fields: Pick<VendorSignupPayload, "deliveryCoverage" | "contactAddressLocation"> = {};
  if (type === "store") {
    if (draft.mode === "zone" && !centerChosen) return null;
    const coverage = buildPayload(draft);
    if (!coverage) return null;
    fields.deliveryCoverage = coverage;
  }
  if (location && location.formattedAddress.trim() === address.trim()) {
    fields.contactAddressLocation = {
      ...location,
      placeId: location.placeId.slice(0, 300),
      formattedAddress: location.formattedAddress.slice(0, 300),
    };
  }
  return fields;
}
