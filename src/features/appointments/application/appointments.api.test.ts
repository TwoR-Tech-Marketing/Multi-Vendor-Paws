import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ensureClientAuth: vi.fn(async () => undefined), callableFn: vi.fn(), httpsCallable: vi.fn() }));

vi.mock("firebase/functions", () => ({ httpsCallable: mocks.httpsCallable }));
vi.mock("@/lib/client-auth", () => ({ ensureClientAuth: mocks.ensureClientAuth }));
vi.mock("@/lib/firebase", () => ({ firebaseFunctions: {} }));

import {
  cancelVendorAppointment,
  completeVendorAppointment,
  createExtraInvoice,
  flagNoShow,
  getVendorAppointment,
  listVendorAppointments,
  mapAppointment,
  mapAppointmentRow,
  mapExtraInvoice,
  newCallableRequestId,
  rescheduleVendorAppointment,
  resolveLateArrival,
  voidExtraInvoice,
} from "@/features/appointments/application/appointments.api";
import {
  appointmentErrorMessage,
  formatInstant,
} from "@/features/appointments/presentation/appointments-copy";
import { RAW_APPOINTMENT, RAW_ROW } from "@/features/appointments/presentation/test-fixtures";
import { getStrings } from "@/shared/i18n/get-strings";

beforeEach(() => {
  mocks.callableFn.mockReset();
  mocks.httpsCallable.mockReset();
  mocks.httpsCallable.mockImplementation(() => mocks.callableFn);
});

function lastCall() {
  return {
    name: mocks.httpsCallable.mock.calls.at(-1)?.[1],
    payload: mocks.callableFn.mock.calls.at(-1)?.[0],
  };
}

describe("appointment mapping", () => {
  it("maps a row with integer piastres and safe defaults", () => {
    expect(mapAppointmentRow(RAW_ROW)).toEqual({
      appointmentId: "appt1",
      appointmentNumber: "#APPT1AAA",
      status: "paid",
      branchId: "b1",
      branchName: "Zamalek",
      mode: "branch",
      startMs: 1_000,
      endMs: 2_000,
      cairoDate: "2026-11-14",
      startLocal: "09:30",
      endLocal: "10:00",
      serviceNames: [{ en: "Checkup", ar: "كشف" }],
      buyerName: "Mona Ali",
      buyerFirstName: "Mona",
      totalPiastres: 25_000,
      held: false,
      noShowState: null,
    });
    const odd = mapAppointmentRow({ status: "pending_payment", totalPiastres: 12.5, held: "yes" });
    expect(odd.status).toBe("paid");
    expect(odd.totalPiastres).toBe(0);
    expect(odd.held).toBe(false);
  });

  it("maps the saved rule and the refund of a cancelled booking", () => {
    const a = mapAppointment({
      ...RAW_APPOINTMENT,
      status: "cancelled_by_user",
      refundPolicy: { fullRefundHours: 12, lateRefundPercent: 50 },
      refund: {
        duePiastres: 12_500,
        keptPiastres: 12_500,
        rule: "late",
        cancelledBy: "buyer",
        status: "to_refund",
        refundedPiastres: 0,
        refundedAtMs: null,
        gatewayFeePiastres: 82,
      },
    });
    expect(a.refundPolicy).toEqual({ fullRefundHours: 12, lateRefundPercent: 50 });
    expect(a.refund).toEqual({
      duePiastres: 12_500,
      keptPiastres: 12_500,
      rule: "late",
      gatewayFeePiastres: 82,
      refundedPiastres: 0,
      refundedAtMs: null,
    });
    const older = mapAppointment(RAW_APPOINTMENT);
    expect(older.refundPolicy).toBeNull();
    expect(older.refund).toBeNull();
  });

  it("maps the detail with snapshots, history roles and no uid", () => {
    const a = mapAppointment(RAW_APPOINTMENT);
    expect(a.buyerPhone).toBe("01000000000");
    expect(a.petName).toBe("Max");
    expect(a.services[0]).toEqual({
      serviceId: "s1",
      nameEn: "Checkup",
      nameAr: "كشف",
      pricePiastres: 20_000,
      durationMinutes: 30,
    });
    expect(a.homeVisitFeePiastres).toBe(5_000);
    expect(a.paymentMethod).toBe("dev_unpaid");
    expect(a.rescheduleCount).toEqual({ buyer: 1, provider: 0 });
    expect(a.statusHistory).toEqual([
      { status: "paid", atMs: 500, byRole: "buyer", reason: null, note: null },
      { status: "rescheduled", atMs: 700, byRole: "provider", reason: "Doctor away", note: "from 1" },
    ]);
    expect(JSON.stringify(a.statusHistory)).not.toContain("byUid");
    expect(a.noShow).toBeNull();
  });

  it("reads the nested branch and pet of the callable response", () => {
    const a = mapAppointment({
      ...RAW_ROW,
      branch: { name: "Zamalek", address: "26 July St", phone: "0222" },
      pet: { petId: "p1", name: "Luna" },
      buyerPhone: "0111",
      paymentMethod: "dev_unpaid",
      services: [{ serviceId: "s9", nameEn: "Bath", nameAr: "استحمام", pricePiastres: 100, durationMinutes: 15 }],
    });
    expect(a.branchAddress).toBe("26 July St");
    expect(a.petName).toBe("Luna");
    expect(a.buyerPhone).toBe("0111");
    expect(a.serviceIds).toEqual(["s9"]);
  });

  it("reads only callable response fields, never stored document fields", () => {
    const a = mapAppointment({
      ...RAW_ROW,
      buyerSnapshot: { phone: "0100" },
      petSnapshot: { name: "Rex" },
      branchSnapshot: { address: "Stored St" },
      serviceSnapshots: [{ serviceId: "s1", pricePiastres: 100 }],
      payment: { method: "fawaterak" },
    });
    expect(a.buyerPhone).toBe("");
    expect(a.petName).toBeNull();
    expect(a.branchAddress).toBe("");
    expect(a.services).toEqual([]);
    expect(a.paymentMethod).toBeNull();
  });

  it("reads the no-show state from the sub-object when the row field is missing", () => {
    const a = mapAppointment({
      ...RAW_APPOINTMENT,
      status: "no_show",
      noShowState: undefined,
      noShow: { state: "disputed", flaggedAtMs: 9 },
    });
    expect(a.noShowState).toBe("disputed");
    expect(a.noShow?.flaggedAtMs).toBe(9);
  });
});

describe("appointment callables", () => {
  it("lists with the request as given and maps the page", async () => {
    mocks.callableFn.mockResolvedValue({
      data: { ok: true, items: [RAW_ROW, { appointmentId: "" }], nextCursor: "c2", dateRange: null },
    });
    const page = await listVendorAppointments({ statuses: ["paid"], order: "asc", pageSize: 20 });
    expect(lastCall()).toEqual({
      name: "vendor_appointments-listVendorAppointments",
      payload: { statuses: ["paid"], order: "asc", pageSize: 20 },
    });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe("c2");
  });

  it("gets the detail and keeps only known allowed actions", async () => {
    mocks.callableFn.mockResolvedValue({
      data: {
        ok: true,
        appointment: RAW_APPOINTMENT,
        extraInvoices: [],
        allowedActions: ["cancel", "flag_no_show", "complete"],
      },
    });
    const detail = await getVendorAppointment("appt1");
    expect(lastCall()).toEqual({
      name: "vendor_appointments-getVendorAppointment",
      payload: { appointmentId: "appt1" },
    });
    expect(detail.allowedActions).toEqual(["complete", "cancel"]);
  });

  it("sends complete, cancel and reschedule payloads with trimmed text", async () => {
    mocks.callableFn.mockResolvedValue({ data: { ok: true, appointment: RAW_APPOINTMENT } });
    await completeVendorAppointment("appt1");
    expect(lastCall()).toEqual({
      name: "vendor_appointments-completeVendorAppointment",
      payload: { appointmentId: "appt1" },
    });
    await cancelVendorAppointment("appt1", "  Clinic closed  ");
    expect(lastCall()).toEqual({
      name: "vendor_appointments-cancelVendorAppointment",
      payload: { appointmentId: "appt1", reason: "Clinic closed" },
    });
    const moved = await rescheduleVendorAppointment({
      appointmentId: "appt1",
      startMs: 5_000,
      reason: " Doctor away ",
    });
    expect(lastCall()).toEqual({
      name: "vendor_appointments-rescheduleVendorAppointment",
      payload: { appointmentId: "appt1", startMs: 5_000, reason: "Doctor away" },
    });
    expect(moved.appointmentId).toBe("appt1");
  });

  it("turns a refusal into friendly copy in both languages", async () => {
    mocks.callableFn.mockRejectedValue({
      code: "functions/failed-precondition",
      message: "Appointment is held (internal).",
      details: { reason: "held" },
    });
    const error = await completeVendorAppointment("appt1").catch((e: unknown) => e);
    const en = getStrings("en");
    const ar = getStrings("ar");
    expect(appointmentErrorMessage(error, en)).toBe(en.errors.appointments.held);
    expect(appointmentErrorMessage(error, ar)).toBe(ar.errors.appointments.held);
    expect(appointmentErrorMessage(new Error("x"), en)).toBe(en.errors.generic);
  });
});

const RAW_INVOICE = {
  invoiceId: "inv1",
  status: "unpaid",
  lines: [
    {
      kind: "service",
      serviceId: "s1",
      nameEn: "Nail trim",
      nameAr: "قص الأظافر",
      unitPricePiastres: 15_000,
      quantity: 2,
      lineTotalPiastres: 30_000,
    },
    {
      kind: "custom",
      serviceId: null,
      nameEn: "Shampoo",
      nameAr: "Shampoo",
      unitPricePiastres: 5_000,
      quantity: 1,
      lineTotalPiastres: 5_000,
    },
  ],
  totalPiastres: 35_000,
  note: null,
  createdAtMs: 9_000,
  paidAtMs: null,
  voidedAtMs: null,
};

describe("no-show and extra invoice callables", () => {
  it("maps the no-show sub-object with answer and confirmer", () => {
    const appointment = mapAppointment({
      ...RAW_APPOINTMENT,
      status: "no_show",
      noShow: {
        state: "confirmed",
        flaggedAtMs: 1,
        answerDueAtMs: 2,
        answer: "did_not_attend",
        answeredAtMs: 3,
        buyerNote: "",
        supportCaseId: null,
        confirmedBy: "buyer",
      },
    });
    expect(appointment.noShow).toEqual({
      state: "confirmed",
      flaggedAtMs: 1,
      answerDueAtMs: 2,
      answer: "did_not_attend",
      answeredAtMs: 3,
      buyerNote: null,
      confirmedBy: "buyer",
    });
    expect(appointment.noShowState).toBe("confirmed");
    const odd = mapAppointment({ ...RAW_APPOINTMENT, noShow: { state: "late_returned", answer: "x", confirmedBy: "y" } });
    expect(odd.noShow?.answer).toBeNull();
    expect(odd.noShow?.confirmedBy).toBeNull();
  });

  it("maps extra invoices in integer piastres and drops ones without an id", async () => {
    expect(mapExtraInvoice(RAW_INVOICE).lines[1]).toEqual({
      kind: "custom",
      serviceId: null,
      nameEn: "Shampoo",
      nameAr: "Shampoo",
      unitPricePiastres: 5_000,
      quantity: 1,
      lineTotalPiastres: 5_000,
    });
    expect(mapExtraInvoice({ status: "refunded", totalPiastres: 1.5 })).toMatchObject({
      status: "unpaid",
      totalPiastres: 0,
    });
    mocks.callableFn.mockResolvedValue({
      data: {
        ok: true,
        appointment: RAW_APPOINTMENT,
        extraInvoices: [RAW_INVOICE, { status: "void" }],
        allowedActions: ["createExtraInvoice", "voidExtraInvoice", "flagNoShow", "unknown"],
      },
    });
    const detail = await getVendorAppointment("appt1");
    expect(detail.extraInvoices.map((i) => i.invoiceId)).toEqual(["inv1"]);
    expect(detail.allowedActions).toEqual(["flagNoShow", "createExtraInvoice", "voidExtraInvoice"]);
  });

  it("flags a no-show and resolves a late arrival with the appointment id only", async () => {
    mocks.callableFn.mockResolvedValue({ data: { ok: true, appointment: RAW_APPOINTMENT } });
    await flagNoShow("appt1");
    expect(lastCall()).toEqual({ name: "vendor_appointments-flagNoShow", payload: { appointmentId: "appt1" } });
    await resolveLateArrival("appt1", "completed");
    expect(lastCall()).toEqual({
      name: "vendor_appointments-resolveLateArrival",
      payload: { appointmentId: "appt1", outcome: "completed" },
    });
    await resolveLateArrival("appt1", "no_show");
    expect(lastCall().payload).toEqual({ appointmentId: "appt1", outcome: "no_show" });
  });

  it("creates an invoice with the request id, lines and note, and voids by invoice id", async () => {
    mocks.callableFn.mockResolvedValue({ data: { ok: true, invoice: RAW_INVOICE, replayed: true } });
    const created = await createExtraInvoice({
      appointmentId: "appt1",
      requestId: "req-12345678",
      payload: {
        lines: [
          { serviceId: "s1", quantity: 2 },
          { name: "Shampoo", unitPricePiastres: 5_000, quantity: 1 },
        ],
        note: "Thanks",
      },
    });
    expect(lastCall()).toEqual({
      name: "vendor_appointments-createExtraInvoice",
      payload: {
        appointmentId: "appt1",
        requestId: "req-12345678",
        lines: [
          { serviceId: "s1", quantity: 2 },
          { name: "Shampoo", unitPricePiastres: 5_000, quantity: 1 },
        ],
        note: "Thanks",
      },
    });
    expect(created.replayed).toBe(true);
    expect(created.invoice.totalPiastres).toBe(35_000);

    await createExtraInvoice({
      appointmentId: "appt1",
      requestId: "req-2",
      payload: { lines: [{ serviceId: "s1", quantity: 1 }] },
    });
    expect(lastCall().payload).not.toHaveProperty("note");

    mocks.callableFn.mockResolvedValue({ data: { ok: true, invoice: { ...RAW_INVOICE, status: "void" } } });
    const voided = await voidExtraInvoice("appt1", "inv1");
    expect(lastCall()).toEqual({
      name: "vendor_appointments-voidExtraInvoice",
      payload: { appointmentId: "appt1", invoiceId: "inv1" },
    });
    expect(voided.status).toBe("void");
  });

  it("generates distinct request ids within the server's 8 to 64 characters", () => {
    const a = newCallableRequestId();
    const b = newCallableRequestId();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(8);
    expect(a.length).toBeLessThanOrEqual(64);
  });

  it("maps flag, window and limit errors to friendly copy in both languages", () => {
    const en = getStrings("en");
    const ar = getStrings("ar");
    const err = (reason: string) => ({ code: "functions/failed-precondition", details: { reason } });
    const startMs = Date.UTC(2026, 10, 14, 7, 30);
    const opensAt = Date.UTC(2026, 10, 14, 9, 30);
    expect(
      appointmentErrorMessage(err("too_early"), en, { action: "flagNoShow", startMs, locale: "en" }),
    ).toBe(en.appointments.noShow.tooEarly.replace("{time}", formatInstant(opensAt, "en")));
    expect(
      appointmentErrorMessage(err("too_early"), ar, { action: "flagNoShow", startMs, locale: "ar" }),
    ).toBe(ar.appointments.noShow.tooEarly.replace("{time}", formatInstant(opensAt, "ar")));
    expect(appointmentErrorMessage(err("too_early"), en)).toBe(en.errors.appointments.tooEarly);
    expect(appointmentErrorMessage(err("window_closed"), ar)).toBe(ar.errors.appointments.windowClosed);
    expect(appointmentErrorMessage(err("invoice_limit"), en)).toBe(en.errors.appointments.invoiceLimit);
  });
});
