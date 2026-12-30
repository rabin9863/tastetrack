# Subscription architecture

`src/config/plans.ts` holds the typed plan catalog used for public pricing, onboarding, the owner workspace, and platform controls. Choose features with `hasPlanFeature` and read limits with `getPlanLimit`. Enterprise uses null for custom prices and limits.

| Plan | Monthly price | Branches | Staff seats | Analytics history |
| --- | ---: | ---: | ---: | ---: |
| Starter | NPR 1,499 | 1 | 5 | 3 months |
| Growth | NPR 2,999 | 3 | 20 | 12 months |
| Pro | NPR 5,999 | 10 | 75 | 36 months |
| Enterprise | Custom | Custom | Custom | No plan cutoff |

`subscriptions/{cafeId}` stores a plan ID, cafe ID, status, catalog price, start date, optional renewal or trial-end date, and timestamps. Status values are trial, active, past due, suspended, and cancelled. Onboarding creates a 14-day trial. When an explicit trial end is absent, the UI derives it from the server-generated start date. Only Super Admin can change a plan or set status to active or suspended in the app. Cafe and subscription statuses are managed independently. A plan change preserves the subscription dates and status.

Subscription status represents service access. The current flow creates no charges, invoices, payments, or renewals. An unset renewal date is displayed as unscheduled.

## Workspace entitlements and usage

The cafe group resolves the selected cafe, its branches and its subscription on load. It observes the selected subscription document so open workspaces update the date controls and feature gates after a plan change. Role and route permissions are evaluated before plan feature access. Staff navigation is restricted to their operational permissions and the corresponding plan features.

The subscription panel counts active branches and active or invited staff and cafe-admin seats through scoped Firestore count queries. Owners are excluded from staff seats. Plan limits are displayed. General staff and branch creation and durable usage enforcement are future work.

Future monthly usage can use `usage/{cafeId_YYYY_MM}`. Maintain it incrementally from authoritative events for orders, seats, branches, storage, and imports. Monthly usage must never require loading historical orders.

## Analytics history

Period analytics include the day that is 3, 12 or 36 calendar months before today in Asia/Kathmandu, respectively, and all eligible days through today. When the target month is shorter, the cutoff uses its last day. Enterprise has no plan cutoff. Report-specific request limits still apply. Presets use the eligible portion of their range. Custom ranges must fit the plan, and prior comparisons appear only when their entire range is eligible. A monthly rollup is eligible only if the complete month fits the allowed range.

Each server request verifies the current active subscription, tenant, role and branch before reading qualifying periods. Direct client reads of daily, monthly, hourly and profit rollups are denied. Profit reports and sales cost reconciliation require an eligible cafe owner. After a downgrade, new server requests use the new plan immediately, and the open workspace adjusts when it receives the updated subscription.

Lifetime customer, product, inventory and staff summaries, including RFM, aggregate recorded activity for the selected branch across its lifetime. The period cutoff applies to date-scoped reports and comparisons. It leaves these feature-gated cumulative summaries and authorized operational bills, orders and import jobs available under their existing permissions.


## Staff and branch capacity

The server reads the cafe subscription in the same Firestore transaction as a capacity-increasing operation. An active plan or unexpired trial is required to add or reactivate an active branch or employment record, reserve a login seat, or grant or change staff permissions. Active employment records and login seats each use the plan staff allowance. Login seats include active or legacy invited Cafe Staff and Cafe Admin memberships and pending setup reservations for new seats. The owner is excluded. Plans with a null limit have unlimited capacity.

An upgrade immediately raises the ceiling on subsequent requests. A downgrade preserves existing branches, employee records, and memberships, including reserved invitations. Current plan features apply immediately. Creation, activation or any other capacity increase in an over-limit category is blocked until the resulting count fits the plan. Revocation, employment deactivation, branch deactivation when operationally safe, and routine metadata edits remain available. Expired invitations retain their reservation until revoked or used after a resend. Subscription billing and payment processing follow the existing application model. [Phase A implementation](V1_PHASE_A.md)
