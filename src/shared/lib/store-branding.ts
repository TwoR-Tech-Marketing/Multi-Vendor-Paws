export function getStoreInitials(storeName: string, ownerName = "", profileName = ""): string {
  const name = [storeName, profileName, ownerName].map(value => value.trim())
    .find(value => value && value !== "Your store");
  const parts = (name ?? "").split(/\s+/).filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  if (parts.length === 1 && parts[0].length > 0) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return "TP";
}
