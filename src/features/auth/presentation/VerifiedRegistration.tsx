"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Routes } from "@/constants/routes";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import { leaveOwnerAccount, readOptions, unfinishedOwner, verifyOwner } from "../application/type-application";
import { ownerAccountErrorText } from "../domain/application-errors";
import { accountStepError, resolveRegisterError } from "../domain/register-errors";
import type { TypeOptions } from "../domain/type-application";
import { AuthPageSkeleton } from "./AuthPageSkeleton";
import { BrandText } from "./BrandText";
import { RegisterClient } from "./RegisterClient";
import { TypeApplication } from "./TypeApplication";
import { PartnerHomeLink } from "./PartnerHomeLink";
import { publicPalette } from "./publicPalette";
import { VerifyEmail } from "./VerifyEmail";
import styles from "./auth.module.css";

const STEPS = ["account", "verify", "business", "review"] as const;
type Step = (typeof STEPS)[number];

export function VerifiedRegistration() {
  const { strings, dir, locale } = usePreferences();
  const { signup, sections, common, auth } = strings;
  const [options, setOptions] = useState<TypeOptions | null>();
  const [step, setStep] = useState<Step>("account");
  const [resume, setResume] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function open() {
      const next = await readOptions(false).catch(() => null);
      // Opening the email link can reload this page: carry on with the same account.
      const owner = next && (await unfinishedOwner().catch(() => null));
      if (!active) return;
      if (owner) {
        setEmail(owner.email);
        setSent(true);
        setStep(owner.verified ? "business" : "verify");
      }
      setOptions(next);
    }
    void open();
    return () => {
      active = false;
    };
  }, []);

  if (options === undefined) return <AuthPageSkeleton />;
  if (!options) return <RegisterClient />;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "");
    const login = text("email").trim();
    const password = text("password");
    const issue = accountStepError({
      ownerName: resume ? login : text("ownerName"),
      email: login,
      password,
      confirmPassword: resume ? password : text("confirm"),
    });
    if (issue) {
      setError(resolveRegisterError(issue, strings));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await verifyOwner(
        login,
        password,
        locale,
        resume ? undefined : text("ownerName").trim(),
      );
      setEmail(login);
      setSent(result.sent);
      setStep(result.verified ? "business" : "verify");
    } catch (failure) {
      setError(ownerAccountErrorText(failure, strings));
    } finally {
      setBusy(false);
    }
  }

  async function otherEmail() {
    await leaveOwnerAccount().catch(() => undefined);
    setResume(false);
    setSent(false);
    setError("");
    setStep("account");
  }

  const current = STEPS.indexOf(step);
  return (
    <main dir={dir} className={styles.page} style={publicPalette}>
      <section className={`${styles.card} ${styles.cardWide}`}>
        <div className={styles.brand}>
          <PartnerHomeLink className={styles.logoMark} />
          <h1>
            <BrandText text={signup.title} />
          </h1>
          <p>{signup.subtitle}</p>
        </div>

        <ol className={`${styles.steps} ${styles.stepList}`}>
          {STEPS.map((name, index) => (
            <li
              key={name}
              aria-current={index === current ? "step" : undefined}
              className={`${styles.step} ${
                index === current ? styles.stepActive : index < current ? styles.stepDone : ""
              }`}
            >
              <span>{index + 1}</span>
              {sections.steps[name]}
            </li>
          ))}
        </ol>

        {step === "verify" && (
          <>
            <h2 className={styles.panelTitle}>{sections.verify}</h2>
            <VerifyEmail
              email={email}
              portal={false}
              sentBefore={sent}
              onVerified={() => setStep("business")}
            />
            <p className={styles.footer}>
              <button type="button" className={styles.linkButton} onClick={() => void otherEmail()}>
                {sections.otherEmail}
              </button>
            </p>
          </>
        )}

        {(step === "business" || step === "review") && (
          <TypeApplication
            options={options}
            onReview={(open) => setStep(open ? "review" : "business")}
          />
        )}

        {step === "account" && (
          <form noValidate onSubmit={submit} className={styles.formStack}>
            <h2 className={styles.panelTitle}>
              {resume ? sections.resume : signup.sections.account}
            </h2>
            {resume && <p className={styles.verifyText}>{sections.resumeHint}</p>}
            {error && (
              <p role="alert" className={`${styles.alert} ${styles.alertError}`}>
                {error}
              </p>
            )}
            {!resume && (
              <label className={styles.field}>
                {signup.fields.ownerName} *
                <input
                  name="ownerName"
                  required
                  autoComplete="name"
                  placeholder={signup.placeholders.ownerName}
                />
              </label>
            )}
            <label className={styles.field}>
              {signup.fields.email} *
              <input
                name="email"
                type="email"
                required
                autoComplete="username email"
                placeholder={signup.placeholders.email}
              />
              {!resume && <span className={styles.fieldHint}>{sections.accountHint}</span>}
            </label>
            <label className={styles.field}>
              {signup.fields.password} *
              <input
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete={resume ? "current-password" : "new-password"}
                placeholder={signup.placeholders.password}
              />
            </label>
            {!resume && (
              <label className={styles.field}>
                {signup.fields.confirmPassword} *
                <input
                  name="confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder={signup.placeholders.confirmPassword}
                />
              </label>
            )}
            <div className={styles.actions}>
              <Link href={Routes.home} className={styles.btnSecondary}>
                {common.cancel}
              </Link>
              <button className={styles.btnPrimary} disabled={busy}>
                {resume ? auth.signIn : sections.create}
              </button>
            </div>
            <p className={styles.footer}>
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => {
                  setResume(!resume);
                  setError("");
                }}
              >
                {resume ? sections.newAccount : sections.resume}
              </button>
            </p>
            <p className={styles.footer}>
              <Link href={Routes.auth.login} className={styles.link}>
                {signup.haveAccount}
              </Link>
            </p>
          </form>
        )}
      </section>
    </main>
  );
}
