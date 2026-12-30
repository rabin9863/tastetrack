import type { CafeMembership } from "@/types";
import type { StaffProfile } from "@/types/coreDomain";

export function staffLoginStatus(
  staff: Pick<StaffProfile, "loginState" | "employmentStatus">,
  membership: Pick<CafeMembership, "status"> | undefined,
  expiresAt: Date | null,
  now = new Date(),
) {
  if (staff.loginState === "pending") return expiresAt && expiresAt <= now ? "expired" : "pending";
  if (membership?.status === "active") return staff.employmentStatus === "active" ? "active" : "review";
  if (membership?.status === "suspended" || staff.loginState === "revoked") return "revoked";
  if (membership?.status === "invited") return "setup_required";
  return "none";
}
