import type { CSSProperties } from "react";

import { TP_COLOR_VALUES } from "@/shared/theme/tokens.generated";

// Keep the public brand independent of the vendor's saved portal accent.
export const publicPalette = {
  "--partner-orange": TP_COLOR_VALUES.tenderpaws.light.accent500,
  "--partner-ink": TP_COLOR_VALUES.tenderpaws.light.textPrimary,
} as CSSProperties;
