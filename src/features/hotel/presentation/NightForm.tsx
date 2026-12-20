import { useState } from "react";
import { PortalSelect } from "@/components/ui/select/PortalSelect";
import { addDays } from "@/features/availability/domain/time";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import s from "@/features/branches/presentation/branches.module.css";
import type { Night, Unit } from "../domain/schemas";
import { localizedName } from "./hotel-copy";
import { Field } from "./FormFields";

export type Selection = { date: string; cell?: Night["units"][number] };

export function NightForm({ units, today, selection, busy, submit }: {
  units: Unit[]; today: string; selection: Selection; busy: boolean;
  submit: (id: string, data: FormData, max: number) => void;
}) {
  const { common, hotel: t } = useStrings();
  const { locale } = usePreferences();
  const { date, cell } = selection;
  const [id, setId] = useState(cell?.unitTypeId ?? "all");
  const [blocked, setBlocked] = useState(cell?.blocked ?? false);
  const max = Math.min(...units.filter(u => id === "all" || u.unitTypeId === id).map(u => u.unitCount));
  const options = units.map(u => ({ value: u.unitTypeId, label: localizedName(u, locale) }));
  return <form className={s.form} onSubmit={event => {
    event.preventDefault();
    submit(id, new FormData(event.currentTarget), max);
  }}>
    <div className={s.fieldGrid}>
      <div className={s.field}>
        <span className={s.label}>{t.units}</span>
        <PortalSelect ariaLabel={t.units} value={id} options={[{ value: "all", label: t.all }, ...options]} onChange={setId} />
      </div>
      {(["from", "to"] as const).map(name => <Field key={name} label={t[name]} name={name}
        type="date" min={today} max={addDays(today, 365)} defaultValue={date} required />)}
      <Field key={id} name="capacityOverride" label={t.override} type="number" min={0} max={max}
        disabled={blocked} defaultValue={cell && id === cell.unitTypeId && !cell.blocked && cell.capacity < max ? cell.capacity : ""} />
    </div>
    <label className={s.checkboxRow}>
      <input type="checkbox" name="blocked" checked={blocked} onChange={event => setBlocked(event.target.checked)} />
      {t.block}
    </label>
    <div className={s.actions}><button className={s.primaryButton} disabled={busy}>{common.save}</button></div>
  </form>;
}
