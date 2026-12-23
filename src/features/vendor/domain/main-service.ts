import type { TypeSession } from "./type-session";
import { VENDOR_TYPES } from "./vendor-type-config";

export function mainServiceOptions(session: TypeSession) {
  const { accountStatus, typeStatus, primaryType } = session;
  const applied = VENDOR_TYPES.filter((type) => typeStatus[type]);
  return {
    choices: accountStatus === "pending"
      ? applied.filter((type) => type !== primaryType && typeStatus[type]?.status === "pending")
      : [],
    support: applied.length > 1 && (accountStatus === "active" || accountStatus === "suspended"),
  };
}
