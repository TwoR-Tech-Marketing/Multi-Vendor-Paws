import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ invokeCallable: vi.fn() }));

vi.mock("@/lib/callable", () => ({ invokeCallable: mocks.invokeCallable }));

import {
  CALLABLE_CANCEL_MY_DELETION,
  CALLABLE_GET_MY_DELETION,
  CALLABLE_REQUEST_DELETION,
  cancelMyAccountDeletionRequest,
  fetchMyAccountDeletionRequest,
  mapRequestView,
  requestAccountDeletion,
} from "@/features/account-deletion/application/account-deletion.api";
import { mapAccountDeletionError } from "@/features/account-deletion/domain/errors";
import { validateAccountDeletionForm } from "@/features/account-deletion/domain/schemas";
import { canStartNewRequest, newClientRequestId, showsStatusCard } from "@/features/account-deletion/domain/types";

const VIEW = {
  requestId: "adr_0123456789abcdef0123",
  status: "requested",
  reason: "privacy",
  note: null,
  blockers: [],
  balancePiastres: 0,
  createdAtMs: 1_765_000_000_000,
  updatedAtMs: 1_765_000_000_000,
  reviewNote: null,
  canCancel: true,
};

beforeEach(() => {
  mocks.invokeCallable.mockReset();
});

describe("account deletion callables", () => {
  it("uses the shared account deletion callable names", () => {
    expect(CALLABLE_REQUEST_DELETION).toBe("account_deletion-requestAccountDeletion");
    expect(CALLABLE_GET_MY_DELETION).toBe("account_deletion-getMyAccountDeletionRequest");
    expect(CALLABLE_CANCEL_MY_DELETION).toBe("account_deletion-cancelMyAccountDeletionRequest");
  });

  it("sends the request with the acknowledgement and the portal source", async () => {
    mocks.invokeCallable.mockResolvedValue({ ok: true, request: VIEW, replayed: false });
    const result = await requestAccountDeletion({
      clientRequestId: "portal_abc12345",
      reason: "privacy",
      note: "  thanks  ",
    });
    expect(mocks.invokeCallable).toHaveBeenCalledWith(CALLABLE_REQUEST_DELETION, {
      clientRequestId: "portal_abc12345",
      reason: "privacy",
      note: "thanks",
      acknowledged: true,
      requestedVia: "portal",
    });
    expect(result.request.requestId).toBe(VIEW.requestId);
    expect(result.replayed).toBe(false);
  });

  it("omits an empty note", async () => {
    mocks.invokeCallable.mockResolvedValue({ ok: true, request: VIEW, replayed: true });
    const result = await requestAccountDeletion({ clientRequestId: "portal_abc12345", reason: "other", note: "  " });
    expect(mocks.invokeCallable.mock.calls[0][1]).not.toHaveProperty("note");
    expect(result.replayed).toBe(true);
  });

  it("reads the latest request or null", async () => {
    mocks.invokeCallable.mockResolvedValueOnce({ ok: true, request: VIEW });
    expect((await fetchMyAccountDeletionRequest())?.status).toBe("requested");
    expect(mocks.invokeCallable).toHaveBeenCalledWith(CALLABLE_GET_MY_DELETION, {});
    mocks.invokeCallable.mockResolvedValueOnce({ ok: true, request: null });
    expect(await fetchMyAccountDeletionRequest()).toBeNull();
  });

  it("cancels by request id", async () => {
    mocks.invokeCallable.mockResolvedValue({
      ok: true,
      request: { ...VIEW, status: "cancelled", canCancel: false },
      replayed: false,
    });
    const result = await cancelMyAccountDeletionRequest(VIEW.requestId);
    expect(mocks.invokeCallable).toHaveBeenCalledWith(CALLABLE_CANCEL_MY_DELETION, { requestId: VIEW.requestId });
    expect(result.request.status).toBe("cancelled");
  });

  it("rejects a response without a usable request", async () => {
    mocks.invokeCallable.mockResolvedValue({ ok: true, request: { status: "nope" } });
    await expect(cancelMyAccountDeletionRequest("x")).rejects.toThrow();
  });

  it("propagates callable errors unchanged", async () => {
    const failure = { code: "functions/failed-precondition", details: { reason: "open_orders", count: 2 } };
    mocks.invokeCallable.mockRejectedValue(failure);
    await expect(requestAccountDeletion({ clientRequestId: "portal_abc12345", reason: "other" })).rejects.toBe(failure);
  });
});

describe("mapRequestView", () => {
  it("keeps the review note only for a rejected request", () => {
    expect(mapRequestView({ ...VIEW, reviewNote: "x" })?.reviewNote).toBeNull();
    expect(mapRequestView({ ...VIEW, status: "rejected", reviewNote: "Legal hold" })?.reviewNote).toBe("Legal hold");
  });

  it("drops a non integer balance and unknown reasons", () => {
    const view = mapRequestView({ ...VIEW, balancePiastres: 12.5, reason: "bored" });
    expect(view?.balancePiastres).toBeNull();
    expect(view?.reason).toBeNull();
  });

  it("returns null without an id or a known status", () => {
    expect(mapRequestView(null)).toBeNull();
    expect(mapRequestView({ ...VIEW, requestId: "" })).toBeNull();
    expect(mapRequestView({ ...VIEW, status: "pending" })).toBeNull();
  });
});

describe("mapAccountDeletionError", () => {
  it.each([
    ["open_orders", "openOrders"],
    ["open_appointments", "openAppointments"],
    ["open_consultations", "openConsultations"],
    ["deletion_disabled", "disabled"],
    ["account_not_eligible", "notEligible"],
    ["already_open", "alreadyOpen"],
    ["not_cancellable", "notCancellable"],
  ] as const)("maps %s to %s", (reason, key) => {
    const mapped = mapAccountDeletionError({
      code: "functions/failed-precondition",
      details: { reason, count: 3, requestId: "adr_1" },
    });
    expect(mapped).toEqual({ key, count: 3, requestId: "adr_1" });
  });

  it("maps other codes and unknown reasons", () => {
    expect(mapAccountDeletionError({ code: "functions/failed-precondition", details: { reason: "x" } }).key).toBe("generic");
    expect(mapAccountDeletionError({ code: "functions/not-found" }).key).toBe("notFound");
    expect(mapAccountDeletionError({ code: "functions/invalid-argument" }).key).toBe("invalid");
    expect(mapAccountDeletionError({ code: "functions/unauthenticated" }).key).toBe("notAllowed");
    expect(mapAccountDeletionError(new Error("boom")).key).toBe("generic");
    expect(mapAccountDeletionError({ code: "failed-precondition", details: { reason: "open_orders", count: -1 } })).toEqual({
      key: "openOrders",
      count: null,
      requestId: null,
    });
  });
});

describe("validateAccountDeletionForm", () => {
  it("requires a reason and the acknowledgement", () => {
    expect(validateAccountDeletionForm({ reason: null, note: "", acknowledged: false })).toEqual({
      ok: false,
      errors: { reason: "reasonRequired", acknowledged: "acknowledgeRequired" },
    });
  });

  it("limits the note to 500 characters", () => {
    const result = validateAccountDeletionForm({ reason: "other", note: "a".repeat(501), acknowledged: true });
    expect(result).toEqual({ ok: false, errors: { note: "noteTooLong" } });
  });

  it("accepts a complete form and trims the note", () => {
    expect(validateAccountDeletionForm({ reason: "privacy", note: " hi ", acknowledged: true })).toEqual({
      ok: true,
      reason: "privacy",
      note: "hi",
    });
  });
});

describe("request state helpers", () => {
  it("shows the status card for open and rejected requests only", () => {
    const view = mapRequestView(VIEW)!;
    expect(showsStatusCard(null)).toBe(false);
    expect(showsStatusCard(view)).toBe(true);
    expect(showsStatusCard({ ...view, status: "rejected" })).toBe(true);
    expect(showsStatusCard({ ...view, status: "cancelled" })).toBe(false);
    expect(canStartNewRequest(view)).toBe(false);
    expect(canStartNewRequest({ ...view, status: "rejected" })).toBe(true);
  });

  it("makes client request ids within 8 to 64 characters", () => {
    const id = newClientRequestId((bytes) => bytes.fill(171));
    expect(id).toBe(`portal_${"ab".repeat(16)}`);
    expect(id.length).toBeGreaterThanOrEqual(8);
    expect(id.length).toBeLessThanOrEqual(64);
    expect(newClientRequestId()).not.toBe(newClientRequestId());
  });
});
