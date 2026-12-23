import { createContext, useContext } from "react";

import { sectionHref } from "../domain/section-route";
import type { VendorType } from "../domain/vendor-type-config";

/** The service that waits for approval while its branches are being set up. */
export const PreparedServiceContext = createContext<VendorType | undefined>(undefined);

/** Keeps the service in the address, so a reload opens the same setup again. */
export function useServiceLink(): (href: string) => string {
  const type = useContext(PreparedServiceContext);
  return (href) => (type ? sectionHref(type, href) : href);
}
