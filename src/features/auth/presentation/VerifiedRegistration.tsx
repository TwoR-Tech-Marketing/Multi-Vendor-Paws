"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import { readOptions, verifiedToken, verifyOwner } from "../application/type-application";
import type { TypeOptions } from "../domain/type-application";
import { AuthPageSkeleton } from "./AuthPageSkeleton";
import { RegisterClient } from "./RegisterClient";
import { TypeApplication } from "./TypeApplication";
import { PartnerHomeLink } from "./PartnerHomeLink";
import { publicPalette } from "./publicPalette";
import styles from "./auth.module.css";

export function VerifiedRegistration() {
  const {
    strings: { signup, sections, errors },
    dir,
  } = usePreferences();
  const [options, setOptions] = useState<TypeOptions | null>();
  const [step, setStep] = useState<"account" | "verify" | "apply">("account");
  const [resume, setResume] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void readOptions(false).then(setOptions, () => setOptions(null));
  }, []);
  if (options === undefined) return <AuthPageSkeleton />;
  if (!options) return <RegisterClient />;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      if (step === "verify") {
        await verifiedToken();
        setStep("apply");
      } else {
        const name = String(data.get("ownerName") ?? "").trim();
        if (!resume && (!name || data.get("password") !== data.get("confirm"))) {
          setError(signup.errors.passwordMismatch);
          return;
        }
        const verified = await verifyOwner(
          String(data.get("email")),
          String(data.get("password")),
          resume ? undefined : name,
        );
        setStep(verified ? "apply" : "verify");
      }
    } catch {
      setError(step === "verify" ? sections.sent : errors.generic);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir={dir} className={styles.page} style={publicPalette}>
      <section className={styles.card}>
        <PartnerHomeLink className={styles.logoMark} />
        <h1>{signup.title}</h1>
        {step === "apply" ? (
          <TypeApplication options={options} />
        ) : (
          <form onSubmit={submit} className={styles.formStack}>
            {step === "account" ? (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={resume}
                    onChange={(e) => setResume(e.target.checked)}
                  />{" "}
                  {sections.resume}
                </label>
                {!resume && (
                  <label className={styles.field}>
                    {signup.fields.ownerName}
                    <input name="ownerName" required />
                  </label>
                )}
                <label className={styles.field}>
                  {signup.fields.email}
                  <input name="email" type="email" required />
                </label>
                <label className={styles.field}>
                  {signup.fields.password}
                  <input name="password" type="password" required minLength={8} />
                </label>
                {!resume && (
                  <label className={styles.field}>
                    {signup.fields.confirmPassword}
                    <input name="confirm" type="password" required />
                  </label>
                )}
              </>
            ) : (
              <p role="status">{sections.sent}</p>
            )}
            {error && <p role="alert">{error}</p>}
            <button className={styles.btnPrimary} disabled={busy}>
              {step === "verify" ? sections.verified : resume ? sections.verify : sections.create}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
