# Auth setup

## Firebase project

1. Open the Firebase project used by the App Router checkout. Enable Email/Password in Authentication and create a Cloud Firestore database.
2. For cloud use, set the environment and its verified Firebase web settings using `.env.example` for production or `.env.staging.example` for the staging candidate. Keep `NEXT_PUBLIC_FIREBASE_EMULATORS=false` and unset both emulator hosts. [Staging approvals](STAGING_SETUP.md)
3. After explicit cloud deployment approval, follow the [index readiness and rules sequence](DEPLOYMENT_READINESS.md). Wait for all required indexes before testing operational filters.
4. Create or register the initial administrator account and ensure the matching `users/{uid}` profile exists. In the Firebase Console, create `platformUsers/{uid}` with the corresponding `uid`, `role: "super_admin"`, and `status: "active"`.
5. For cafe admins and staff, create the user profile and `cafeMemberships/{cafeId}__{uid}` with `userId`, `cafeId`, `role`, `status`, and `branchIds`. Assign actual branch document IDs to cafe staff and use an active cafe. For a customer, provision a matching `cafeCustomerRelationships` document containing `userId`, `cafeId`, `customerId`, and `status: "active"`.
6. To test pending or blocked access, use a profile with no membership, an invited membership, a suspended membership, and a disabled profile. A missing profile can be completed from the account recovery screen.

A basic profile has `uid`, `displayName`, `email`, `status: "active"`, and timestamps. Phone and avatar fields are optional. Identity, membership, and platform authorization are separate records.

## Local emulator

Run these commands in separate terminals from the App Router checkout. Firebase CLI and Java must be available.

```sh
firebase emulators:start --only auth,firestore --project demo-tastetrack
```

```sh
NEXT_PUBLIC_TASTETRACK_ENV=emulator TASTETRACK_ENV=emulator NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run dev
```

The emulated Firebase Auth and Firestore endpoints are `127.0.0.1:9099` and `127.0.0.1:8080`. Use disposable accounts. To inspect or provision role documents visually, set `emulators.ui.enabled` to true in a temporary local Firebase config or use the emulator data tools. Use the project ID `demo-tastetrack` throughout emulator testing.
