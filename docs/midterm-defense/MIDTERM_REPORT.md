# TasteTrack: A Cloud-Based Business Intelligence and Predictive Analytics System for Restaurant Management

**Mid-Term Defense Report**

| Academic information | Details |
| --- | --- |
| Student name(s) | [Enter student name(s)] |
| Student ID(s) | [Enter student ID(s)] |
| Course / program | [Enter course or program] |
| Institution | [Enter institution] |
| Supervisor | [Enter supervisor name] |
| Submission date | [Enter submission date] |

The repository describes TasteTrack as a SaaS-based Cafe Business Intelligence and Predictive Analytics platform for cafes and growing food businesses in Nepal. The title above is the primary academic title. [Repository README](../../README.md)

## Abstract

Cafes and restaurants produce sales, customer, inventory, and expense records during routine service. When these records are maintained independently, it becomes difficult to reconcile revenue with expenses, trace ingredient usage to sales, and determine whether changes in service patterns reflect actual business activity. TasteTrack addresses this problem by combining restaurant operations with descriptive business intelligence in a cloud-based, multi-tenant application designed for cafes and growing food businesses in Nepal.

The application uses the Next.js App Router, React, TypeScript, and Tailwind CSS. Firebase Authentication establishes user identity, while Cloud Firestore stores tenant and operational records. Authenticated server endpoints use the Firebase Admin SDK for transactional writes. The current implementation covers cafe onboarding and subscription access, menu and customer management, staff records, expenses, branch inventory, dine-in tables, and takeaway orders. A dine-in order can be saved unpaid, reopened, updated, and checked out. A successful checkout records payment, issues a printable receipt, updates applicable customer and stock records, and releases the table.

The analytical contribution is the incremental maintenance of sales, customer, product, staff, inventory, and profit aggregates. Dashboards consume these summaries to present recorded business activity. Historical CSV import extends coverage by validating and importing earlier sales, contacts, expenses, and inventory movements, while updating the corresponding summaries. Profit figures remain estimates because the result depends on the cost and expense data available.

At the mid-term stage, the project demonstrates how operational events and historical records can feed the same reporting model. Recency, frequency and monetary segmentation, menu engineering, review analysis, ambience analysis, and forecasting remain proposed or deferred analytical work. Repository test evidence supports the technical assessment of the current implementation. Academic sources and empirical evaluation are required to substantiate research conclusions in the final report.

## 1. Introduction

### 1.1 Background

A cafe transaction may produce a bill, an inventory deduction, a customer visit, and a staff attribution. When the corresponding records are kept in separate tools or entered later, a manager must reconcile them before answering questions about revenue, customer visits, or stock consumption. Expense records also need dates and branch context before they can be interpreted alongside sales. These are the workflow problems addressed by the project design. The report uses repository evidence to describe the implementation.

### 1.2 Project Motivation

Tables and POS capture service activity at the time it takes place. An associated inventory ledger records stock usage, the customer directory supports repeat-visit analysis, and a dated expense ledger adds context to sales results. Connecting these records allows the dashboard to use a common cafe, branch and business date. It also gives the restaurant a traceable path from a displayed result to the recorded business event.

### 1.3 Problem Statement

Small food businesses need a coherent way to record sales and related operations and to convert those records into timely, interpretable business information. Fragmented records complicate reconciliation and limit the visibility of sales patterns, customer activity, stock movement and expenses. The technical problem is to integrate these workflows while preserving transactional consistency, access boundaries between cafes and branches, and continuity with earlier records.

### 1.4 Aim

To develop a cloud-based cafe and restaurant management platform that captures operational data and provides tenant-scoped business intelligence, with historical data suitable for later predictive analysis.

### 1.5 Objectives

1. Provide authenticated cafe workspaces with role-based access, onboarding and branch context.
2. Support menu management, POS, table and takeaway orders, receipt generation, and traceable payment recording.
3. Maintain customer contacts and derive visit and spending measures from linked paid sales.
4. Maintain branch inventory and a stock movement ledger, apply configured recipe deductions, and record dated expenses.
5. Provide business dashboards through incremental aggregation and expose the limits of cost estimates.
6. Import validated historical CSV records and apply the corresponding analytical backfill.
7. Prepare data and evaluation designs for segmentation, menu engineering, review NLP, ambience analysis and forecasting.

### 1.6 Scope

| Scope | Coverage |
| --- | --- |
| Implemented scope | Authentication, tenant onboarding, subscription catalog and selected gates, cafe oversight, core restaurant records, sales and receipts, branch tables and takeaway, inventory movements, descriptive dashboards, deterministic insights, and reviewed CSV migration. |
| Remaining scope | Higher-quality cost data, advanced analytics in Chapter 11, reporting and export, broader branch and platform management, durable usage enforcement, import extensions, and deployment verification. |
| Out of scope for this defense | External payment settlement, recurring subscription billing, paid refunds, statutory invoicing and tax integration, customer or QR ordering, kitchen display, delivery, reservation scheduling, SMS/OTP, and media upload. Several are documented as later product capabilities. |

[Project requirements](../PROJECT_REQUIREMENTS.md) · [Billing architecture](../BILLING_ARCHITECTURE.md) · [Table operations](../TABLE_OPERATIONS.md) · [Media architecture](../MEDIA_ARCHITECTURE.md)

## 2. Literature Review Draft – Academic Sources Required

### 2.1 Restaurant Information Systems

A restaurant information system models service activities such as order entry, table use, payment and stock control. A useful comparison for the final report is how systems link these activities and preserve the state transition from unpaid order to dated sale. **Academic sources required** on restaurant information systems and hospitality POS workflows.

### 2.2 Business Intelligence

Descriptive BI uses defined dimensions and measures to summarize recorded activity. In TasteTrack, time, branch, product and service mode give context to measures such as net sales, paid order count and item quantity. Maintaining these measures during transactional writes shifts effort toward data capture and simplifies dashboard queries. **Academic sources required** on operational BI, materialized aggregates, and the cost and consistency trade-offs of pre-aggregation.

### 2.3 Customer and Inventory Analytics

Customer analytics depends on reliable identity linkage and a consistent definition of a visit. A phone-linked sale can contribute to recency, frequency and monetary measures. Walk-ins remain visible in order totals, with limited individual attribution. Inventory analytics depends on comparable units, a distinction between physical stock and movement history, and adequate cost coverage. **Academic sources required** on transactional customer segmentation, recipe costing and restaurant inventory control.

### 2.4 Sentiment and Forecasting

Review analytics can investigate how sentiment and recurring topics vary across feedback. Evaluation would require labelled examples and consideration of language or translation effects. Forecasting would require chronological validation, suitable baselines and explicit error metrics. **Academic sources required** on hospitality review analysis, multilingual NLP, cafe demand forecasting and time-series evaluation.

### 2.5 Cloud SaaS and Tenancy

A shared application can support several businesses while assigning each tenant its own access scope. The literature should examine tenant isolation, application-layer authorization and the performance implications of scoped access in a shared document store. **Academic sources required** on multi-tenant SaaS and authorization in cloud information systems.

## 3. Requirements Analysis

### 3.1 Functional Requirements

| ID | Requirement | Current status |
| --- | --- | --- |
| FR-01 | Register and sign in with email and password, protect routes and sign out. | Implemented |
| FR-02 | Create a cafe, primary branch, owner membership and trial together. | Implemented |
| FR-03 | Resolve tenant membership and restrict staff to assigned branches for branch operations. | Implemented |
| FR-04 | Display branches, allow workspace selection and manage additional branch records. | Partial. Listing and selection work. General branch creation and editing are deferred. |
| FR-05 | Display subscription plans and entitlements and allow platform status and plan changes. | Partial. Catalog, access gates and controls work. Automated billing and durable usage enforcement are deferred. |
| FR-06 | Maintain categories, menu items, customer contacts and employment records. | Implemented. Employee login access is provisioned separately. |
| FR-07 | Maintain a dated expense ledger and branch stock records. | Implemented |
| FR-08 | Record purchases, usage, waste and adjustments, and deduct configured ingredients at checkout. | Implemented. Recipes require trusted provisioning. |
| FR-09 | Browse the menu, edit the cart, optionally link a customer, apply a discount and record a payment method. | Implemented |
| FR-10 | Manage branch tables, save unpaid orders, reopen and edit, then settle and release the table. | Implemented |
| FR-11 | Save, reopen and settle multiple separate takeaway orders. | Implemented |
| FR-12 | Keep order and bill snapshots, allocate numbers, print receipts and restrict cancellations. | Implemented for manual settlement and eligible unpaid cancellations. Paid refunds are planned. |
| FR-13 | Maintain aggregates and display the live Overview, Sales, Customer, Product, Profit, Inventory and Staff Analytics views and rule-based insights. | Implemented within documented reporting dimensions and entitlements. |
| FR-14 | Upload, map, validate, preview, confirm and resume CSV migration with historical backfill. | Implemented for sales, contacts, expenses and inventory movements. |
| FR-15 | Provide a platform workspace for cafe and subscription oversight. | Partial. Platform overview, cafe directory and subscription controls are live. Other management surfaces vary between static and planned. |
| FR-16 | Provide a personal customer workspace, with history, spending and rewards. | Partial. Relationship-based access and profile work. Personal transaction views are placeholders. |
| FR-17 | Provide RFM, menu engineering, review NLP, ambience analytics, forecasting and exportable reports. | Proposed or planned. |

[Implementation status and evidence](IMPLEMENTATION_STATUS.md)

### 3.2 Non-Functional Requirements

| Attribute | Implemented design or validation requirement |
| --- | --- |
| Usability | Role-specific navigation, responsive workspace components, status and empty states, review previews and printable receipts. Formal usability evaluation remains for the final report. |
| Security | Firebase identity, protected layouts, Firestore rules and endpoint authorization. Production credentials are configured separately. |
| Scalability | Scoped composite indexes and cursor pagination bound routine reads. Production capacity has yet to be measured. |
| Maintainability | Shared domain types, reusable components, and separate client query, server mutation and aggregate modules. |
| Reliability | Firestore transactions, revision checks, mutation identifiers and resumable import progress. |
| Performance | Dashboard reads use period and entity summaries, with aggregates maintained on commit. Production latency has yet to be measured. |
| Multi-tenancy | Membership and document ownership use cafe scope. Branch-operated sales and tables apply branch restrictions, including assigned branches for staff. |
| Cost efficiency | Bounded list reads, summary documents, index aggregation and selected single-field index exemptions reduce unnecessary reads and indexing. Firebase costs have yet to be measured. |
| Data integrity | Server validation, snapshot billing, stock checks, integer monetary and quantity calculations, and deduplication constrain inconsistent records. |

[Firestore architecture](../FIRESTORE_ARCHITECTURE.md) · [Analytics architecture](../ANALYTICS_ARCHITECTURE.md)

### 3.3 User Roles

| Role | Verified access |
| --- | --- |
| Super Admin (`super_admin`) | Platform overview, cafe and subscription directories, cafe detail, activation and suspension, and plan changes. Tenant operations, tenant rollups and tenant import jobs are excluded by their authorization. |
| Cafe Owner (`cafe_owner`) | Cafe management operations, sales, table management, cancellation of eligible unpaid sales, subscription view, entitled analytics including Profit, and entitled CSV imports. A pending owner can open their own workspace. |
| Cafe Admin (`cafe_admin`) | Cafe-level menu, customer, staff, expense and inventory operations, sales and table management across cafe branches, eligible unpaid cancellations, subscription view, entitled analytics other than Profit, and entitled CSV imports. |
| Cafe Staff (`cafe_staff`) | Can read the cafe menu and customers, create customer records and work with tables, POS, takeaway, orders and bills within assigned branches. Can view account details. |
| Customer (`customer`) | Can enter the customer area through a provisioned relationship and see their profile. Orders, bills, spending and rewards pages currently show placeholder states. |

[Role permissions](../ROLE_PERMISSIONS.md) · [Permission matrix](IMPLEMENTATION_STATUS.md#role-permission-matrix)

## 4. System Analysis and Design

### 4.1 Overall Architecture

A user enters a Next.js App Router workspace and authenticates through Firebase Authentication. The workspace resolves the active profile, role, cafe, branch and applicable plan. Firestore rules authorize selected direct browser reads and controlled writes, including catalog edits and onboarding. For sales, tables, expenses, inventory movements and imports, the browser sends a Firebase ID token to a Node.js Route Handler. The endpoint verifies the token and authorizes the operation before using Firebase Admin to transact against Firestore. Applicable transactions also maintain analytical summaries. Dashboards read scoped aggregates directly and use an authorized summary endpoint for selected customer and inventory totals. [Overall architecture diagram](DIAGRAMS.md#1-overall-system-architecture) · [Firebase architecture](../FIREBASE_ARCHITECTURE.md)

### 4.2 Technology Stack

The reasons below explain how each technology serves the implemented design.

| Technology | Purpose | Reason for selection |
| --- | --- | --- |
| Next.js App Router | Web routes, shared layouts and Node.js Route Handlers | Supports grouped workspaces and authenticated endpoints within one codebase. |
| React | Components, state and interactive workflows | Supports reusable controls for forms, cart, navigation and dashboards. |
| TypeScript | Domain and API types | Gives common shapes to sales snapshots, imports and analytics. |
| Tailwind CSS | Layout and responsive styling | Provides utility classes for shared component layouts and print styles alongside global CSS. |
| Firebase Authentication | Email/password accounts and ID tokens | Supplies a common identity for browser access and server verification. |
| Cloud Firestore | Operational storage, indexes and aggregates | Supports scoped reads, transactions and document snapshots. |
| Firebase Admin SDK | Trusted identity verification and server writes | Allows explicit authorization and compound Firestore operations on the server. |
| Recharts | Dashboard charts | Renders recorded time series and breakdowns within React. |
| Playwright and Node.js test runner | Browser and integration verification | Exercise user-visible behavior and API/Firestore transactions using synthetic emulator data. |
| ESLint | Static checks | Applies repository lint rules across source and tests. |

Firebase Storage is initialized and image fields can store optional URLs. The README identifies a Vercel-ready structure. Cloud deployment and media upload are outside the verification recorded here. [Package manifest](../../package.json) · [Firebase initialization](../../src/lib/firebase/config.ts) · [Media architecture](../MEDIA_ARCHITECTURE.md) · [Repository README](../../README.md)

### 4.3 Multi-Tenant Architecture

The cafe is the tenant. Operational documents carry `cafeId`, and branch-specific records also carry `branchId` or inherit it through the stock balance path. Deterministic `cafeMemberships/{cafeId}__{uid}` records map an identity to a role, status and assigned branches. Owners and admins can operate across their cafe's branches. Staff access to sales and tables is branch-assigned. Catalog and contact records are cafe-wide where staff are authorized to read them. Platform roles and customer relationships use distinct collections. [Firestore rules](../../firestore.rules) · [Server authorization](../../src/services/server/salesAccess.ts)

### 4.4 Firestore Data Model

| Group | Collections or paths | Function |
| --- | --- | --- |
| Identity | `users`, `platformUsers`, `cafeMemberships`, `cafeCustomerRelationships` | Profiles, platform authorization, tenant roles and customer access links. |
| Tenancy | `cafes`, `branches`, `subscriptions` | Business records, service locations and plan/status metadata. |
| Catalog and people | `categories`, `menuItems`, `menuItemIngredients`, `customers`, `staffProfiles` | Product catalog, trusted recipes, contacts and employment records. |
| Operational finance | `orders`, `bills`, `expenses`, `salesCounters/{cafeId}/branches/{branchId}/days/{YYYYMMDD}` | Sales lifecycle, immutable receipts, expense ledger and live sequences. |
| Service and stock | `tables`, `inventoryItems`, `inventoryTransactions`, `cafes/{cafeId}/branchInventory/{branchId}/items/{itemId}` | Floor occupancy, definitions, movement history and current stock. |
| BI summaries | `analyticsDaily`, `analyticsMonthly`, `analyticsHourly`, `analyticsProducts`, `analyticsCustomers`, `analyticsStaff`, `analyticsInventory`, `analyticsProfit`, `analyticsEvents` | Scoped time and entity metrics, daily/monthly profit with expenses, and private event markers. |
| Historical migration | `importJobs` and private `importRaw`, `reviews`, `importRecords`, `importReports`, `failures` paths | Source staging, reviewed data, issue reports and durable job progress. |

[Collection and route evidence](report-evidence/INVENTORY.md) · [Firestore relationship diagram](DIAGRAMS.md#7-high-level-firestore-data-relationships)

### 4.5 Role-Based Access Control

Authentication establishes the Firebase UID. Authorization resolves the profile and applicable platform role, tenant membership or customer relationship, then checks permissions and state. Route guards control navigation and rendering. Firestore rules and server authorization apply the corresponding data boundaries independently. Account states include pending access, missing profile, disabled and suspended access. An employment record can link a membership but leaves login privileges controlled by that membership. [Auth architecture](../AUTH_ARCHITECTURE.md) · [Role permissions](../ROLE_PERMISSIONS.md)

### 4.6 Subscription Architecture

| Plan | Catalog price per month | Displayed branch limit | Displayed staff seats | Analytics history |
| --- | ---: | ---: | ---: | ---: |
| Starter | NPR 1,499 | 1 | 5 | 3 months |
| Growth | NPR 2,999 | 3 | 20 | 12 months |
| Pro | NPR 5,999 | 10 | 75 | 36 months |
| Enterprise | Custom | Custom | Custom | Custom |

Starter supplies the core sales flow and sales/product analytics. Growth adds customer, inventory, staff and eligible owner profit analytics, and historical import. Pro and Enterprise list advanced entitlements, including placeholders. The owner can view the plan, status, dates, use counts and entitlements. The application records service access, including the 14-day trial and independent cafe and subscription statuses. The platform can change plans and set active or suspended status. Server/rules enforcement applies to sales, eligible analytics and imports. The inventory UI is feature-gated and manual inventory and expense mutations check manager access. General enforcement of usage limits is deferred. [Plan catalog](../../src/config/plans.ts) · [Subscription architecture](../SUBSCRIPTION_ARCHITECTURE.md) · [Server authorization](../../src/services/server/salesAccess.ts)

### 4.7 Security Architecture

Firestore rules evaluate client identity, role, tenant ownership, supported branch scope and document invariants. Browser writes to orders, bills, tables, expenses, movement ledgers, branch balances and analytics are excluded. Admin SDK endpoints must enforce their own scope because the SDK uses trusted server credentials. They verify the caller, validate scoped references, and require the applicable permissions and subscription features. Transactions safeguard linked writes. Checkout IDs and payload fingerprints protect against duplicate settlement, and completed bills are created as immutable snapshots in normal application flows. These controls do not establish production security certification. [Firestore rules](../../firestore.rules) · [HTTP authentication](../../src/services/server/salesHttp.ts) · [Order architecture](../ORDER_ARCHITECTURE.md)

## 5. System Implementation

### 5.1 Authentication and Onboarding

Firebase email/password registration initializes a user profile and opens onboarding. Sign-in resolves the account's status and routes the user to the appropriate workspace. Sign-out clears the session. Eligible users with no assigned role can create a cafe from Pending Access. Onboarding records a pending cafe, an active primary branch, an active owner membership and a trial in one Firestore transaction. IDs derive from the UID, enabling safe retries and constraining self-service to one cafe per owner account. Rules require the related documents together. [Auth architecture](../AUTH_ARCHITECTURE.md) · [Cafe onboarding](../CAFE_ONBOARDING.md)

### 5.2 Cafe and Branch Management

The workspace loads accessible cafes, branches and subscription metadata. The branch selector sets the operational context for tables, orders, inventory and other branch views. Owners and cafe admins can list existing branches. Self-service branch creation is implemented for the primary branch during onboarding. Additional branch creation and editing have no general app workflow. Super Admin can view cafe details and change cafe status independently of subscription status. [Cafe service](../../src/services/cafeService.ts) · [Platform service](../../src/services/platformService.ts)

### 5.3 Menu Management

Owners and admins manage categories and menu items with selling price, optional estimated cost, availability, SKU and a stock-tracking flag. Menu categories support a configured display order. Catalog lists use bounded, scoped queries. The POS reads active offerings, with category filters applied to the query and name search operating on the loaded page. Optional media can be represented by a URL. [Core domain model](../CORE_DOMAIN_MODEL.md) · [POS architecture](../POS_ARCHITECTURE.md)

### 5.4 Customer Management

Restaurant contacts are cafe-owned records. Staff can create a contact or associate an active customer with a sale using exact Nepal mobile lookup. The phone utility normalizes accepted local formats to `+977`. A paid, linked sale updates order count, visits, spend, average order value and visit bounds. A walk-in sale contributes to sales and order mix without individual attribution. Operational contacts can exist without a Firebase login. [Core domain model](../CORE_DOMAIN_MODEL.md) · [Phone utility](../../src/utils/phone.ts) · [Summary service](../../src/services/server/customerSaleSummary.ts)

### 5.5 Staff Management

Managers create and edit employment records with optional contact information, job title, employment status and branch assignment. An optional UID can link to an existing same-cafe membership. Employee access is provisioned in the Firebase Console. Checkout keeps the authenticated actor and uses the linked active staff profile of the bill issuer for staff analytics when available. [Role permissions](../ROLE_PERMISSIONS.md) · [Sales records](../../src/services/server/salesRecords.ts)

### 5.6 Expense Management

Owners and admins can create, edit and delete expenses. The ledger stores an NPR amount, category, date and optional branch, payment method and notes. A cafe-wide expense has a null branch. The trusted endpoint applies daily and monthly analytics deltas in the same transaction. Editing reverses the previously applied contribution and applies the new amount, date, category and scope. Deletion removes the contribution when one has been applied. [Expense write service](../../src/services/server/expenseWrites.ts) · [Analytics architecture](../ANALYTICS_ARCHITECTURE.md)

### 5.7 Inventory Management

Catalog definitions set the unit and optional reorder level and estimated cost. Each branch has its own balance and associated ledger. A purchase increases stock. Usage and waste decrease it. A manual adjustment records the counted quantity and the system calculates a signed delta. Opening stock can be recorded as an adjustment. Quantities use integer thousandths of the defined unit. The current manual write path uses the Admin SDK and commits the movement, aggregate and balance together. The application rejects negative stock. [Inventory write service](../../src/services/server/inventoryWrites.ts) · [Firestore architecture](../FIRESTORE_ARCHITECTURE.md)

### 5.8 POS System

The POS entry page directs the cashier to dine-in tables or the takeaway workspace. The cart uses live menu records and supports changing quantities, removing items, notes, walk-in checkout or customer lookup, and fixed or percentage discounts. The server validates the prices and items and computes amounts in paisa. Cash, Digital Wallet, QR / Bank and Card record the type of payment accepted by the cashier. Payment provider authorization is deferred. [POS architecture](../POS_ARCHITECTURE.md) · [Billing architecture](../BILLING_ARCHITECTURE.md)

### 5.9 Dine-In Table Operations

A manager configures the branch floor with table names, ordering and optional codes and capacities. The floor displays Available, Occupied, Reserved and Disabled. Reserved is a status without a scheduling workflow. The cashier opens an available table, adds items and saves. The first save creates the unpaid order and marks the table occupied. A later visit to the same table reopens the saved order, allowing changes before saving again. Saving leaves the bill, inventory and customer totals untouched. A successful checkout writes the completed order and bill and releases the table. An unsuccessful checkout keeps the saved order open. The transaction locks the relationship to a single active order and rejects stale revisions. A retry with the same save mutation ID can recover the outcome of the latest matching save. [Table operations](../TABLE_OPERATIONS.md) · [Dine-in workflow](DIAGRAMS.md#3-dine-in-table-order-workflow)

### 5.10 Takeaway Operations

The takeaway queue is scoped to the selected branch and lists open takeaway orders. Users can save several orders, reopen them independently, revise the cart and complete checkout. Immediate takeaway checkout is also supported. A takeaway carries no table link and has no effect on floor occupancy. [Takeaway workflow](DIAGRAMS.md#4-takeaway-workflow) · [Table operations](../TABLE_OPERATIONS.md)

### 5.11 Orders and Billing

An order's document ID persists through settlement, and the bill uses the same ID. Line snapshots preserve names, category, quantities, prices and available cost estimates. Completed records also retain applicable cafe, branch, staff and customer display information. Order and bill sequences are independent for each branch and Nepal business date. A saved order keeps the number from its opening day and receives its bill number on the payment day. The detail page offers browser printing, including a PDF destination when the browser provides one. The server prevents paid cancellation and permits managers to cancel eligible unpaid orders. Retrying the same normalized checkout request and ID returns the original receipt without issuing another bill or repeating its effects. [Order architecture](../ORDER_ARCHITECTURE.md) · [Billing architecture](../BILLING_ARCHITECTURE.md)

### 5.12 Inventory Deduction

Tracked menu items can have recipes provisioned by a trusted operator. The server multiplies each configured ingredient by the quantity ordered and combines common ingredients. A successful checkout records a usage movement and updates the balance for each applicable ingredient. A configured shortage aborts checkout before committing the bill, stock, customer or table release. An item with tracking disabled or an absent or empty recipe can still be sold. [POS recipe design](../POS_ARCHITECTURE.md) · [Sales inventory service](../../src/services/server/salesInventory.ts)

### 5.13 Analytics Aggregation

The repository summarizes the design as “Write once, aggregate once, read small forever.” Paid sales populate daily, monthly and hourly buckets. Updates also populate applicable product, linked customer, linked staff and profit summaries. Expenses are part of daily and monthly profit records. Inventory movements maintain cumulative per-item quantities and known costs. Deterministic keys identify a cafe, branch and period or entity. Money uses paisa and inventory quantities use thousandths. The sale is assigned to the Kathmandu business date and hour of payment, while expenses use their recorded expense date. Source records, event identity and relevant deltas are maintained transactionally. Dashboard queries read summaries and avoid repeated scans across raw orders. [Firebase architecture](../FIREBASE_ARCHITECTURE.md) · [Analytics architecture](../ANALYTICS_ARCHITECTURE.md) · [Analytics data flow](DIAGRAMS.md#5-analytics-data-flow)

### 5.14 Analytics Dashboard

The live Business Overview shows Nepal business-day metrics and a seven-date sales trend. The Sales view offers date comparisons, payment and service-mode breakdowns and hour-by-hour sales for a selected business date. Customer, Product, Inventory and Staff views expose scoped lifetime metrics, with Customer also showing date-filtered order mix. Profit shows period metrics and recorded expense categories. Eligible period views can consolidate branches where the plan supports multiple branches. Dashboard components show loading, empty, error and entitlement states. [Analytics architecture](../ANALYTICS_ARCHITECTURE.md) · [Report components](../../src/components/analytics)

### 5.15 Profit Analytics

| Measure | Calculation |
| --- | --- |
| Net sales | Paid line revenue after discounts. |
| Estimated food cost | Sum of captured unit cost estimates multiplied by quantities for lines with a cost estimate. |
| Estimated gross profit | Net sales less the recorded estimated food cost. |
| Recorded expenses | Sum of expenses in the selected date and branch scope. All Branches counts cafe-wide expenses once. |
| Estimated operating result | Net sales less recorded expenses. |
| Estimated gross margin | Estimated gross profit divided by positive net sales, displayed as a percentage. |

The estimates capture different views of recorded costs. The operating result uses the expense ledger directly to avoid double counting when ingredient expenses are recorded there. Missing-cost units are disclosed. Incomplete ingredient costs can overstate estimated gross profit, and incomplete expenses weaken the operating estimate. These aggregates provide operational estimates, with formal accounts and statutory reporting outside this implementation. [Profit dashboard](../../src/components/analytics/ProfitReport.tsx) · [Analytics architecture](../ANALYTICS_ARCHITECTURE.md)

### 5.16 Business Insights

Business Insights applies deterministic comparisons and rankings to eligible aggregates. It can show takeaway's share of net sales, the peak recorded hour on the latest day with sales in the range, the lifetime product with the most units, a change in recorded expenses, and the highest recorded lifetime waste cost. Each statement depends on the available data and the user's access. Lifetime cards require a branch scope. Rules keep each statement traceable to a query and a computation. The module reports historical observations and does not produce forecasts or generated AI commentary. [Business Insights implementation](../../src/components/analytics/BusinessInsightsReport.tsx)

### 5.17 Historical Data Import

The workflow accepts a bounded UTF-8 CSV file, detects likely column aliases, lets the reviewer map fields and values, validates normalized data, previews results, and requires confirmation of the current revision. Critical issues block confirmation. The reviewer can correct mappings and validate again or upload a corrected file. Confirmed jobs process in client-requested chunks with a persisted cursor and can be reopened and resumed. The app shows job history and paginated validation or processing issues.

Sales lines group by branch, date and external order or bill identity. Customer links use normalized Nepal phone numbers, with optional creation for eligible unmatched sales. Product matching uses a SKU, unique normalized name or configured alias, with stable historical references for unmatched products. Staff aliases can map old values to existing profiles, and unmatched staff names may remain on a snapshot. Historical purchases, usage, waste and adjustments preserve units and record movement history without changing current branch stock.

Historical orders and bills retain source identifiers or stable import numbers. Source rows, job identifiers, import actor and timestamps support traceability. Scoped marker keys use stable external identifiers when available, or the file digest and row number. Changed content using an existing source identity can be flagged as a conflict. Edited or rearranged files without stable identities can still yield duplicates. A record commit writes its business data, applicable analytics, markers and job cursor together. Historical sales preserve live number sequences and table occupancy and apply no recipe deductions. [Historical import architecture](../IMPORT_ARCHITECTURE.md) · [Import workflow](DIAGRAMS.md#6-historical-import-workflow)

## 6. Analytics and Business Intelligence Design

TasteTrack connects service activity to business measures within the same data model. The analytical value comes from comparing measures whose time, branch, event and record definitions are consistent across checkout, dashboards and historical import.

### 6.1 Sales Analytics

Daily and monthly sales summaries retain gross and net sales, discounts, paid orders and breakdowns by payment and service mode. The Sales view reports paid orders, net sales and average order value. An hourly chart reads one date at a time. Equivalent preceding periods support comparison, with month-to-date compared against the same elapsed days in the preceding month.

### 6.2 Customer Analytics

Branch-level summaries rank linked customers by spend or latest visit and show totals for visits and spending. A returning customer has at least two recorded orders in the branch. Date-scoped order mix distinguishes linked orders and walk-ins.

### 6.3 Product Analytics

Lifetime branch rankings show units sold, the count of orders containing each product, net revenue and available estimated contribution. The stored summaries also retain allocated discounts and the latest recorded category metadata. A product contributes once to the order count even if it appears on several lines in an imported bill. This count can support an order-penetration calculation when paired with a compatible total.

### 6.4 Profit and Expense Analytics

Period comparisons, expense categories and the separate estimates defined in Section 5.15 help an owner inspect the relationship between sales and recorded costs. The Profit view requires an entitled owner. Cafe-wide expenses appear once when the selected scope is All Branches.

### 6.5 Inventory Analytics

The dashboard shows cumulative purchase, usage, waste and adjustment measures, the latest movement date, and waste cost where recorded. Staff handling stock use the authoritative branch balance through manager inventory operations. Historical movement records contribute to the aggregate without changing that balance.

### 6.6 Staff Analytics

The staff ranking uses paid orders attributed to the staff profile linked to the bill issuer when available. The associated metrics describe transaction attribution and can be interpreted in the context of checkout duties. Work hours and service quality are outside the available measures.

### 6.7 Historical Data Analytics

Historical sales and expenses use their recorded dates in the same summaries used by live data. Imported contacts support linkage of historical sales, and analytics-only inventory imports extend the movement history. This provides historical coverage where the source records can be matched and validated.

### 6.8 Current Limitations

Product, customer, inventory and staff rankings cover the recorded lifetime of the selected branch. Historical category attribution, period product and inventory movement trends, customer-product rollups, and favorite-item analyses are deferred. The customer view counts linked customers in a branch scope. The data model does not supply a cafe-wide distinct customer count across multiple branches. Sales and profit ranges are subject to plan history and the custom range is capped at 93 days. Historical completeness depends on the available files, the mappings, and reconciliation of source IDs. Some legacy activity requires backfill or a future reconciled rebuild. Profit interpretation is bounded by source cost and expense coverage. [Analytics architecture](../ANALYTICS_ARCHITECTURE.md) · [Historical import architecture](../IMPORT_ARCHITECTURE.md)

## 7. Testing and Validation

The audited working tree contains **25 test cases** across five files. Eighteen are Node.js integration cases using local Firebase Authentication, Firestore and Next.js HTTP endpoints. The remaining seven are Playwright suite cases. Six exercise rendered browser workflows and one verifies denied analytics reads using a Firebase client and an HTTP request. The import fixture helper registers no cases. The suites use synthetic data. [Test details and commands](report-evidence/VALIDATION.md)

| Test area | Purpose | Result |
| --- | --- | --- |
| ESLint | Validate the static lint rules against the audited repository. | Passed |
| Next.js production build | Compile, check TypeScript and generate pages and route output using Firebase emulator configuration. | Passed |
| Git diff | Check the tracked working-tree diff for whitespace errors. | Passed |
| Firebase emulator and Node.js integration | Verify sale lifecycle and concurrency, stock and retry behavior, tenant/branch access, rollups, expenses and CSV backfill, including import idempotency. | 18 passed across 4 table/sales, 5 aggregation and 9 import cases |
| Playwright suite | Verify rendered dashboard measures, filters, rankings, insights, plan gating and the CSV-to-dashboard flow, plus cross-cafe denial through client and API reads. | 7 passed across 6 analytics cases and 1 import case |

The emulator verifies application behavior and Firestore rule evaluation in a local environment. Cloud index readiness, production performance, usability outcomes, physical printing and financial compliance require separate evidence.

## 8. Current Project Progress

Completed means the scoped implementation has repository evidence. In Progress covers features with a working subset and documented gaps. Planned covers deferred or proposed work.

| Module | Status | Evidence / notes |
| --- | --- | --- |
| Application foundation and authentication | Completed | App Router, client Firebase setup, sign-in, role routing and guards. |
| Onboarding and tenant/branch isolation | Completed | Linked setup transaction, memberships, scoped reads and server authorization. |
| Broader cafe and branch management | In Progress | Branch list and selection are live. Cafe settings and general branch lifecycle are incomplete. |
| Subscriptions | In Progress | Catalog, trial, feature gates and platform controls are live. Durable usage enforcement and recurring charges are deferred. |
| Menu, customers and staff records | Completed | Scoped Firestore services and management views. Employee and customer access provisioning uses trusted setup. |
| POS, dine-in tables and takeaway | Completed | Checkout, unpaid save/reopen, floor occupancy and assigned-branch sales. |
| Orders, bills and receipts | Completed | Paid snapshots, numbering, browser printing and eligible unpaid cancellations. |
| Expense and inventory operations | Completed | Dated expenses, branch ledger and deductions for configured recipes. |
| Recipe management and cost coverage | In Progress | Trusted recipe documents and optional per-item cost snapshots support current checkout. Cafe-facing configuration and fuller cost coverage remain. |
| Descriptive analytics and business insights | Completed | Scoped summaries, dashboards and deterministic insights. |
| Historical CSV import and backfill | Completed | Four CSV record types, reviewed jobs, resumable processing and deduplication. |
| Extended migration tooling | Planned | Excel, automatic rollback, error file downloads, stock reconstruction and background processing. |
| Super Admin | In Progress | Live cafe and subscription controls. Users/imports samples, read-only plan catalog and planned platform settings. |
| Customer workspace | In Progress | Relationship-based access and profile. Personal transaction views remain placeholders. |
| Advanced analytics and reports | Planned | RFM, menu engineering proposal, review NLP, ambience, forecasting, exportable and scheduled reports. |
| Final verification and delivery | In Progress | Local checks in Chapter 7. Cloud setup and final research evaluation remain. |

[Detailed implementation status](IMPLEMENTATION_STATUS.md)

## 9. Challenges Encountered and Solutions

| Technical issue | Implemented response or verification requirement |
| --- | --- |
| Concurrent table access and stale saves | The transaction validates the active order link and revision, and updates the table and order together. |
| Preserving an unpaid sale between sessions | The saved order retains its ID, existing price/cost snapshots and opening number. Payment commits the financial and stock effects. |
| Interrupted or repeated checkout | The server stores the actor, checkout ID and normalized payload hash. A matching replay returns the original receipt. |
| Ingredient shortage and balance reconciliation | The server combines recipe requirements, checks the branch balance and atomically applies valid usage. Manual adjustments retain their signed delta. |
| Analytics read costs | Scoped aggregation and bounded indexed queries reduce repeated source scans. Write fan-out grows with applicable products and ingredients. |
| Expense changes and incomplete cost data | Expense edits reverse previously applied contributions. Profit displays missing cost units and uses clearly defined estimates. |
| Historical migration and record identity | Review revisions, stable markers and a transactional cursor support safe resume. Historical writes preserve live counters, tables and balances. |
| Tenant authorization in trusted code | Rules authorize browser access. Server handlers verify the caller and recheck membership, permissions and relevant scope. |
| Firebase Admin configuration and indexes | Local runs use the explicit demo emulator project. Cloud setup requires application default credentials, target project alignment and deployed indexes. The emulator cannot establish cloud index readiness. |

[Server setup](../../src/services/server/firebaseAdmin.ts) · [Operational indexes](../../firestore.indexes.json) · [Architecture evidence](report-evidence/INVENTORY.md)

## 10. Remaining Work

| Order | Work and dependency | Repository basis |
| --- | --- | --- |
| 1 | Improve estimated cost coverage and design cafe-facing recipe management before interpreting contribution margins. | POS recipe provisioning and profit cost coverage. |
| 2 | Define an evaluation window and aggregation for RFM, and specify a menu engineering analysis after cost coverage improves. | RFM entitlement and customer aggregates. Menu engineering is a proposed extension of the implemented product metrics. |
| 3 | Develop review NLP and ambience metrics once feedback sources and measurement methods are established. | Reviews and Ambience planned routes. |
| 4 | Prepare reconciled historical time series and evaluate sales, order, peak-hour and demand baselines. | Forecasting placeholder and historical backfill design. |
| 5 | Define exports and scheduled reports, and prioritize Excel import, downloadable errors, rollback and other documented import extensions. | Reports placeholder and import delivery notes. |
| 6 | Complete branch management, customer data views and platform user/import/settings workflows. Review durable usage limits and entitlements. | Branch list, customer placeholders, platform routes and subscription design. |
| 7 | Verify cloud credentials, indexes, rules deployment, import retention and recovery. Measure performance and Firebase usage with a representative workload. | Firebase, Firestore, analytics and import architecture notes. |
| 8 | Rehearse with synthetic records, validate the remaining workflows, and complete academic references, evaluation, figures and final documentation. | Existing emulator fixtures, documented local checks and the evidence gaps in Chapters 2 and 7. |

[Project requirements](../PROJECT_REQUIREMENTS.md) · [Plan catalog](../../src/config/plans.ts) · [Import delivery notes](../IMPORT_ARCHITECTURE.md) · [Reports placeholder](../../src/data/mock/modules.ts)

## 11. Future Advanced Analytics

### 11.1 RFM Segmentation

The planned analysis would define **recency** as elapsed time since the last linked purchase, **frequency** as orders within a defined interval, and **monetary value** as net spend within that interval. It would require a repeatable observation window, a policy for scoring customers across branches and evaluation of whether the resulting groups are interpretable. Current customer totals provide initial inputs. A scoring or segmentation pipeline has yet to be implemented. [Analytics architecture](../ANALYTICS_ARCHITECTURE.md) · [Plan catalog](../../src/config/plans.ts)

### 11.2 Menu Engineering

A proposed analysis would classify products by popularity and estimated contribution margin. The four groups are **Stars** (high popularity and margin), **Plowhorses** (high popularity and low margin), **Puzzles** (low popularity and high margin) and **Dogs** (low popularity and margin). The method would require a period-specific product dataset, documented comparison thresholds, and enough cost coverage for interpretable margins. Existing lifetime product rankings are descriptive inputs. The classification is a report proposal, with academic sources to be added. [Product report implementation](../../src/components/analytics/EntityReports.tsx)

### 11.3 Review NLP

The planned review module would connect an approved feedback source and investigate sentiment and recurring themes. Annotation guidelines, language coverage, evaluation against human labels and a policy for handling personal information would be required before reporting findings. The current route identifies the feedback-source dependency. [Review route](<../../src/app/(dashboard)/analytics/reviews/page.tsx>)

### 11.4 Ambience Analytics

A future analysis may relate recorded music conditions, lighting, seating and occupancy to customer feedback or business outcomes such as visits or order volume. The measurement design would need to account for branch, time of day and other plausible confounders. Correlation does not establish causation. The current route requires recorded venue feedback. [Ambience route](<../../src/app/(dashboard)/analytics/ambience/page.tsx>)

### 11.5 Forecasting

The proposed pipeline would evaluate forecasts for sales, order volume, peak hours, product demand and inventory demand. Backfilled sales and operational snapshots can help establish time series. Product and stock demand would require suitable period-level inputs and reliable recipe relationships. Evaluation should compare predictions against simple baselines using chronological holdouts and disclose data gaps and uncertainty. The repository exposes a planned forecasting route. [Forecasting route](<../../src/app/(dashboard)/analytics/forecasting/page.tsx>) · [System architecture](../SYSTEM_ARCHITECTURE.md)

## 12. Project Timeline

The proposed sequence uses milestones and dependencies. Academic dates remain to be supplied.

| Phase | State | Main activities | Exit evidence |
| --- | --- | --- | --- |
| Completed Phase | Achieved at mid-term | Establish authentication, tenant operations, sales, aggregates and bounded CSV import. | Implemented routes and the repository suites. |
| Current Phase | At mid-term | Reconcile the report with the working tree, demonstrate the operational-to-analytics flow and document limitations. | Mid-term report, implementation evidence and rehearsal dataset. |
| Remaining Phase | Proposed | Improve data and cost coverage, implement selected analytical modules, and close prioritized operational gaps. | Validated inputs, implemented analyses and documented method. |
| Testing | Proposed after implementation, with regression checks throughout | Re-run emulator/browser suites, verify cloud configuration, and evaluate analytical results using defined baselines and datasets. | Test records, deployment evidence and evaluation results. |
| Documentation | Proposed alongside testing | Add selected literature, figures, architecture updates and evaluation results. | Final report and traceable appendices. |
| Final Defense | Proposed after validation | Demonstrate the final implementation and explain evaluation, scope and limitations. | Final defense material and working demonstration. |

## 13. Conclusion

TasteTrack demonstrates the technical feasibility of connecting cafe operations to descriptive business intelligence. A saved dine-in order can be reopened and settled, with the resulting receipt, table release, applicable stock movement and analytical updates maintained together. The live dashboards use scoped summaries of sales, expenses and related activity. Reviewed CSV imports make historical sales and movements available to the reporting layer under documented matching and deduplication limits.

The mid-term contribution is a working operational data path with transactional safeguards and traceable reporting. This provides the basis for final-year work on data quality, segmentation, demand forecasting and other analytical methods. Final completion requires broader verification, completed research references and evaluation of the selected advanced features.

## 14. References

References to be finalized using the academic literature selected for the final report.

**Repository and technical documentation**

- TasteTrack repository. *Project requirements* and *role permissions*. [Project requirements](../PROJECT_REQUIREMENTS.md) · [Role permissions](../ROLE_PERMISSIONS.md)
- TasteTrack repository. *Firebase architecture* and *Firestore operational architecture*. [Firebase architecture](../FIREBASE_ARCHITECTURE.md) · [Firestore architecture](../FIRESTORE_ARCHITECTURE.md)
- TasteTrack repository. *Point of sale*, *order architecture*, *billing architecture* and *table operations*. [POS](../POS_ARCHITECTURE.md) · [Orders](../ORDER_ARCHITECTURE.md) · [Billing](../BILLING_ARCHITECTURE.md) · [Tables](../TABLE_OPERATIONS.md)
- TasteTrack repository. *Analytics aggregation* and *historical import*. [Analytics architecture](../ANALYTICS_ARCHITECTURE.md) · [Historical import architecture](../IMPORT_ARCHITECTURE.md)
- The repository's Firestore documentation links are catalogued as technical leads. [Repository source inventory](report-evidence/INVENTORY.md)

## 15. Appendices

| Appendix | Material |
| --- | --- |
| A – Firestore Collection Overview | Collection paths, evidence and relationship diagram. [Collection inventory](report-evidence/INVENTORY.md#firestore-collections-and-paths) · [Relationship diagram](DIAGRAMS.md#7-high-level-firestore-data-relationships) |
| B – Role Permission Matrix | Access by role and entitlement. [Permission matrix](IMPLEMENTATION_STATUS.md#role-permission-matrix) |
| C – Test Summary | Per-suite counts, examples, results and commands. [Validation evidence](report-evidence/VALIDATION.md) |
| D – Key Application Screens | Suggested captures and figure descriptions. [Screenshot checklist](SCREENSHOT_CHECKLIST.md) |
| E – Sample Historical Import Mapping | A synthetic sale, its mapping and expected validation. [Demo mapping](DEMO_SCRIPT.md#sample-historical-import-mapping) |
| F – Current Implementation Status | Live, partial and deferred capability matrix. [Implementation status](IMPLEMENTATION_STATUS.md) |

[Report outline](MIDTERM_REPORT_OUTLINE.md) · [Mid-term defense talking points](DEFENSE_TALKING_POINTS.md) · [Live demo script](DEMO_SCRIPT.md)
