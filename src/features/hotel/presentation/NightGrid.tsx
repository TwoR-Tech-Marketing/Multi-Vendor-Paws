import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { addDays, formatDayLabel } from "@/features/availability/domain/time";
import s from "@/features/branches/presentation/branches.module.css";
import type { Night, Unit } from "../domain/schemas";
import type { Selection } from "./NightForm";
import { localizedName } from "./hotel-copy";

export function NightGrid({ days, units, today, select, selected }: {
  selected: Selection; days: Night[]; units: Unit[]; today: string;
  select: (date: string, cell: Night["units"][number]) => void;
}) {
  const t = useStrings().hotel;
  const { locale } = usePreferences();
  return <div className={s.tableWrap}>
    <table className={s.table}>
      <thead><tr><th scope="col">{t.calendar.title}</th>
        {units.map(unit => <th scope="col" key={unit.unitTypeId}>{localizedName(unit, locale)}</th>)}
      </tr></thead>
      <tbody>{days.map(day => <tr key={day.date}>
        <th scope="row">{formatDayLabel(day.date, locale)}</th>
        {units.map(unit => {
          const cell = day.units.find(item => item.unitTypeId === unit.unitTypeId);
          const active = selected.date === day.date && selected.cell?.unitTypeId === unit.unitTypeId;
          return <td key={unit.unitTypeId}>{cell && <button type="button" aria-pressed={active} disabled={day.date < today || day.date > addDays(today, 365)}
            className={active ? s.primaryButton : cell.blocked ? s.dangerButton : s.secondaryButton} onClick={() => select(day.date, cell)}>
            {cell.blocked ? t.blocked : t.capacity + " " + cell.capacity}
            {" · "}{t.booked} {cell.booked} · {t.held} {cell.held}
          </button>}</td>;
        })}
      </tr>)}</tbody>
    </table>
  </div>;
}
