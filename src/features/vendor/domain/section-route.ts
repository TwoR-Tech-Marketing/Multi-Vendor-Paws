import { Routes } from "@/constants/routes";
import { canOpen, defaultSection, type TypeSession } from "./type-session";
import {
  isKnownVendorType,
  VENDOR_TYPES,
  type VendorScreenKey,
  type VendorType,
} from "./vendor-type-config";

const paths = Routes.vendor;
const sections = [
  "dashboard",
  "settings",
  "products",
  "orders",
  "coverage",
  "earnings",
  "notifications",
  "profile",
  "branches",
  "stays",
  "appointments",
  "reviews",
  "telehealth",
  "coupons",
] as const;

export function sectionScreen(path: string): VendorScreenKey | undefined {
  if (path === paths.coverage) return "coverage";
  if (path.startsWith(paths.branches + "/")) {
    if (path.endsWith("/units")) return "stayUnits";
    if (path.endsWith("/nights")) return "stayCalendar";
    if (path.endsWith("/availability")) return "availability";
  }
  return sections.find((key) => path === paths[key] || path.startsWith(paths[key] + "/"));
}

export function firstSectionPage(types: TypeSession, type: VendorType) {
  const first = sections.find(key => canOpen(types, type, key));
  return first && paths[first];
}

export function sectionHref(type: VendorType, path: string = paths.dashboard) {
  return path + "?serviceType=" + encodeURIComponent(type);
}

/**
 * The business a page opens with. The address decides when it names one. A
 * plain address uses the last business that can show the page, then the main
 * one, then the first approved business that can.
 */
export function chooseSection(
  types: TypeSession,
  path: string,
  requested: string | null,
  remembered: string | null,
): string {
  if (requested !== null) return requested;
  const screen = sectionScreen(path);
  const opens = (type: unknown) =>
    isKnownVendorType(type) &&
    types.typeStatus[type]?.effective === "approved" &&
    !!screen &&
    canOpen(types, type, screen);
  if (remembered && opens(remembered)) return remembered;
  const own = defaultSection(types);
  return opens(own) ? own : (VENDOR_TYPES.find(opens) ?? own);
}
