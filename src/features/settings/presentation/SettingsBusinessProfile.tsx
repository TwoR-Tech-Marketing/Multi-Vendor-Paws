import Image from "next/image";
import { useEffect, useState } from "react";
import { Routes } from "@/constants/routes";
import { SkeletonText } from "@/components/ui/skeleton";
import { fetchVendorProfileFromApi } from "@/features/vendor/application/vendor-profile.api";
import type { VendorStoreProfile } from "@/features/vendor/domain/types";
import { sectionHref } from "@/features/vendor/domain/section-route";
import { VENDOR_TYPES, getProviderConfig, type VendorType } from "@/features/vendor/domain/vendor-type-config";
import { SectionLink } from "@/features/vendor/presentation/SectionLink";
import { usePortalSession } from "@/features/vendor/presentation/PortalSessionContext";
import { realStoreName } from "@/shared/lib/store-branding";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import portalStyles from "@/features/vendor/presentation/portal.module.css";
import styles from "./settings.module.css";

function ProfileRow({ type }: { type?: VendorType }) {
  const { types, profile, storeBranding } = usePortalSession();
  const strings = useStrings();
  const row = type && types?.typeStatus[type];
  const readable = !types || row?.effective === "approved" ||
    (row && (row.status === "suspended" || (row.status === "approved" && types.accountStatus === "suspended")) &&
      ["hidden", "view_only"].includes(row.effective));
  const [details, setDetails] = useState<VendorStoreProfile | null | undefined>();
  useEffect(() => {
    if (!readable) return;
    let live = true;
    void fetchVendorProfileFromApi(type).then(
      result => { if (live) setDetails(result.profile); },
      () => { if (live) setDetails(null); },
    );
    return () => { live = false; };
  }, [readable, type]);

  const main = !types || types.primaryType === type;
  const name = details?.storeName ?? (main ? realStoreName(storeBranding?.storeName, profile.storeName) : undefined);
  const logo = details ? details.logoUrl : main ? storeBranding?.logoUrl : undefined;
  const label = strings.vendorTypes[type ?? getProviderConfig(profile.vendorType).type].label;
  return (
    <SectionLink href={type ? sectionHref(type, Routes.vendor.profile) : Routes.vendor.profile}
      className={styles.profileRow}>
      {logo && <Image src={logo} width={48} height={48} unoptimized alt="" className={styles.logo} />}
      <span className={styles.details}>
        <strong>{label}</strong>
        {name && <bdi>{name}</bdi>}
        {readable && details === undefined && <SkeletonText width="75%" />}
        {details === null && <span>{strings.errors.generic}</span>}
        {details && <>
          <bdi className={styles.description}>{details.storeDescription}</bdi>
          <bdi dir="ltr">{details.contactPhone}</bdi>
          <bdi>{details.contactEmail}</bdi>
          <bdi>{details.contactAddress}</bdi>
        </>}
        {row && <span>{strings.sections[row.status]}</span>}
      </span>
      <span className={styles.textLink}>{readable ? strings.settings.editProfile : strings.settings.viewProfile}</span>
    </SectionLink>
  );
}

export function SettingsBusinessProfile() {
  const { types } = usePortalSession();
  const strings = useStrings();
  return (
    <article className={portalStyles.panel}>
      <h2 className={styles.panelTitle}>{strings.settings.businessProfile}</h2>
      {types ? VENDOR_TYPES.map(type => {
        const row = types.typeStatus[type];
        return row && row.effective !== "banned" && <ProfileRow key={type} type={type} />;
      }) : <ProfileRow />}
    </article>
  );
}
