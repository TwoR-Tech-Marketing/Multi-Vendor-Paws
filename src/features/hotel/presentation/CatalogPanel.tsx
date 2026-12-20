import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { formatEgp } from "@/features/products/domain/currency";
import s from "@/features/branches/presentation/branches.module.css";
import type { Catalog, Extra, Unit } from "../domain/schemas";
import { localizedName } from "./hotel-copy";
import type { Editing } from "./SetupForm";

export function CatalogPanel({ kind, data, edit, archive }: {
  kind: "unit" | "extra"; data: Catalog; edit: (item: Editing) => void; archive: (item: Unit | Extra) => void;
}) {
  const { locale } = usePreferences();
  const t = useStrings().hotel;
  const units = kind === "unit";
  const items = units ? data.units : data.extras;
  return <section className={s.panel}>
    <div className={s.panelHeader}>
      <h2 className={s.panelTitle}>{units ? t.units : t.extras}</h2>
      <button className={s.primaryButton} disabled={units && !data.stayPolicy}
        onClick={() => edit({ kind })}>{units ? t.addUnit : t.addExtra}</button>
    </div>
    {!items.length && <p className={s.muted}>{t.empty}</p>}
    {items.map(item => {
      const unit = "unitTypeId" in item;
      return <article className={s.card} key={unit ? item.unitTypeId : item.extraId}>
        <h3 className={s.cardTitle}>{localizedName(item, locale)}</h3>
        <span>{unit ? t.kinds[item.kind] : t.categories[item.category]} · {unit
          ? t.capacity + " " + item.unitCount : t.billing[item.unit]}</span>
        <strong>{formatEgp(unit ? item.nightlyPricePiastres : item.pricePiastres, locale)}</strong>
        <div className={s.actions}>
          <button className={s.secondaryButton} onClick={() => edit(unit
            ? { kind: "unit", value: item } : { kind: "extra", value: item })}>{t.edit}</button>
          <button className={s.dangerButton} onClick={() => archive(item)}>{t.archive}</button>
        </div>
      </article>;
    })}
  </section>;
}
