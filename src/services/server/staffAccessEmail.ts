import { FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, sendPasswordResetEmail } from "firebase/auth";
import { CAFES_COLLECTION } from "@/constants/firestore";
import { emulatorHosts, resolveFirebaseEnvironment } from "@/lib/firebase/environment";
import { SalesRequestError } from "@/services/server/salesAccess";

const appName = "tastetrack-staff-email";
const dailyEmailLimit = 20;
const emailWindowMs = 86_400_000;
export const staffEmailIntervalMs = 60_000;

type EmailAttempt = { staffId: string; kind: "setup" | "recovery"; attemptedAt: number };

export async function reserveStaffEmail(
  transaction: Transaction, db: Firestore, cafeId: string, staffId: string, kind: EmailAttempt["kind"],
) {
  const ref = db.collection(CAFES_COLLECTION).doc(cafeId).collection("management").doc("staffEmail");
  const record = await transaction.get(ref);
  const now = Date.now();
  const previous = (record.get("attempts") ?? []) as EmailAttempt[];
  const attempts = previous.filter(({ attemptedAt }) => attemptedAt > now - emailWindowMs);
  if (attempts.some((attempt) => attempt.staffId === staffId && attempt.kind === kind
    && now - attempt.attemptedAt < staffEmailIntervalMs)) return false;
  if (attempts.length >= dailyEmailLimit) {
    throw new SalesRequestError("This cafe has reached its 24-hour staff email limit. Try again later.", 429);
  }
  transaction.set(ref, { attempts: [...attempts, { staffId, kind, attemptedAt: now }], updatedAt: FieldValue.serverTimestamp() });
  return true;
}

export async function requestStaffEmail(email: string) {
  try {
    const target = resolveFirebaseEnvironment({
      environment: process.env.NEXT_PUBLIC_TASTETRACK_ENV,
      emulators: process.env.NEXT_PUBLIC_FIREBASE_EMULATORS,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    });
    const origin = process.env.STAFF_SETUP_ORIGIN?.trim();
    const continueUrl = origin ? new URL("/staff-access", origin) : null;
    if (continueUrl && (continueUrl.username || continueUrl.password || (target.environment === "emulator"
      ? continueUrl.protocol !== "http:" || continueUrl.hostname !== "127.0.0.1"
      : continueUrl.protocol !== "https:"))) return "unconfirmed" as const;

    const initialized = getApps().some((app) => app.name === appName);
    const app = initialized ? getApp(appName) : initializeApp(target.config, appName);
    const auth = getAuth(app);
    if (target.environment === "emulator" && !auth.emulatorConfig) {
      connectAuthEmulator(auth, `http://${emulatorHosts.auth}`, { disableWarnings: true });
    }
    await sendPasswordResetEmail(auth, email, continueUrl ? { url: continueUrl.href } : undefined);
    return target.environment === "emulator" ? "emulator" as const : "requested" as const;
  } catch {
    // Auth action URLs and provider responses can contain account data or recovery codes.
    return "unconfirmed" as const;
  }
}
