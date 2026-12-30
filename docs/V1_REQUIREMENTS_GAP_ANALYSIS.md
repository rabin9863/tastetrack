# TasteTrack v1.0 requirements and remaining work

This inventory reconciles the [current project requirements](PROJECT_REQUIREMENTS.md), [README](../README.md), [historical implementation roadmap](midterm-defense/IMPLEMENTATION_STATUS.md), [Phase A](V1_PHASE_A.md), and current source and regression evidence. The roadmap predates the live platform user directory, recipe editor, RFM and Menu Engineering. Those items are accounted for as implemented in the current tree. The [Phase A.1 release checkpoint](V1_PHASE_A1_RELEASE_CHECKPOINT.md) records the cloud checks and release gates.

Priorities are release blockers (**P0**), gaps in the documented current milestone or operator readiness work (**P1**), and deferred milestones (**P2**). Complexity is **S** for a bounded change or operational check, **M** for a feature spanning application and tests, and **L** for cross-cutting data, identity or provider changes. These are relative estimates. The owner can decide which historical roadmap items to bring into Phase B.

## Fully implemented and locally verified

| Requirement | Evidence |
| --- | --- |
| Auth and role foundation | Email/password registration and login, verification, recovery, protected workspace routes, active profile and membership checks, distinct platform/cafe/customer roles. Browser and emulator regression cover direct denials and session revocation. |
| Cafe onboarding and platform management | Four-document atomic onboarding, primary branch, owner membership and trial. Live platform overview and cafe, user and subscription directories, status controls and plan changes. Plans read the configured catalog. |
| Staff, branches and cafe settings | Employee records and owner-managed invitation lifecycle, verified identity acceptance, cafe-only revocation, role and branch assignment, minimum branch constraints on grants, protected primary branch and safe branch closure. Settings include business contact, address, type and receipt PAN. Receipts preserve a contact snapshot. |
| Subscription entitlements | Starter, Growth, Pro and Enterprise prices and plan permissions, trial and active statuses, transactional staff, seat and branch allowances, usage summaries and history windows. Existing data survives a downgrade. |
| Catalog, inventory and expenses | Menu and categories, direct costs, recipes, branch stock and movement history, deductions at checkout, dated scoped expenses and transactional rollups. |
| Customers and operational sales | Canonical Nepal phone lookup, walk-ins, customer directory, duplicate review and safe merge, checkout and table/takeaway workflows, paid bills, receipt printing and eligible unpaid cancellation. |
| Historical migration | UTF-8 CSV for sales, contacts, expenses and stock movements, including the four-column sales format and missing classifications. Reviewed mappings, preview, validation and resumable idempotent progress. Imported stock history preserves current balances. |
| Analytics | Dashboard and Business Performance, sales, customers, products, profit, inventory, staff, business insights, branch RFM and Menu Engineering. Financial reconciliation, cost coverage and plan-specific scope tested. |
| Local recovery and quality | Encrypted Spark logical Firestore backup and restore tested in disposable emulators. Responsive and keyboard workflows tested in Chrome. Unit, integration, Playwright, lint, strict TypeScript and optimized production build passed. |

## Implemented and awaiting staging or release verification

| Remaining requirement | Priority | Dependencies | Acceptance criteria | Complexity |
| --- | --- | --- | --- | --- |
| Clear the dependency release gate | P0 | Approved maintenance change, pinned upstream versions and a clean install | Remove the critical runtime findings, review the remaining high findings, record both audit results and repeat all local suites against the patched lock. | M |
| Confirm an isolated Spark staging target | P0 | Owner approval of the existing staging project and its current usage | Confirm stage resources are isolated from any prior users, retain the existing free database, and test exclusively with synthetic stage cafes and identities. | S |
| Run the protected Node artifact with keyless Firebase Admin | P0 | An existing cost-neutral host, approved HTTPS origin, stage-only IAM | Exact stage browser/runtime guards pass. The hosted API uses the stage principal and rejects emulator and production tokens. Verify the stage-only setup on an authenticated request. | M |
| Apply and verify Firestore rules and indexes | P0 | Approved clean artifact and staging release operator | All 63 candidate composites are READY and 14 overrides match. Existing definitions remain intact. Confirm deployed rules and exercise branch-scoped and browser-denied paths on stage. | M |
| Real inbox and multi-cafe access tests | P0 | Hosted stage, controlled mailboxes, Auth provider/domain configuration and stage fixtures | Setup, verification and reset messages reach the intended test inboxes. Expired, revoked, duplicate and wrong-identity cases behave as documented. A shared identity retains access to its other cafe. | M |
| Legacy identity compatibility | P1 before production | Read-only approval, designated cafes, operator and owner review | Identify conflicting or stale staff links and cafe-wide legacy admins, record case decisions privately, and leave employment, memberships and sale references intact until separate approved remediation. | M |
| Spark recovery and safe rollback | P0 before production | Index/rule and artifact inventory, actual Spark backup evidence and a rehearsal window | Verify a production recovery point and rehearse a compatible staging rollback. Newer receipts, orders, inventory, and revocations survive. | M |
| Independent QA and operating limits | P1 before production | All staging gates, synthetic regression data and quota baselines | Independent tester signs off on onboarding, access, sales, import, analytics, and rollback. Record expected Spark read, write and email usage. Review pre-activation mail eligibility and rate controls before wider access. | M |

## Partially implemented

| Requirement | Priority | Dependencies | Acceptance criteria | Complexity |
| --- | --- | --- | --- | --- |
| Optional PAN and branding during onboarding | P1 | Resolve the wording difference between [project requirements](PROJECT_REQUIREMENTS.md) and [onboarding architecture](CAFE_ONBOARDING.md) | The current onboarding wizard collects contact and address, Cafe Settings stores PAN, and cafe logo/cover are model fields without an onboarding editor. If required at setup, owners can supply or skip PAN and optional image URLs while atomic onboarding and prior profiles still work. [Media architecture](MEDIA_ARCHITECTURE.md) | M |
| Personal customer workspace | P2 | Active customer-to-cafe relationships and approved receipt and identity projection | Customer login and profile are live. Complete the existing personal order, bill, spending and rewards pages only with authorized per-relationship data. Tests prove cafe staff and other customers cannot read an unrelated account's history. | L |
| Platform operations | P2 | Clarify intended platform settings and cross-cafe import monitoring permissions | Cafe, user and subscription directories and their existing controls are live. If these roadmap modules are selected, a platform operator can view import status safely and use a defined settings workflow without reading tenant contacts or changing billing. | M |
| Durable usage tracking | P2 | Define which historical signals are useful within Spark quotas | Live active branch, active employee and reserved login seat limits are authoritative. Any later usage ledger maintains a verifiable history across plan changes without gate drift or double-counting and fits the approved free quotas. | M |
| Import data retention | P1 for live migration | Approved retention period and a Spark-compatible operator procedure | Raw upload metadata includes expiry, and there is no active TTL setting. Verify an authorized limited cleanup or retention procedure can preserve committed records and dedupe markers without enabling paid TTL. [Import architecture](IMPORT_ARCHITECTURE.md) · [Spark compatibility](SPARK_COMPATIBILITY.md) | M |

## Placeholder modules

These routes render navigation or an empty state. The underlying work is deferred.

| Module | Priority | Dependencies | Acceptance criteria | Complexity |
| --- | --- | --- | --- | --- |
| Customer orders, bills and spending | P2 | Customer identity, relationship-scoped reads and historical mapping | Each linked customer sees only their own permitted, branch-attributed orders, saved bills and reconciled spending for the selected cafe. | L |
| Customer rewards | P2 | A merchant rewards policy and customer consent/eligibility model | Eligible purchases drive the documented reward balance once, and the customer sees only their own activity. | L |
| Platform-wide data imports | P2 | Explicit platform authorization and safe cross-tenant job metadata | An authorized platform user can identify and triage import jobs without customer contacts or tenant write privileges. | M |
| Platform settings | P2 | Product decision on supported settings and platform scope | Every selected setting has a defined storage model, audit trail and platform authorization. | M |
| Reports | P2 | Approved report formats, financial definitions, and existing scoped analytics | Exportable reports match the corresponding periods, role permissions and plan metrics. Scheduled summaries depend on an approved no-cost execution path if selected. | M |
| Review analytics | P2 | Approved customer feedback source and consent/retention policy | Analysis uses validated feedback for the selected cafe and shows its data coverage. | L |
| Ambience analytics | P2 | Approved venue feedback or measurement source | The report derives its documented measures from attributable records, with branch and period scope. | L |
| Forecasting | P2 | Sufficient trustworthy sales history and forecast evaluation criteria | Forecasts respect cafe and branch scope, label their date ranges and uncertainty, and pass a defined holdout evaluation. | L |

## Not implemented in the documented later milestones

| Requirement | Priority | Dependencies | Acceptance criteria | Complexity |
| --- | --- | --- | --- | --- |
| Online payments and recurring billing | P2 | Approved payment provider, commercial approval and billing design | Authoritative provider responses, idempotency, failures and reconciliation work for NPR and leave manual POS methods functional. | L |
| Paid refunds | P2 | Refund authority and financial policy, provider support when applicable | Every refund is authorized and traceable without rewriting an issued receipt. Stock and analytics reflect the policy exactly once. | L |
| Tax authority integration | P2 | Approved legal/fiscal requirements and test connection | Tax reporting and invoice output are validated against the approved integration, with an auditable failure path. | L |
| Customer and QR ordering | P2 | Customer workflow, tenant/branch scoping and public order safeguards | An eligible customer can submit a scoped order, with explicit status visibility and separation from manager controls. | L |
| Kitchen displays and delivery | P2 | Order fulfillment states, branch operator roles and delivery ownership | Orders route to the assigned branch and status changes are scoped and traceable through fulfillment. | L |
| Reservation scheduling | P2 | Defined party/time model and branch-table contention policy | Conflicting bookings are prevented and existing table floor, seating and order workflows remain compatible. | M |
| Nepal SMS/OTP | P2 | Approved Auth provider, quota and cost review | Staging verifies real delivery, failed and expired codes, rate limiting and account-recovery compatibility. | L |
| Cloudinary media uploads | P2 | Approved provider quota and signed upload contract | Authorized owners upload and replace validated images safely. Optional URL and no-image workflows remain usable, and abandoned assets can be cleaned up. | M |
| Excel import | P2 | Approved file limits and workbook parser | Workbook data enters the same preview, validation, consent and deduplication path as CSV. Existing CSV behavior stays intact. | M |

## Optional post-v1.0 enhancements

These items come from the [historical import roadmap](IMPORT_ARCHITECTURE.md#delivery-and-future-work) and [historical implementation inventory](midterm-defense/IMPLEMENTATION_STATUS.md), with release priority remaining P2.

| Enhancement | Dependencies | Acceptance criteria | Complexity |
| --- | --- | --- | --- |
| Downloadable import issue reports | Current review records and privacy policy | Authorized users export mapped row problems without customer contact leakage. | S |
| Background import processing | Approved no-cost execution model and existing job state | Interrupted jobs resume once from durable progress across process restarts and do not require a browser to stay open. | L |
| Automated import rollback | Immutable sales policy and reversible analytics/event design | A reviewed reversal preserves original bills, offsets only the intended committed import, and never overwrites newer activity. | L |
| Legacy customer balances and stock reconstruction | Explicit source provenance, opening-balance policies and migration approval | Reconstructions reconcile to source totals with one reviewed application, preserving live inventory and avoiding repeated historical counts. | L |
| Extended product/customer and inventory period analysis | Existing branch rollups, history limits and scope | Additional reports reconcile to historical and live data, obey plan cutoffs and clearly label incomplete data. | M |

## Recommended Phase B order

1. Close the release gates before starting Phase B. Patch and retest dependencies, verify protected staging, run the email and rollback checklists, and obtain QA sign-off.
2. If the owner confirms the Phase B scope, resolve the setup PAN and image-URL gap and formalize Spark-compatible retention before enabling live imports.
3. Prioritize documented improvements that use existing data and preserve the free architecture. Start with reports/export and authorized customer order, bill and spending views if selected.
4. Schedule rewards, platform monitoring, advanced import operations and predictive modules after their data and authorization dependencies are agreed.
5. Treat provider-backed payments, tax, SMS, uploads and other major operational workflows as separate decisions with verified cost and safety constraints.
