# Firestore operational architecture

## Operational reads

Every top-level operational list filters by exact `cafeId`. The app uses one-time server reads with 20 displayed rows and one look-ahead document. Previous and next controls use document snapshots with `startAfter`. Scoped point lookups use the cafe ID and document ID with a limit of one. Rules enforce a maximum query limit of 21 for the operational collections. The stock balance query scopes to a café and branch through its parent path.

| List | Filters and order |
| --- | --- |
| Categories | Cafe ID, sort order ascending |
| Menu items | Cafe ID, optional category and item status, most recently created first |
| Customers | Cafe ID and optional status, most recently created first. Exact mobile lookup uses the normalized number, cafe ID, and optional status |
| Staff profiles | Cafe ID and optional branch assignment using `array-contains`, most recently created first |
| Expenses | Cafe ID and optional branch, category, and date boundaries, most recent expense date first. Dates and inclusive through-date ranges use Nepal time |
| Inventory definitions | Cafe ID and optional status, most recently created first |
| Branch balances | Cafe and branch path, matching document IDs from the loaded item page |
| Inventory movements | Cafe ID, branch ID, and inventory item ID, most recent movement first |
| Tables | Cafe ID and branch ID, configured sort order ascending |
| Open orders by type | Cafe ID, branch ID, order type, open status, most recent creation first |
| Orders | Cafe ID, branch ID, optional status, payment and date, most recent creation first |
| Bills | Cafe ID, branch ID, optional payment and date, most recent issue first |

The menu joins category names by the unique category IDs on the loaded page. Staff joins membership roles only for linked UIDs on the loaded page. These reads are cafe-scoped with bounded results. Name and SKU searches filter the page already loaded in memory. Phone lookup is a server-side exact match. Full-text search and cross-page name search would need a dedicated index or search service.

## Deploying the rules and indexes

Confirm the target project in your Firebase CLI settings. Run `firebase deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID` and wait for the composite indexes to finish building. Use [AUTH_SETUP.md](AUTH_SETUP.md) to provision active profiles and memberships for the roles you are verifying.

The repository ships collection-scoped composite indexes for the ordered queries in the table, including the supported combinations of optional menu and expense filters. ID lookup, secondary joins, and exact phone lookup use automatic single-field indexes and equality index merging. The emulator verifies rules and query behavior. It does not verify that production composite indexes have been deployed. [Firestore index types](https://firebase.google.com/docs/firestore/query-data/index-overview)

## Rules and maintenance

Operational reads and writes are scoped to active cafe memberships. Staff can read menu and customer records and create customers through the authenticated server. Owner and admin manage operational records in their cafe. Customer and Super Admin accounts have separate scopes. The rules preserve tenant IDs, record creation timestamps, and protected summary fields. Staff and customer records hold operational metadata without granting authorization. Expenses record the authenticated actor, and stock balances can change only with a matching ledger movement.

Use the existing Auth and Firestore emulators against `demo-tastetrack` to try the forms or inspect sample record shapes in [CORE_DOMAIN_MODEL.md](CORE_DOMAIN_MODEL.md). Demo pages use the existing separate mock data. Production collections are populated through authenticated operations.

Checkout updates customer summaries and branch stock after a validated payment record. Historical imports apply the source-event pattern with dated records and private deduplication markers. Business analytics queries the maintained summaries.

## Table and takeaway consistency

Table reads use cafe and branch filters with the standard cursor limit. The floor reads the active order summary directly from each occupied table. Opening a table reads its linked order by ID. The takeaway queue queries open orders by cafe, branch, and type. The floor and the typed open queue each add one composite index.

Sales and table writes use the existing Node.js Admin SDK identity. Browser rules grant scoped table and sales reads. The service checks role, active branch, subscription, and order revision before mutation. All occupancy writes are paired with the corresponding open-order change in one transaction. Deploy the updated rules and indexes together. See [Table operations](TABLE_OPERATIONS.md).

## Analytics collections and write paths

Paid checkout writes branch daily, monthly, hourly, and applicable entity aggregates in its existing transaction. Expense and manual inventory mutations now pass through authenticated Next.js routes so their source records and aggregates commit together. These routes preserve the existing operational role checks. The rules continue to allow scoped reads and reserve these writes for the server.

The analytics indexes all start with cafe and branch. Daily, monthly, and hourly sort by their period keys. Products sort by units sold, customers by spend, staff by order count, and inventory by latest movement. Profit includes period type before the period key. See [Analytics architecture](ANALYTICS_ARCHITECTURE.md).

## Historical import storage

`importJobs` holds cafe-scoped history, counts, mapping, preview, actor metadata, and progress. Private subcollections hold parsed upload segments and immutable review revisions. The client uses the authorized Node.js API for all job access. The composite history index orders jobs by cafe and creation date. Imports share the transactional cafe phone index with operational customer creation and lookup. Read [Historical import](IMPORT_ARCHITECTURE.md) for transaction boundaries and retention.

## Customer identity and product-day data

- `customerPhoneIndex/{hash}` is a server-only index keyed by cafe and normalized phone. `customerIdentityState/{cafeId}` tracks whether normal exact indexed queries cover the cafe’s legacy stored phone formats. Customer writes are server-only. Existing client reads still require cafe membership.
- `customers/{id}` holds the mirrored normalized phone fields and the cafe-wide activity summary. Merged profiles retain audit fields and point to a canonical ID. Old orders and bills retain their recorded snapshot IDs.
- `analyticsProductDays` is server-only. The cafe, branch, and business date index supports date ranges. Checkout and import write it in the paid sale transaction.
- Customer phone lookup uses cafe, status, and phone fields along with the deterministic index. Backfill and merge use cafe-scoped profiles. Bill and customer aggregate indexes support targeted alias reconciliation. Bill history for customer detail is indexed by cafe, branch, customer, and issue time. Product history rebuilds use branch and issue time.

See [Customer identity](CUSTOMER_IDENTITY.md) and [Menu Engineering](MENU_ENGINEERING.md).
