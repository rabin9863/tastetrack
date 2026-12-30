# Role permissions

| Role | Operational capabilities |
| --- | --- |
| Cafe owner | Manage cafe settings, branches, employee records, and staff login access. Manage cafe catalog, customers, inventory, expenses, and sales across cafe branches. |
| Cafe admin | Manage catalog, customers, staff records, and permitted operational records. Staff-managed admins access assigned branches. Legacy cafe-wide admins retain their existing scope until the owner manages their linked permissions. View subscription and cafe details. |
| Cafe staff | Read cafe categories, menu items, and customers. Create customer records, open and edit unpaid table and takeaway orders, record sales, and view tables, orders, and bills for assigned branches. Use Profile to review the signed-in account and sign out. |
| Customer | Access the personal customer area through their relationship. Internal cafe operations are outside this role. |
| Super Admin | Access platform and subscription management. Internal operational records are outside this role, even when a cafe membership also exists. |

The app uses `src/config/roles.ts` and route guards for navigation and actions. Existing subscription feature gates still control the corresponding UI, including the inventory module. Firestore rules enforce tenant membership, role, cafe status, document boundaries, and write invariants independently of the UI. The current rules grant the cafe owner manager permissions in their own pending cafe and block members once the cafe is suspended or rejected.

The cafe owner can activate or revoke staff login access, resend setup, request password recovery, and assign the Cafe Staff or Cafe Admin role. The invited employee accepts with a verified Firebase identity for the corresponding email. Membership and employment are separate states. Deactivating employment revokes any active or pending cafe access, while reactivating employment allows the owner to start login setup again. The membership change takes effect for current sessions in Firestore and authenticated APIs. Other cafe and customer access under the same Firebase identity is preserved.

The owner can assign up to four active branches to an employee. Cafe Staff and staff-managed Cafe Admin accounts use the assigned branches for branch operations and branch analytics. Cafe-level catalog, customers, staff directory reads, and business metadata follow the cafe role. Historical import, customer history reconciliation, and consolidated branch reporting require cafe-wide scope because these workflows can span branch records. Cafe admins can edit ordinary employment records within their scope. Only the owner can change assignments or employment status for a record with linked or pending login access. [Phase A implementation](V1_PHASE_A.md)

The server checks POS, orders, and billing entitlements and an active plan or trial before checkout. Staff checkout can consume recipe stock in their assigned active branch through the same transaction. Manual inventory remains a manager permission. The authenticated creator is always recorded and a linked active staff profile supplies attribution when one exists.

Table creation, editing, availability changes, and unpaid cancellation require owner or admin permissions. Staff can add or remove items and change customer or notes while the assigned-branch order is open. Paid orders use the existing billing restrictions.

Analytics reads require an active subscription or trial and the role and feature permissions for each aggregate. Owners and admins can read eligible aggregates for their cafe. Profit and expense rollups follow the owner-only profit permission. Staff, customers, and platform admins cannot read tenant rollups. The authenticated server performs all aggregate writes. [Analytics architecture](ANALYTICS_ARCHITECTURE.md)

## Historical Data Import

Cafe owners and cafe-wide admins with `imports:manage` and the active Historical Data Import plan feature can upload, validate, confirm, resume, and view import history for their own cafe. Growth, Pro, and Enterprise include the feature. Server checks apply to every action, including history and progress reads. Staff, customers, and platform super admins have no cafe import access. [Historical import](IMPORT_ARCHITECTURE.md).

## Customer identities, recipes and advanced analytics

Active cafe staff can find or create cafe customers through the authenticated API. A duplicate create returns the existing profile. Cafe owners and admins can also edit phones and status. Cafe-wide managers can inspect duplicate groups, merge customer histories, and backfill the phone index. Browser clients cannot write customer identities, indexes, recipes, or aggregate documents directly.

Owners and admins can configure menu recipes and review the estimated cost in their own cafe. Existing Profit Analytics remains owner-only. Starter has customer operations and basic customer metrics. Growth adds Customer Analytics. Pro and Enterprise add RFM and Menu Engineering under their corresponding analytics permissions and active entitlements. Advanced reports and product history rebuilds are scoped to the requested cafe and branch. Staff receive no advanced customer or menu analytics access.
