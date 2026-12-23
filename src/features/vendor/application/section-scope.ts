import { isKnownVendorType, type VendorType } from "../domain/vendor-type-config";

// Section changes start a new document. This is routing context only.
let selected: VendorType | undefined;
let revision: number | undefined;
let owner: string | undefined;
export function sectionIdentity() {
  return { revision, owner };
}
export function setSection(type?: VendorType, currentRevision?: number, uid?: string) {
  owner = uid;
  revision = currentRevision;
  selected = type;
}
export function currentSection() {
  return selected;
}

const scoped =
  /^(vendor_(branches|availability|appointments|profile|hotel|telehealth|coupons|payouts|earnings)|refund_policy|appointment_reviews|stay_reviews)-|^vendors-(get|set)VendorDeliveryCoverage$/;

/**
 * The new service a single-type vendor is preparing before approval. Only its
 * branches and hours use it: every other call stays with the current service.
 */
let preparing: VendorType | undefined;
export function setPreparing(type?: VendorType) {
  preparing = type;
}

export function sectionPayload(name: string, payload: unknown) {
  if (!selected && preparing && /^vendor_(branches|availability)-/.test(name)) {
    return { ...(payload as object), schemaVersion: 2, serviceType: preparing };
  }
  if (!selected || !scoped.test(name)) return payload;
  if (name === "vendor_profile-getMyVendorProfile" && payload && typeof payload === "object" &&
      "serviceType" in payload && isKnownVendorType(payload.serviceType)) {
    return { schemaVersion: 2, serviceType: payload.serviceType };
  }
  return {
    ...(payload as object),
    schemaVersion: 2,
    serviceType: name.startsWith("vendor_telehealth-") ? "doctor" : selected,
  };
}

export function sectionUrl(view: import("../domain/section-request").SectionRequest["view"]) {
  if (!selected || revision === undefined) throw new Error();
  const params = new URLSearchParams({ view, serviceType: selected, revision: String(revision) });
  return "/api/vendor/section?" + params;
}
