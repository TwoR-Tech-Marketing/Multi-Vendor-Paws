"use client";

import { useServiceLink } from "@/features/vendor/presentation/useServiceLink";
import Link from "next/link";
import { useCallback, useState } from "react";
import { Routes } from "@/constants/routes";
import { addDays, monthOf, formatMonthTitle } from "@/features/availability/domain/time";
import { cairoTodayIso } from "@/features/appointments/domain/filters";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import s from "@/features/branches/presentation/branches.module.css";
import { listSetup, getWeek, setBlocks } from "../application/hotel.api";
import { weekStart } from "../domain/schemas";
import { HotelLoading } from "./HotelSkeleton";
import { useHotelData } from "./useHotelData";
import { NightGrid } from "./NightGrid";
import { NightForm, type Selection } from "./NightForm";

export function CalendarSection({ branchId }: { branchId: string }) {
  const serviceLink = useServiceLink();
  const [today] = useState(() => cairoTodayIso(Date.now()));
  const [from, setFrom] = useState(() => weekStart(today));
  const [selection, setSelection] = useState<Selection>({ date: today });
  const { hotel: t, vendorTypes } = useStrings();
  const { locale } = usePreferences();
  const state = useHotelData(useCallback(() =>
    Promise.all([listSetup(branchId), getWeek(branchId, from)]), [branchId, from]));
  const { data, error, reload, run, saving } = state;
  if (!data) return <HotelLoading screen="calendar" error={error} retry={reload} />;
  const [{ units }, days] = data;

  function move(date: string) {
    setFrom(date);
    setSelection({ date: date < today ? today : date });
    state.reset();
    reload();
  }

  return <section className={s.panel}>
    <div className={s.panelHeader}>
      <h2 className={s.panelTitle}>{formatMonthTitle(monthOf(from), locale)}</h2>
      <Link href={serviceLink(Routes.vendor.stayUnits(branchId))} className={s.linkButton}>{t.setup.title}</Link>
    </div>
    {!units.length ? <p className={s.hint}>{vendorTypes.errors.hotel_missing_units}</p> : <>
      <div className={s.actions}>
        <button className={s.secondaryButton} disabled={saving || from <= today}
          onClick={() => move(addDays(from, -7))}>{t.previous}</button>
        <button className={s.secondaryButton} disabled={saving || addDays(from, 7) > addDays(today, 365)}
          onClick={() => move(addDays(from, 7))}>{t.next}</button>
      </div>
      <NightGrid selected={selection} days={days} units={units} today={today} select={(date, cell) => {
        state.reset();
        setSelection({ date, cell });
      }} />
      <NightForm key={selection.date + selection.cell?.unitTypeId} today={today}
        units={units} selection={selection} busy={saving} submit={(id, form, max) =>
          run(() => setBlocks(branchId, id, form, max), () => setSelection({ date: from < today ? today : from }))} />
      {error && <p role="alert" className={s.alertError}>{error}</p>}
      {state.saved && <p role="status" className={s.alertSuccess}>{t.saved}</p>}
    </>}
  </section>;
}
