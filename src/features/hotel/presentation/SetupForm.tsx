import { useStrings } from "@/shared/preferences/PreferencesContext";
import { piastresToEgp } from "@/features/products/domain/currency";
import s from "@/features/branches/presentation/branches.module.css";
import type { Extra, Policy, Unit } from "../domain/schemas";
import { Choice, Field } from "./FormFields";
import { UnitFields } from "./UnitFields";
import { PolicyFields } from "./PolicyFields";

export type Editing = { kind: "unit"; value?: Unit } | { kind: "extra"; value?: Extra } | { kind: "policy" };

export function SetupForm({ editing, policy, busy, error, submit, close }: {
  editing: Editing; policy: Policy | null; busy: boolean; error: string | null;
  submit: (data: FormData) => void; close: () => void;
}) {
  const { common, hotel: t } = useStrings();
  const item = editing.kind !== "policy" ? editing.value : undefined;
  return <form className={s.panel} onSubmit={event => {
    event.preventDefault();
    submit(new FormData(event.currentTarget));
  }}>
    <h2 className={s.panelTitle}>{editing.kind === "policy" ? t.policy : editing.kind === "extra" ? t.extras : t.units}</h2>
    {editing.kind === "policy" ? <PolicyFields value={policy} /> :
      <div className={s.fieldGrid}>
        <Field label={t.nameEn} name="nameEn" required minLength={2} maxLength={80} defaultValue={item?.nameEn} />
        <Field label={t.nameAr} name="nameAr" required minLength={2} maxLength={80} defaultValue={item?.nameAr} />
        <Field label={t.order} name="order" type="number" required defaultValue={item?.order ?? 0} />
      </div>}
    {editing.kind === "unit" && policy && <UnitFields busy={busy} invalid={!!error} value={editing.value} policy={policy} />}
    {editing.kind === "extra" && <div className={s.fieldGrid}>
      {editing.value && <input type="hidden" name="extraId" value={editing.value.extraId} />}
      <Choice name="category" label={t.category} labels={t.categories} initial={editing.value?.category} />
      <Choice name="unit" label={t.unit} labels={t.billing} initial={editing.value?.unit} />
      <Field label={t.pricePiastres} name="pricePiastres" type="number" required min={1} max={50000}
        step="0.01" defaultValue={editing.value && piastresToEgp(editing.value.pricePiastres)} />
    </div>}
    {error && <p role="alert" className={s.alertError}>{error}</p>}
    <div className={s.actions}>
      <button className={s.primaryButton} disabled={busy}>{common.save}</button>
      <button className={s.secondaryButton} type="button" disabled={busy} onClick={close}>{common.cancel}</button>
    </div>
  </form>;
}
