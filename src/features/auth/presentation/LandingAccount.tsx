import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { LogoutConfirmDialog } from "@/components/ui/LogoutConfirmDialog";
import { Routes } from "@/constants/routes";
import { setSection } from "@/features/vendor/application/section-scope";
import { normalizeVendorType } from "@/features/vendor/domain/vendor-type-config";
import { StoreAvatar } from "@/features/vendor/presentation/StoreAvatar";
import { getStoreInitials, realStoreName } from "@/shared/lib/store-branding";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import type { VendorSessionDto } from "../domain/session-dto";
import styles from "./LandingAccount.module.css";

type Props = { session: VendorSessionDto; onSignedOut: () => void };

export function LandingAccount({ session, onSignedOut }: Props) {
  const { nav, common, landing, signOut, errors } = useStrings();
  const { profile, storeBranding, types } = session;
  const name = realStoreName(storeBranding.storeName, profile.storeName);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState<"first" | "last" | null>(null);
  const [dialog, setDialog] = useState<"confirm" | "busy" | "error" | null>(null);

  function close() {
    setStart(null);
    trigger.current?.focus();
  }

  useEffect(() => {
    if (!start) return;
    const items = menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    if (items) items[start === "first" ? 0 : items.length - 1]?.focus();
    function outside(event: Event) {
      if (event.target instanceof Node && !trigger.current?.parentElement?.contains(event.target)) close();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("click", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("click", outside);
    };
  }, [start]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && start) {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const down = event.key === "ArrowDown";
    if (!menu.current) return setStart(down ? "first" : "last");
    const items = Array.from(menu.current.querySelectorAll<HTMLElement>('[role="menuitem"]'));
    const index = items.findIndex(item => item === document.activeElement);
    items[(index + (down ? 1 : -1) + items.length) % items.length].focus();
  }

  async function logout() {
    setDialog("busy");
    try {
      const { endPortalSession } = await import("@/features/vendor/presentation/PortalSessionContext");
      await endPortalSession(types ? !!types.typeStatus.doctor : normalizeVendorType(profile.vendorType) === "doctor");
      setSection();
      onSignedOut();
    } catch {
      setDialog("error");
    }
  }

  return (
    <>
      <div className={styles.account} onKeyDown={navigate} onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setStart(null);
      }}>
        <button ref={trigger} type="button" aria-label={name ?? landing.account}
          aria-haspopup="menu" aria-expanded={!!start} onClick={() => start ? close() : setStart("first")}>
          <span className={styles.avatar}>
            <StoreAvatar logoUrl={storeBranding.logoUrl} initials={getStoreInitials(name ?? "", profile.ownerName)} />
          </span>
          <bdi>{name ?? landing.account}</bdi>
        </button>
        {start && (
          <div ref={menu} className={styles.menu} role="menu" aria-label={landing.account}>
            <Link role="menuitem" tabIndex={-1} href={Routes.vendor.dashboard}>{nav.dashboard}</Link>
            <Link role="menuitem" tabIndex={-1} href={Routes.vendor.settings}>{nav.settings}</Link>
            <button type="button" role="menuitem" tabIndex={-1} onClick={() => {
              close();
              setDialog("confirm");
            }}>{nav.logOut}</button>
          </div>
        )}
      </div>
      <LogoutConfirmDialog open={!!dialog} title={signOut.confirmTitle}
        message={dialog === "error" ? errors.generic : signOut.confirmMessage}
        confirmLabel={dialog === "busy" ? common.signingOut : signOut.confirmAction}
        cancelLabel={common.cancel} isConfirming={dialog === "busy"}
        onCancel={() => { if (dialog !== "busy") setDialog(null); }} onConfirm={logout} />
    </>
  );
}
