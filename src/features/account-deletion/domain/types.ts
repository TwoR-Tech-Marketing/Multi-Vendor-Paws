export const ACCOUNT_DELETION_REASONS = [
  "not_using",
  "privacy",
  "closing_business",
  "switching_service",
  "other",
] as const;

export type AccountDeletionReason = (typeof ACCOUNT_DELETION_REASONS)[number];

export const ACCOUNT_DELETION_STATUSES = [
  "requested",
  "deferred",
  "approved",
  "failed",
  "rejected",
  "cancelled",
  "completed",
] as const;

export type AccountDeletionStatus = (typeof ACCOUNT_DELETION_STATUSES)[number];

/** Statuses in which the request is still in progress. */
const OPEN_STATUSES: ReadonlySet<AccountDeletionStatus> = new Set([
  "requested",
  "deferred",
  "approved",
  "failed",
]);

export const ACCOUNT_DELETION_NOTE_MAX = 500;

/** The request as the server returns it to its owner. Money is integer piastres. */
export type AccountDeletionRequestView = {
  requestId: string;
  status: AccountDeletionStatus;
  reason: AccountDeletionReason | null;
  note: string | null;
  blockers: string[];
  balancePiastres: number | null;
  createdAtMs: number | null;
  updatedAtMs: number | null;
  reviewNote: string | null;
  canCancel: boolean;
};

export type AccountDeletionRequestInput = {
  clientRequestId: string;
  reason: AccountDeletionReason;
  note?: string;
  acknowledged: true;
  requestedVia: "portal";
};

export function isOpenDeletionStatus(status: AccountDeletionStatus): boolean {
  return OPEN_STATUSES.has(status);
}

/** Open requests and rejected ones (with the team note) are shown as a status card. */
export function showsStatusCard(request: AccountDeletionRequestView | null): boolean {
  if (!request) return false;
  return isOpenDeletionStatus(request.status) || request.status === "rejected";
}

/** A new request can be sent when none is open. */
export function canStartNewRequest(request: AccountDeletionRequestView | null): boolean {
  return !request || !isOpenDeletionStatus(request.status);
}

/** Random id that makes a retried submit replay the same request (8 to 64 chars). */
export function newClientRequestId(random: (bytes: Uint8Array) => Uint8Array = defaultRandom): string {
  const bytes = random(new Uint8Array(16));
  return `portal_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function defaultRandom(bytes: Uint8Array): Uint8Array {
  return globalThis.crypto.getRandomValues(bytes);
}
