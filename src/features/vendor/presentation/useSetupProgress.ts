import { createContext, useContext } from "react";

export const Progress = createContext<{ branchId?: string; refresh: () => void }>({ refresh: () => {} });

export function useSetupProgress() {
  return useContext(Progress);
}

