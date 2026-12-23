import { FilePicker } from "@/components/ui/file-picker/FilePicker";
import { useState } from "react";
import Image from "next/image";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { piastresToEgp } from "@/features/products/domain/currency";
import s from "@/features/branches/presentation/branches.module.css";
import { sizes, type Policy, type Unit } from "../domain/schemas";
import { Checks, Choice, Field } from "./FormFields";

export function UnitFields({ value, policy, busy, invalid }: { value?: Unit; policy: Policy; busy?: boolean; invalid?: boolean }) {
  const t = useStrings().hotel;
  const [photos, setPhotos] = useState(value?.photoUrls ?? []);
  return <>
    {value && <input type="hidden" name="unitTypeId" value={value.unitTypeId} />}
    <div className={s.fieldGrid}>
      <Choice name="kind" label={t.kind} labels={t.kinds} initial={value?.kind} />
      <Field label={t.unitCount} name="unitCount" type="number" required min={1} max={200} defaultValue={value?.unitCount ?? 1} />
      <Field label={t.maxPetsPerUnit} name="maxPetsPerUnit" type="number" required min={1} max={6} defaultValue={value?.maxPetsPerUnit ?? 1} />
      <Field label={t.nightlyPricePiastres} name="nightlyPricePiastres" type="number" required min={1} max={100000}
        step="0.01" defaultValue={value && piastresToEgp(value.nightlyPricePiastres)} />
      <Field label={t.extraPetNightPiastres} name="extraPetNightPiastres" type="number" required min={0} max={50000}
        step="0.01" defaultValue={piastresToEgp(value?.extraPetNightPiastres ?? 0)} />
    </div>
    <Checks name="petTypes" label={t.petTypes} options={policy.petTypes} labels={t.species} selected={value?.petTypes} />
    {policy.petTypes.includes("dog") && <>
      <Checks name="sizes" label={t.sizes} options={sizes} labels={t.size} selected={value?.sizes} />
      <span className={s.label}>{t.rates}</span>
      <div className={s.fieldGrid}>
        {sizes.map(size => {
          const rate = value?.sizeRatesPiastres?.[size];
          return <Field key={size} label={t.size[size]} name={size} type="number" step="0.01"
            min={1} max={100000} defaultValue={rate && piastresToEgp(rate)} />;
        })}
      </div>
    </>}
    {(["descriptionEn", "descriptionAr"] as const).map(key =>
      <Field key={key} label={t[key]} name={key} dir="auto" maxLength={500} defaultValue={value?.[key] ?? ""} />)}
    <div className={s.actions}>
      {photos.map((url, index) => <div key={url}>
        <input type="hidden" name="photoUrls" value={url} />
        <Image unoptimized className={s.thumb} src={url} alt={t.units} width={96} height={96} />
        <button type="button" className={s.secondaryButton}
          onClick={() => setPhotos(photos.filter((_, i) => i !== index))}>{t.remove}</button>
      </div>)}
    </div>
    <FilePicker disabled={busy} invalid={invalid} name="photos" label={t.photos} multiple accept="image/jpeg,image/png,image/webp" />
  </>;
}
