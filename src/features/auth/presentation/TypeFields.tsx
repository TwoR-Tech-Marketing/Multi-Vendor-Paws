import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import type { GovernorateOption } from "@/features/coverage/domain/types";
import { CoverageEditor } from "@/features/coverage/presentation/CoverageEditor";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { updateSignupZone, type SignupArea } from "../domain/signup-location";
import type { TypeOptions } from "../domain/type-application";
import { ServiceLogo } from "./ServiceLogo";
import { invalidProps, SignupFieldError } from "./SignupFieldError";
import { CategoryChoices } from "./TypeChoices";
import styles from "./auth.module.css";

export interface StoreAreaProps {
  area: SignupArea;
  change: (value: SignupArea) => void;
  /** null while the list is on its way. */
  governorates: GovernorateOption[] | null;
  retryGovernorates: () => void;
}

function StoreArea({
  area,
  change,
  governorates,
  retryGovernorates,
  error,
}: StoreAreaProps & { error?: string }) {
  const { signup } = useStrings();
  return (
    <section
      tabIndex={-1}
      className={styles.deliveryArea}
      aria-label={signup.deliveryArea}
      data-invalid={error ? true : undefined}
      aria-describedby={error ? "coverage-error" : undefined}
    >
      <CoverageEditor
        required
        draft={area.draft}
        items={governorates ?? []}
        loadingGovernorates={!governorates}
        retryGovernorates={retryGovernorates}
        change={(patch) => change({ ...area, draft: { ...area.draft, ...patch } })}
        changeZone={(patch) => change(updateSignupZone(area, patch))}
      />
      <SignupFieldError field="coverage" message={error} />
    </section>
  );
}

interface Props {
  type: VendorType;
  options: TypeOptions;
  store: StoreAreaProps;
  errors: Record<string, string>;
  setLogo: (type: VendorType, file: File | null) => void;
}

export function TypeFields({ type, options, store, errors, setLogo }: Props) {
  const { vendorTypes, sections } = useStrings();
  const { locale } = usePreferences();
  const rule = options.requirementsByType[type];
  const labels = vendorTypes[type];
  const name = type + ".storeName";
  const about = type + ".storeDescription";
  const hints: Partial<Record<string, string>> = {
    specialty: vendorTypes.providerFields.specialtyPlaceholder,
  };
  return (
    <section className={styles.serviceSection} aria-label={labels.label}>
      <h2 className={styles.serviceTitle}>{labels.label}</h2>
      <label className={styles.field}>
        {labels.fields.storeName} *
        <input
          name={name}
          required
          maxLength={200}
          placeholder={labels.placeholders.storeName}
          {...invalidProps(name, errors[name])}
        />
        <SignupFieldError field={name} message={errors[name]} />
      </label>
      <label className={styles.field}>
        {labels.fields.storeDescription} *
        <textarea
          name={about}
          required
          rows={3}
          maxLength={type === "doctor" ? 500 : 1000}
          placeholder={labels.placeholders.storeDescription}
          {...invalidProps(about, errors[about])}
        />
        <SignupFieldError field={about} message={errors[about]} />
      </label>
      {rule?.providerFields.map((key) => {
        const field = type + "." + key;
        const required = key === "specialty";
        return (
          <label className={styles.field} key={key}>
            {vendorTypes.providerFields[key]}{" "}
            {required ? "*" : "(" + vendorTypes.providerFields.optional + ")"}
            <input
              name={field}
              required={required}
              maxLength={required ? 80 : 1000}
              placeholder={hints[key]}
              {...invalidProps(field, errors[field])}
            />
            <SignupFieldError field={field} message={errors[field]} />
          </label>
        );
      })}
      {rule?.fields.includes("logoUrl") && (
        <ServiceLogo label={labels.fields.logoUrl} change={(file) => setLogo(type, file)} />
      )}
      {type === "other" && (
        <CategoryChoices categories={options.categories} error={errors.category} />
      )}
      {type === "store" && <StoreArea {...store} error={errors.coverage} />}
      {!!rule?.documents.length && (
        <div>
          <p className={styles.fieldHint}>{sections.documentsHint}</p>
          <ul className={styles.documentList}>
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
