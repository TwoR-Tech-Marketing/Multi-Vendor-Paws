"use client";

import { useServiceLink } from "@/features/vendor/presentation/useServiceLink";
import Link from "next/link";
import { useCallback, useState } from "react";
import { LogoutConfirmDialog } from "@/components/ui/LogoutConfirmDialog";
import { Routes } from "@/constants/routes";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { usePortalSession } from "@/features/vendor/presentation/PortalSessionContext";
import s from "@/features/branches/presentation/branches.module.css";
import { listSetup, archiveItem, saveSetup } from "../application/hotel.api";
import type { Unit, Extra } from "../domain/schemas";
import { SetupForm, type Editing } from "./SetupForm";
import { CatalogPanel } from "./CatalogPanel";
import { HotelLoading } from "./HotelSkeleton";
import { useHotelData } from "./useHotelData";

export function SetupSection({ branchId }: { branchId: string }) {
  const serviceLink = useServiceLink();
  const { user } = usePortalSession();
  const { hotel: t, common, vendorTypes } = useStrings();
  const state = useHotelData(useCallback(() => listSetup(branchId), [branchId]));
  const [editing, setEditing] = useState<Editing>();
  const [target, setTarget] = useState<Unit | Extra>();
  const { data, error, reload, run, saving } = state;
  if (!data) return <HotelLoading screen="setup" error={error} retry={reload} />;
  const policy = data.stayPolicy;

  function edit(item?: Editing) {
    state.reset();
    setEditing(item);
  }

  if (editing) return <SetupForm editing={editing} policy={policy} error={error} busy={saving}
    close={() => edit()} submit={form => run(
      () => saveSetup(branchId, editing.kind, form, policy?.petTypes ?? [], user.uid),
      () => setEditing(undefined),
    )} />;

  return <div className={s.stack}>
    {error && <p role="alert" className={s.alertError}>{error}</p>}
    {state.saved && <p role="status" className={s.alertSuccess}>{t.saved}</p>}
    <section className={s.panel}>
      <div className={s.panelHeader}>
        <h2 className={s.panelTitle}>{t.policy}</h2>
        <Link href={serviceLink(Routes.vendor.stayCalendar(branchId))} className={s.linkButton}>{t.calendar.title}</Link>
      </div>
      {policy ? <>
        <span>{t.checkInTime} <bdi>{policy.checkInTime}</bdi> · {t.checkOutTime} <bdi>{policy.checkOutTime}</bdi></span>
        <span>{policy.petTypes.map(key => t.species[key]).join(", ")}</span>
        {!data.units.length && <p className={s.hint}>{vendorTypes.errors.hotel_missing_units}</p>}
      </> : <p className={s.hint}>{vendorTypes.errors.hotel_missing_times}</p>}
      <div className={s.actions}>
        <button className={s.primaryButton} onClick={() => edit({ kind: "policy" })}>{policy ? t.edit : t.policy}</button>
      </div>
    </section>
    {(["unit", "extra"] as const).map(kind =>
      <CatalogPanel key={kind} kind={kind} data={data} edit={edit} archive={setTarget} />)}
    <LogoutConfirmDialog open={!!target} title={t.archive} message={t.archivePrompt}
      confirmLabel={t.archive} cancelLabel={common.cancel} isConfirming={saving}
      onCancel={() => setTarget(undefined)} onConfirm={async () => {
        if (target) await run(() => archiveItem(branchId, target));
        setTarget(undefined);
      }} />
  </div>;
}
