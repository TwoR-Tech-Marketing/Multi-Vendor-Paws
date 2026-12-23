import { z } from "zod";

import {
  ACCOUNT_DELETION_NOTE_MAX,
  ACCOUNT_DELETION_REASONS,
  type AccountDeletionReason,
} from "@/features/account-deletion/domain/types";

export const accountDeletionFormSchema = z.object({
  reason: z.enum(ACCOUNT_DELETION_REASONS),
  note: z.string().trim().max(ACCOUNT_DELETION_NOTE_MAX),
  acknowledged: z.literal(true),
});

export type AccountDeletionFormValues = {
  reason: AccountDeletionReason | null;
  note: string;
  acknowledged: boolean;
};

export type AccountDeletionFieldError = "reasonRequired" | "noteTooLong" | "acknowledgeRequired";

export type AccountDeletionFormErrors = Partial<
  Record<"reason" | "note" | "acknowledged", AccountDeletionFieldError>
>;

export type AccountDeletionFormResult =
  | { ok: true; reason: AccountDeletionReason; note: string }
  | { ok: false; errors: AccountDeletionFormErrors };

const FIELD_ERROR: Record<keyof AccountDeletionFormErrors, AccountDeletionFieldError> = {
  reason: "reasonRequired",
  note: "noteTooLong",
  acknowledged: "acknowledgeRequired",
};

export function validateAccountDeletionForm(values: AccountDeletionFormValues): AccountDeletionFormResult {
  const parsed = accountDeletionFormSchema.safeParse(values);
  if (parsed.success) {
    return { ok: true, reason: parsed.data.reason, note: parsed.data.note };
  }
  const errors: AccountDeletionFormErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (field === "reason" || field === "note" || field === "acknowledged") {
      errors[field] = FIELD_ERROR[field];
    }
  }
  return { ok: false, errors };
}
