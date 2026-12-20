import { useStrings } from "@/shared/preferences/PreferencesContext";
import s from "@/features/branches/presentation/branches.module.css";
import { species, type Policy } from "../domain/schemas";
import { Checks, Field } from "./FormFields";

export function PolicyFields({ value }: { value: Policy | null }) {
  const t = useStrings().hotel;
  return <>
    <div className={s.fieldGrid}>
      <Field type="time" required name="checkInTime" label={t.checkInTime} defaultValue={value?.checkInTime ?? "14:00"} />
      <Field type="time" required name="checkOutTime" label={t.checkOutTime} defaultValue={value?.checkOutTime ?? "12:00"} />
    </div>
    <Checks name="petTypes" label={t.petTypes} options={species} labels={t.species} selected={value?.petTypes} />
    <label className={s.checkboxRow}>
      <input type="checkbox" name="vaccinationProofRequired" defaultChecked={value?.vaccinationProofRequired ?? true} />
      {t.vaccinationProofRequired}
    </label>
    {(["houseRulesEn", "houseRulesAr"] as const).map(key => <label className={s.field} key={key}>
      <span className={s.label}>{t[key]}</span>
      <textarea className={s.input} name={key} dir="auto" maxLength={1000} defaultValue={value?.[key] ?? ""} />
    </label>)}
  </>;
}
