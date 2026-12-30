# TasteTrack staging on Spark

The [Phase A.1 checkpoint](V1_PHASE_A1_RELEASE_CHECKPOINT.md#staging-configuration) records the current read-only metadata. The existing staging database and indexes were verified in December. The assessment below describes the November baseline.

**Suitability on 27 November 2026:** `taste-track-5af3b` is a candidate. It is separate from production, but its current use needs owner confirmation before activation.

| Read-only check | Result |
| --- | --- |
| Project and billing | Active project on Spark with no billing account linked. The authenticated Firebase CLI user has a direct Owner binding. The metadata permission check included Firestore database creation, service enablement, Auth reads and configuration, and rules release creation. These permissions were used for inspection only. |
| Registered Firebase apps | One active web app, `1:77258843556:web:86cbdcfd6d47f66e000d31`. The Firebase API key was verified by its digest. |
| Firestore | Database listing returned `SERVICE_DISABLED`. The default rules release returned `NOT_FOUND`. A complete database inventory remains unavailable while the API is disabled. |
| Auth | Email/Password enabled. Phone and anonymous sign-in disabled. No enabled default federated providers were listed. Authorized domains are `localhost`, `taste-track-5af3b.firebaseapp.com` and `taste-track-5af3b.web.app`. The count-only Auth API reported two existing users. User records were neither pulled nor printed. |
| Hosting and runtime | One default Firebase Hosting site with no listed releases. App Hosting, Cloud Functions and Cloud Run API lookups returned `SERVICE_DISABLED`. No separately hosted URL or staging runtime identity is verified. |
| Other resources | One Realtime Database instance was listed. No Storage bucket or published client Remote Config version was listed. The registered web app has no App Distribution releases endpoint available for it. These checks leave external use of the web app, Auth users or Realtime Database unverified. |

Confirm with the owner that the two Auth users, registered app and Realtime Database instance can be isolated from staging tests. Preserve any existing resources and accounts. Choose a different project if their current use is still needed and tests would interfere. If a different staging project is designated, review its registered web app settings and update the pin in code before use.

## Local preparation and cloud configuration

Copy the values in [the staging template](../.env.staging.example) into an ignored, stage-only build environment after approval. Use the registered staging public API key from Firebase project settings. Leave Firestore and Auth emulator hosts unset. The stage project and app IDs, sender ID and Auth domain are pinned. The build validates the API key's SHA-256 against the registered web app, and the server checks the runtime `TASTETRACK_ENV` against the public environment baked into the build. A production project ID, a production API key paired with staging, mismatched runtime intent or an emulator host for cloud mode fails closed. Changing registered web keys requires a reviewed pin update and rebuild. [Environment guard](../src/lib/firebase/environment.ts) · [Server guard](../src/lib/firebase/serverEnvironment.ts)

Example after owner authorization for a staging build from a clean, isolated checkout with these environment variables already injected. This command builds locally and does not publish an artifact.

```bash
test "$TASTETRACK_ENV" = staging
test "$NEXT_PUBLIC_TASTETRACK_ENV" = staging
test "$NEXT_PUBLIC_FIREBASE_PROJECT_ID" = taste-track-5af3b
test "$NEXT_PUBLIC_FIREBASE_EMULATORS" = false
test -z "${FIRESTORE_EMULATOR_HOST:-}"
test -z "${FIREBASE_AUTH_EMULATOR_HOST:-}"
npm ci
npm run build
npm exec -- tsc --noEmit --strict
```

Configure a separate, protected Node.js host with access limited to authorized testers, staging-only public environment settings, and staging-only keyless Application Default Credentials. Use a supported attached identity or approved workload identity integration. Use an identity scoped to the staging project, with the Firestore read/write permissions needed by the application and `firebaseauth.users.get` and `firebaseauth.users.create` for revoked-token verification and staff provisioning. Keep index and rules administration with the release operator. Provision no key files. Verify actual hosted ADC from an authenticated staging session before claiming compatibility. Static Firebase Hosting cannot serve TasteTrack's Node route handlers on its own. [Firebase Admin SDK](https://firebase.google.com/docs/admin/setup/) · [Spark compatibility](SPARK_COMPATIBILITY.md)

## Approvals and checks before activation

1. The owner designates an isolated staging project and approves a protected hosting target and its cost conditions. Confirm current project dependencies and make staging-specific Auth test accounts and synthetic cafes. Keep production data and production identities out of the staging environment.
2. Obtain separate authorization to enable staging Firestore and provision its one eligible free `(default)` Native database, to add a staging hostname if required, and to grant scoped, keyless runtime access. Confirm Auth stays on Email/Password. These cloud setup actions remain pending.
3. After separate deployment approval, apply the two index phases in the [readiness runbook](DEPLOYMENT_READINESS.md). Require every index and override to be ready, then apply and verify hardened candidate rules before admitting app traffic. Capture the exact candidate SHA and resulting ruleset.
4. After hosting approval, test protected access, stage-project token audience, signed-out and revoked tokens, two-cafe data boundaries, staff assigned branch checks, owner/admin permissions, and a synthetic POS checkout. Verify legacy direct customer writes fail, canonical phone uniqueness, and the remaining smoke checklist. Rehearse an identity-safe app rollback under hardened rules.

The [Phase A checkpoint](V1_PHASE_A.md) adds setup-email, staff revocation, branch and rollback checks. The local production build and emulator tests cover the candidate and environment guards. Cloud staging and hosted credentials have not been verified. Production remains on hold.
