# Subscription architecture

`src/config/plans.ts` holds the typed plan catalog used for public pricing, onboarding, the owner workspace, and platform controls. Choose features with `hasPlanFeature` and read limits with `getPlanLimit`. Enterprise uses null for custom prices and limits.

| Plan | Monthly price | Branches | Staff seats | Analytics history |
| --- | ---: | ---: | ---: | ---: |
| Starter | NPR 1,499 | 1 | 5 | 3 months |
| Growth | NPR 2,999 | 3 | 20 | 12 months |
| Pro | NPR 5,999 | 10 | 75 | 36 months |
| Enterprise | Custom | Custom | Custom | Custom |

`subscriptions/{cafeId}` stores a plan ID, cafe ID, status, catalog price, start date, optional renewal or trial-end date, and timestamps. Status values are trial, active, past due, suspended, and cancelled. Onboarding creates a 14-day trial. When an explicit trial end is absent, the UI derives it from the server-generated start date. Only Super Admin can change a plan or set status to active or suspended in the app. Cafe and subscription statuses are managed independently. A plan change preserves the subscription dates and status.

Subscription status represents service access. The current flow creates no charges, invoices, payments, or renewals. An unset renewal date is displayed as unscheduled.

## Workspace entitlements and usage

The cafe group resolves the selected cafe, its branches, and its subscription once per workspace load. Role and route permissions are evaluated before plan feature access. Owner and cafe admin see a locked panel with the eligible plan tier. Staff navigation is restricted to their operational permissions and the corresponding plan features. Actual enforcement for future data mutations belongs in trusted backend code and Firestore rules.

The subscription panel counts active branches and active or invited staff and cafe-admin seats through scoped Firestore count queries. Owners are excluded from staff seats. Plan limits are displayed. General staff and branch creation and durable usage enforcement are future work.

Future monthly usage can use `usage/{cafeId_YYYY_MM}`. Maintain it incrementally from authoritative events for orders, seats, branches, storage, and imports. Monthly usage must never require loading historical orders.
