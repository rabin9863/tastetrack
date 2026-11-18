import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { USERS_COLLECTION } from "@/constants/firestore";
import { auth, db, isFirebaseConfigured } from "@/lib/firebase/config";

const firebaseNotConfiguredCode = "tastetrack/firebase-not-configured";

export async function signInWithEmail(email: string, password: string) {
  if (!isFirebaseConfigured) {
    throw new Error(firebaseNotConfiguredCode);
  }

  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerWithEmail(email: string, password: string) {
  if (!isFirebaseConfigured) throw new Error(firebaseNotConfiguredCode);
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export async function ensureUserProfile(user: User, displayName: string, phoneNumber: string | null) {
  const profile = doc(db, USERS_COLLECTION, user.uid);
  await runTransaction(db, async (transaction) => {
    if ((await transaction.get(profile)).exists()) return;
    transaction.set(profile, {
      uid: user.uid, email: user.email, displayName: displayName.trim(), phoneNumber,
      status: "active", createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  });
}

export async function signOutUser() {
  await signOut(auth);
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}

export function getFriendlyAuthError(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  switch (code) {
    case firebaseNotConfiguredCode:
      return "Firebase is not configured for this local build. Add the public Firebase environment variables before signing in.";
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "The email or password you entered is incorrect.";
    case "auth/email-already-in-use":
      return "There is already an account with this email. Sign in to continue.";
    case "auth/weak-password":
      return "Choose a password that meets the minimum length.";
    case "auth/user-disabled":
      return "Your account is disabled. Contact your administrator.";
    case "permission-denied":
      return "We could not save your account profile. Retry or contact your administrator.";
    case "unavailable":
      return "Check your connection and try again.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    default:
      return "We could not sign you in. Please try again.";
  }
}
