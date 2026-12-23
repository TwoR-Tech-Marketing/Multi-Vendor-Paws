import { useEffect, useState, type ReactNode } from "react";
import { listBranches } from "@/features/branches/application/branches.api";
import { canOpen } from "../domain/type-session";
import { usePortalSession } from "./PortalSessionContext";

import { Progress } from "./useSetupProgress";

export function SetupProgress({ children }: { children: ReactNode }) {
  const { types, profile, sessionKind, refreshStoreBranding } = usePortalSession();
  const [branchId, setBranchId] = useState<string>();
  const pending = sessionKind === "pending";
  useEffect(() => {
    if (!pending || !types || !canOpen(types, profile.vendorType, "branches")) return;
    let live = true;
    void listBranches().then(rows => {
      if (live) setBranchId(rows.find(row => row.status === "active")?.branchId);
    }).catch(() => {
      if (live) setBranchId(undefined);
    });
    return () => { live = false; };
  }, [types, pending, profile.vendorType]);

  function refresh() {
    void refreshStoreBranding().catch(() => undefined);
  }

  return <Progress.Provider value={{ branchId, refresh }}>{children}</Progress.Provider>;
}
