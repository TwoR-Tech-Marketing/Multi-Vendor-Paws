import { NextResponse } from "next/server";
import type { VendorSessionDto } from "@/features/auth/domain/session-dto";
import type { vendorMessageKey } from "@/features/auth/domain/vendor-messages";
import { getStrings } from "@/shared/i18n/get-strings";

export function vendorMessageResponse(
  session: VendorSessionDto,
  messageKey: NonNullable<ReturnType<typeof vendorMessageKey>>,
  status: number,
) {
  const strings = getStrings(session.preferences?.language ?? "en");
  return NextResponse.json({ error: strings.vendorTypes.errors[messageKey], messageKey }, { status });
}
