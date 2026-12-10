import { useStrings } from "@/shared/preferences/PreferencesContext";

import styles from "./BrandLogo.module.css";

/** Paw mark path data (24 by 24 view box), shared with the favicon. */
export const BRAND_MARK_SHAPES = {
  toes: [
    { cx: 6, cy: 10, rx: 2.1, ry: 2.7 },
    { cx: 10, cy: 5.6, rx: 2.1, ry: 2.8 },
    { cx: 14.4, cy: 5.6, rx: 2.1, ry: 2.8 },
    { cx: 18.3, cy: 10, rx: 2.1, ry: 2.7 },
  ],
  pad: "M12.2 11.4c-2.6 0-5.6 3.6-5.6 6.1 0 1.8 1.4 2.7 2.9 2.7 1.1 0 1.7-.6 2.7-.6s1.6.6 2.7.6c1.5 0 2.9-.9 2.9-2.7 0-2.5-3-6.1-5.6-6.1z",
} as const;

type BrandMarkProps = {
  /** Outer tile size in pixels. */
  size?: number;
  className?: string;
};

/**
 * The paw mark on a tile. The mark takes the active theme's primary colour,
 * so it follows every portal theme in light and dark mode. Decorative: the
 * product name is always rendered as text next to it or as a label.
 */
export function BrandMark({ size = 56, className }: BrandMarkProps) {
  const markSize = Math.round(size * 0.6);
  return (
    <span
      className={[styles.tile, className].filter(Boolean).join(" ")}
      style={{ width: size, height: size }}
      data-testid="brand-mark"
      aria-hidden
    >
      <svg
        className={styles.mark}
        viewBox="0 0 24 24"
        width={markSize}
        height={markSize}
        focusable="false"
      >
        {BRAND_MARK_SHAPES.toes.map((toe) => (
          <ellipse key={`${toe.cx}-${toe.cy}`} {...toe} />
        ))}
        <path d={BRAND_MARK_SHAPES.pad} />
      </svg>
    </span>
  );
}

type BrandLockupProps = {
  size?: number;
  className?: string;
  nameClassName?: string;
};

/** Paw mark followed by the product name as text. */
export function BrandLockup({ size = 40, className, nameClassName }: BrandLockupProps) {
  const strings = useStrings();
  return (
    <span className={[styles.lockup, className].filter(Boolean).join(" ")}>
      <BrandMark size={size} />
      <strong className={[styles.wordmark, nameClassName].filter(Boolean).join(" ")}>
        {strings.brand.name}
      </strong>
    </span>
  );
}
