# Role Permissions

| Role | Scope | Intended Permissions |
| --- | --- | --- |
| Super Admin | Platform | Manage cafes, subscription plans, subscriptions, data imports, users, and platform settings. |
| Cafe Owner | Cafe tenant | Access all cafe analytics, operations, branches, staff, reports, subscriptions, and cafe settings. |
| Cafe Admin | Cafe tenant | Access most analytics and operational modules, manage day-to-day cafe data, staff, inventory, and reports. |
| Cafe Staff | Assigned cafe or branch | Access front-of-house workflows such as POS, orders, bills, customers, and menu views. |
| Customer | Own account | Access personal dashboard, orders, bills, spending, rewards, and profile. |

Route-level permission checks are implemented in `src/config/roles.ts`, `src/config/routeAccess.ts`, and the protected dashboard layouts. Firebase rules are currently conservative and focus on identity, membership, relationship, and platform-role documents. Future backend workflows should add server-side validation around operational writes.
