import { PortalSelect } from "@/components/ui/select/PortalSelect";
import type { PortalSelectOption } from "@/components/ui/select/PortalSelect.types";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { SUGGESTION_LIMIT } from "../domain/signup-options";
import { invalidProps, SignupFieldError } from "./SignupFieldError";

type CategoryDraft = { serviceCategoryId: string; categorySuggestion: string };
type Props = {
  categories: PortalSelectOption[];
  value: CategoryDraft;
  onChange: (next: CategoryDraft) => void;
  fieldClassName: string;
  error?: string;
};

export function SignupCategoryFields({ categories, value, onChange, fieldClassName, error }: Props) {
  const t = useStrings().vendorTypes.category;
  return (
    <>
      <div className={fieldClassName}>
        <label htmlFor="serviceCategoryId">{t.label} *</label>
        <PortalSelect
          id="serviceCategoryId"
          ariaLabel={t.label}
          {...invalidProps("serviceCategoryId", error)}
          options={[{ value: "", label: t.placeholder }, ...categories]}
          value={value.serviceCategoryId}
          onChange={serviceCategoryId => onChange({ ...value, serviceCategoryId })}
        />
        <SignupFieldError field="serviceCategoryId" message={error} />
      </div>
      <label className={fieldClassName}>
        {t.suggestion}
        <input
          name="categorySuggestion"
          maxLength={SUGGESTION_LIMIT}
          value={value.categorySuggestion}
          onChange={event => onChange({ ...value, categorySuggestion: event.target.value })}
        />
      </label>
    </>
  );
}
