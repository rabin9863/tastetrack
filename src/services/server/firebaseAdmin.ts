import { applicationDefault, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export function salesAdmin() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const emulator = process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "true";

  if (emulator) {
    process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
    process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
  } else if (!projectId || process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error("Firebase server configuration does not match the workspace.");
  }

  const name = "tastetrack-sales";
  const app = getApps().some((entry) => entry.name === name) ? getApp(name) : initializeApp(
    emulator ? { projectId: "demo-tastetrack" } : { projectId, credential: applicationDefault() }, name,
  );
  return { firestore: getFirestore(app), auth: getAuth(app) };
}
