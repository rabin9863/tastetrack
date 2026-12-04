import { expect, test } from "@playwright/test";
import { resolveFirebaseEnvironment, validateFirebaseRuntime } from "../../src/lib/firebase/environment";
import { firebaseServerEnvironment } from "../../src/lib/firebase/serverEnvironment";

const staging = {
  environment: "staging",
  emulators: "false",
  projectId: "taste-track-5af3b",
  authDomain: "taste-track-5af3b.firebaseapp.com",
  messagingSenderId: "77258843556",
  appId: "1:77258843556:web:86cbdcfd6d47f66e000d31",
  apiKey: "synthetic-test-value",
};

test("staging rejects production or mismatched web app identifiers", () => {
  expect(resolveFirebaseEnvironment(staging).config.projectId).toBe(staging.projectId);
  expect(() => resolveFirebaseEnvironment({ ...staging, environment: undefined })).toThrow();
  expect(() => resolveFirebaseEnvironment({ ...staging, projectId: "taste-track-f3182" })).toThrow();
  expect(() => resolveFirebaseEnvironment({ ...staging, authDomain: "taste-track-f3182.firebaseapp.com" })).toThrow();
  expect(() => resolveFirebaseEnvironment({ ...staging, appId: "1:747995250329:web:8c4323b931baae3e384208" })).toThrow();
  expect(() => resolveFirebaseEnvironment({ ...staging, messagingSenderId: "747995250329" })).toThrow();
  expect(() => resolveFirebaseEnvironment({ ...staging, emulators: "true" })).toThrow();
});

test("server rejects a wrong browser key, wrong runtime intent and non-local emulator hosts", () => {
  expect(() => firebaseServerEnvironment({
    NEXT_PUBLIC_TASTETRACK_ENV: staging.environment,
    NEXT_PUBLIC_FIREBASE_EMULATORS: staging.emulators,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: staging.projectId,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: staging.authDomain,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: staging.messagingSenderId,
    NEXT_PUBLIC_FIREBASE_APP_ID: staging.appId,
    NEXT_PUBLIC_FIREBASE_API_KEY: staging.apiKey,
    TASTETRACK_ENV: "staging",
  })).toThrow(/API key does not match/);
  expect(() => validateFirebaseRuntime("staging", "production")).toThrow();
  expect(() => validateFirebaseRuntime("staging", "staging", "127.0.0.1:8080")).toThrow();
  expect(() => validateFirebaseRuntime("emulator", undefined, "firestore.googleapis.com:443")).toThrow();
  expect(resolveFirebaseEnvironment({ emulators: "true", projectId: "taste-track-f3182" }).config.projectId)
    .toBe("demo-tastetrack");
  expect(() => validateFirebaseRuntime("emulator", undefined, "127.0.0.1:8080", "127.0.0.1:9099")).not.toThrow();
});
