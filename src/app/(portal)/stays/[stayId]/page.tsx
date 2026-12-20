import { StayDetailSection } from "@/features/hotel/presentation/StayDetailSection";

export default async function StayPage({ params }: { params: Promise<{ stayId: string }> }) {
  const { stayId } = await params;
  return <StayDetailSection key={stayId} stayId={stayId} />;
}
