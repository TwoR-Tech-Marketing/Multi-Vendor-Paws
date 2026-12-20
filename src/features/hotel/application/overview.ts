import { listBranches } from "@/features/branches/application/branches.api";
import { listSetup } from "./hotel.api";

export async function loadOverview() {
  const branch = (await listBranches()).find(b => b.status === "active");
  const point = branch?.location;
  if (!branch || !point || !Number.isFinite(point.lat) || Math.abs(point.lat) > 90 ||
      !Number.isFinite(point.lng) || Math.abs(point.lng) > 180) {
    return { issue: "hotel_missing_location" as const };
  }
  const { stayPolicy, units } = await listSetup(branch.branchId);
  return {
    branchId: branch.branchId,
    issue: !stayPolicy ? "hotel_missing_times" as const : !units.length ? "hotel_missing_units" as const : null,
  };
}
