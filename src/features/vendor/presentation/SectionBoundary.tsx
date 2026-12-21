import { useEffect, useState, type ReactNode } from "react";
import { Routes } from "@/constants/routes";
import { fetchCurrentSession } from "@/lib/auth-client";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { sectionScreen } from "../domain/section-route";
import { canOpen, type TypeSession } from "../domain/type-session";
import { BusinessOverview } from "./BusinessOverview";
import { usePortalSession } from "./PortalSessionContext";
import { PortalContentSkeleton } from "./PortalContentSkeleton";

export function SectionBoundary({
  types,
  pathname,
  children,
}: {
  types: TypeSession;
  pathname: string;
  children: ReactNode;
}) {
  const { profile, user, intake, invalidSection, isActiveVendor } = usePortalSession();
  const strings = useStrings();
  const screen = sectionScreen(pathname);
  const [checked, setChecked] = useState(pathname);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    async function verify() {
      try {
        const dto = await fetchCurrentSession();
        if (!live) return;
        if (
          !dto ||
          dto.user.uid !== user.uid ||
          JSON.stringify(dto.types) !== JSON.stringify(types) ||
          dto.intake !== intake
        ) {
          window.location.reload();
          return;
        }
        setChecked(pathname);
        setFailed(false);
      } catch {
        if (live) setFailed(true);
      }
    }
    if (checked !== pathname) void verify();
    window.addEventListener("focus", verify);
    window.addEventListener("pageshow", verify);
    return () => {
      live = false;
      window.removeEventListener("focus", verify);
      window.removeEventListener("pageshow", verify);
    };
  }, [pathname, checked, types, user.uid, intake]);
  if (failed) return <p role="alert">{strings.errors.generic}</p>;
  if (checked !== pathname) return <PortalContentSkeleton />;
  if (invalidSection || !screen || !canOpen(types, profile.vendorType, screen)) {
    return (
      <div role="alert">
        {strings.errors.forbidden}
        <button onClick={() => window.location.replace(Routes.vendor.dashboard)}>
          {strings.nav.dashboard}
        </button>
      </div>
    );
  }
  if (screen === "dashboard" || (screen === "profile" && (!isActiveVendor || types.servicingOnly))) {
    return <BusinessOverview types={types} intake={intake} />;
  }
  return children;
}
