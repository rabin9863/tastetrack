"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { isCafeRole } from "@/config/roles";
import { auth } from "@/lib/firebase/config";
import { signInWithEmail, signOutUser } from "@/services/authService";
import {
  emptyAccess,
  getAccessErrorStatus,
  observeUserMemberships,
  resolveUserAccess,
  type AccessStatus,
  type ResolvedAccess,
} from "@/services/userService";
import type {
  CafeCustomerRelationship,
  CafeMembership,
  PlatformUser,
  UserProfile,
  UserRole,
} from "@/types";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  platformUser: PlatformUser | null;
  memberships: CafeMembership[];
  customerRelationships: CafeCustomerRelationship[];
  activeMembership: CafeMembership | null;
  activeCustomerRelationship: CafeCustomerRelationship | null;
  role: UserRole | null;
  accessStatus: AccessStatus;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: (cafeId?: string) => Promise<void>;
  selectCafe: (cafeId: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [access, setAccess] = useState<ResolvedAccess>(emptyAccess);
  const [isLoading, setIsLoading] = useState(true);
  const resolveRequestId = useRef(0);
  const preferredCafe = useRef<{ uid: string; cafeId: string } | null>(null);

  const resolveAccess = useCallback(async (authUser: User | null) => {
    const requestId = resolveRequestId.current + 1;
    resolveRequestId.current = requestId;

    setIsLoading(true);
    setAccess(emptyAccess);

    if (!authUser) {
      setUser(null);
      preferredCafe.current = null;
      setIsLoading(false);
      return;
    }

    setUser(authUser);

    try {
      const cafeId = preferredCafe.current?.uid === authUser.uid ? preferredCafe.current.cafeId : undefined;
      const resolvedAccess = await resolveUserAccess(authUser.uid, cafeId);
      if (resolveRequestId.current !== requestId) {
        return;
      }
      setAccess(resolvedAccess);
    } catch (error) {
      if (resolveRequestId.current !== requestId) {
        return;
      }
      const status = getAccessErrorStatus(error);
      if (process.env.NODE_ENV === "development") console.warn("TasteTrack access resolution", status, error);
      setAccess({ ...emptyAccess, status });
    } finally {
      if (resolveRequestId.current === requestId) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let isCurrent = true;

    const unsubscribe = onAuthStateChanged(auth, (authUser) => {
      if (!isCurrent) {
        return;
      }

      void resolveAccess(authUser);
    });

    return () => {
      isCurrent = false;
      resolveRequestId.current += 1;
      unsubscribe();
    };
  }, [resolveAccess]);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmail(email, password);
  }, []);

  const signOut = useCallback(async () => {
    await signOutUser();
    await resolveAccess(null);
  }, [resolveAccess]);

  const refreshProfile = useCallback(async (cafeId?: string) => {
    if (cafeId && auth.currentUser) preferredCafe.current = { uid: auth.currentUser.uid, cafeId };
    await resolveAccess(auth.currentUser);
  }, [resolveAccess]);

  useEffect(() => {
    if (!user || isLoading || !access.profile || access.platformUser || access.status === "disabled") return;
    const signature = (memberships: CafeMembership[]) => memberships.map(({ id, status, role, branchIds, staffProfileId, defaultBranchId }) =>
      JSON.stringify([id, status, role, branchIds, staffProfileId, defaultBranchId])).sort().join("\n");
    const initial = signature(access.memberships);
    return observeUserMemberships(user.uid, (memberships) => {
      if (signature(memberships) !== initial) void resolveAccess(user);
    });
  }, [access, isLoading, resolveAccess, user]);

  const selectCafe = useCallback((cafeId: string) => {
    const membership = access.memberships.find((entry) => entry.cafeId === cafeId && entry.status === "active" && isCafeRole(entry.role));
    if (!user || !membership) return;
    preferredCafe.current = { uid: user.uid, cafeId };
    void resolveAccess(user);
  }, [access.memberships, resolveAccess, user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile: access.profile,
      platformUser: access.platformUser,
      memberships: access.memberships,
      customerRelationships: access.customerRelationships,
      activeMembership: access.activeMembership,
      activeCustomerRelationship: access.activeCustomerRelationship,
      role: access.role,
      accessStatus: access.status,
      isLoading,
      isAuthenticated: Boolean(user),
      signIn,
      signOut,
      refreshProfile,
      selectCafe,
    }),
    [access, isLoading, refreshProfile, selectCafe, signIn, signOut, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
