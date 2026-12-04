const cloudProjects = {
  production: {
    projectId: "taste-track-f3182",
    appId: "1:747995250329:web:8c4323b931baae3e384208",
    apiKeyDigest: "62c79960c4e066faffbbf2694e5304581630a946528a91876a3bf65256a2b49a",
  },
  staging: {
    projectId: "taste-track-5af3b",
    appId: "1:77258843556:web:86cbdcfd6d47f66e000d31",
    apiKeyDigest: "f42b1edb49091dcbe13d4ad6f735b9ab2b4ce8df96e3398129038f5faf82e8ef",
  },
} as const;

const emulatorProject = {
  projectId: "demo-tastetrack",
  apiKey: "demo-api-key",
  authDomain: "demo-tastetrack.firebaseapp.com",
  messagingSenderId: "0",
  appId: "1:0:web:demo-tastetrack",
};

export const emulatorHosts = { firestore: "127.0.0.1:8080", auth: "127.0.0.1:9099" } as const;

type FirebaseEnvironment = {
  environment?: string;
  emulators?: string;
  projectId?: string;
  apiKey?: string;
  authDomain?: string;
  messagingSenderId?: string;
  appId?: string;
};

export function resolveFirebaseEnvironment(input: FirebaseEnvironment) {
  if (input.emulators === "true" && (input.environment === "emulator" || !input.environment)) {
    return { environment: "emulator", config: emulatorProject, apiKeyDigest: null } as const;
  }
  if (input.emulators !== "false" || (input.environment !== "staging" && input.environment !== "production")) {
    throw new Error("Select an explicit TasteTrack Firebase environment and matching emulator mode.");
  }
  const { environment, projectId, apiKey, authDomain, messagingSenderId, appId } = input;
  const expected = cloudProjects[environment];
  if (projectId !== expected.projectId || appId !== expected.appId
    || authDomain !== projectId + ".firebaseapp.com" || messagingSenderId !== expected.appId.split(":")[1]
    || !apiKey?.trim()) {
    throw new Error("Firebase web settings do not match the selected TasteTrack environment.");
  }
  return { environment, config: { projectId, apiKey, authDomain, messagingSenderId, appId }, apiKeyDigest: expected.apiKeyDigest };
}

export function validateFirebaseRuntime(
  environment: string, runtimeEnvironment?: string, firestoreHost?: string, authHost?: string,
) {
  if (environment === "emulator") {
    if ((runtimeEnvironment && runtimeEnvironment !== "emulator")
      || (firestoreHost && firestoreHost !== emulatorHosts.firestore) || (authHost && authHost !== emulatorHosts.auth)) {
      throw new Error("Firebase emulator settings must use the local TasteTrack emulators.");
    }
  } else if (runtimeEnvironment !== environment || firestoreHost || authHost) {
    throw new Error("Firebase server settings do not match the built TasteTrack environment.");
  }
}
