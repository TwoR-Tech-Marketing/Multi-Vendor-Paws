"use client";

import { useEffect, useState, type FormEvent } from "react";
import { contactPhoneSchema } from "../domain/signup-schema";
import { Routes } from "@/constants/routes";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import type { VendorType } from "@/features/vendor/domain/vendor-type-config";
import type { TypeSession } from "@/features/vendor/domain/type-session";
import { applyForTypes, readOptions } from "../application/type-application";
import { applicationPayload, candidates, type TypeOptions } from "../domain/type-application";
import { initialSignupArea, signupLocationFields } from "../domain/signup-location";
import type { ContactAddressLocation } from "../domain/types";
import { BusinessAddress } from "./BusinessAddress";
import { TypeChoices } from "./TypeChoices";
import { TypeFields } from "./TypeFields";
import { SkeletonText } from "@/components/ui/skeleton";
import styles from "./auth.module.css";

export function TypeApplication({ options, session }: { options: TypeOptions; session?: TypeSession }) {
  const {
    strings: { signup, sections, errors, vendorTypes },
    dir,
  } = usePreferences();
  const [selected, change] = useState<VendorType[]>([]);
  const [area, setArea] = useState(initialSignupArea);
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<ContactAddressLocation>();
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState("");
  const available = candidates(options, session);
  const retry = session?.typeStatus[selected[0]]?.status === "rejected";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || pending) return;
    const requestId = key || crypto.randomUUID();
    setKey(requestId);
    const fields = signupLocationFields(
      selected.includes("store") ? "store" : "clinic",
      area,
      address,
      location,
    );
    const form = new FormData(e.currentTarget);
    if (!session && !contactPhoneSchema.safeParse(form.get("contactPhone")).success) {
      setError(vendorTypes.errors.signup_missing_phone);
      return;
    }
    if (!session && !fields?.contactAddressLocation) {
      setError(sections.choosePlace);
      return;
    }
    if (selected.includes("other") && !form.has("category")) {
      setError(vendorTypes.errors.signup_missing_category);
      return;
    }
    let payload;
    try {
      payload = applicationPayload(
        options,
        form,
        requestId,
        address,
        fields?.contactAddressLocation,
        fields?.deliveryCoverage,
        session,
      );
    } catch {
      setError(sections.invalid);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await applyForTypes(payload, retry);
      window.location.replace(Routes.vendor.dashboard);
    } catch {
      setError(errors.generic);
      setBusy(false);
    }
  }

  if (!available.length) return null;
  return (
    <form dir={dir} className={styles.formStack} onSubmit={submit} onChange={() => setKey("")}>
      <TypeChoices types={available} selected={selected} single={!!session} change={change} />
      {selected.map((type) => (
        <TypeFields key={type} type={type} options={options} area={area} change={setArea} />
      ))}
      {!session && (
        <>
          <label className={styles.field}>
            {signup.fields.contactEmail}
            <input name="contactEmail" type="email" required />
          </label>
          <label className={styles.field}>
            {signup.fields.contactPhone}
            <input name="contactPhone" type="tel" required />
          </label>
          <BusinessAddress
            value={address}
            location={location}
            setPending={setPending}
            change={(value, place) => {
              setAddress(value);
              setLocation(place);
            }}
          />
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button className={styles.btnPrimary} disabled={!selected.length || pending || busy}>
        {retry ? sections.reapply : session ? sections.add : sections.submit}
      </button>
    </form>
  );
}

export function AddType({ session }: { session: TypeSession }) {
  const [options, setOptions] = useState<TypeOptions | null>();
  const { strings } = usePreferences();
  useEffect(() => {
    void readOptions(true).then(setOptions, () => setOptions(null));
  }, []);
  if (options === undefined)
    return (
      <div role="status" aria-busy="true" aria-label={strings.common.loading}>
        <SkeletonText />
      </div>
    );
  if (!options) return <p role="alert">{strings.errors.generic}</p>;
  if (!candidates(options, session).length) return null;
  return (
    <details>
      <summary>
        {strings.sections.add} / {strings.sections.reapply}
      </summary>
      <TypeApplication session={session} options={options} />
    </details>
  );
}
