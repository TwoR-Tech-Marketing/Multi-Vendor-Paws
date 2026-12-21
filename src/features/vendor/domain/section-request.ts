import { z } from "zod";
import { VENDOR_TYPES } from "./vendor-type-config";
import { canOpen, type TypeSession } from "./type-session";

export const sectionRequest = z.strictObject({
  serviceType: z.enum(VENDOR_TYPES),
  cursor: z
    .string()
    .max(1500)
    .regex(/^[^/]+$/)
    .optional(),
  revision: z.string().regex(/^\d+$/).transform(Number).pipe(z.int()),
  view: z.enum(["notifications", "deal", "categories"]),
});
export type SectionRequest = z.infer<typeof sectionRequest>;

export function authorizeSection(session: TypeSession | undefined, request: SectionRequest) {
  if (!session || session.typeRevision !== request.revision) return false;
  const { view, serviceType } = request;
  if (request.cursor && view !== "notifications") return false;
  if (view === "categories") return serviceType === "other" && canOpen(session, serviceType, "branches");
  return canOpen(session, serviceType, view === "deal" ? "earnings" : "notifications");
}
