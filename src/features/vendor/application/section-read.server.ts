import { getVendorSessionFromCookies } from "@/lib/auth/session.server";
import { authorizeSection, sectionRequest } from "../domain/section-request";
import { readSection } from "../infrastructure/section.admin.repository";

export async function getSection(params: URLSearchParams) {
  const parsed = sectionRequest.safeParse(Object.fromEntries(params));
  if (!parsed.success || params.size !== Object.keys(parsed.data).length) return null;
  const session = await getVendorSessionFromCookies();
  if (!session?.types || !authorizeSection(session.types, parsed.data)) return null;
  return readSection(session.user.uid, session.types, parsed.data);
}
