import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import type { TypeOptions } from "../domain/type-application";
import styles from "./TypeChoices.module.css";

interface Choices {
  types: VendorType[];
  selected: VendorType[];
  single: boolean;
  change: (next: VendorType[]) => void;
}

export function TypeChoices({ types, selected, single, change }: Choices) {
  const { sections, vendorTypes } = useStrings();
  return (
    <fieldset className={styles.group}>
      <legend>{sections.choose}</legend>
      {types.map((t) => (
        <div key={t} className={styles.row}>
          <label>
            <input
              name="type"
              type={single ? "radio" : "checkbox"}
              value={t}
              checked={selected.includes(t)}
              onChange={(e) =>
                change(
                  single ? [t] : e.target.checked ? [...selected, t] : selected.filter((k) => k !== t),
                )
              }
            />
            {vendorTypes[t].label}
          </label>
          {!single && selected.includes(t) && (
            <label>
              <input type="radio" name="primary" required value={t} />
              {sections.primary} ({vendorTypes[t].label})
            </label>
          )}
        </div>
      ))}
    </fieldset>
  );
}

export function CategoryChoices({
  categories,
  suggest = true,
}: Pick<TypeOptions, "categories"> & { suggest?: boolean }) {
  const {
    locale,
    strings: {
      vendorTypes: { category },
    },
  } = usePreferences();
  return (
    <fieldset className={styles.group}>
      <legend>{category.label}</legend>
      {categories.map((c) => (
        <label key={c.id}>
          <input type="checkbox" name="category" value={c.id} />
          {locale === "ar" ? c.nameAr : c.nameEn}
        </label>
      ))}
      {suggest && (
        <label>
          {category.suggestion}
          <input name="categorySuggestion" maxLength={120} />
        </label>
      )}
    </fieldset>
  );
}
