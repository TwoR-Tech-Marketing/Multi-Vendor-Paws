import { Routes } from "@/constants/routes";
import type { VendorScreenKey, VendorType } from "./vendor-type-config";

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

export function sectionHref(type: VendorType, path: string = paths.dashboard) {
  return path + "?serviceType=" + encodeURIComponent(type);
}
