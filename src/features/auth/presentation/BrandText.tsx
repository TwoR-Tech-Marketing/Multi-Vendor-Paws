import { usePreferences } from "@/shared/preferences/PreferencesContext";

import styles from "./BrandText.module.css";

export function BrandText({ text }: { text: string }) {
  const { locale, strings } = usePreferences();
  const name = strings.brand.shortName;
  const start = text.indexOf(name);
  if (locale !== "ar" || start < 0) return text;

  return (
    <span>
      {text.slice(0, start)}
      <bdi dir="ltr" className={styles.name}>{name}</bdi>
      {text.slice(start + name.length)}
    </span>
  );
}
