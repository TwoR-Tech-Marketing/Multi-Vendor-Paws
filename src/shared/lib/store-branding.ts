/** The first name the vendor really gave, skipping empty values and the fallback. */
export function realStoreName(...names: (string | null | undefined)[]): string | undefined {
  return names.map(name => name?.trim()).find(name => name && name !== "Your store");
}

export function getStoreInitials(storeName: string, ownerName = "", profileName = ""): string {
  const name = realStoreName(storeName, profileName, ownerName);
  const parts = (name ?? "").split(/\s+/).filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  if (parts.length === 1 && parts[0].length > 0) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return "TP";
}
