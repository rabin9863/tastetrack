# Repository Evidence Inventory

The baseline is the working tree reviewed on 24 November 2026. The Git HEAD was `ca4e21b` (`feat: implement live analytics dashboards`). The working tree included additional historical-import implementation, rules, documentation and tests. Earlier milestone statements in the README, system architecture and core domain documents were checked against the current code, rules and test suites. Application fixtures and public catalog copy do not establish feature implementation.

## Source files by capability

| Area | Relevant files |
| --- | --- |
| Framework and tooling | [package.json](../../../package.json), [Next.js configuration](../../../next.config.ts), [TypeScript configuration](../../../tsconfig.json), [Tailwind PostCSS configuration](../../../postcss.config.mjs), [ESLint configuration](../../../eslint.config.mjs), [root layout](../../../src/app/layout.tsx), [global CSS](../../../src/app/globals.css) |
| Firebase and rules | [client initialization](../../../src/lib/firebase/config.ts), [server initialization](../../../src/services/server/firebaseAdmin.ts), [Firebase emulator configuration](../../../firebase.json), [environment template](../../../.env.example), [Firestore rules](../../../firestore.rules), [Firestore indexes](../../../firestore.indexes.json) |
| Authentication and workspace | [auth provider](../../../src/providers/AuthProvider.tsx), [workspace provider](../../../src/providers/CafeWorkspaceProvider.tsx), [protected route](../../../src/components/auth/ProtectedRoute.tsx), [auth service](../../../src/services/authService.ts), [identity resolution](../../../src/services/userService.ts), [cafe service](../../../src/services/cafeService.ts), [identity and tenant types](../../../src/types/index.ts) |
| Roles, subscriptions and platform | [role IDs](../../../src/constants/roles.ts), [role permissions](../../../src/config/roles.ts), [route permissions](../../../src/config/routeAccess.ts), [feature gates](../../../src/config/featureAccess.ts), [plan catalog](../../../src/config/plans.ts), [platform service](../../../src/services/platformService.ts), [platform controls](../../../src/components/platform/ManagementActions.tsx) |
| Operational records | [core domain types](../../../src/types/coreDomain.ts), [scoped queries](../../../src/services/coreFirestore.ts), [category](../../../src/services/categoryService.ts), [menu](../../../src/services/menuService.ts), [customer](../../../src/services/customerService.ts), [staff](../../../src/services/staffService.ts), [expense](../../../src/services/expenseService.ts), [inventory](../../../src/services/inventoryService.ts), [phone normalization](../../../src/utils/phone.ts), [expense mutations](../../../src/services/server/expenseWrites.ts), [inventory mutations](../../../src/services/server/inventoryWrites.ts) |
| POS, tables and takeaway | [POS workspace](../../../src/components/operations/PosWorkspace.tsx), [POS catalog](../../../src/components/operations/PosCatalog.tsx), [POS customer lookup](../../../src/components/operations/PosCustomer.tsx), [table floor](../../../src/components/operations/TableFloor.tsx), [order workspace](../../../src/components/operations/OpenOrderWorkspace.tsx), [takeaway queue](../../../src/components/operations/TakeawayQueue.tsx), [client table operations](../../../src/services/tableOperations.ts), [server table operations](../../../src/services/server/tableService.ts), [open order writes](../../../src/services/server/openOrders.ts), [table types](../../../src/types/tableOperations.ts) |
| Checkout, billing and inventory deduction | [sales types](../../../src/types/sales.ts), [sales client](../../../src/services/sales.ts), [trusted HTTP wrapper](../../../src/services/server/salesHttp.ts), [server authorization](../../../src/services/server/salesAccess.ts), [checkout and cancellation](../../../src/services/server/salesService.ts), [snapshot and sequence helpers](../../../src/services/server/salesRecords.ts), [recipe stock deductions](../../../src/services/server/salesInventory.ts), [customer sale summaries](../../../src/services/server/customerSaleSummary.ts), [sale arithmetic](../../../src/utils/saleMath.ts), [bill and order detail](../../../src/components/operations/SaleDetail.tsx) |
| Analytics | [aggregate names and entitlements](../../../src/config/analytics.ts), [types](../../../src/types/analytics.ts), [server aggregate writers and summary](../../../src/services/server/analytics), [client queries](../../../src/services/analytics.ts), [dashboard report reads](../../../src/services/analyticsReports.ts), [filter hook](../../../src/hooks/useAnalyticsFilters.ts), [Nepal date utility](../../../src/utils/nepalDate.ts), [report components](../../../src/components/analytics) |
| Historical import | [route handler](../../../src/app/api/imports/route.ts), [import page](<../../../src/app/(dashboard)/data-import/page.tsx>), [review UI](<../../../src/app/(dashboard)/data-import/ImportReview.tsx>), [import field definitions](../../../src/types/imports.ts), [CSV parser](../../../src/services/server/imports/csv.ts), [job service](../../../src/services/server/imports/jobs.ts), [normalization](../../../src/services/server/imports/normalize.ts), [writes and source identity](../../../src/services/server/imports/write.ts) |

## Architecture and project documentation

| Theme | Repository material |
| --- | --- |
| Project scope | [README](../../../README.md), [project requirements](../../PROJECT_REQUIREMENTS.md), [system architecture](../../SYSTEM_ARCHITECTURE.md), [development guidelines](../../DEVELOPMENT_GUIDELINES.md) |
| Identity and platform design | [Auth architecture](../../AUTH_ARCHITECTURE.md), [Auth setup](../../AUTH_SETUP.md), [cafe onboarding](../../CAFE_ONBOARDING.md), [roles](../../ROLE_PERMISSIONS.md), [subscriptions](../../SUBSCRIPTION_ARCHITECTURE.md), [media](../../MEDIA_ARCHITECTURE.md) |
| Data model and operations | [Core domain](../../CORE_DOMAIN_MODEL.md), [Firebase architecture](../../FIREBASE_ARCHITECTURE.md), [Firestore architecture](../../FIRESTORE_ARCHITECTURE.md), [POS](../../POS_ARCHITECTURE.md), [orders](../../ORDER_ARCHITECTURE.md), [billing](../../BILLING_ARCHITECTURE.md), [tables](../../TABLE_OPERATIONS.md) |
| Business intelligence and migration | [Analytics](../../ANALYTICS_ARCHITECTURE.md), [historical import](../../IMPORT_ARCHITECTURE.md) |

The architecture documents link to technical material on Firestore transactions and indexes. These links originate in the repository. See the order and analytics documents above. Academic literature, survey results and a final defense calendar were not present in the audited repository material.

## Implemented routes and page boundaries

| Area | Route and verified status |
| --- | --- |
| Public and demonstration | `/`, `/features`, `/pricing` and `/demo` with role-specific demo paths for the five roles. Public features and demonstration pages can include samples or planned capabilities. |
| Auth and account state | `/login`, `/register`, `/pending-access`, `/unauthorized`, `/onboarding` and staff `/profile`. |
| Floor and sales | `/tables`, `/tables/[tableId]`, `/pos`, `/takeaway`, `/takeaway/[orderId]` including the `new` route value, `/orders`, `/orders/[orderId]`, `/bills` and `/bills/[billId]` including print. |
| Core operations | `/menu`, `/customers`, `/staff`, `/expenses`, `/inventory`, `/branches` (list), and `/subscription` (view). Cafe `/settings` is planned. |
| Live BI | `/dashboard`, `/business-insights`, and `/analytics/{sales,customers,products,profit,inventory,staff}`, subject to role and plan. |
| Planned BI and reporting | `/analytics/{reviews,ambience,forecasting}` and `/reports` expose planned states. |
| Historical CSV | `/data-import` includes upload, mapping, review and Import history on the same route. |
| Platform | `/super-admin`, `/super-admin/cafes`, `/super-admin/cafes/[cafeId]` and `/super-admin/subscriptions` are live. The plans page displays the catalog. Users and Imports use sample rows. Settings is planned. |
| Customer portal | `/customer` and `/customer/profile` are protected. `/customer/{orders,bills,spending,rewards}` have placeholder states. |
| Trusted HTTP endpoints | `/api/sales`, `/api/sales/open`, `/api/sales/cancel`, `/api/tables`, `/api/expenses`, `/api/inventory`, `/api/analytics/summary` and `/api/imports`. |

[App Router route tree](../../../src/app) · [Route access map](../../../src/config/routeAccess.ts)

## Firestore collections and paths

| Verified path | Scope or purpose |
| --- | --- |
| `users/{uid}`, `platformUsers/{uid}` | Account profile and separate platform role/status. |
| `cafeMemberships/{cafeId}__{uid}` | Cafe and user link, role, status and branch assignments. |
| `cafeCustomerRelationships/{id}` | Relationship-based customer workspace access keyed by user and cafe fields. |
| `cafes/{cafeId}`, `branches/{branchId}`, `subscriptions/{cafeId}` | Tenant, selected branch and service entitlement metadata. |
| `categories/{id}`, `menuItems/{id}`, `menuItemIngredients/{menuItemId}` | Scoped catalog, category reference and optional trusted recipe per menu item. |
| `customers/{id}`, `staffProfiles/{id}` | Cafe contacts and maintained order summaries, and employee records with optional existing membership link. |
| `tables/{id}`, `orders/{id}`, `bills/{id}` | Branch floor and active link, order lifecycle and immutable paid receipt. |
| `salesCounters/{cafeId}/branches/{branchId}/days/{YYYYMMDD}` | Private order and bill numbering by Nepal date and branch. |
| `expenses/{id}` | Dated branch or cafe-wide expenses. |
| `inventoryItems/{id}`, `cafes/{cafeId}/branchInventory/{branchId}/items/{itemId}`, `inventoryTransactions/{id}` | Item definitions, branch balance and immutable movements. |
| `analyticsDaily`, `analyticsMonthly`, `analyticsHourly` | Paid sales measures by scoped business period. |
| `analyticsProducts`, `analyticsCustomers`, `analyticsStaff`, `analyticsInventory` | Branch entity aggregates. |
| `analyticsProfit` | Daily/monthly sales, food cost, expense and estimated operating values. A cafe-wide expense may use a null branch. |
| `analyticsEvents` | Private identifiers for checkout, expense and import mutations. |
| `importJobs/{jobId}` | Scope, actor, file metadata, mappings, preview, status and cursor. |
| `importJobs/{jobId}/importRaw/{part}` | Private parsed CSV segments. |
| `importJobs/{jobId}/reviews/{revision}/importRecords/{part}`, `importReports/{part}`, `failures/{cursor}` | Private subcollections of a review revision for normalized records, validation issues and processing failures. |

[Collection constants](../../../src/constants/firestore.ts) · [Analytics configuration](../../../src/config/analytics.ts) · [Job storage](../../../src/services/server/imports/jobs.ts) · [Entity relationships](../DIAGRAMS.md#7-high-level-firestore-data-relationships)

## Test files

[Table operations](../../../tests/table-operations.test.mjs), [aggregate writes](../../../tests/analytics-aggregation.test.mjs), [historical import](../../../tests/imports.test.mjs), [Playwright analytics](../../../tests/browser/analytics.spec.mjs) and [Playwright import](../../../tests/browser/imports.spec.mjs) register the test cases. [Import fixture helper](../../../tests/helpers/import-fixture.mjs) provides shared setup. See the [verification record](VALIDATION.md) for counts and exercised behavior.
