import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, sendPasswordResetEmail } from "firebase/auth";
import { emulatorHosts, resolveFirebaseEnvironment } from "@/lib/firebase/environment";

const appName = "tastetrack-staff-email";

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
