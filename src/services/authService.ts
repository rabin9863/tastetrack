import { createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { USERS_COLLECTION } from "@/constants/firestore";
import { auth, db } from "@/lib/firebase/config";
import { accountEmail, accountName, loginPassword, passwordRequirements, registrationPassword } from "@/utils/authValidation";
import { CoreValidationError, optionalPhone } from "@/utils/coreValidation";

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, accountEmail(email), loginPassword(password));
}

export async function registerWithEmail(email: string, password: string) {
  return createUserWithEmailAndPassword(auth, accountEmail(email), registrationPassword(password));
}

export async function requestPasswordReset(email: string) {
  try {
    await sendPasswordResetEmail(auth, accountEmail(email));
  } catch (error) {
    if (!["auth/user-not-found", "auth/user-disabled"].includes(authErrorCode(error))) throw error;
  }
}

export function requestEmailVerification(user: User) {
  return sendEmailVerification(user);
}

export async function checkEmailVerification(user: User) {
  await user.reload();
  if (user.emailVerified) await user.getIdToken(true);
  return user.emailVerified;
}

export async function ensureUserProfile(user: User, displayName: string, phoneNumber: string | null) {
  const name = accountName(displayName);
  const phone = optionalPhone(phoneNumber);
  const profile = doc(db, USERS_COLLECTION, user.uid);
  await runTransaction(db, async (transaction) => {
    if ((await transaction.get(profile)).exists()) return;
    transaction.set(profile, {
      uid: user.uid, email: user.email, displayName: name, phoneNumber: phone,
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

function authErrorCode(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
}

export const duplicateAccountMessage = "An account already exists with this email. Sign in instead.";

export function getFriendlyAuthError(error: unknown, fallback = "We could not sign you in. Please try again.") {
  if (error instanceof CoreValidationError) return error.message;
  switch (authErrorCode(error)) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Email or password is incorrect.";
    case "auth/email-already-in-use":
      return duplicateAccountMessage;
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return passwordRequirements;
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
      return fallback;
  }
}
