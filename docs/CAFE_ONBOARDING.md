# Cafe onboarding

An authenticated account with an active profile and no assigned role can open `/onboarding` from Pending Access. Email/password registration creates the basic profile and opens setup automatically. A Firebase Auth account whose profile write failed can finish its profile after signing back in.

1. Confirm the account identity.
2. Enter the cafe name and any useful contact or location information.
3. Optionally select the business type and name the primary branch. The default is Main Branch.
4. Select Starter, Growth, Pro, or Enterprise.
5. Review the cafe, owner, branch, and plan, then select Create cafe.

## Records and access

For self-service setup, the Firebase UID is the cafe ID and the ID of its primary branch and initial subscription. A Firestore transaction creates the four linked documents together.

| Document | Initial fields |
| --- | --- |
| `cafes/{cafeId}` | Name, owner UID, pending status, optional contact and Nepal location fields, timestamps |
| `branches/{cafeId}` | Cafe ID, branch name, optional contact and address, active status, primary flag, timestamps |
| `cafeMemberships/{cafeId}__{uid}` | User ID, cafe ID, active cafe owner role, primary branch assignment, timestamps |
| `subscriptions/{cafeId}` | Cafe ID, selected plan, catalog price, trial status, server start date, timestamps |

The deterministic IDs make retries and concurrent submissions safe. Rules require that the pending cafe, primary branch, owner membership, and trial are created together for the caller's own UID. A standalone membership write or a write into an existing cafe fails. The self-service limit is one cafe per account. Platform-managed provisioning for other memberships is a Firebase Console operation during this milestone.

The owner can open their pending workspace and subscription immediately. A Super Admin can activate or suspend the cafe. Admin and staff workspace access requires an active cafe and membership. Staff branch access is restricted to explicitly assigned branch IDs. An expired or suspended subscription locks eligible plan features while the owner retains access to their subscription information when the cafe is accessible.

PAN, images, phone, email, and address are optional cafe fields. The initial form collects basic business details and no tax documentation or payment information.

## Verification

Run the Auth and Firestore emulators using the steps in [AUTH_SETUP.md](AUTH_SETUP.md). Register a disposable account, create a cafe with only its name and a plan, and check the dashboard and subscription. Verify that a repeat submission leaves the original four records in place. Verify that an unaffiliated user cannot create a membership in an existing cafe or read its records.
