"use client";

import { useState } from "react";

import { formatEgp, piastresToEgp } from "@/features/products/domain/currency";
import { parseOwnPrice, type TelehealthPrice } from "@/features/telehealth/domain/types";
import type { AppStrings } from "@/shared/i18n/types";
import type { AppLocale } from "@/shared/preferences/domain/types";

import styles from "./telehealth.module.css";

type TelehealthPricePanelProps = {
  price: TelehealthPrice;
  strings: AppStrings;
  locale: AppLocale;
  isSaving: boolean;
  result: { tone: "error" | "success"; message: string } | null;
  onSave: (pricePiastres: number | null) => void;
};

/** The default price or an own price inside the limits. Pure: driven by props. */
export function TelehealthPricePanel({
  price,
  strings,
  locale,
  isSaving,
  result,
  onSave,
}: TelehealthPricePanelProps) {
  const t = strings.telehealth.myPrice;
  const [isOwn, setIsOwn] = useState(price.customPricePiastres !== null);
  const start = price.customPricePiastres ?? price.defaultPricePiastres;
  const [text, setText] = useState(start === null ? "" : String(piastresToEgp(start)));
  const own = parseOwnPrice(text, price);
  const money = (piastres: number) => formatEgp(piastres, locale);
  const range = t.range
    .replace("{min}", money(price.minPricePiastres))
    .replace("{max}", money(price.maxPricePiastres));
  const canSave = !isSaving && (!isOwn || own !== null);

  return (
    <section className={styles.panel} aria-labelledby="telehealth-price-title">
      <h2 className={styles.panelTitle} id="telehealth-price-title">
        {t.title}
      </h2>
      <p className={styles.muted}>{t.hint}</p>
      {price.adjusted && price.pricePiastres !== null ? (
        <p className={styles.alertInfo}>
          {t.adjusted.replace("{amount}", money(price.pricePiastres))}
        </p>
      ) : null}
      <form
        className={styles.priceForm}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave) onSave(isOwn ? own : null);
        }}
      >
        <fieldset className={styles.priceChoices} disabled={isSaving} aria-label={t.title}>
          <label className={styles.priceChoice}>
            <input
              type="radio"
              name="telehealth-price"
              checked={!isOwn}
              onChange={() => setIsOwn(false)}
            />
            <span>
              {price.defaultPricePiastres === null
                ? t.useDefaultNone
                : t.useDefault.replace("{amount}", money(price.defaultPricePiastres))}
            </span>
          </label>
          <label className={styles.priceChoice}>
            <input
              type="radio"
              name="telehealth-price"
              checked={isOwn}
              onChange={() => setIsOwn(true)}
            />
            <span>{t.useOwn}</span>
          </label>
        </fieldset>
        {isOwn ? (
          <div className={styles.priceField}>
            <label className={styles.priceLabel} htmlFor="telehealth-own-price">
              {t.ownLabel}
            </label>
            <input
              id="telehealth-own-price"
              className={styles.priceInput}
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={text}
              disabled={isSaving}
              aria-invalid={own === null}
              aria-describedby="telehealth-own-price-hint"
              onChange={(event) => setText(event.target.value)}
            />
            <p
              id="telehealth-own-price-hint"
              className={own === null ? styles.priceError : styles.priceHint}
            >
              {range}
            </p>
          </div>
        ) : null}
        {result ? (
          <p
            className={result.tone === "error" ? styles.priceError : styles.muted}
            role={result.tone === "error" ? "alert" : "status"}
          >
            {result.message}
          </p>
        ) : null}
        <button type="submit" className={styles.primaryButton} disabled={!canSave}>
          {isSaving ? t.saving : t.save}
        </button>
      </form>
    </section>
  );
}
