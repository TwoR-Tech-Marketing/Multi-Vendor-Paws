"use client";

import { useCallback } from "react";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { formatEgp } from "@/features/products/domain/currency";
import s from "@/features/branches/presentation/branches.module.css";
import { getStay, updateStay } from "../application/hotel.api";
import { localizedName } from "./hotel-copy";
import { HotelLoading } from "./HotelSkeleton";
import { useHotelData } from "./useHotelData";
import { StaySummary } from "./StaySummary";
import { StayActions } from "./StayActions";
import { ProofViewer } from "./ProofViewer";

export function StayDetailSection({ stayId }: { stayId: string }) {
  const { locale } = usePreferences();
  const { hotel: t, appointments, common } = useStrings();
  const state = useHotelData(useCallback(() => getStay(stayId), [stayId]));
  const { data, error, reload, run, saving } = state;
  if (!data) return <HotelLoading screen="detail" error={error} retry={reload} />;
  const { stay, allowedActions, vaccinationProofs } = data;
  return <div className={s.stack}>
    <section className={s.panel}>
      <StaySummary stay={stay} />
      <bdi dir="ltr">{stay.buyerSnapshot.phone}</bdi>
      <span>{t.checkInTime} <bdi>{stay.policySnapshot.checkInTime}</bdi> · {t.checkOutTime} <bdi>{stay.policySnapshot.checkOutTime}</bdi></span>
      {stay.checkInNote?.vaccinationChecked && <span>{t.checked}</span>}
      {stay.checkInNote?.note && <span>{t.note}: {stay.checkInNote.note}</span>}
      {stay.cancelReason && <p>{stay.cancelReason}</p>}
      {stay.noShow && <div className={s.hint}>
        <span>{appointments.noShow.state[stay.noShow.state]}</span>
        {stay.noShow.buyerNote && <span>{appointments.noShow.customerNote}: <bdi>{stay.noShow.buyerNote}</bdi></span>}
      </div>}
      <StayActions actions={allowedActions} busy={saving}
        submit={(action, form) => run(() => updateStay(stayId, action, form))} />
      {error && <div role="alert" className={s.alertError}>{error}
        <button className={s.secondaryButton} onClick={reload}>{common.retry}</button>
      </div>}
      {state.saved && <p role="status" className={s.alertSuccess}>{t.saved}</p>}
    </section>
    {stay.pets.map(pet => {
      const proof = vaccinationProofs.find(p => p.petId === pet.petId);
      return <section className={s.panel} key={pet.petId}>
        <h2 className={s.panelTitle}>{pet.name} · {t.species[pet.species]} {pet.size && t.size[pet.size]}</h2>
        <span>{t.room} {pet.unitIndex + 1}</span>
        {(["food", "specialNeeds", "medicalNotes"] as const).map(key =>
          pet[key] && <span key={key}>{t[key]}: <bdi>{pet[key]}</bdi></span>)}
        {proof && <ProofViewer stayId={stayId} proof={proof} />}
      </section>;
    })}
    <section className={s.panel}>
      {stay.lines.map((line, index) => <div className={s.panelHeader} key={index}>
        <span>{localizedName(line, locale)} × {line.quantity}</span>
        <span>{formatEgp(line.lineTotalPiastres, locale)}</span>
      </div>)}
      {stay.discountPiastres > 0 && <span>{t.discount} {formatEgp(stay.discountPiastres, locale)}</span>}
      <strong>{t.total} {formatEgp(stay.totalPiastres, locale)}</strong>
      {stay.refundDuePiastres != null && <span>{t.refund} {formatEgp(stay.refundDuePiastres, locale)}</span>}
      {stay.retainedPiastres != null && <span>{t.retained} {formatEgp(stay.retainedPiastres, locale)}</span>}
    </section>
  </div>;
}
