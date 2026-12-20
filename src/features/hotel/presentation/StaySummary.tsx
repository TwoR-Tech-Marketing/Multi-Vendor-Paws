import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { formatEgp } from "@/features/products/domain/currency";
import { formatDayLabel } from "@/features/availability/domain/time";
import s from "@/features/branches/presentation/branches.module.css";
import type { StayRow } from "../domain/stay";
import { localizedName } from "./hotel-copy";

export function StaySummary({ stay }: { stay: StayRow }) {
  const t = useStrings().hotel;
  const { locale } = usePreferences();
  return <div className={s.card}>
    <div className={s.panelHeader}>
      <strong><bdi>{stay.stayNumber}</bdi> · {stay.buyerSnapshot.name || stay.buyerSnapshot.firstName}</strong>
      <span>{t.status[stay.status]}</span>
    </div>
    <span>{formatDayLabel(stay.checkInDate, locale)} {stay.checkInDate.slice(0, 4)}
      {" / "}{formatDayLabel(stay.checkOutDate, locale)} {stay.checkOutDate.slice(0, 4)} · {t.nights} {stay.nights}</span>
    <span>{stay.pets.map(pet => pet.name).join(", ")} · {localizedName(stay.unitSnapshot, locale)} × {stay.units}</span>
    <strong>{formatEgp(stay.totalPiastres, locale)}</strong>
    {stay.holdState === "held" && <span className={s.hint}>{t.errors.held}</span>}
  </div>;
}
