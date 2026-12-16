import { ORDER_HISTORY_ROLES, type OrderHistoryRole } from "@/features/orders/domain/types";

export function parseOrderRole(value: unknown): OrderHistoryRole | null {
  return ORDER_HISTORY_ROLES.find((role) => role === value) ?? null;
}

/**
 * Role of the actor behind a stored status history entry. The stored uid is
 * never exposed to the portal, only this role.
 */
export function toOrderHistoryRole(
  by: unknown,
  vendorId: string,
  byRole?: unknown,
): OrderHistoryRole {
  const role = parseOrderRole(byRole);
  if (role) return role;
  if (by === "system") return "system";
  if (vendorId && by === vendorId) return "vendor";
  return "admin";
}
