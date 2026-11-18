# Firebase architecture

**Write once, aggregate once, read small forever.**

Firebase Authentication provides identity. Cloud Firestore is the app database for user profiles, platform roles, cafe memberships, customer relationships, cafes, branches, and subscriptions. The App Router checkout initializes the Firebase app, Auth, Firestore, and Storage. The older Pages Router checkout is a separate application with a separate Firebase project and Realtime Database.

## Access and data

- `users/{uid}` contains the basic profile and account status. `platformUsers/{uid}` contains platform authorization.
- Cafe roles use `cafeMemberships/{cafeId}__{uid}`. Customer access uses `cafeCustomerRelationships`. Tenant-owned documents carry `cafeId`.
- Auth checks the profile and platform role first, then reads memberships scoped by `userId`. Customer-relationship reads run only when no active cafe role applies. A permission or network failure leaves the protected area closed.
- Rules permit self profile reads and basic profile edits, preserve authorization fields, and constrain owner creation to the atomic onboarding transaction. Platform role, staff membership, and customer relationship provisioning require trusted Firebase Console access.
- An active platform role and active user profile are required for platform cafe and subscription writes. The app offers status and plan changes and no destructive delete.
- Existing cafe memberships with auto-generated IDs need a one-time Console migration to the documented deterministic ID before tenant data can be opened. Preserve the assigned role, status, user ID, cafe ID, and branch IDs.

## Query and cost inventory

| Feature | Reads |
| --- | --- |
| Account | Two UID document reads, then up to 25 memberships and, when needed, 25 customer relationships filtered by UID |
| Cafe workspace | One cafe, one subscription, and up to 25 branches by cafe ID, or up to 25 assigned branch document reads for staff |
| Owner usage and platform cafe detail | Scoped count queries for active branches and eligible staff seats |
| Platform directories | Newest first by `createdAt`, 15 records per page with one look-ahead record and a document cursor. The app joins only the related profiles, cafes, and subscriptions on that page |
| Platform overview | Status and plan counts using Firestore aggregation, plus the five newest cafe records |

The shipped queries use automatic single-field indexes and simple equality index merging. Keep indexes enabled on `userId`, `cafeId`, `status`, `role`, `planId`, and `createdAt` in the relevant collections. No composite index configuration is shipped. Check the index link returned by Firestore if the target project has custom index exemptions. Emulator verification does not cover cloud index configuration. [Firestore index documentation](https://firebase.google.com/docs/firestore/query-data/index-overview)

The app uses one-time, server-backed reads for authorization and workspace data. Keep operational lists paginated, store analytics summaries as compact documents, and maintain monthly usage incrementally. The management counts only cover prototype operational metadata. Replace these with incremental snapshots when the scanned index ranges become large.

## Setup

Enable Cloud Firestore and Email/Password sign-in in the intended Firebase project. Configure `.env.local` with that project's public app settings. Deploy the Firestore rules to the explicit project and provision the initial platform administrator using [AUTH_SETUP.md](AUTH_SETUP.md). The app's local emulator mode uses project `demo-tastetrack`.
