import { createHash } from "node:crypto";
import { resolveFirebaseEnvironment, validateFirebaseRuntime } from "./environment";

export function firebaseServerEnvironment(env: Readonly<Record<string, string | undefined>>) {
  const target = resolveFirebaseEnvironment({
    environment: env.NEXT_PUBLIC_TASTETRACK_ENV,
    emulators: env.NEXT_PUBLIC_FIREBASE_EMULATORS,
    projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
  validateFirebaseRuntime(target.environment, env.TASTETRACK_ENV, env.FIRESTORE_EMULATOR_HOST, env.FIREBASE_AUTH_EMULATOR_HOST);
  if (target.apiKeyDigest && createHash("sha256").update(target.config.apiKey).digest("hex") !== target.apiKeyDigest) {
    throw new Error("Firebase web API key does not match the registered app for the selected environment.");
  }
  return target;
}
