import { useState } from "react";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import s from "@/features/branches/presentation/branches.module.css";
import type { Action } from "../domain/stay";
import { Choice, Field } from "./FormFields";

export function StayActions({ actions, submit, busy }: {
  actions: Action[]; submit: (action: Action, form: FormData) => void; busy: boolean;
}) {
  const [action, setAction] = useState<Action>();
  const { common, appointments, hotel: t } = useStrings();
  if (!actions.length) return null;
  if (!action || !actions.includes(action)) return <div className={s.actions}>
    {actions.map(key => <button key={key} className={key === "cancel" ? s.dangerButton : s.secondaryButton}
      onClick={() => setAction(key)}>{t.actions[key]}</button>)}
  </div>;
  return <form className={s.form} onSubmit={event => {
    event.preventDefault();
    submit(action, new FormData(event.currentTarget));
  }}>
    <h3 className={s.panelTitle}>{t.actions[action]}</h3>
    {action === "markNoShow" && <p className={s.hint}>{appointments.dialogs.flagNoShowBody}</p>}
    {action === "cancel" && <Field name="reason" label={t.reason} required minLength={3} maxLength={300} />}
    {action === "checkIn" && <label className={s.checkboxRow}>
      <input type="checkbox" name="vaccinationChecked" />{t.checked}
    </label>}
    {action === "checkOut" && <p className={s.hint}>{t.early}</p>}
    {(action === "checkIn" || action === "checkOut") && <Field name="note" label={t.note} maxLength={500} />}
    {action === "resolveLateArrival" && <Choice name="outcome" label={t.actions.resolveLateArrival}
      labels={{ completed: t.completed, no_show: t.no_show }} />}
    <div className={s.actions}>
      <button className={s.primaryButton} disabled={busy}>{common.confirm}</button>
      <button className={s.secondaryButton} type="button" disabled={busy} onClick={() => setAction(undefined)}>
        {common.cancel}
      </button>
    </div>
  </form>;
}
