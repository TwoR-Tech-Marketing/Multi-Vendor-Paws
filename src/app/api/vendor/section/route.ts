import { getSection } from "@/features/vendor/application/section-read.server";
import { apiForbidden, apiGenericError } from "@/lib/api/response";

export async function GET(request: Request) {
  try {
    const result = await getSection(new URL(request.url).searchParams);
    return result
      ? Response.json(result, { headers: { "Cache-Control": "private, no-store" } })
      : apiForbidden();
  } catch {
    return apiGenericError();
  }
}
