import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { emulatorHosts, resolveFirebaseEnvironment } from "./environment";

const target = resolveFirebaseEnvironment({
  environment: process.env.NEXT_PUBLIC_TASTETRACK_ENV,
  emulators: process.env.NEXT_PUBLIC_FIREBASE_EMULATORS,
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
});
export const firebaseConfig = target.config;
const name = "tastetrack-web";
export const app = getApps().some((entry) => entry.name === name) ? getApp(name) : initializeApp(firebaseConfig, name);
if (Object.entries(firebaseConfig).some(([key, value]) => app.options[key as keyof typeof firebaseConfig] !== value)) {
  throw new Error("Initialized Firebase app does not match the selected TasteTrack environment.");
}

export const auth = getAuth(app);
export const db = getFirestore(app);

const emulatorState = globalThis as typeof globalThis & { tasteTrackEmulatorsConnected?: boolean };
if (target.environment === "emulator" && !emulatorState.tasteTrackEmulatorsConnected) {
  connectAuthEmulator(auth, "http://" + emulatorHosts.auth, { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorHosts.firestore.split(":")[0], Number(emulatorHosts.firestore.split(":")[1]));
  emulatorState.tasteTrackEmulatorsConnected = true;
}

export default app;
