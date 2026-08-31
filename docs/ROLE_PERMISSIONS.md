# Role Permissions

| Role | Scope | Intended Permissions |
| --- | --- | --- |
| Super Admin | Platform | Manage cafes, subscription plans, subscriptions, data imports, users, and platform settings. |
| Cafe Owner | Cafe tenant | Access all cafe analytics, operations, branches, staff, reports, subscriptions, and cafe settings. |
| Cafe Admin | Cafe tenant | Access most analytics and operational modules, manage day-to-day cafe data, staff, inventory, and reports. |
| Cafe Staff | Assigned cafe or branch | Access front-of-house workflows such as POS, orders, bills, customers, and menu views. |
| Customer | Own account | Access personal dashboard, orders, bills, spending, rewards, and profile. |

Production permission checks are not implemented in the foundation milestone. Future work should enforce these permissions in Firebase security rules and server-side application boundaries.
