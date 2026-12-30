# TasteTrack v1.0 Phase A.2 security checkpoint

The reviewed Phase A implementation and its 62-file inventory are preserved in commit `b94b0636f881fa17c296022c1b66a2124aa63fa3` on `tastetrack-final-features`. The dependency and email changes follow in a separate commit. The [Phase A.1 release plan](V1_PHASE_A1_RELEASE_CHECKPOINT.md) remains the baseline for controlled staging.

## Dependency remediation

| Package | Prior | Resolved | Compatibility |
| --- | --- | --- | --- |
| `next` and `eslint-config-next` | 16.3.3 | 16.4.5 | Pinned on Next.js 16. Version 16.4.5 clears the audited Next.js ranges and preserves the installed React 19 and Node 20.9+ contract. Verified on Node 24.5.0. |
| `sharp` | 0.35.4 | 0.35.6 | Next.js 16.4.5 declares `^0.35.5`. The lock follows that range and includes its matching platform binaries. |
| `websocket-driver` | 0.7.5 | 0.8.3 | Re-resolved under `firebase → @firebase/database → faye-websocket`. Its parent accepts `>=0.5.1`. 0.8.3 clears the critical advisory and the later high advisories in the audit. |
| `cross-spawn` | 7.0.6 | 7.1.2 | Re-resolved within ESLint's declared range to clear the development-only critical advisory. |

Additional targeted lock updates cleared findings in the existing compatible ranges for `es-toolkit`, `re2js`, `source-map-js`, `zod`, `brace-expansion`, `minimatch`, `semver` and the TypeScript ESLint family. React, Firebase and Firebase Admin stayed on their prior versions. npm resolved the requested versions without dependency overrides or force flags. [Next.js image advisory](https://github.com/advisories/GHSA-2464-fhr4-w9xw) · [Next.js 16.4.5 patch range](https://github.com/advisories/GHSA-mfr8-8qww-v76h) · [WebSocket critical advisory](https://github.com/advisories/GHSA-v36f-rjg3-3v46) · [WebSocket 0.8.3 patch range](https://github.com/advisories/GHSA-mxfr-rg9v-vp3c) · [cross-spawn advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)

| Audit scope | Phase A.1 | Phase A.2 |
| --- | --- | --- |
| Full dependency tree | 3 critical, 10 high, 16 moderate | 0 critical, 4 high, 8 moderate |
| Production dependencies | 2 critical, 8 high, 9 moderate | 0 critical, 4 high, 8 moderate |

npm counts affected package entries, including dependency chains. The full and production audits report the remaining findings. The production-critical threshold clears.

### Remaining findings and production reachability

- **Four high package entries share the Firebase JavaScript Firestore gRPC dependency.** `firebase@12.18.0` and its Firestore packages bring in `@grpc/grpc-js@1.9.16` through `~1.9.0`. The advisories affect applications operating a gRPC server. The source review found HTTPS Next.js handlers, no gRPC server, and no use of gRPC certificate authentication. The browser build did not contain the reviewed gRPC server markers. Production Admin Firestore uses a separate outbound client resolved to the patched `1.14.7`. No affected application path was found, and the installed dependency still needs a supported Firebase SDK upgrade. [gRPC certificate advisory](https://github.com/advisories/GHSA-m9gg-hp2v-232j) · [gRPC server error advisory](https://github.com/advisories/GHSA-f596-whhp-79r4)
- **Eight moderate entries share the Firebase Admin transitive UUID dependency.** These are `firebase-admin`, `@google-cloud/firestore`, `@google-cloud/storage`, `gaxios`, `google-gax`, `retry-request`, `teeny-request` and `uuid`. Admin Firestore is used in production. Firebase Storage is unused. The installed callers inspected use UUID v4, and the application uses Node's `randomUUID()`. The advisory concerns v3, v5 or v6 with caller-supplied buffers. No affected production call site was found. [UUID advisory](https://github.com/advisories/GHSA-w5hq-g745-h8pq)

Reachability was assessed from the repository, installed call sites and local build. It was not verified on a hosted staging system. npm proposed Firebase 13 and Admin 14 upgrades for the residual chains. Those SDK majors need a separate compatibility and hosted-auth review.

## Staff setup and recovery email

Phase A let authenticated owners of a self-created pending cafe start staff setup before platform approval. Replacing an invitation could also reset the per-invitation cooldown. The owner-managed email methods now require an active cafe, and the setup path checks that status again before binding the identity. Pending owners can still maintain employee records and revoke existing setup.

A Firestore transaction reserves each setup, resend or owner recovery attempt before any Firebase identity preparation or send. A cafe shares a rolling limit of 20 attempts per 24 hours. The 60-second per-staff, per-action interval persists across invitation replacement and is separate for setup and recovery. Failed or interrupted attempts consume their reservation. The private quota document stores staff record IDs, action types and timestamps. The existing management rules protect it and no additional index is required. Firebase's public account-recovery flow and project-level Auth quota remain independent. [Firebase Auth quotas](https://firebase.google.com/docs/auth/limits)

The integration coverage checks the pending-cafe denial before Auth identity creation, cooldown across replacement, and concurrent requests for the final cafe-wide slot. It also checks that an expired quota entry leaves the rolling window and that browser clients cannot read the quota document.

## Validation

| Check | Result |
| --- | --- |
| Node unit tests | 10 passed |
| Integration with local Firebase Auth and Firestore | 56 passed |
| Playwright with Chrome | 29 passed |
| ESLint, strict TypeScript and Git whitespace check | Passed |
| Optimized production build | Passed |
| Production npm critical threshold | Passed with zero critical findings |

The integration and browser suites exercised the optimized Next.js server on loopback port 3013 in the `demo-tastetrack` emulator project. The full and production audits exit nonzero at the default threshold because the documented high and moderate findings remain.

## Staging hold

The local checkpoint can be reviewed on GitHub. Deployment still requires the staged host and stage-only keyless Firebase Admin credentials, confirmation of staging isolation, an approved high-finding disposition, real inbox delivery, and the Firestore rules/index rollout and rollback rehearsal. Use the [staging runbook](V1_PHASE_A1_RELEASE_CHECKPOINT.md#firestore-staging-rollout) after approval. The nine Phase A composite indexes are still outstanding on staging. No Firebase rules, indexes, application services or production records changed during remediation.
