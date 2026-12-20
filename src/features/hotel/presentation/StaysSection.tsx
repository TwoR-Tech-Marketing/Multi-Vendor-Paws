"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Routes } from "@/constants/routes";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import s from "@/features/branches/presentation/branches.module.css";
import { listStays } from "../application/hotel.api";
import { views, type StayRow, type View } from "../domain/stay";
import { HotelLoading } from "./HotelSkeleton";
import { StaySummary } from "./StaySummary";
import { hotelError } from "./hotel-copy";
import { useHotelData } from "./useHotelData";

export function StayTabs({ view }: { view: View }) {
  const t = useStrings().hotel;
  return <nav className={s.actions} aria-label={t.stays.title}>
    {views.map(key => <Link key={key} href={{ pathname: Routes.vendor.stays, query: { view: key } }}
      aria-current={key === view ? "page" : undefined}
      className={key === view ? s.primaryButton : s.linkButton}>{t.views[key]}</Link>)}
  </nav>;
}

export function StaysSection({ view }: { view: View }) {
  const strings = useStrings();
  const { data, error, reload } = useHotelData(useCallback(() => listStays(view), [view]));
  const [more, setMore] = useState<{ items: StayRow[]; nextCursor: string | null }>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const cursor = more ? more.nextCursor : data?.nextCursor;

  async function loadMore() {
    if (!cursor) return;
    setBusy(true);
    setFailure(undefined);
    try {
      const page = await listStays(view, cursor);
      setMore({ ...page, items: [...(more?.items ?? []), ...page.items] });
    } catch (error) {
      setFailure(hotelError(error, strings));
    } finally {
      setBusy(false);
    }
  }

  return <section className={s.panel}>
    {(data || error) && <StayTabs view={view} />}
    {!data ? <HotelLoading screen="stays" retry={reload} error={error} /> :
      !data.items.length ? <p className={s.muted}>{strings.hotel.noStays}</p> :
        [...data.items, ...(more?.items ?? [])].map(stay =>
          <Link key={stay.stayId} href={Routes.vendor.stayDetail(stay.stayId)}>
            <StaySummary stay={stay} />
          </Link>)}
    {failure && <p role="alert" className={s.alertError}>{failure}</p>}
    {cursor && <button className={s.secondaryButton} disabled={busy} onClick={loadMore}>{strings.hotel.more}</button>}
  </section>;
}
