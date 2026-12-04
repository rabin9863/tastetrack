# TasteTrack Implementation Status

This inventory reflects the audited working tree. It includes historical import files present in that tree at review time. Completed refers to the defined implementation scope. In Progress indicates a working subset and a known gap. Planned includes deferred repository requirements and the explicitly identified menu engineering proposal.

## Module status

| Module | Status | Verified scope and open boundary |
| --- | --- | --- |
| Application foundation | Completed | Next.js App Router, React, TypeScript, Tailwind CSS, Firebase client and Admin and Recharts. Firebase Storage is initialized. The README describes Vercel readiness. |
| Authentication | Completed | Email/password registration and login, sign-out, profile setup/recovery, role resolution and protected role workspaces. SMS/OTP is planned. |
| Tenant and branch scope | Completed | Deterministic memberships, cafe and branch context, assigned-branch restrictions for staff, and distinct platform and customer access. |
| Self-service onboarding | Completed | One pending cafe per eligible UID with its primary branch, owner membership and 14-day trial in one transaction. |
| Cafe and branch lifecycle | In Progress | Workspace and branch listing/selection plus platform cafe activation and suspension. General branch CRUD and cafe settings remain. |
| Subscription catalog and gates | In Progress | Starter, Growth, Pro and Enterprise, displayed usage counts, status, plan and history/feature gates where implemented. Recurring charges and durable limits remain. |
| Catalog | Completed | Categories and menu items, availability, price, optional cost, SKU, inventory tracking and optional URL. |
| Customers | Completed | Cafe contacts, exact `+977` lookup, in-flow creation, paid customer-summary updates and walk-ins. |
| Staff records | Completed | Employment profiles, status and branches, optional link to an existing membership. Login membership provisioning uses trusted setup. |
| Expenses | Completed | Dated cafe-wide or branch expenses, edits and deletes with transactional analytics deltas. |
| Inventory | Completed | Item definitions, branch stock, immutable movements, purchases, usage, waste and adjustments. Configured recipe deductions reject insufficient stock. |
| Recipe setup and cost coverage | In Progress | Trusted recipe documents and optional sale cost estimates. Cafe-facing recipe configuration and stronger cost coverage remain. |
| POS | Completed | Catalog and category filters, cart and quantities, customer and walk-in flow, fixed or percentage discounts and manual payment methods. |
| Dine-in floor | Completed | Multiple tables, floor states, single active order, save unpaid, reopen, update, settle and release. Reserved represents a status. |
| Takeaway | Completed | Branch open queue, multiple saved orders, reopen and checkout, and immediate checkout. |
| Order and bill history | Completed | Branch/date filters, snapshots, daily numbering, immutable receipts, print view, eligible unpaid cancellation and retries. |
| Analytics aggregation | Completed | Daily/monthly/hourly sales, product, customer, staff, inventory, daily/monthly profit and expense contributions, with event markers. |
| Live dashboard views | Completed | Business Overview, Sales, Customers, Products, Profit, Inventory, Staff and deterministic Business Insights. Lifetime rankings and estimates carry the documented scope limits. |
| Historical CSV migration | Completed | Upload, mapping, validation, preview, confirmation, progress/history and resume. Writes historical paid sales and bills, contacts, expenses or movement history with applicable backfill and deduplication. |
| Extended import tooling | Planned | Excel, downloadable issue files, rollback, background processing, legacy customer balance import and stock reconstruction. |
| Super Admin workspace | In Progress | Live overview, cafe details and directories, and cafe and subscription controls. Users/imports show samples, plans show the existing catalog, and settings are planned. |
| Customer workspace | In Progress | Access through a provisioned relationship, landing page and profile. Personal history, spending and rewards have placeholder states. |
| Advanced descriptive analytics | Planned | RFM and improved product/inventory period and customer-product analyses are future work. Menu engineering is proposed for final development. |
| Review NLP, Ambience and Forecasting | Planned | Placeholder routes and planned data dependencies. |
| Reports and exports | Planned | Reports route describes planned exportable reports and scheduled summaries. |
| Other operational extensions | Planned | Paid refunds, online payment gateways, tax integration, QR/customer ordering, reservation scheduling, kitchen displays, delivery, OTP and Cloudinary upload. |
| Final delivery and evaluation | In Progress | Local verification is recorded separately. Cloud deployment evidence, performance and cost measurement, and academic evaluation remain open. |

[Detailed source inventory](report-evidence/INVENTORY.md) · [Verification results](report-evidence/VALIDATION.md)

## Role permission matrix

Eligible refers to the active plan or trial and any other required cafe or branch state. Catalog and contact reads are cafe-wide. Branch sales and tables for staff require a branch assignment.

| Capability | Super Admin | Cafe Owner | Cafe Admin | Cafe Staff | Customer |
| --- | --- | --- | --- | --- | --- |
| Platform overview, cafe activation/suspension, subscription status and plan | Manage | — | — | — | — |
| Self-service onboarding | — | Available before owner membership is assigned | — | — | — |
| Branch listing / workspace selection | Cafe detail | Cafe branches | Cafe branches | Assigned branches | — |
| Categories and menu | — | Manage | Manage | Read | — |
| Customer contact records | — | Manage | Manage | Read and create | — |
| Staff records and expenses | — | Manage | Manage | — | — |
| Manual inventory | — | Manage, with inventory UI entitlement | Manage, with inventory UI entitlement | — | — |
| Table definition, enable/disable | — | Eligible | Eligible | — | — |
| Open / edit / check out orders, read table/order/bill data | — | Eligible | Eligible | Eligible in assigned branch | — |
| Cancel unpaid order | — | Eligible | Eligible | — | — |
| Cafe subscription view | Platform directory | View | View | — | — |
| Sales, product, customer, inventory and staff analytics | — | Eligible | Eligible | — | — |
| Profit analytics | — | Eligible | — | — | — |
| Historical import and jobs | — | Eligible | Eligible | — | — |
| Personal customer area and profile | — | — | — | — | Own account and active relationship |

[Role configuration](../../src/config/roles.ts) · [Firestore rules](../../firestore.rules) · [Trusted authorization](../../src/services/server/salesAccess.ts) · [Role documentation](../ROLE_PERMISSIONS.md)
