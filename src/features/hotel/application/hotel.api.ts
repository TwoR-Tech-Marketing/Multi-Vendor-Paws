import { z } from "zod";
import { checkProviderPhotoFile } from "@/features/vendor/domain/provider-photos";
import { addDays } from "@/features/availability/domain/time";
import { cairoTodayIso } from "@/features/appointments/domain/filters";
import { uploadVendorProviderPhotoFromApi } from "@/features/vendor/application/vendor-profile.api";
import { callHotel } from "../infrastructure/hotel.callables";
import { calendar, catalog, parseSetup, nightDates, type Editor } from "../domain/schemas";
import { actionFields, detail, page, type Action, type View } from "../domain/stay";

export { readProof } from "../infrastructure/hotel.callables";

export async function listSetup(branchId: string) {
  return catalog.parse(await callHotel("listStayUnits", { branchId }));
}

export async function saveSetup(branchId: string, editor: Editor, data: FormData,
  accepted: readonly string[], uid: string) {
  const photos = data.getAll("photoUrls").map(String);
  const payload = parseSetup(editor, data, photos, accepted);
  if ("photoUrls" in payload) {
    const files = data.getAll("photos").filter((f): f is File => typeof f !== "string" && !!f.name);
    if (files.length + photos.length > 6 || files.some(checkProviderPhotoFile)) throw { code: "photos" };
    for (const file of files) {
      try {
        payload.photoUrls.push(await uploadVendorProviderPhotoFromApi(uid, file));
      } catch {
        throw { code: "internal" };
      }
    }
  }
  const methods = { policy: "setStayPolicy", unit: "upsertStayUnit", extra: "upsertStayExtra" } as const;
  return callHotel(methods[editor], { branchId, ...payload });
}

export function archiveItem(branchId: string, item: { unitTypeId: string } | { extraId: string }) {
  return "unitTypeId" in item
    ? callHotel("archiveStayUnit", { branchId, unitTypeId: item.unitTypeId })
    : callHotel("archiveStayExtra", { branchId, extraId: item.extraId });
}

export async function getWeek(branchId: string, from: string) {
  return calendar.parse(await callHotel("getNightCalendar", { branchId, from, to: addDays(from, 6) })).days;
}

export function setBlocks(branchId: string, unitTypeId: string, data: FormData, max: number) {
  const dates = nightDates(String(data.get("from")), String(data.get("to")), cairoTodayIso(Date.now()));
  if (!dates.length) throw { code: "dates" };
  const blocked = data.has("blocked");
  const value = data.get("capacityOverride");
  const capacityOverride = blocked || !value ? null : z.coerce.number().int().min(0).max(max).parse(value);
  return callHotel("setNightBlocks", { branchId, unitTypeId, dates, blocked, capacityOverride });
}

export async function listStays(view: View, cursor?: string) {
  return page.parse(await callHotel("listVendorStays", { view, ...(cursor ? { cursor } : {}) }));
}

export async function getStay(stayId: string) {
  return detail.parse(await callHotel("getVendorStay", { stayId }));
}

const actions = {
  cancel: "cancelVendorStay", markNoShow: "markStayNoShow", checkIn: "checkInStay",
  checkOut: "checkOutStay", resolveLateArrival: "resolveStayLateArrival",
} as const;

export function updateStay(stayId: string, action: Action, data: FormData) {
  return callHotel(actions[action], { stayId, ...actionFields(action, data) });
}
