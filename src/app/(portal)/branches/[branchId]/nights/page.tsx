import { CalendarSection } from "@/features/hotel/presentation/CalendarSection";
import { VendorScreenGuard } from "@/features/vendor/presentation/VendorScreenGuard";

export default async function CalendarPage({ params }: { params: Promise<{ branchId: string }> }) {
  const { branchId } = await params;
  return <VendorScreenGuard screen="stayCalendar">
    <CalendarSection key={branchId} branchId={branchId} />
  </VendorScreenGuard>;
}
