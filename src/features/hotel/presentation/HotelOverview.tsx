import Link from "next/link";
import { Routes } from "@/constants/routes";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import s from "@/features/branches/presentation/branches.module.css";
import { loadOverview } from "../application/overview";
import { useHotelData } from "./useHotelData";
import { HotelLoading } from "./HotelSkeleton";

export function HotelOverview() {
  const strings = useStrings();
  const { data, error, reload } = useHotelData(loadOverview);
  if (!data) return <HotelLoading screen="overview" error={error} retry={reload} />;
  return <section className={s.panel}>
    {data.issue && <p className={s.hint}>{strings.vendorTypes.errors[data.issue]}</p>}
    <div className={s.actions}>
      <Link className={s.primaryButton} href={data.branchId ? Routes.vendor.stayUnits(data.branchId) : Routes.vendor.branches}>
        {data.branchId ? strings.hotel.setup.title : strings.hotel.location.title}
      </Link>
      <Link className={s.linkButton} href={Routes.vendor.stays}>{strings.hotel.stays.title}</Link>
      <Link className={s.linkButton} href={Routes.vendor.reviews}>{strings.reviews.title}</Link>
    </div>
  </section>;
}
