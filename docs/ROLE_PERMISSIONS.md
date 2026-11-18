# Role permissions

| Role | Operational capabilities |
| --- | --- |
| Cafe owner | Manage categories, menu items, customers, staff records, expenses, and inventory for their cafe. |
| Cafe admin | Manage the same operational records within the assigned cafe. |
| Cafe staff | Read cafe categories, menu items, and customers. Create customer records for front-of-house work. |
| Customer | Access the personal customer area through their relationship. Internal cafe operations are outside this role. |
| Super Admin | Access platform and subscription management. Internal operational records are outside this role, even when a cafe membership also exists. |

The app uses `src/config/roles.ts` and route guards for navigation and actions. Existing subscription feature gates still control the corresponding UI, including the inventory module. Firestore rules enforce tenant membership, role, cafe status, document boundaries, and write invariants independently of the UI. The current rules grant the cafe owner manager permissions in their own pending cafe and block members once the cafe is suspended or rejected.

An employment record can link to a pre-existing membership. Creating, deactivating, or editing a staff profile has no effect on login authorization. The Firebase Console remains the provisioning path for employee memberships. Customers with an operational record can still be walk-ins with no Auth account.
