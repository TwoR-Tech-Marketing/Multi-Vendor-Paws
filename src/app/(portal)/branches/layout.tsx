import { Suspense } from "react";

import { PortalContentSkeleton } from "@/features/vendor/presentation/PortalContentSkeleton";
import { ServiceSetupScope } from "@/features/vendor/presentation/ServiceSetupScope";
import { VendorScreenGuard } from "@/features/vendor/presentation/VendorScreenGuard";

export default function BranchesLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PortalContentSkeleton />}>
      <ServiceSetupScope>
        <VendorScreenGuard screen="branches">{children}</VendorScreenGuard>
      </ServiceSetupScope>
    </Suspense>
  );
}
