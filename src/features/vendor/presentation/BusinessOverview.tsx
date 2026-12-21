import Link from "next/link";
import { Routes } from "@/constants/routes";
import { AddType } from "@/features/auth/presentation/TypeApplication";
import { TypeEvidence } from "@/features/auth/presentation/TypeEvidence";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import { canOpen, type TypeSession } from "../domain/type-session";
import { sectionHref } from "../domain/section-route";
import { VENDOR_TYPES } from "../domain/vendor-type-config";
import styles from "./BusinessOverview.module.css";

export function BusinessOverview({ types, intake }: { types: TypeSession; intake?: boolean }) {
  const {
    strings: { sections, vendorTypes, nav, hotel },
    dir,
    locale,
  } = usePreferences();
  return (
    <section dir={dir} className={styles.stack}>
      <h2>{sections.title}</h2>
      {VENDOR_TYPES.map((type) => {
        const row = types.typeStatus[type];
        if (!row) return null;
        return (
          <article key={type} className={styles.card}>
            <h3>{vendorTypes[type].label}</h3>
            {type === types.primaryType && <span>{sections.primary}</span>}
            <strong>{sections[row.status]}</strong>
            {row.reason && row.reason !== row.status && <p>{row.reason}</p>}
            {row.expiresAt && (
              <p>
                {sections.ends}{" "}
                {new Date(row.expiresAt).toLocaleString(locale, { timeZone: "Africa/Cairo" })}
              </p>
            )}
            {!types.servicingOnly &&
              row.status === "pending" &&
              row.actions.includes("onboarding") &&
              types.accountStatus !== "suspended" && <TypeEvidence type={type} />}
            {canOpen(types, type, "branches") && (
              <Link
                href={sectionHref(type, Routes.vendor.branches)}
                prefetch={false}
                onNavigate={(event) => {
                  event.preventDefault();
                  window.location.assign(sectionHref(type, Routes.vendor.branches));
                }}
              >
                {sections.setup}
              </Link>
            )}
            {(["stays", "telehealth", "earnings"] as const).map(
              (screen) =>
                canOpen(types, type, screen) && (
                  <Link
                    key={screen}
                    href={sectionHref(type, Routes.vendor[screen])}
                    prefetch={false}
                    onNavigate={(event) => {
                      event.preventDefault();
                      window.location.assign(sectionHref(type, Routes.vendor[screen]));
                    }}
                  >
                    {screen === "stays" ? hotel.stays.title : nav[screen]}
                  </Link>
                ),
            )}
          </article>
        );
      })}
      {intake && types.accountStatus !== "suspended" && <AddType session={types} />}
    </section>
  );
}
