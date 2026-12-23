import { NextResponse } from "next/server";
import type { VendorSessionDto } from "@/features/auth/domain/session-dto";
import { vendorMessageKey } from "@/features/auth/domain/vendor-messages";
import { getStrings } from "@/shared/i18n/get-strings";

export function vendorMessageResponse(
  session: VendorSessionDto,
  messageKey: NonNullable<ReturnType<typeof vendorMessageKey>>,
  status: number,
) {
  const strings = getStrings(session.preferences?.language ?? "en");
  return NextResponse.json({ error: strings.vendorTypes.errors[messageKey], messageKey }, { status });
}

/** The answer for a write that was refused because the store is not open. */
export function storeRestrictedResponse(session: VendorSessionDto, error: unknown) {
  return vendorMessageKey(error) === "type_restricted"
    ? vendorMessageResponse(session, "type_restricted", 409)
    : null;
}
