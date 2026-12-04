import { applicationDefault, cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { emulatorHosts } from "@/lib/firebase/environment";
import { firebaseServerEnvironment } from "@/lib/firebase/serverEnvironment";

function adminCredential(projectId: string) {
  const adminProject = process.env.FIREBASE_ADMIN_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  if (!adminProject && !clientEmail && !privateKey && process.env.VERCEL !== "1") return applicationDefault();
  if (!adminProject || !clientEmail || !privateKey || adminProject !== projectId) {
    throw new Error("Configure all three Firebase Admin environment variables for the selected Firebase project.");
  }
  try {
    return cert({ projectId, clientEmail, privateKey });
  } catch {
    throw new Error("Firebase Admin could not load the configured service account.");
  }
}

export function salesAdmin() {
  // Direct reads bind the API runtime to the same public settings Next.js ships to the browser.
  const target = firebaseServerEnvironment({
    ...process.env,
    NEXT_PUBLIC_TASTETRACK_ENV: process.env.NEXT_PUBLIC_TASTETRACK_ENV,
    NEXT_PUBLIC_FIREBASE_EMULATORS: process.env.NEXT_PUBLIC_FIREBASE_EMULATORS,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
  const { projectId } = target.config;
  const emulator = target.environment === "emulator";
  if (emulator) {
    process.env.FIRESTORE_EMULATOR_HOST ||= emulatorHosts.firestore;
    process.env.FIREBASE_AUTH_EMULATOR_HOST ||= emulatorHosts.auth;
  }

  const name = "tastetrack-sales";
  const app = getApps().some((entry) => entry.name === name) ? getApp(name) : initializeApp(
    emulator ? { projectId } : { projectId, credential: adminCredential(projectId) }, name,
  );
  if (app.options.projectId !== projectId) throw new Error("Initialized Firebase Admin app does not match the selected project.");
  return { firestore: getFirestore(app), auth: getAuth(app) };
}
