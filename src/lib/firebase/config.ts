import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const configuredFirebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const fallbackFirebaseConfig = {
  apiKey: "demo-api-key",
  authDomain: "demo-tastetrack.firebaseapp.com",
  projectId: "demo-tastetrack",
  storageBucket: "demo-tastetrack.appspot.com",
  messagingSenderId: "0",
  appId: "1:0:web:demo-tastetrack",
};

const useEmulators = process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "true";
const hasConfig = Object.values(configuredFirebaseConfig).every(Boolean);
export const isFirebaseConfigured = useEmulators || hasConfig;

export const firebaseConfig = hasConfig && !useEmulators
  ? configuredFirebaseConfig
  : fallbackFirebaseConfig;

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

const emulatorState = globalThis as typeof globalThis & { tasteTrackEmulatorsConnected?: boolean };
if (useEmulators && !emulatorState.tasteTrackEmulatorsConnected) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  emulatorState.tasteTrackEmulatorsConnected = true;
}

export default app;
