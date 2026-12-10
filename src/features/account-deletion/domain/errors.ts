/**
 * Maps a callable error (FirebaseError shaped: `code` like
 * "functions/failed-precondition", `details.reason`, `details.count`) to a
 * key. Presentation turns the key into localized copy; raw messages never
 * reach the UI.
 */

export type AccountDeletionErrorKey =
  | "openOrders"
  | "openAppointments"
  | "openConsultations"
  | "disabled"
  | "notEligible"
  | "alreadyOpen"
  | "notCancellable"
  | "notFound"
  | "invalid"
  | "notAllowed"
  | "generic";

export type AccountDeletionError = {
  key: AccountDeletionErrorKey;
  /** How many open items block the request, when the server says. */
  count: number | null;
  /** The open request that already exists, for `alreadyOpen`. */
  requestId: string | null;
};

const PRECONDITION_REASONS: Record<string, AccountDeletionErrorKey> = {
  open_orders: "openOrders",
  open_appointments: "openAppointments",
  open_consultations: "openConsultations",
  deletion_disabled: "disabled",
  account_not_eligible: "notEligible",
  already_open: "alreadyOpen",
  not_cancellable: "notCancellable",
};

function readField(value: unknown, key: string): unknown {
  if (!value || typeof value !== "object") return undefined;
  return (value as Record<string, unknown>)[key];
}

function readCount(details: unknown): number | null {
  const count = readField(details, "count");
  return typeof count === "number" && Number.isInteger(count) && count >= 0 ? count : null;
}

function readRequestId(details: unknown): string | null {
  const id = readField(details, "requestId");
  return typeof id === "string" && id.trim() ? id : null;
}

export function mapAccountDeletionError(error: unknown): AccountDeletionError {
  const rawCode = readField(error, "code");
  const code = typeof rawCode === "string" ? rawCode.replace(/^functions\//, "") : "";
  const details = readField(error, "details");
  const base = { count: null, requestId: null };
  switch (code) {
    case "failed-precondition": {
      const reason = readField(details, "reason");
      const key = typeof reason === "string" ? PRECONDITION_REASONS[reason] : undefined;
      if (!key) return { key: "generic", ...base };
      return { key, count: readCount(details), requestId: readRequestId(details) };
    }
    case "not-found":
      return { key: "notFound", ...base };
    case "invalid-argument":
      return { key: "invalid", ...base };
    case "unauthenticated":
    case "permission-denied":
      return { key: "notAllowed", ...base };
    default:
      return { key: "generic", ...base };
  }
}
