# Project requirements

TasteTrack is a Nepal-focused cafe business intelligence platform. The App Router application uses TypeScript, Tailwind, Firebase Authentication and Cloud Firestore. Plans and sample amounts are denominated in NPR.

## Current milestone

- Email/password registration and sign-in, status-aware authorization, and independent platform, cafe, and customer roles.
- Cafe owner onboarding with a pending cafe, a primary branch, an owner membership, and a trial subscription created in one transaction.
- Optional images, contacts, PAN, and address during setup. Nepal location fields support province, district, and municipality.
- Starter, Growth, Pro, and Enterprise plans with typed limits and feature access. Workspace layouts expose cafe and branch context.
- Super Admin cafe and subscription directories with bounded pagination, cafe detail, and permission-protected activation, suspension, and plan changes.
- Cafe owner subscription status, catalog price, trial or renewal date, seat and branch usage, and feature access.
- Distinct owner, cafe admin, cafe staff, platform admin, and customer panels. Operational and analytics routes use empty states before data is available. Demo examples use the mock data directory.

- Firestore-backed category and menu management, tenant-scoped customer and staff records, expense recording, and branch inventory. Manual stock movements update the balance and append to the ledger atomically.
- Operational panels use bounded cursor pagination, limited page search, and exact normalized Nepal mobile lookup. Menu and staff image URLs are optional. Access and tenant isolation are enforced in Firestore rules.
- POS, optional customer lookup and creation, cart and discount controls, and manual payment recording. Checkout writes the order, bill, customer summary, and configured recipe stock movements atomically.
- Branch-scoped table management and floor, open dine-in and takeaway orders, and save-now/pay-later operations. Checkout releases the table and applies stock and customer updates atomically.
- Branch-filtered order and bill history, immutable sale snapshots, receipt printing, and cancellation of eligible unpaid orders. Daily cafe operations appear above management and analytics in workspace navigation.

- Server-side analytics aggregation for paid sales, expenses, and inventory movements. Live Overview, Sales, Customer, Product, Profit, Inventory, Staff, and Business Insights views consume scoped aggregates.

See the [analytics architecture](ANALYTICS_ARCHITECTURE.md), [core domain model](CORE_DOMAIN_MODEL.md), [table operations](TABLE_OPERATIONS.md), [POS architecture](POS_ARCHITECTURE.md), [Order architecture](ORDER_ARCHITECTURE.md), [Billing architecture](BILLING_ARCHITECTURE.md), [operational queries](FIRESTORE_ARCHITECTURE.md), and [role permissions](ROLE_PERMISSIONS.md).

## Historical migration

Cafe owners and cafe admins with Historical Data Import can upload, map, validate, preview, and confirm UTF-8 CSV history for sales, customer contacts, expenses, and inventory movements. Confirmed imports preserve historical source records and apply existing analytics with Nepal business dates. Job history shows the selected scope, counts, review issues, and resumable progress. Inventory history affects movement analytics and preserves current stock balances. See [Historical import](IMPORT_ARCHITECTURE.md).

## Customer identity and advanced analytics

- Reserve one normalized Nepal mobile per cafe, enforce it in customer creation and phone edits, and reuse it at POS, table orders, takeaways, and historical import.
- Let owners and admins inspect duplicates, choose a canonical profile, and backfill the phone index. Keep legacy aliases and immutable bills. Reconcile summaries from paid snapshots.
- Show customer detail, branch activity and recent favorite products. Score canonical, paying customers with branch-level RFM on Pro and Enterprise.
- Configure direct menu costs and recipes in the application. Report cost coverage and use captured prices and estimated costs to classify fully priced products in Menu Engineering on Pro and Enterprise.
- Show deterministic Business Insights based on recorded takeaways, product quadrants, At Risk customers, and coverage when the corresponding report is authorized.

See [Customer identity](CUSTOMER_IDENTITY.md), [RFM Analytics](RFM_ANALYTICS.md), and [Menu Engineering](MENU_ENGINEERING.md).

## Later milestones

Online payment gateways, recurring billing, refunds, tax authority integration, customer ordering, QR ordering, kitchen displays, delivery, Nepal SMS/OTP, Cloudinary uploads, Excel migration, review NLP, ambience analytics, forecasting, and durable usage tracking remain planned.

## Non-functional requirements

Keep deployment configuration and secrets outside source control. Keep displays responsive and accessible, guard tenant reads in Firestore rules, use bounded scoped queries, and maintain usage and analytics summaries incrementally. See [Firestore architecture](FIREBASE_ARCHITECTURE.md), [Cafe onboarding](CAFE_ONBOARDING.md), [Subscriptions](SUBSCRIPTION_ARCHITECTURE.md), and [Media](MEDIA_ARCHITECTURE.md).
