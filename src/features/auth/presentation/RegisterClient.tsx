"use client";

import { SignupCategoryFields } from "@/features/auth/presentation/SignupCategoryFields";
import { useSignupOptions } from "@/features/auth/presentation/useSignupOptions";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { GovernorateOption } from "@/features/coverage/domain/types";
import { CoverageEditor } from "@/features/coverage/presentation/CoverageEditor";
import {
  initialSignupArea, signupLocationFields, updateSignupZone,
} from "../domain/signup-location";
import { invalidProps, SignupFieldError } from "./SignupFieldError";
import { BusinessAddress } from "./BusinessAddress";
import { SignupLocationReview } from "./SignupLocationReview";
import type { VendorSignupPayload } from "@/features/auth/domain/types";
import {
  accountStepError,
  businessFieldErrors,
  resolveRegisterError,
  logoFileError,
  signupSubmitError,
  type RegisterError,
} from "@/features/auth/domain/register-errors";
import { contactPhoneSchema, signupBusinessSchema } from "@/features/auth/domain/signup-schema";
import {
  EMPTY_PROVIDER_TEXT_FIELDS,
  buildProviderProfilePayload,
  type ProviderTextFields,
} from "@/features/vendor/domain/provider-profile-schema";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import { ProviderFieldsInputs } from "@/features/vendor/presentation/ProviderFieldsInputs";
import { VendorTypePicker } from "@/features/vendor/presentation/VendorTypePicker";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { Routes } from "@/constants/routes";
import {
  loadSignupGovernorates,
  submitVendorSignupRequest,
  uploadSignupLogo,
} from "../application/vendor-signup";
import { RegisterErrorAlert } from "./RegisterErrorAlert";
import { PartnerHomeLink } from "./PartnerHomeLink";
import { BrandText } from "./BrandText";
import { publicPalette } from "./publicPalette";
import styles from "./auth.module.css";

type FormState = Omit<VendorSignupPayload, "deliveryCoverage" | "logoUrl" | "vendorType" | "providerProfile"> & {
  confirmPassword: string;
};

const initialForm: FormState = {
  ownerName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  storeName: "",
  storeDescription: "",
  contactPhone: "",
  contactEmail: "",
  contactAddress: "",
};

export function RegisterClient() {
  const router = useRouter();
  const strings = useStrings();
  const { signupTypes, category, categories, setCategory } = useSignupOptions();
  const [step, setStep] = useState(1);
  const [vendorType, setVendorType] = useState<VendorType>("store");
  const [providerFields, setProviderFields] = useState<ProviderTextFields>(
    EMPTY_PROVIDER_TEXT_FIELDS,
  );
  const typeStrings = strings.vendorTypes[vendorType];
  const [form, setForm] = useState<FormState>(initialForm);
  const [area, setArea] = useState(initialSignupArea);
  const [governorates, setGovernorates] = useState<GovernorateOption[] | null>(null);
  const needsGovernorates = step === 2 && vendorType === "store" && governorates === null;
  useEffect(() => {
    if (!needsGovernorates) return;
    let active = true;
    void loadSignupGovernorates().then(items => {
      if (active) setGovernorates(items);
    });
    return () => { active = false; };
  }, [needsGovernorates]);

  const [showErrors, setShowErrors] = useState(false);
  const locationFields = signupLocationFields(
    vendorType, area, form.contactAddress, form.contactAddressLocation,
  );
  const [addressPending, setAddressPending] = useState(false);
  const [logoError, setLogoError] = useState<RegisterError | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<RegisterError | null>(null);
  const signupStrings = strings.signup;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const businessInput = useMemo(
    () => ({
      ...(vendorType === "other" ? { vendorType, ...category } : { vendorType }),
      storeName: form.storeName,
      storeDescription: form.storeDescription,
      providerProfile: buildProviderProfilePayload(vendorType, providerFields),
    }),
    [category, vendorType, form.storeName, form.storeDescription, providerFields],
  );

  const reviewRows = useMemo(() => {
    const providerLabels = strings.vendorTypes.providerFields;
    const providerRows = Object.entries(businessInput.providerProfile ?? {})
      .filter(([, value]) => value.trim())
      .map(([key, value]) => [providerLabels[key as keyof ProviderTextFields], value]);
    return [
      [strings.vendorTypes.title, typeStrings.label],
      [strings.signup.fields.ownerName, form.ownerName],
      [strings.signup.fields.email, form.email],
      [strings.signup.fields.phone, form.phone],
      [typeStrings.fields.storeName, form.storeName],
      [typeStrings.fields.storeDescription, form.storeDescription],
      ...providerRows,
      ...(vendorType === "other" ? [
        [strings.vendorTypes.category.label, categories.find(c => c.value === category.serviceCategoryId)?.label],
        [strings.vendorTypes.category.suggestion, category.categorySuggestion.trim() || strings.states.notProvided],
      ] : []),
      [strings.signup.fields.contactPhone, form.contactPhone],
      [strings.signup.fields.contactEmail, form.contactEmail],
    ];
  }, [businessInput, categories, category, form, strings, typeStrings, vendorType]);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const issues = businessFieldErrors(businessInput, form);
  const errors: Record<string, string> = {};
  if (showErrors) {
    for (const [field, issue] of Object.entries(issues)) {
      if (issue) errors[field] = resolveRegisterError(issue, strings);
    }
  }
  if (logoError) errors.logo = resolveRegisterError(logoError, strings);

  function onLogoChange(file: File | null) {
    const fileError = file && logoFileError(file);
    setLogoError(fileError);
    if (fileError) file = null;
    setLogoFile(file);
    if (!file) {
      setLogoPreview(null);
      return;
    }
    setLogoPreview(URL.createObjectURL(file));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    if (step === 1) {
      const issue = accountStepError(form);
      setError(issue);
      if (!issue) setStep(2);
      return;
    }
    if (step === 2) {
      if (addressPending) return;
      if (Object.keys(issues).length || logoError || !locationFields) {
        setShowErrors(true);
        const formElement = event.currentTarget;
        requestAnimationFrame(() => {
          const first = formElement.querySelector<HTMLElement>('[aria-invalid="true"]');
          first?.focus({ preventScroll: true });
          first?.scrollIntoView({ block: "center" });
        });
        return;
      }
      setShowErrors(false);
      setStep(3);
      return;
    }
    if (!locationFields) return;
    if (!acceptedTerms) {
      setError({ source: "terms" });
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      let logoUrl: string | null = null;
      if (logoFile) {
        logoUrl = await uploadSignupLogo(logoFile);
      }

      const { providerProfile, ...business } = signupBusinessSchema.parse(businessInput);
      await submitVendorSignupRequest({
        ownerName: form.ownerName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        contactPhone: contactPhoneSchema.parse(form.contactPhone),
        contactEmail: form.contactEmail.trim(),
        contactAddress: form.contactAddress.trim(),
        ...locationFields,
        logoUrl,
        ...business,
        ...(providerProfile ? { providerProfile } : {}),
      });

      router.replace(`${Routes.auth.login}?submitted=1`);
    } catch (submitError) {
      setError(signupSubmitError(submitError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.page} style={publicPalette}>
      <section className={`${styles.card} ${styles.cardWide}`}>
        <div className={styles.brand}>
          <PartnerHomeLink className={styles.logoMark} />
          <h1><BrandText text={signupStrings.title} /></h1>
          <p>{signupStrings.subtitle}</p>
        </div>

        <div className={styles.steps}>
          {[1, 2, 3].map((value) => (
            <div
              key={value}
              className={`${styles.step} ${
                step === value
                  ? styles.stepActive
                  : step > value
                    ? styles.stepDone
                    : ""
              }`}
            >
              <span>{value}</span>
              {value === 1
                ? signupStrings.steps.account
                : value === 2
                  ? signupStrings.steps.business
                  : signupStrings.steps.review}
            </div>
          ))}
        </div>

        <RegisterErrorAlert error={error} />

        <form noValidate onSubmit={onSubmit}>
          {step === 1 ? (
            <>
              <h2 className={styles.panelTitle}>{signupStrings.sections.account}</h2>
              <div className={styles.formGrid}>
                <label className={`${styles.field} ${styles.span2}`}>
                  {signupStrings.fields.ownerName} *
                  <input
                    required
                    minLength={2}
                    value={form.ownerName}
                    onChange={(e) => updateField("ownerName", e.target.value)}
                    placeholder={signupStrings.placeholders.ownerName}
                  />
                </label>
                <label className={styles.field}>
                  {signupStrings.fields.email} *
                  <input
                    type="email"
                    required
                    autoComplete="username email"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder={signupStrings.placeholders.email}
                  />
                  <span className={styles.fieldHint}>
                    {signupStrings.hints.email}
                  </span>
                </label>
                <label className={styles.field}>
                  {signupStrings.fields.phone} *
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder={signupStrings.placeholders.phone}
                  />
                </label>
                <label className={styles.field}>
                  {signupStrings.fields.password} *
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => updateField("password", e.target.value)}
                    placeholder={signupStrings.placeholders.password}
                  />
                </label>
                <label className={styles.field}>
                  {signupStrings.fields.confirmPassword} *
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={(e) => updateField("confirmPassword", e.target.value)}
                    placeholder={signupStrings.placeholders.confirmPassword}
                  />
                </label>
              </div>
              <div className={styles.actions}>
                <Link href={Routes.home} className={styles.btnSecondary}>
                  {strings.common.cancel}
                </Link>
                <button type="submit" className={styles.btnPrimary}>
                  {signupStrings.continue}
                </button>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <h2 className={styles.panelTitle}>{signupStrings.sections.business}</h2>
              <VendorTypePicker signupTypes={signupTypes} strings={strings} value={vendorType} onChange={setVendorType} />
              <div className={styles.formGrid}>
                <label className={`${styles.field} ${styles.span2}`}>
                  {typeStrings.fields.storeName} *
                  <input
                    required
                    {...invalidProps("storeName", errors.storeName)}
                    value={form.storeName}
                    onChange={(e) => updateField("storeName", e.target.value)}
                    placeholder={typeStrings.placeholders.storeName}
                  />
                  <SignupFieldError field="storeName" message={errors.storeName} />
                </label>
                <label className={`${styles.field} ${styles.span2}`}>
                  {typeStrings.fields.storeDescription} *
                  <textarea
                    rows={3}
                    required
                    {...invalidProps("storeDescription", errors.storeDescription)}
                    value={form.storeDescription}
                    onChange={(e) => updateField("storeDescription", e.target.value)}
                    placeholder={typeStrings.placeholders.storeDescription}
                  />
                  <SignupFieldError field="storeDescription" message={errors.storeDescription} />
                </label>
                {vendorType === "other" && (
                  <SignupCategoryFields categories={categories} value={category} onChange={setCategory}
                    fieldClassName={styles.field} error={errors.serviceCategoryId} />
                )}
                <ProviderFieldsInputs
                  strings={strings}
                  vendorType={vendorType}
                  value={providerFields}
                  onChange={setProviderFields}
                  errors={errors}
                  errorClassName={styles.fieldError}
                  fieldClassName={`${styles.field} ${styles.span2}`}
                />
                <div className={styles.field}>
                  {typeStrings.fields.logoUrl}
                  <label className={styles.uploadBox}>
                    <input
                      type="file"
                      key={String(!!logoError)}
                      {...invalidProps("logo", errors.logo)}
                      accept="image/*"
                      onChange={(e) => onLogoChange(e.target.files?.[0] ?? null)}
                    />
                    {signupStrings.logoUpload}
                  </label>
                  <SignupFieldError field="logo" message={errors.logo} />
                  {logoError && (
                    <button type="button" className={styles.btnSecondary} onClick={() => onLogoChange(null)}>
                      {strings.coverage.clear}
                    </button>
                  )}
                  {logoPreview ? (
                    <Image
                      unoptimized
                      width={120}
                      height={120}
                      src={logoPreview}
                      alt={signupStrings.logoPreviewAlt}
                      className={styles.logoPreview}
                    />
                  ) : null}
                </div>
                <BusinessAddress value={form.contactAddress} error={errors.contactAddress}
                  location={form.contactAddressLocation} setPending={setAddressPending}
                  change={(contactAddress, contactAddressLocation) =>
                    setForm(current => ({ ...current, contactAddress, contactAddressLocation }))} />
                <label className={styles.field}>
                  {signupStrings.fields.contactPhone} *
                  <input
                    type="tel"
                    required
                    {...invalidProps("contactPhone", errors.contactPhone)}
                    value={form.contactPhone}
                    onChange={(e) => updateField("contactPhone", e.target.value)}
                    placeholder={signupStrings.placeholders.phone}
                  />
                  <SignupFieldError field="contactPhone" message={errors.contactPhone} />
                </label>
                <label className={styles.field}>
                  {signupStrings.fields.contactEmail} *
                  <input
                    type="email"
                    required
                    autoComplete="off"
                    {...invalidProps("contactEmail", errors.contactEmail)}
                    value={form.contactEmail}
                    onChange={(e) => updateField("contactEmail", e.target.value)}
                    placeholder={signupStrings.placeholders.contactEmail}
                  />
                  <SignupFieldError field="contactEmail" message={errors.contactEmail} />
                  <span className={styles.fieldHint}>
                    {signupStrings.hints.contactEmail}
                  </span>
                </label>
              </div>
              {vendorType === "store" && (
                <section tabIndex={-1} aria-invalid={showErrors && !locationFields || undefined}
                  aria-describedby={showErrors && !locationFields ? "area-error" : undefined}
                  className={styles.deliveryArea} aria-label={signupStrings.deliveryArea}>
                  <CoverageEditor required draft={area.draft} items={governorates ?? []}
                    loadingGovernorates={governorates === null} retryGovernorates={() => setGovernorates(null)}
                    change={patch => setArea(current => ({
                      ...current, draft: { ...current.draft, ...patch },
                    }))}
                    changeZone={patch => setArea(current => updateSignupZone(current, patch))} />
                  {showErrors && !locationFields && (
                    <p id="area-error" role="alert" className={`${styles.alert} ${styles.alertError}`}>
                      {area.draft.mode === "governorates"
                        ? strings.coverage.governoratesRequired : signupStrings.deliveryRequired}
                    </p>
                  )}
                </section>
              )}
              <div className={styles.actions}>
                <button type="button" className={styles.btnSecondary} onClick={() => { setAddressPending(false); setStep(1); }}>
                  {signupStrings.back}
                </button>
                <button type="submit" disabled={addressPending} className={styles.btnPrimary}>
                  {signupStrings.reviewApplication}
                </button>
              </div>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <h2 className={styles.panelTitle}>{signupStrings.sections.review}</h2>
              <div className={styles.reviewGrid}>
                {reviewRows.map(([label, value]) => (
                  <div key={label} className={styles.reviewRow}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
                <SignupLocationReview address={form.contactAddress} coverage={locationFields?.deliveryCoverage}
                  items={governorates ?? []} />
              </div>
              <label className={`${styles.field} ${styles.checkbox}`}>
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  required
                />
                <BrandText text={signupStrings.terms} />
              </label>
              <div className={styles.actions}>
                <button type="button" className={styles.btnSecondary} disabled={isSubmitting} onClick={() => { setError(null); setStep(2); }}>
                  {signupStrings.edit}
                </button>
                <button type="submit" className={styles.btnPrimary} disabled={isSubmitting}>
                  {isSubmitting ? signupStrings.submitting : signupStrings.submit}
                </button>
              </div>
            </>
          ) : null}
        </form>
      </section>
    </main>
  );
}
