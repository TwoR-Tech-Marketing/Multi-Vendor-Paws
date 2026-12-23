import type { AppStrings } from "@/shared/i18n/types";

export function notificationProvider(
  strings: AppStrings,
  vendorType?: string | null,
  displayName?: string | null,
  initial = false,
): string {
  const name = displayName?.trim();
  // Older sessions supply this placeholder when the business name is missing.
  if (name && name !== "Your store") return name;
  const nouns = strings.notifications.providerNouns;
  const noun = vendorType && Object.hasOwn(nouns, vendorType)
    ? nouns[vendorType as keyof typeof nouns]
    : nouns.provider;
  return initial ? noun[0].toUpperCase() + noun.slice(1) : noun;
}
