import { ZodError } from "zod";
import { isIsoDate } from "@/features/availability/domain/time";

export function mapHotelError(error: unknown) {
  if (error instanceof ZodError) {
    const field = error.issues[0]?.path[0];
    return { key: field === "petTypes" ? "petTypes" : "invalid-argument", dates: [], field };
  }
  const raw = error as { code?: unknown; message?: unknown; details?: { reason?: unknown; dates?: unknown } };
  const dates = raw?.details?.dates;
  const reason = raw?.details?.reason;
  const code = String(raw?.code ?? "").replace(/^functions\//, "");
  const field = code === "invalid-argument" && typeof raw.message === "string" ? raw.message : undefined;
  const key = field === "petTypes" ? "petTypes"
    : field === "photoUrls" ? "photos"
    : field === "dates" ? "dates"
    : typeof reason === "string" && reason !== "invalid_field" && reason !== "not_found" ? reason : code;
  return {
    key, field,
    dates: Array.isArray(dates) ? dates.filter((d): d is string => typeof d === "string" && isIsoDate(d)) : [],
  };
}
