# Project requirements

TasteTrack is a Nepal-focused cafe business intelligence platform. The App Router application uses TypeScript, Tailwind, Firebase Authentication and Cloud Firestore. Plans and sample amounts are denominated in NPR.

## Current milestone

- Email/password registration and sign-in, status-aware authorization, and independent platform, cafe, and customer roles.
- Cafe owner onboarding with a pending cafe, a primary branch, an owner membership, and a trial subscription created in one transaction.
- Optional images, contacts, PAN, and address during setup. Nepal location fields support province, district, and municipality.
- Starter, Growth, Pro, and Enterprise plans with typed limits and feature access. Workspace layouts expose cafe and branch context.
- Super Admin cafe and subscription directories with bounded pagination, cafe detail, and permission-protected activation, suspension, and plan changes.
- Cafe owner subscription status, catalog price, trial or renewal date, seat and branch usage, and feature access.
- Distinct owner, cafe admin, cafe staff, platform admin, and customer panels. Operational routes use empty states before data is available. Analytics and demo examples use the mock data directory.

- Firestore-backed category and menu management, tenant-scoped customer and staff records, expense recording, and branch inventory. Manual stock movements update the balance and append to the ledger atomically.
- Operational panels use bounded cursor pagination, limited page search, and exact normalized Nepal mobile lookup. Menu and staff image URLs are optional. Access and tenant isolation are enforced in Firestore rules.
<<<<<<< Updated upstream

See the [core domain model](CORE_DOMAIN_MODEL.md), [operational queries](FIRESTORE_ARCHITECTURE.md), and [role permissions](ROLE_PERMISSIONS.md).

## Later milestones

Payments and recurring billing, Nepal SMS/OTP, Cloudinary uploads, operational POS and order processing, automated customer summaries and inventory deductions, recipe relationships, import pipelines, analytics summaries, NLP, forecasting, and durable usage tracking remain planned.
=======
- POS, optional customer lookup and creation, cart and discount controls, and manual payment recording. Checkout writes the order, bill, customer summary, and configured recipe stock movements atomically.
- Branch-filtered order and bill history, immutable sale snapshots, receipt printing, and cancellation of eligible unpaid orders. Daily cafe operations appear above management and analytics in workspace navigation.

See the [core domain model](CORE_DOMAIN_MODEL.md), [POS architecture](POS_ARCHITECTURE.md), [Order architecture](ORDER_ARCHITECTURE.md), [Billing architecture](BILLING_ARCHITECTURE.md), [operational queries](FIRESTORE_ARCHITECTURE.md), and [role permissions](ROLE_PERMISSIONS.md).

## Later milestones

Online payment gateways, recurring billing, refunds, tax authority integration, cafe-facing recipe management, customer ordering, QR ordering, kitchen displays, delivery, Nepal SMS/OTP, Cloudinary uploads, import pipelines, analytics aggregation, ML, NLP, forecasting, and durable usage tracking remain planned.
>>>>>>> Stashed changes

## Non-functional requirements

Keep deployment configuration and secrets outside source control. Keep displays responsive and accessible, guard tenant reads in Firestore rules, use bounded scoped queries, and maintain usage and analytics summaries incrementally. See [Firestore architecture](FIREBASE_ARCHITECTURE.md), [Cafe onboarding](CAFE_ONBOARDING.md), [Subscriptions](SUBSCRIPTION_ARCHITECTURE.md), and [Media](MEDIA_ARCHITECTURE.md).
