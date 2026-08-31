import { getNavigationForRole } from "@/config/navigation";
import type { UserRole } from "@/types";

export function useRoleNavigation(role: UserRole) {
  return getNavigationForRole(role);
}
