"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Routes } from "@/constants/routes";
import type { GovernorateOption } from "@/features/coverage/domain/types";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import type { TypeSession } from "@/features/vendor/domain/type-session";
import { applyForTypes, uploadSignupLogo } from "../application/type-application";
import { loadSignupGovernorates } from "../application/vendor-signup";
import {
  applicationErrorKey,
  applicationErrorText,
  isServerAnswer,
  type ApplicationErrorKey,
} from "../domain/application-errors";
import { applicationIssues } from "../domain/application-issues";
import { applicationPayload, candidates, type TypeOptions } from "../domain/type-application";
import { initialSignupArea, signupLocationFields } from "../domain/signup-location";
import type { ContactAddressLocation } from "../domain/types";
import { ApplicationReview, type ReviewedApplication } from "./ApplicationReview";
import { BrandText } from "./BrandText";
import { BusinessAddress } from "./BusinessAddress";
import { invalidProps, SignupFieldError } from "./SignupFieldError";
import { TypeChoices } from "./TypeChoices";
import { TypeFields } from "./TypeFields";
import { VerifyEmail } from "./VerifyEmail";
import styles from "./auth.module.css";

export interface TypeApplicationProps {
  options: TypeOptions;
  /** Present when an existing vendor adds one service or applies again. */
  session?: TypeSession;
  /** Login email of an existing vendor, for the confirmation step. */
  email?: string;
  /** Tells the page around a new application that the review is open. */
  onReview?: (open: boolean) => void;
  /** Runs after the application was received. By default the portal opens. */
  onSubmitted?: () => void | Promise<void>;
  /** Runs when the account changed since the form was opened. */
  onChanged?: () => void | Promise<void>;
}

/** Moves the focus to the first field that needs attention. */
function focusFirstIssue(form: HTMLFormElement) {
  requestAnimationFrame(() => {
    const first = form.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView?.({ block: "center" });
  });
}

export function TypeApplication({
  options,
  session,
  email,
  onReview,
  onSubmitted,
  onChanged,
}: TypeApplicationProps) {
  const { strings, dir } = usePreferences();
  const { signup, sections } = strings;
  const [selected, setSelected] = useState<VendorType[]>([]);
  const [area, setArea] = useState(initialSignupArea);
  const [governorates, setGovernorates] = useState<GovernorateOption[] | null>(null);
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<ContactAddressLocation>();
  const [logos, setLogos] = useState<Partial<Record<VendorType, File>>>({});
  const [review, setReview] = useState<ReviewedApplication | null>(null);
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState<ApplicationErrorKey>();
  const [key, setKey] = useState("");
  const available = candidates(options, session);
  const retry = session?.typeStatus[selected[0]]?.status === "rejected";
  const needsGovernorates = selected.includes("store") && governorates === null;

  useEffect(() => {
    if (!needsGovernorates) return;
    let active = true;
    void loadSignupGovernorates().then((items) => {
      if (active) setGovernorates(items);
    });
    return () => {
      active = false;
    };
  }, [needsGovernorates]);

  function fixed(...names: string[]) {
    setKey("");
    setIssues((current) =>
      Object.fromEntries(Object.entries(current).filter(([name]) => !names.includes(name))),
    );
  }

  function showReview(next: ReviewedApplication | null) {
    setReview(next);
    setError("");
    setAnswer(undefined);
    onReview?.(!!next);
  }

  async function uploadLogos(): Promise<Partial<Record<VendorType, string>>> {
    const chosen = selected.flatMap((type) => {
      const file = logos[type];
      return file ? [[type, file] as const] : [];
    });
    return Object.fromEntries(
      await Promise.all(chosen.map(async ([type, file]) => [type, await uploadSignupLogo(file)])),
    );
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || pending) return;
    const element = e.currentTarget;
    const form = new FormData(element);
    const requestId = key || crypto.randomUUID();
    setKey(requestId);
    setError("");
    setAnswer(undefined);

    const place = signupLocationFields("clinic", area, address, location)?.contactAddressLocation;
    const deliveryCoverage = signupLocationFields("store", area, address)?.deliveryCoverage;
    const build = (id: string, urls?: Partial<Record<VendorType, string>>) =>
      applicationPayload(options, form, id, address, place, deliveryCoverage, session, urls);

    if (!review) {
      const found = applicationIssues(
        {
          form,
          options,
          selected,
          adding: !!session,
          placed: !!place,
          covered: !!deliveryCoverage,
          coverageMode: area.draft.mode,
          address,
        },
        strings,
      );
      setIssues(found);
      if (Object.keys(found).length) {
        focusFirstIssue(element);
        return;
      }
      try {
        const payload = build(requestId);
        if ("types" in payload) {
          showReview(payload);
          return;
        }
      } catch {
        setError(sections.invalid);
        return;
      }
    } else if (!form.has("terms")) {
      setError(signup.termsRequired);
      return;
    }

    setBusy(true);
    try {
      const urls = await uploadLogos();
      try {
        await applyForTypes(build(requestId, urls), retry);
      } catch (failure) {
        // The same key was used for other details: send these under a new one.
        if (!isServerAnswer(failure, "key_conflict")) throw failure;
        await applyForTypes(build(crypto.randomUUID(), urls), retry);
      }
      if (onSubmitted) {
        await onSubmitted();
        setBusy(false);
      } else window.location.replace(Routes.vendor.dashboard);
    } catch (failure) {
      setKey("");
      setError(applicationErrorText(failure, strings));
      setAnswer(applicationErrorKey(failure));
      setBusy(false);
      if (isServerAnswer(failure, "stale_revision")) await onChanged?.();
    }
  }

  if (!available.length) return null;
  return (
    <form
      dir={dir}
      noValidate
      className={styles.formStack}
      onSubmit={submit}
      onChange={(e) => fixed((e.target as unknown as HTMLInputElement).name)}
    >
      {/* Kept in the page during the review, so nothing typed is lost. */}
      <div hidden={!!review}>
        <div className={styles.formStack}>
          <TypeChoices
            types={available}
            selected={selected}
            single={!!session}
            errors={issues}
            change={(next) => {
              setSelected(next);
              fixed("type", "primary");
            }}
          />
          {selected.map((type) => (
            <TypeFields
              key={type}
              type={type}
              options={options}
              errors={issues}
              setLogo={(owner, file) => {
                setLogos((current) => ({ ...current, [owner]: file ?? undefined }));
                fixed();
              }}
              store={{
                area,
                governorates,
                retryGovernorates: () => setGovernorates(null),
                change: (next) => {
                  setArea(next);
                  fixed("coverage");
                },
              }}
            />
          ))}
          {!session && selected.length > 0 && (
            <section className={styles.serviceSection} aria-label={sections.details}>
              <h2 className={styles.serviceTitle}>{sections.details}</h2>
              <label className={styles.field}>
                {signup.fields.contactPhone} *
                <input
                  name="contactPhone"
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder={signup.placeholders.phone}
                  {...invalidProps("contactPhone", issues.contactPhone)}
                />
                <SignupFieldError field="contactPhone" message={issues.contactPhone} />
              </label>
              <label className={styles.field}>
                {signup.fields.contactEmail} *
                <input
                  name="contactEmail"
                  type="email"
                  required
                  autoComplete="off"
                  placeholder={signup.placeholders.contactEmail}
                  {...invalidProps("contactEmail", issues.contactEmail)}
                />
                <SignupFieldError field="contactEmail" message={issues.contactEmail} />
                <span className={styles.fieldHint}>{signup.hints.contactEmail}</span>
              </label>
              <BusinessAddress
                value={address}
                location={location}
                error={issues.contactAddress}
                setPending={setPending}
                change={(value, place) => {
                  setAddress(value);
                  setLocation(place);
                  fixed("contactAddress");
                }}
              />
            </section>
          )}
        </div>
      </div>
      {review && (
        <>
          <ApplicationReview
            application={review}
            options={options}
            governorates={governorates ?? []}
          />
          <label className={`${styles.field} ${styles.checkbox}`}>
            <input type="checkbox" name="terms" />
            <BrandText text={signup.terms} />
          </label>
        </>
      )}
      {error && (
        <div role="alert" className={`${styles.alert} ${styles.alertError}`}>
          {error}{" "}
          {answer === "existing" && (
            <Link href={Routes.auth.login} className={styles.link}>
              {strings.auth.signIn}
            </Link>
          )}
        </div>
      )}
      {answer === "verifyFirst" && email && (
        <VerifyEmail
          email={email}
          onVerified={() => {
            setError("");
            setAnswer(undefined);
          }}
        />
      )}
      <div className={styles.actions}>
        {review && (
          <button
            type="button"
            className={styles.btnSecondary}
            disabled={busy}
            onClick={() => showReview(null)}
          >
            {signup.edit}
          </button>
        )}
        <button className={styles.btnPrimary} disabled={pending || busy}>
          {busy
            ? signup.submitting
            : session
              ? retry
                ? sections.reapply
                : sections.submit
              : review
                ? sections.submit
                : signup.reviewApplication}
        </button>
      </div>
    </form>
  );
}
