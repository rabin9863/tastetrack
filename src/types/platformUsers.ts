import type { UserProfile } from "@/types";

export type PlatformUserRow = Pick<UserProfile, "uid" | "displayName" | "email" | "status"> & { manageable: boolean };
export type PlatformUserPage = { rows: PlatformUserRow[]; next: string | null };
