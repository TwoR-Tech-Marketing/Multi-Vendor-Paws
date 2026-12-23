import type { GovernorateOption, DeliveryCoverage } from "@/features/coverage/domain/types";
import { VENDOR_TYPES, type VendorType } from "@/features/vendor/domain/vendor-type-config";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import type { TypeOptions } from "../domain/type-application";
import { SignupLocationReview } from "./SignupLocationReview";
import styles from "./auth.module.css";

type ServiceProfile = {
  storeName: string;
  storeDescription: string;
  providerProfile: Partial<Record<"education" | "experience" | "specialty", string | null>>;
  serviceCategoryIds?: string[];
  categorySuggestion?: string;
  deliveryCoverage?: DeliveryCoverage;
};

export type ReviewedApplication = {
  primaryType: VendorType;
  types: Partial<Record<VendorType, unknown>>;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
};

type ApplicationReviewProps = {
  application: ReviewedApplication;
  options: TypeOptions;
  governorates: GovernorateOption[];
};

/** Everything the vendor is about to send, service by service. */
export function ApplicationReview({ application, options, governorates }: ApplicationReviewProps) {
  const {
    locale,
    strings: { signup, sections, vendorTypes },
  } = usePreferences();
  const types = VENDOR_TYPES.filter((type) => application.types[type]);
  const store = application.types.store as ServiceProfile | undefined;

  function rows(type: VendorType): Array<[string, string]> {
    const labels = vendorTypes[type].fields;
    const profile = application.types[type] as ServiceProfile;
    const provider = (["specialty", "education", "experience"] as const).flatMap(
      (key): Array<[string, string]> => {
        const value = profile.providerProfile[key];
        return value ? [[vendorTypes.providerFields[key], value]] : [];
      },
    );
    const chosen = options.categories.filter((c) => profile.serviceCategoryIds?.includes(c.id));
    return [
      [labels.storeName, profile.storeName],
      [labels.storeDescription, profile.storeDescription],
      ...provider,
      ...(chosen.length
        ? [
            [
              vendorTypes.category.label,
              new Intl.ListFormat(locale).format(
                chosen.map((c) => (locale === "ar" ? c.nameAr : c.nameEn)),
              ),
            ] as [string, string],
          ]
        : []),
      ...(profile.categorySuggestion
        ? [[vendorTypes.category.suggestion, profile.categorySuggestion] as [string, string]]
        : []),
    ];
  }

  return (
    <div className={styles.formStack}>
      <h2 className={styles.panelTitle}>{signup.sections.review}</h2>
      {types.map((type) => (
        <section key={type} className={styles.reviewGrid} aria-label={vendorTypes[type].label}>
          <h3 className={styles.serviceTitle}>
            {vendorTypes[type].label}
            {types.length > 1 && type === application.primaryType && ` (${sections.primary})`}
          </h3>
          {rows(type).map(([label, value]) => (
            <div key={label} className={styles.reviewRow}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </section>
      ))}
      <section className={styles.reviewGrid} aria-label={sections.details}>
        <h3 className={styles.serviceTitle}>{sections.details}</h3>
        <div className={styles.reviewRow}>
          <span>{signup.fields.contactPhone}</span>
          <strong>
            <bdi dir="ltr">{application.contactPhone}</bdi>
          </strong>
        </div>
        <div className={styles.reviewRow}>
          <span>{signup.fields.contactEmail}</span>
          <strong>
            <bdi dir="ltr">{application.contactEmail}</bdi>
          </strong>
        </div>
        <SignupLocationReview
          address={application.contactAddress}
          coverage={store?.deliveryCoverage}
          items={governorates}
        />
      </section>
    </div>
  );
}
