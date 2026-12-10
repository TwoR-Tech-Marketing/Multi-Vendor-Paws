import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Routes } from "@/constants/routes";
import type { AccountDeletionError } from "@/features/account-deletion/domain/errors";
import type { AccountDeletionRequestView } from "@/features/account-deletion/domain/types";
import { ACCOUNT_DELETION_REASONS } from "@/features/account-deletion/domain/types";
import {
  AccountDeletionPanel,
  type AccountDeletionPanelProps,
} from "@/features/account-deletion/presentation/AccountDeletionPanel";
import { accountDeletionErrorMessage } from "@/features/account-deletion/presentation/account-deletion-copy";
import { formatEgp } from "@/features/products/domain/currency";
import { getStrings } from "@/shared/i18n/get-strings";
import type { AppLocale } from "@/shared/preferences/domain/types";

vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

const REQUEST: AccountDeletionRequestView = {
  requestId: "adr_0123456789abcdef0123",
  status: "requested",
  reason: "privacy",
  note: null,
  blockers: [],
  balancePiastres: 0,
  createdAtMs: Date.UTC(2026, 11, 1, 10),
  updatedAtMs: Date.UTC(2026, 11, 1, 10),
  reviewNote: null,
  canCancel: true,
};

function render(locale: AppLocale, overrides: Partial<AccountDeletionPanelProps> = {}): string {
  const props: AccountDeletionPanelProps = {
    strings: getStrings(locale),
    locale,
    request: null,
    values: { reason: null, note: "", acknowledged: false },
    fieldErrors: {},
    actionError: null,
    isSubmitting: false,
    isCancelling: false,
    onChange: () => undefined,
    onSubmit: () => undefined,
    onCancelRequest: () => undefined,
    ...overrides,
  };
  return renderToStaticMarkup(<AccountDeletionPanel {...props} />);
}

function decode(html: string): string {
  return html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

describe("AccountDeletionPanel without a request", () => {
  it("uses wording that fits every vendor type", () => {
    const t = getStrings("en").accountDeletion;
    for (const text of [t.subtitle, t.bulletProfile, t.bulletListing]) {
      expect(text).not.toMatch(/\b(store|partner)\b/i);
    }
  });

  it.each(["en", "ar"] as const)("shows what happens, five reasons, the note, the acknowledgement and the button in %s", (locale) => {
    const t = getStrings(locale).accountDeletion;
    const html = decode(render(locale));
    for (const text of [t.whatHappensTitle, t.bulletReview, t.bulletProfile, t.bulletRecords, t.bulletListing, t.bulletOpenItems, t.bulletBalance]) {
      expect(html).toContain(text);
    }
    expect(ACCOUNT_DELETION_REASONS).toHaveLength(5);
    for (const reason of ACCOUNT_DELETION_REASONS) expect(html).toContain(t.reasons[reason]);
    expect((html.match(/type="radio"/g) ?? []).length).toBe(5);
    expect(html).toContain(t.noteLabel);
    expect(html).toContain('maxLength="500"');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain(t.acknowledge);
    expect(html).toContain(t.submit);
    expect(html).toContain(`href="${Routes.vendor.settings}"`);
    expect(html).not.toContain('data-testid="account-deletion-status"');
  });

  it("has no English copy in Arabic", () => {
    const en = getStrings("en").accountDeletion;
    const html = decode(render("ar"));
    for (const text of [en.submit, en.acknowledge, en.bulletReview, en.reasons.privacy, en.noteLabel]) {
      expect(html).not.toContain(text);
    }
  });

  it("shows field errors", () => {
    const t = getStrings("en").accountDeletion;
    const html = decode(
      render("en", { fieldErrors: { reason: "reasonRequired", acknowledged: "acknowledgeRequired", note: "noteTooLong" } }),
    );
    expect(html).toContain(t.reasonRequired);
    expect(html).toContain(t.acknowledgeRequired);
    expect(html).toContain(t.noteTooLong);
  });

  it("disables the form while sending", () => {
    const t = getStrings("en").accountDeletion;
    const html = render("en", { isSubmitting: true });
    expect(html).toContain(t.submitting);
    expect(html).toMatch(/type="submit"[^>]*disabled/);
  });
});

describe("AccountDeletionPanel server messages", () => {
  const cases: Array<[AccountDeletionError, (locale: AppLocale) => string]> = [
    [{ key: "openOrders", count: 3, requestId: null }, (l) => getStrings(l).accountDeletion.errors.openOrdersFew.replace("{count}", "3")],
    [{ key: "openOrders", count: 1, requestId: null }, (l) => getStrings(l).accountDeletion.errors.openOrdersOne],
    [
      { key: "openAppointments", count: 2, requestId: null },
      (l) => getStrings(l).accountDeletion.errors.openAppointmentsTwo,
    ],
    [
      { key: "openConsultations", count: 4, requestId: null },
      (l) => getStrings(l).accountDeletion.errors.openConsultationsFew.replace("{count}", "4"),
    ],
    [{ key: "disabled", count: null, requestId: null }, (l) => getStrings(l).accountDeletion.errors.disabled],
    [{ key: "notEligible", count: null, requestId: null }, (l) => getStrings(l).accountDeletion.errors.notEligible],
    [{ key: "alreadyOpen", count: null, requestId: "adr_1" }, (l) => getStrings(l).accountDeletion.errors.alreadyOpen],
    [{ key: "notCancellable", count: null, requestId: null }, (l) => getStrings(l).accountDeletion.errors.notCancellable],
    [{ key: "generic", count: null, requestId: null }, (l) => getStrings(l).accountDeletion.errors.generic],
  ];

  it.each(["en", "ar"] as const)("maps every blocking and deferring reason to its %s message", (locale) => {
    for (const [error, expected] of cases) {
      const html = decode(render(locale, { actionError: error }));
      expect(html).toContain('role="alert"');
      expect(html).toContain(expected(locale));
      expect(html).not.toContain("{count}");
    }
  });

  it("matches the exact English wording for open orders", () => {
    const strings = getStrings("en");
    expect(accountDeletionErrorMessage({ key: "openOrders", count: 2, requestId: null }, strings)).toBe(
      "You have 2 open orders. Complete or cancel them first.",
    );
    expect(accountDeletionErrorMessage({ key: "openOrders", count: null, requestId: null }, strings)).toBe(
      "You have open orders. Complete or cancel them first.",
    );
    expect(accountDeletionErrorMessage({ key: "disabled", count: null, requestId: null }, strings)).toBe(
      "Account deletion is not available right now. Please contact support.",
    );
  });
});

describe("AccountDeletionPanel status card", () => {
  it("shows a requested request with the date and a cancel button, without the form", () => {
    const t = getStrings("en").accountDeletion;
    const html = decode(render("en", { request: REQUEST }));
    expect(html).toContain('data-status="requested"');
    expect(html).toContain(t.statusLabels.requested);
    expect(html).toContain(t.statusBody.requested);
    expect(html).toContain("1 Dec 2026");
    expect(html).toContain(t.cancelRequest);
    expect(html).not.toContain(t.submit);
  });

  it.each(["en", "ar"] as const)("shows a deferred request with the balance owed in %s", (locale) => {
    const t = getStrings(locale).accountDeletion;
    const html = decode(render(locale, { request: { ...REQUEST, status: "deferred", blockers: ["balance_pending"], balancePiastres: 150000 } }));
    expect(html).toContain(t.statusLabels.deferred);
    expect(html).toContain(t.statusBody.deferred.replace("{amount}", formatEgp(150000, locale)));
  });

  it.each(["en", "ar"] as const)("shows an amount owed without a minus sign in %s", (locale) => {
    const t = getStrings(locale).accountDeletion;
    const html = decode(render(locale, { request: { ...REQUEST, status: "deferred", blockers: ["balance_pending"], balancePiastres: -150000 } }));
    expect(html).toContain(t.deferredOwedBody.replace("{amount}", formatEgp(150000, locale)));
    expect(html).not.toContain("-1,500.00");
  });

  it.each([
    [1, "openOrdersOne", false],
    [2, "openOrdersTwo", false],
    [3, "openOrdersFew", true],
    [10, "openOrdersFew", true],
    [11, "openOrders", true],
    [100, "openOrders", true],
  ] as const)("uses the right Arabic form for %s open orders", (count, key, hasCount) => {
    const strings = getStrings("ar");
    const message = accountDeletionErrorMessage({ key: "openOrders", count, requestId: null }, strings);
    const template = strings.accountDeletion.errors[key];
    expect(message).toBe(template.replace("{count}", String(count)));
    expect(message.includes(String(count))).toBe(hasCount);
  });

  it("shows an approved request without a cancel button", () => {
    const t = getStrings("en").accountDeletion;
    const html = decode(render("en", { request: { ...REQUEST, status: "approved", canCancel: false } }));
    expect(html).toContain(t.statusBody.approved);
    expect(html).not.toContain(t.cancelRequest);
    expect(html).not.toContain(t.submit);
  });

  it("shows a rejected request with the team note and the form for a new request", () => {
    const t = getStrings("en").accountDeletion;
    const html = decode(
      render("en", { request: { ...REQUEST, status: "rejected", canCancel: false, reviewNote: "Open legal case" } }),
    );
    expect(html).toContain(t.statusLabels.rejected);
    expect(html).toContain(t.rejectedNote.replace("{note}", "Open legal case"));
    expect(html).toContain(t.newRequestHint);
    expect(html).toContain(t.submit);
  });

  it("shows only the form after a cancelled request", () => {
    const t = getStrings("en").accountDeletion;
    const html = decode(render("en", { request: { ...REQUEST, status: "cancelled", canCancel: false } }));
    expect(html).not.toContain('data-testid="account-deletion-status"');
    expect(html).toContain(t.submit);
  });

  it("labels the cancel button while cancelling", () => {
    const t = getStrings("ar").accountDeletion;
    const html = decode(render("ar", { request: REQUEST, isCancelling: true }));
    expect(html).toContain(t.cancelling);
  });
});
