# TasteTrack v1.0 Phase A

## Starting point

Work started on `tastetrack-final-features` at `7a8f627` with a clean working tree. The local branch matched its remote-tracking reference. Checkpoints include the onboarding and core-domain tags, the POS and billing milestone, and the historical imports, business performance, financial accuracy, plan and accessibility commits. No separate feature-gap audit or Phase A definition was present in the checkout. This checkpoint covers staff provisioning and access, branches, subscription capacity, cafe settings, and verification.

The repository already had email/password authentication, email verification, Firebase recovery, canonical cafe memberships, onboarding with a primary branch, an employee directory, subscription status and plan features, and POS, checkout, inventory, bills, imports, and analytics. The implementation replaced direct client writes and manual membership links in the employee directory. Branch management and cafe settings now have working controls in the existing workspace.

## Staff and branch workflow

The owner adds an employee record or selects an existing one and saves a work email and at least one active branch. The owner chooses Cafe Staff or Cafe Admin and activates login access. A pending record reserves one seat. Firebase Admin looks up an existing account by email or creates one without setting a password. TasteTrack sends a Firebase password-reset request for setup. A new employee opens that link, sets a password, signs in, and completes Firebase email verification if needed. Existing verified account holders can keep using their current password. A pre-existing unverified identity must complete account recovery and sign in again before acceptance. The employee opens Staff invitations, checks the cafe and role, and accepts. The membership becomes active only after the token and current Firebase account confirm ownership of the exact invited email.

A pending invite is tied to the employee record, cafe, and Auth UID. Invitations are valid for seven days. Resending renews the invitation, with a 60-second interval per record for mail attempts. Firebase Auth's emulator recorded password reset and verification requests and the codes worked locally. On cloud builds, the UI reports Firebase's acceptance of the send request. Real inbox delivery and templates require staging verification. Use the Firebase template's continuation link when configured, or open Staff invitations from the account screen or profile menu.

The owner can review login state, resend an invite, request password recovery, change role or branch assignments, revoke access, and start setup again after reactivation. Password recovery uses the current Firebase account email for a linked active membership. Employment deactivation suspends the cafe membership and cancels pending setup atomically. Cafe revocation takes effect through the membership on Firestore and Node reads and writes, including an already-issued ID token. The global Auth identity and its other memberships are preserved.

Branch creation, details and status are owner-managed. The primary branch stays active. Before closure, the server checks for open, draft or confirmed orders and occupied tables or tables with active-order pointers. Checkout and order creation transactionally require an active branch. Inactive branches retain order, bill, analytics and stock records. Assignments are retained as historical references, and staff need an active branch assignment to make new sales.

Current plan allowances are enforced separately for active employee records, login seats, and active branches. Existing access and records survive a downgrade, with current feature permissions applied immediately. Upgrades restore capacity as soon as the new plan is written. See [subscription policy](SUBSCRIPTION_ARCHITECTURE.md).

## Schema and security

| Path | Change |
| --- | --- |
| `staffProfiles/{id}` | Existing employee record. Optional `loginState`, `pendingLoginRole`, `loginInviteExpiresAt`, `accessSeatReserved` and `lastRecoveryAttemptAt`. New records carry the creator UID. The `userId` field is populated after acceptance and retained on revocation. |
| `cafeMemberships/{cafeId}__{uid}` | Active or suspended canonical membership. Optional `staffProfileId` binds managed membership to the existing staff record and enables branch scoping for managed Cafe Admins. The optional `defaultBranchId` sets the starting branch for the workspace. |
| `staffAccessInvitations/{staffId}` | Private setup record with target cafe, candidate UID, email, role, generation, expiry, state, email-attempt timestamp and credential freshness threshold for unverified pre-existing accounts. |
| `cafes/{cafeId}/management/capacity` | Transaction lock for concurrent admissions and capacity changes. Counts come from current records. |
| `cafes/{cafeId}/managementAudit/{id}` | Server-written audit of owner actions, setup/recovery requests, employee acceptance, business settings and branch changes. Entries include actor, target and timestamp. |
| `branches/{id}`, `cafes/{id}` | Existing business fields, with optional branch municipality and editable cafe PAN. Cafe type and address hierarchy use existing fields. |
| `bills/{id}` | Optional immutable receipt contact snapshot on newly issued POS receipts. The snapshot uses the branch address and phone with cafe fallback, plus cafe email and PAN. Earlier bills render from their saved data. |

Firestore rules must deny client writes to staff, post-onboarding branch records and staff memberships. Keep onboarding's atomic owner registration and existing platform status/subscription permissions. Private invite, capacity and audit collections are server-only. Branch assignment rules scope managed staff and admins for orders, bills, tables, branch expenses, stock, movements and branch analytics. Node authorization independently checks current membership and subscription, and uses the same branch scope. The owner check requires both the canonical owner role and the cafe's stored owner UID.

Deployment must apply the checked-in `firestore.indexes.json`. Nine added composites cover branches by cafe and status, staff by cafe and employment status or seat reservation, memberships by cafe, role and status, and invitations by cafe, email and status or by candidate and status. Operational checks use cafe, branch and status for orders and tables, plus cafe, branch and active order for tables. Firestore emulators do not verify cloud index readiness.

On staging, grant the Node identity Firestore document read/list/create/update, transaction and aggregation access on the designated project. The predefined `roles/datastore.user` covers ordinary Firestore data operations. Firebase Admin provisioning requires `firebaseauth.users.get` and `firebaseauth.users.create`. Revoked-token verification uses the read permission. Firebase itself processes end-user password reset and address verification. Keep rules and index deployment privileges on the release operator. Phase A uses Spark-supported Auth email/password, Auth action emails and one eligible Firestore database. The email quotas and delivery behavior are project-dependent. No Firebase-hosted backend is needed for the existing Next.js Node runtime.

## Rollout and rollback

1. Obtain staging authorization and verify the designated Firebase project can be isolated. Set staging runtime and browser environment guards, enable or confirm the approved Firestore database and email/password provider, grant scoped keyless access to the Node host, and configure HTTPS. If using `STAFF_SETUP_ORIGIN`, add its hostname to the staging Auth authorized domains.
2. Save the prior application artifact, Firestore ruleset, index configuration, and verified logical Firestore recovery point. Include private management collections in the encrypted backup. Audit existing links for duplicate, inactive-employment, or owner-role staff pointers. The new app flags inactive employment with an active legacy membership and rejects conflicting staff links.
3. Apply indexes and wait until ready. Apply rules and activate the app in a coordinated window, since a prior client cannot edit staff under the hardened rules. Keep scope and revocation rules during application rollback. Pause provisioning during rollback and restore the prior artifact with a vetted rules-compatible patch or temporarily keep staff management read-only.
4. Verify hosted ADC and real inbox receipt of account setup, email verification and password recovery using synthetic staging accounts. Check acceptance and revocation in a shared-identity/two-cafe scenario, verify all indexes are ready, and test a synthetic checkout and branch closure. Record the candidate SHA, ruleset, and test results before admitting independent QA.
5. Preserve issued receipts, business records, and membership revocations during rollback. Restore only audited records through an approved procedure when required. Firestore restoration alone does not restore Auth users or password state.

## Remaining v1.0 work

- Isolate and authorize the staging project, confirm a protected Node host and the hosted Firebase identity, then verify the new rules and cloud index readiness using synthetic data. Staging Auth must deliver real mail for setup, verification and recovery. Independent human QA follows these checks.
- Production release requires a verified Spark recovery point and a staged rollback rehearsal. Prior cloud status and index counts in the [November deployment assessment](DEPLOYMENT_READINESS.md) are historical. No cloud reads or writes were performed for Phase A.
- PAN is available in Cafe Settings. The current onboarding form collects contact and address details, and the cafe image fields remain optional metadata. Hosting image uploads is deferred. The personal customer history, spending and rewards views, platform settings, exportable reports, and review, ambience and forecasting routes remain placeholders.
- The [project requirements](PROJECT_REQUIREMENTS.md) defer recurring payments, refunds, tax integrations, customer and QR ordering, kitchen displays, delivery, SMS/OTP, hosted media uploads and Excel import to later milestones. Phase A does not change billing or add paid infrastructure.

## Verification and handoff

Local verification uses Auth and Firestore emulators under `demo-tastetrack` and the Next.js application on `127.0.0.1:3012`. Commands are in [the project README](../README.md). Test additions are `tests/unit/staff-login-status.test.mjs`, `tests/workspace-management.test.mjs` and `tests/browser/workspace-management.spec.mjs`. No cloud data, Firebase deployment, hosting deployment, billing change, or Git write was part of this checkpoint.

The final rerun on the Phase A working tree passed all automated checks.

| Check | Final result |
| --- | --- |
| Node unit tests | 10 passed |
| Node integration with Firebase Auth and Firestore emulators | 54 passed |
| Playwright with localhost Next.js and Chrome | 29 passed |
| ESLint | Passed |
| TypeScript in strict mode | Passed |
| Optimized production build with emulator configuration | Passed |
| `git diff --check` | Passed |

The earlier Playwright failure used older copy that said a verification email was sent. The updated assertion checks Firebase accepted the request. The test still checks that the emulator issued a second code, applies that code, verifies the Auth account, and completes onboarding.

The integration tests verify unauthorized role and tenant denials, branch-restricted manager access, existing-account recovery, duplicate and concurrent invitation handling, seat and branch caps, preservation of other cafe memberships on revocation, and receipt snapshots. The full suites also cover POS checkout, inventory and recipes, expenses, subscriptions, customer management and reconciliation, imports, analytics and backup recovery.

**Local Phase A is verified. The staging environment is not ready.** Confirm isolation, hosted credentials, rules and indexes, real mailbox delivery, and the rollback rehearsal before independent staging QA. The base commit is `7a8f627`. Changes are preserved in the local working tree with an empty Git index.

Legacy linked accounts can retain their current role and branch behavior. Managing a linked legacy Cafe Admin through staff permissions applies staff-managed branch scope. A conflicting or duplicated legacy link requires reconciliation from the source records. The staff-directory login indicator reflects the Firestore access state. Firebase-wide administrative disablement is enforced by Auth and token checks. A linked address is retained with its membership and should be reconciled by an authorized operator if it changes outside TasteTrack. A failed or timed-out email attempt can be retried after the interval. A partially prepared Auth identity has no cafe access until verified acceptance.

Main implementation files are `src/services/server/staffAccess.ts`, `staffAccessEmail.ts`, `staffRecords.ts` and `workspaceRecords.ts`. API routes are under `src/app/api/{staff,staff-access,branches,cafe-settings,workspace-usage}`. The corresponding dashboard pages, invitation page, shared forms, workspace and auth providers, plan displays, sales authorization, receipt display, Firestore rules and indexes wire the workflows into the existing application.


<details>
<summary>Changed file inventory (60 files)</summary>

- `.env.example`
- `.env.staging.example`
- `docs/CORE_DOMAIN_MODEL.md`
- `docs/DEPLOYMENT_READINESS.md`
- `docs/ROLE_PERMISSIONS.md`
- `docs/SPARK_COMPATIBILITY.md`
- `docs/STAGING_SETUP.md`
- `docs/SUBSCRIPTION_ARCHITECTURE.md`
- `docs/V1_PHASE_A.md`
- `firestore.indexes.json`
- `firestore.rules`
- `src/app/(auth)/login/page.tsx`
- `src/app/(dashboard)/branches/page.tsx`
- `src/app/(dashboard)/customers/page.tsx`
- `src/app/(dashboard)/expenses/page.tsx`
- `src/app/(dashboard)/settings/page.tsx`
- `src/app/(dashboard)/staff/page.tsx`
- `src/app/(dashboard)/subscription/page.tsx`
- `src/app/api/branches/route.ts`
- `src/app/api/cafe-settings/route.ts`
- `src/app/api/staff-access/route.ts`
- `src/app/api/staff/route.ts`
- `src/app/api/workspace-usage/route.ts`
- `src/app/staff-access/page.tsx`
- `src/components/analytics/BusinessPerformance.tsx`
- `src/components/auth/AccountState.tsx`
- `src/components/auth/EmailVerification.tsx`
- `src/components/layout/ProtectedDashboardLayout.tsx`
- `src/components/layout/Topbar.tsx`
- `src/components/layout/WorkspaceFeatureGate.tsx`
- `src/components/operations/SaleDetail.tsx`
- `src/components/operations/StaffAccessEditor.tsx`
- `src/components/operations/StaffEditor.tsx`
- `src/components/operations/WorkspaceContactFields.tsx`
- `src/config/roles.ts`
- `src/hooks/useAnalyticsFilters.ts`
- `src/providers/AuthProvider.tsx`
- `src/providers/CafeWorkspaceProvider.tsx`
- `src/services/cafeService.ts`
- `src/services/coreMutations.ts`
- `src/services/server/customerRemediation.ts`
- `src/services/server/expenseWrites.ts`
- `src/services/server/inventoryWrites.ts`
- `src/services/server/salesAccess.ts`
- `src/services/server/salesHttp.ts`
- `src/services/server/salesService.ts`
- `src/services/server/staffAccess.ts`
- `src/services/server/staffAccessEmail.ts`
- `src/services/server/staffRecords.ts`
- `src/services/server/workspaceRecords.ts`
- `src/services/staffService.ts`
- `src/services/userService.ts`
- `src/types/coreDomain.ts`
- `src/types/index.ts`
- `src/types/sales.ts`
- `src/utils/staffLoginStatus.ts`
- `tests/browser/production-readiness.spec.mjs`
- `tests/browser/workspace-management.spec.mjs`
- `tests/unit/staff-login-status.test.mjs`
- `tests/workspace-management.test.mjs`

</details>
