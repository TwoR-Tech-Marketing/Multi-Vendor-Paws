import { Routes } from "@/constants/routes";
import { sectionScreen } from "../domain/section-route";
import { canOpen, type TypeSession } from "../domain/type-session";

export function canOpenPage(types: TypeSession, selected: string, pathname: string) {
  const screen = sectionScreen(pathname);
  if (pathname === Routes.vendor.settings) return canOpen(types, selected, "profile");
  return !!screen && canOpen(types, selected, screen);
}
