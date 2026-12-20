import { SetupSection } from "@/features/hotel/presentation/SetupSection";
import { VendorScreenGuard } from "@/features/vendor/presentation/VendorScreenGuard";

export default async function SetupPage({ params }: { params: Promise<{ branchId: string }> }) {
  const { branchId } = await params;
  return <VendorScreenGuard screen="stayUnits">
    <SetupSection key={branchId} branchId={branchId} />
  </VendorScreenGuard>;
}
