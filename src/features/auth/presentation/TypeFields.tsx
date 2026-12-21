import { useEffect, useState } from "react";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import type { GovernorateOption } from "@/features/coverage/domain/types";
import { CoverageEditor } from "@/features/coverage/presentation/CoverageEditor";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { loadSignupGovernorates } from "../application/vendor-signup";
import { updateSignupZone, type SignupArea } from "../domain/signup-location";
import type { TypeOptions } from "../domain/type-application";
import { CategoryChoices } from "./TypeChoices";
import styles from "./auth.module.css";

function StoreArea({ area, change }: { area: SignupArea; change: (value: SignupArea) => void }) {
  const [items, setItems] = useState<GovernorateOption[] | null>(null);
  useEffect(() => {
    if (!items) void loadSignupGovernorates().then(setItems);
  }, [items]);
  return (
    <CoverageEditor
      required
      draft={area.draft}
      items={items ?? []}
      loadingGovernorates={!items}
      retryGovernorates={() => setItems(null)}
      change={(patch) => change({ ...area, draft: { ...area.draft, ...patch } })}
      changeZone={(patch) => change(updateSignupZone(area, patch))}
    />
  );
}

interface Props {
  type: VendorType;
  options: TypeOptions;
  area: SignupArea;
  change: (value: SignupArea) => void;
}

export function TypeFields({ type, options, area, change }: Props) {
  const { vendorTypes, sections } = useStrings();
  const { locale } = usePreferences();
  const rule = options.requirementsByType[type];
  const labels = vendorTypes[type];
  return (
    <section className={styles.formStack}>
      <h2>{labels.label}</h2>
      <label className={styles.field}>
        {labels.fields.storeName}
        <input name={type + ".storeName"} required maxLength={200} />
      </label>
      <label className={styles.field}>
        {labels.fields.storeDescription}
        <textarea
          name={type + ".storeDescription"}
          required
          maxLength={type === "doctor" ? 500 : 1000}
        />
      </label>
      {rule?.providerFields.map((key) => (
        <label className={styles.field} key={key}>
          {vendorTypes.providerFields[key]}
          <input
            name={type + "." + key}
            required={key === "specialty"}
            minLength={key === "specialty" ? 2 : 1}
            maxLength={key === "specialty" ? 80 : 1000}
          />
        </label>
      ))}
      {type === "other" && <CategoryChoices categories={options.categories} />}
      {type === "store" && <StoreArea area={area} change={change} />}
      {!!rule?.documents.length && (
        <div>
          {sections.documents}
          <ul>
            {rule.documents.map((d) => (
              <li key={d.id}>
                {locale === "ar" ? d.nameAr : d.nameEn}
                {!d.required && " (" + vendorTypes.providerFields.optional + ")"}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
