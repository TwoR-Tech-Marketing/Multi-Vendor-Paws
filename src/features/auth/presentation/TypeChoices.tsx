import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import type { TypeOptions } from "../domain/type-application";
import { SignupFieldError } from "./SignupFieldError";
import authStyles from "./auth.module.css";
import styles from "./TypeChoices.module.css";

interface Choices {
  types: VendorType[];
  selected: VendorType[];
  single: boolean;
  change: (next: VendorType[]) => void;
  errors?: Record<string, string>;
}

/** Marks a group that needs attention, so the form can move the focus to it. */
function groupProps(field: string, message?: string) {
  return message
    ? { tabIndex: -1, "data-invalid": true, "aria-describedby": field + "-error" }
    : {};
}

export function TypeChoices({ types, selected, single, change, errors = {} }: Choices) {
  const { sections, vendorTypes } = useStrings();
  const [only] = selected;
  return (
    <>
      <fieldset className={styles.group} {...groupProps("type", errors.type)}>
        <legend>{single ? sections.chooseOne : sections.choose}</legend>
        {!single && <p className={styles.hint}>{sections.chooseHint}</p>}
        <div className={styles.options}>
          {types.map((t) => (
            <label key={t} className={styles.option}>
              <input
                name="type"
                type={single ? "radio" : "checkbox"}
                value={t}
                checked={selected.includes(t)}
                onChange={(e) =>
                  change(
                    single
                      ? [t]
                      : e.target.checked
                        ? [...selected, t]
                        : selected.filter((k) => k !== t),
                  )
                }
              />
              <span>
                <strong>{vendorTypes[t].label}</strong>
                <span className={styles.hint}>{vendorTypes[t].description}</span>
              </span>
            </label>
          ))}
        </div>
        <SignupFieldError field="type" message={errors.type} />
      </fieldset>
      {!single && selected.length === 1 && <input type="hidden" name="primary" value={only} />}
      {!single && selected.length > 1 && (
        <fieldset className={styles.group} {...groupProps("primary", errors.primary)}>
          <legend>{sections.choosePrimary}</legend>
          <p className={styles.hint}>{sections.mainService.hint}</p>
          <div className={styles.row}>
            {types
              .filter((t) => selected.includes(t))
              .map((t) => (
                <label key={t}>
                  <input type="radio" name="primary" value={t} />
                  {vendorTypes[t].label}
                </label>
              ))}
          </div>
          <SignupFieldError field="primary" message={errors.primary} />
        </fieldset>
      )}
    </>
  );
}

export function CategoryChoices({
  categories,
  suggest = true,
  error,
}: Pick<TypeOptions, "categories"> & { suggest?: boolean; error?: string }) {
  const {
    locale,
    strings: {
      vendorTypes: { category },
    },
  } = usePreferences();
  return (
    <fieldset className={styles.group} {...groupProps("category", error)}>
      <legend>{category.label}</legend>
      <div className={styles.row}>
        {categories.map((c) => (
          <label key={c.id}>
            <input type="checkbox" name="category" value={c.id} />
            {locale === "ar" ? c.nameAr : c.nameEn}
          </label>
        ))}
      </div>
      {suggest && (
        <label className={authStyles.field}>
          {category.suggestion}
          <input name="categorySuggestion" maxLength={120} />
        </label>
      )}
      <SignupFieldError field="category" message={error} />
    </fieldset>
  );
}
