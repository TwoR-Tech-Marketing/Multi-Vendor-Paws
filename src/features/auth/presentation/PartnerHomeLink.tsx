import Link from "next/link";

import { Routes } from "@/constants/routes";
import { BrandLockup } from "@/shared/components/BrandLogo";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import styles from "./PartnerHomeLink.module.css";

type PartnerHomeLinkProps = {
  className?: string;
};

export function PartnerHomeLink({ className }: PartnerHomeLinkProps) {
  const { common } = useStrings();
  return (
    <Link href={Routes.home} aria-label={common.backToHome} className={[styles.home, className].filter(Boolean).join(" ")}>
      <BrandLockup />
    </Link>
  );
}
