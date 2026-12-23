import { invokeCallable } from "@/lib/callable";
import {
  ACCOUNT_DELETION_REASONS,
  ACCOUNT_DELETION_STATUSES,
  type AccountDeletionReason,
  type AccountDeletionRequestInput,
  type AccountDeletionRequestView,
  type AccountDeletionStatus,
} from "@/features/account-deletion/domain/types";

export const CALLABLE_REQUEST_DELETION = "account_deletion-requestAccountDeletion";
export const CALLABLE_GET_MY_DELETION = "account_deletion-getMyAccountDeletionRequest";
export const CALLABLE_CANCEL_MY_DELETION = "account_deletion-cancelMyAccountDeletionRequest";

export type AccountDeletionMutation = {
  request: AccountDeletionRequestView;
  replayed: boolean;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function optionalInt(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

/** Maps a `RequestView` from the server; returns null when it is missing or unusable. */
export function mapRequestView(raw: unknown): AccountDeletionRequestView | null {
  const view = asRecord(raw);
  const requestId = optionalString(view.requestId);
  const status = ACCOUNT_DELETION_STATUSES.find((s) => s === view.status) as
    | AccountDeletionStatus
    | undefined;
  if (!requestId || !status) return null;
  const reason = ACCOUNT_DELETION_REASONS.find((r) => r === view.reason) as
    | AccountDeletionReason
    | undefined;
  return {
    requestId,
    status,
    reason: reason ?? null,
    note: optionalString(view.note),
    blockers: Array.isArray(view.blockers)
      ? view.blockers.filter((b): b is string => typeof b === "string")
      : [],
    balancePiastres: optionalInt(view.balancePiastres),
    createdAtMs: optionalInt(view.createdAtMs),
    updatedAtMs: optionalInt(view.updatedAtMs),
    reviewNote: status === "rejected" ? optionalString(view.reviewNote) : null,
    canCancel: view.canCancel === true,
  };
}

function mapMutation(raw: unknown): AccountDeletionMutation {
  const body = asRecord(raw);
  const request = mapRequestView(body.request);
  if (!request) throw new Error("account_deletion_invalid_response");
  return { request, replayed: body.replayed === true };
}

/** The caller's latest deletion request, or null when there is none. */
export async function fetchMyAccountDeletionRequest(): Promise<AccountDeletionRequestView | null> {
  const raw = await invokeCallable(CALLABLE_GET_MY_DELETION, {});
  return mapRequestView(asRecord(raw).request);
}

export async function requestAccountDeletion(
  input: Omit<AccountDeletionRequestInput, "acknowledged" | "requestedVia">,
): Promise<AccountDeletionMutation> {
  const note = input.note?.trim();
  const payload: AccountDeletionRequestInput = {
    clientRequestId: input.clientRequestId,
    reason: input.reason,
    acknowledged: true,
    requestedVia: "portal",
    ...(note ? { note } : {}),
  };
  return mapMutation(await invokeCallable(CALLABLE_REQUEST_DELETION, payload));
}

export async function cancelMyAccountDeletionRequest(
  requestId: string,
): Promise<AccountDeletionMutation> {
  return mapMutation(await invokeCallable(CALLABLE_CANCEL_MY_DELETION, { requestId }));
}
