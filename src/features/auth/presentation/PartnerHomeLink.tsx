import Link from "next/link";

import { Routes } from "@/constants/routes";
import { BrandLockup } from "@/shared/components/BrandLogo";

type PartnerHomeLinkProps = {
  className?: string;
};

export function PartnerHomeLink({ className }: PartnerHomeLinkProps) {
  return (
    <Link href={Routes.home} className={className} dir="ltr">
      <BrandLockup />
    </Link>
  );
}
