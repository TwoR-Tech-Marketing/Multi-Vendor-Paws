import { Routes } from "@/constants/routes";
import { AddType } from "@/features/auth/presentation/AddType";
import { usePreferences } from "@/shared/preferences/PreferencesContext";
import { canOpen, type TypeSession } from "../domain/type-session";
import { sectionHref } from "../domain/section-route";
import { VENDOR_TYPES, type VendorScreenKey, type VendorType } from "../domain/vendor-type-config";
import { SectionLink } from "./SectionLink";
import { MainService } from "./MainService";
import { ServiceCard } from "./ServiceCard";
import styles from "./BusinessOverview.module.css";

type BusinessOverviewProps = {
  types: TypeSession;
  intake?: boolean;
  /** Login email, for the confirmation step of a new application. */
  email?: string;
  onChanged?: () => void | Promise<void>;
};

export function BusinessOverview({ types, intake, email, onChanged }: BusinessOverviewProps) {
  const {
    strings: { sections, nav, hotel },
    dir,
  } = usePreferences();
  const links: Array<[Extract<VendorScreenKey, "branches" | "stays" | "telehealth" | "earnings">, string]> = [
    ["branches", sections.setup],
    ["stays", hotel.stays.title],
    ["telehealth", nav.telehealth],
    ["earnings", nav.earnings],
  ];
  const cards = VENDOR_TYPES.flatMap((type: VendorType) => {
    const row = types.typeStatus[type];
    if (!row || row.effective === "banned") return [];
    const open = links.filter(([screen]) => canOpen(types, type, screen));
    return [
      <ServiceCard
        key={type}
        type={type}
        row={row}
        primary={type === types.primaryType}
        documents={
          !types.servicingOnly &&
          row.status === "pending" &&
          row.actions.includes("onboarding") &&
          types.accountStatus !== "suspended"
        }
      >
        {open.length > 0 && (
          <div className={styles.links}>
            {open.map(([screen, label]) => (
              <SectionLink key={screen} href={sectionHref(type, Routes.vendor[screen])}>
                {label}
              </SectionLink>
            ))}
          </div>
        )}
      </ServiceCard>,
    ];
  });
  return (
    <section dir={dir} className={styles.stack} aria-label={sections.title}>
      <h2 className={styles.title}>{sections.title}</h2>
      <MainService types={types} onChanged={onChanged} />
      <div className={styles.cards}>{cards}</div>
      {intake && types.accountStatus !== "suspended" && (
        <AddType session={types} email={email} onChanged={onChanged} />
      )}
    </section>
  );
}
