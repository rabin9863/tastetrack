# Authentication and authorization

Firebase Auth provides email/password identity. The App Router auth provider listens for sign-in and sign-out, resolves the signed-in UID against Firestore, and clears stale results when a new request or account supersedes them.

Access resolution reads the user's own profile and platform record. An active platform role opens the Super Admin workspace. Otherwise it resolves active cafe memberships scoped to that UID. It checks customer relationships when a cafe role is unavailable. A customer opens the customer area. Route guards apply role permissions and prevent protected rendering until the result is ready.

A missing profile leads to profile completion. No role or an invitation leads to Pending Access. Disabled accounts and suspended access receive separate screens. Permission and network errors give retry and sign-out options and leave protected routes closed.

An owner receives a membership only as part of the atomic, rules-validated creation of their own cafe. Other roles are provisioned through the Firebase Console by trusted operators. Tenant access and management writes are checked by `firestore.rules`. See [Auth setup](AUTH_SETUP.md) and [Cafe onboarding](CAFE_ONBOARDING.md).
