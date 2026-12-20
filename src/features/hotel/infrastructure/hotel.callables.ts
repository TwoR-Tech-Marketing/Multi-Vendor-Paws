import { getBlob, ref } from "firebase/storage";
import { ensureClientAuth } from "@/lib/client-auth";
import { firebaseStorage } from "@/lib/firebase";
import { invokeCallable } from "@/lib/callable";
import { proof, type Proof } from "../domain/stay";

type Method = "listStayUnits" | "setStayPolicy" | "upsertStayUnit" | "upsertStayExtra"
  | "archiveStayUnit" | "archiveStayExtra" | "getNightCalendar" | "setNightBlocks"
  | "listVendorStays" | "getVendorStay" | "checkInStay" | "checkOutStay"
  | "cancelVendorStay" | "markStayNoShow" | "resolveStayLateArrival";

export function callHotel(method: Method, payload: Record<string, unknown>) {
  return invokeCallable("vendor_hotel-" + method, payload);
}

export async function readProof(stayId: string, input: Proof) {
  const { path, petId, contentType } = proof.parse(input);
  if (!path.startsWith(`hotel_stays/${stayId}/${petId}/vaccination.`)) throw new Error();
  await ensureClientAuth();
  const blob = await getBlob(ref(firebaseStorage, path), 10 * 1024 * 1024);
  return blob.slice(0, blob.size, contentType);
}
