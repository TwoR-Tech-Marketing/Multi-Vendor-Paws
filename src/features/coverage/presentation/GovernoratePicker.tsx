import { useState } from "react";
import { usePreferences, useStrings } from "@/shared/preferences/PreferencesContext";
import { filterGovernorates, selectAll, toggleSelection } from "../domain/form";
import type { GovernorateOption } from "../domain/types";
import styles from "./coverage.module.css";

type Props = {
  items: GovernorateOption[];
  ids: string[];
  change: (ids: string[]) => void;
};

export function GovernoratePicker({ items, ids, change }: Props) {
  const [query, setQuery] = useState("");
  const { locale } = usePreferences();
  const t = useStrings().coverage;
  const matches = filterGovernorates(items, query);
  if (!items.length) return <p role="status">{t.noGovernorates}</p>;
  return (
    <>
      <input type="search" className={styles.input} value={query}
        placeholder={t.searchGovernorates} aria-label={t.searchGovernorates}
        onChange={event => setQuery(event.target.value)} />
      <div className={styles.toolbar}>
        <span role="status">{t.selected.replace("{count}", String(ids.length))}</span>
        <button type="button" className={styles.modeButton}
          onClick={() => change(selectAll(items))}>{t.selectAll}</button>
        <button type="button" className={styles.modeButton} disabled={!ids.length}
          onClick={() => change(selectAll([]))}>{t.clear}</button>
      </div>
      <div className={styles.govList}>
        {!matches.length && <p role="status">{t.noMatches}</p>}
        {matches.map(item => (
          <label key={item.id} className={styles.govItem}>
            <input type="checkbox" checked={ids.includes(item.id)}
              onChange={() => change(toggleSelection(ids, item.id))} />
            {locale === "ar" ? item.nameAr : item.nameEn}
          </label>
        ))}
      </div>
    </>
  );
}
