import { useEffect, useState } from "react";
import { SkeletonText } from "@/components/ui/skeleton";
import { formatKm } from "@/features/coverage/domain/form";
import type { DeliveryCoverage, GovernorateOption } from "@/features/coverage/domain/types";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { lookupCenter } from "../application/signup-places";
import styles from "./auth.module.css";

type Props = {
  address: string;
  coverage?: DeliveryCoverage;
  items: GovernorateOption[];
};

function ZoneReview({ zone }: { zone: NonNullable<DeliveryCoverage["zone"]> }) {
  const strings = useStrings();
  const { locale } = usePreferences();
  const { lat, lng } = zone;
  const [center, setCenter] = useState<string | null>();
  useEffect(() => {
    let active = true;
    void lookupCenter({ lat, lng }, locale).catch(() => null).then(value => {
      if (active) setCenter(value || null);
    });
    return () => { active = false; };
  }, [lat, lng, locale]);
  return (
    <strong>
      {formatKm(zone.radiusMeters, locale, strings.coverage.radiusKm)}
      <br />
      {center === undefined
        ? <span role="status" aria-busy="true" aria-label={strings.common.loading}><SkeletonText size="sm" /></span>
        : center || <bdi dir="ltr">{lat}, {lng}</bdi>}
    </strong>
  );
}

export function SignupLocationReview({ address, coverage, items }: Props) {
  const t = useStrings().signup;
  const { locale } = usePreferences();
  const names = items.filter(item => coverage?.governorateIds.includes(item.id))
    .map(item => locale === "ar" ? item.nameAr : item.nameEn);
  return (
    <>
      <div className={styles.reviewRow}>
        <span>{t.fields.contactAddress}</span>
        <strong>{address}</strong>
      </div>
      {coverage && (
        <div className={styles.reviewRow}>
          <span>{t.deliveryArea}</span>
          {coverage.zone ? <ZoneReview zone={coverage.zone} /> :
            <strong>{new Intl.ListFormat(locale).format(names)}</strong>}
        </div>
      )}
    </>
  );
}
