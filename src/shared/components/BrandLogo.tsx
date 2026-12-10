import { useStrings } from "@/shared/preferences/PreferencesContext";

import { BRAND_MARK_PATH, BRAND_MARK_VIEW_BOX } from "./brandMarkPath";
import styles from "./BrandLogo.module.css";

type BrandMarkProps = {
  /** Outer tile size in pixels. */
  size?: number;
  className?: string;
};

/**
 * The TenderPaws mark on a tile. The mark takes the active theme's primary colour,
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
        viewBox={BRAND_MARK_VIEW_BOX}
        width={markSize}
        height={Math.round((markSize * 726) / 912)}
        focusable="false"
      >
        <path d={BRAND_MARK_PATH} fillRule="evenodd" />
      </svg>
    </span>
  );
}

type BrandLockupProps = {
  size?: number;
  className?: string;
  nameClassName?: string;
};

/** Mark followed by the product name as text. */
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
