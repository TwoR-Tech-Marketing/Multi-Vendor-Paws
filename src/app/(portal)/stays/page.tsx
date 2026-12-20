import { stayView } from "@/features/hotel/domain/stay";
import { StaysSection } from "@/features/hotel/presentation/StaysSection";

export default async function StaysPage({ searchParams }: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const view = stayView((await searchParams).view);
  return <StaysSection key={view} view={view} />;
}
