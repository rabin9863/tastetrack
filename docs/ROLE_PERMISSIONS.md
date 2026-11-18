# Role permissions

| Role | Operational capabilities |
| --- | --- |
<<<<<<< Updated upstream
| Cafe owner | Manage categories, menu items, customers, staff records, expenses, and inventory for their cafe. |
| Cafe admin | Manage the same operational records within the assigned cafe. |
| Cafe staff | Read cafe categories, menu items, and customers. Create customer records for front-of-house work. |
=======
| Cafe owner | Manage categories, menu items, customers, staff records, expenses, and inventory for their cafe. Record sales, view cafe order and bill history, and cancel eligible unpaid orders. |
| Cafe admin | Manage the same operational records and sales within the assigned cafe. View subscription details. |
| Cafe staff | Read cafe categories, menu items, and customers. Create customer records, record sales, and view orders and bills for assigned branches. Use Profile to review the signed-in account and sign out. |
>>>>>>> Stashed changes
| Customer | Access the personal customer area through their relationship. Internal cafe operations are outside this role. |
| Super Admin | Access platform and subscription management. Internal operational records are outside this role, even when a cafe membership also exists. |

The app uses `src/config/roles.ts` and route guards for navigation and actions. Existing subscription feature gates still control the corresponding UI, including the inventory module. Firestore rules enforce tenant membership, role, cafe status, document boundaries, and write invariants independently of the UI. The current rules grant the cafe owner manager permissions in their own pending cafe and block members once the cafe is suspended or rejected.

An employment record can link to a pre-existing membership. Creating, deactivating, or editing a staff profile has no effect on login authorization. The Firebase Console remains the provisioning path for employee memberships. Customers with an operational record can still be walk-ins with no Auth account.
<<<<<<< Updated upstream
=======

The server checks POS, orders, and billing entitlements and an active plan or trial before checkout. Staff checkout can consume recipe stock in their assigned active branch through the same transaction. Manual inventory remains a manager permission. The authenticated creator is always recorded and a linked active staff profile supplies attribution when one exists.
>>>>>>> Stashed changes
