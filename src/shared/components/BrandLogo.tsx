import Image from "next/image";

import { uiAssets } from "@/shared/assets/ui-assets";
import { useStrings } from "@/shared/preferences/PreferencesContext";

import styles from "./BrandLogo.module.css";

export function BrandMark() {
  const { logo, logo2x, logo3x } = uiAssets.brand;
  return (
    <picture className={styles.mark} data-testid="brand-mark">
      <source srcSet={`${logo} 1x, ${logo2x} 2x, ${logo3x} 3x`} />
      <Image src={logo} width={40} height={32} alt="" aria-hidden unoptimized />
    </picture>
  );
}

export function BrandLockup() {
  const strings = useStrings();
  return (
    <span className={styles.lockup}>
      <BrandMark />
      <strong className={styles.wordmark}>{strings.brand.name}</strong>
    </span>
  );
}
