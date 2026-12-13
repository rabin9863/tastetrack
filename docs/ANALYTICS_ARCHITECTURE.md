# Analytics aggregation

Analytics is derived from paid orders and bills, the current expense ledger, and the immutable inventory movement ledger. The existing operational customer record remains the cafe-wide customer summary. Historical imports and supported rebuilds supplement the live aggregates.

## Collections and keys

Every document has a `cafeId` and `branchId`. IDs are deterministic, length-prefixed tuples of the cafe, branch, and dimensions. The explicit fields below support scoped Firestore queries.

| Collection | Dimension within the cafe and branch | Contents |
| --- | --- | --- |
| `analyticsDaily` | `businessDate` as `YYYY-MM-DD` | Gross and net sales, discount amount and counts, order and bill counts, item quantity, dine-in and takeaway sales, payment totals and counts, linked and walk-in orders, weekday |
| `analyticsMonthly` | `businessMonth` as `YYYY-MM` | Monthly sales totals with the same breakdowns |
| `analyticsHourly` | `hourKey` as `YYYY-MM-DDTHH` | Net sales, paid orders, and item quantity in one Nepal local hour |
| `analyticsProducts` | Menu item ID | Quantity, orders containing the item, net revenue, allocated discount, estimated cost and contribution, latest name and category snapshots, sale dates |
| `analyticsProductDays` | Nepal business date and menu item ID | Day-level units, net revenue, cost, and unpriced units from paid snapshots |
| `analyticsCustomers` | Canonical customer ID | Branch-level recency, orders, visits, spend, discounts and order types for linked customers |
| `analyticsStaff` | Staff profile ID | Checkout actor attribution, orders, revenue, quantities, discounts, order types, and first and last sale |
| `analyticsInventory` | Inventory item ID | Lifetime purchase, usage, waste, adjustment and restoration quantities, known purchase and waste costs, and missing cost quantities |
| `analyticsProfit` | `periodType` and `periodKey` | Daily or monthly revenue, estimated food cost, estimated gross profit, expense categories, and the legacy net-sales-less-expenses field |
| `analyticsEvents` | Cafe, event kind, and mutation ID | Server-only markers for checkout and expense mutations |

Analytics uses Asia/Kathmandu for sale date, month, hour, and weekday. A sale uses the recorded payment time written on the bill. Open time and order numbering can fall on an earlier day. Expenses use their selected Nepal expense date. A cafe-wide expense has a null branch. Future cafe-wide summaries sum branch period records and include the null-branch expense bucket once. RFM uses a selected branch and the canonical paid-visit aggregate.

## Atomic checkout

The server adds a checkout marker and all applicable aggregate writes to the same transaction as the completed order, immutable bill, customer summary, stock movement, and table release. The existing checkout replay returns the original receipt. The marker also rejects the same checkout ID when reused on another order in the same cafe. An open, unpaid, or cancelled order produces no sales rollups.

Sales use the completed line snapshots. A proportional allocation in integer paisa assigns the entire order discount across products. Each distinct product increments `orderCount` once, supporting order penetration. Staff is attributed to the bill issuer only when a staff profile is linked. Walk-ins create no customer rollup.

## Money and estimates

Operational records retain their existing NPR fields. Derived monetary fields explicitly end in `Paisa` and store integer hundredths of an NPR. Inventory quantities end in `Milli` and represent thousandths of the configured unit. Average order value, average selling price, penetration, and margin are computed from totals and counts at read time.

**Net sales less recorded expenses** subtracts the recorded expense ledger from paid net sales. **Estimated gross profit** subtracts estimated food cost from paid net sales. Inventory purchases appear separately in Inventory Analytics. Combining all three cost sources in one subtraction could count ingredient spending twice, depending on how the cafe recorded its expenses.

Overview, Profit and Business Insights use the same reconciliation. Every sales branch-day must match a cost branch-day at the same net revenue. Expense-only rows may exist with zero sales and cost measures. Coverage is priced sold units divided by all sold units. Food cost, gross profit and gross margin require complete, reconciled coverage. A recorded zero cost counts as priced. Partial or entirely unpriced snapshots show coverage and an explanation. Missing or mismatched rollups leave coverage and cost metrics unavailable. An empty sales period has no cost coverage percentage.

## Expenses and inventory

Expense creation adds the contribution to the selected day and month. An edit reverses the latest applied contribution and adds the new contribution, including any category, branch, or date change. Deletion reverses the contribution. A mutation marker makes retries safe. A legacy expense enters analytics on its first successful edit. Deleting an unpublished legacy expense leaves rollups unchanged.

Inventory updates share the same Admin SDK transaction as the movement and branch balance. Manual movement IDs prevent duplicate recording. Opening stock contributes a positive adjustment. Later adjustments contribute the signed difference from the previous balance. Purchase and waste costs use only the recorded cost basis. A legacy unpaid cancellation stock restoration is tracked separately from purchases. Current balances remain in branch inventory.

## Reads, permissions and cost

The standard list service pages at most 20 records plus one look-ahead. Sales period reads use authorized range queries. The period endpoint accepts up to 93 days, queries one day for hourly sales and caps each rollup query at 3,000 returned rows. It requests a shorter range or one branch when that cap would be exceeded. Overview accepts up to 366 custom dates and has separate product and customer highlight bounds. The customer cohort and Menu Engineering also use separate bounded server reads. [Subscription history policy](SUBSCRIPTION_ARCHITECTURE.md#analytics-history) · [Firestore index exemptions](https://firebase.google.com/docs/firestore/query-data/index-overview)

Checkout uses point reads for the current period documents and first/last timestamps on applicable entities. It adds six fixed analytics writes, two per distinct product for lifetime and day-level sales, one per deducted ingredient, and up to two for customer and staff attribution. Direct client writes to rollups, expenses, and stock movements are blocked. Cafe owner/admin reads require the applicable plan feature. Profit remains owner-only, matching existing role permissions. Staff, customers, and platform admins have no tenant analytics grant.

Lifetime product totals use the latest recorded category as display metadata. Menu Engineering reads date-scoped product aggregates. Customer details use the last ten bills in the active branch for recent activity and favorite products. Historical category attribution, lifetime customer-product rollups, and period-specific inventory trends remain future work.

## Future rebuild and reversal

Rebuild into a separate version using a bounded cafe/branch cursor over paid bills, current expenses, and immutable movements. Use bill issue dates and bill snapshots for sales. Reconstruct historical adjustments from ordered movements where a signed delta is unavailable. Check source record counts and reconcile money and quantity totals. Use a maintenance window or explicit replay watermark to prevent concurrent mutations from racing the switch. Reconcile current expense contribution state before enabling live deltas on a rebuilt version. The owner/admin tools bound bill reads to one selected product day or the explicitly selected customer identity group.

A future refund should append its own event linked to the paid bill and reverse the original amounts, allocated discounts, and related counts under a documented period policy. Refunding must preserve the original sale and apply the negative event once.

## Local verification and deployment

Run Auth and Firestore emulators with project `demo-tastetrack` and a Next.js server with `NEXT_PUBLIC_FIREBASE_EMULATORS=true` on port 3012. Run:

```sh
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node --test --test-concurrency=1 tests/*.test.mjs
```

Coordinate application and rules changes so older browser sessions reload to the application with the authorized period endpoint when direct rollup reads close. Use a rollback artifact that supports that endpoint once the new rules are active. Existing composite indexes support the phased analytics queries. Historical backfill is a separate operation.

## Dashboard reads

Overview opens on the current Nepal business day and compares with yesterday. Sales and profit compare equivalent preceding ranges. Month-to-date uses the same elapsed dates from the previous month. A complete previous month uses the full prior calendar month. Sales and Profit Analytics accept up to 93 custom dates within the plan’s history. Hourly sales start with the latest day with recorded sales in the selected range.

All branches is available to owners and cafe admins with a multi-branch plan. Scoped date queries sum every branch aggregate within the cafe. The all-branch profit view includes records with a null branch for cafe-wide expenses exactly once. Single-branch views filter by the selected branch.

Customer, product, inventory, and staff rankings use branch lifetime aggregates. Customer order mix uses the selected dates from daily sales. Canonical customer totals, rankings, and RFM join branch customer aggregates with the cafe profiles in a bounded server read. Staff and inventory names are hydrated for the visible ranking page. Recorded waste cost uses an authorized index aggregate. Inventory exposes cumulative movement quantities and latest movement dates. A historical inventory movement trend requires period inventory aggregates.

Business Insights applies deterministic rules to available aggregates. The order mix, expense change, cost coverage and Star items use the selected periods. High-value At Risk counts use lifetime branch RFM. Peak hour uses the latest day with sales in that range. Product and waste rankings are described as lifetime highlights for the selected branch. Missing data and unavailable features produce no inferred insights.

Dashboard reads add eight composite indexes. Four support cafe-wide daily, monthly, hourly, and profit date queries. Customer indexes support the branch aggregates and targeted merge reconciliation. One inventory index supports waste cost ranking and totals.

### Browser tests

Start Firebase Auth and Firestore with the `demo-tastetrack` project and run the app with `NEXT_PUBLIC_FIREBASE_EMULATORS=true` on port 3012. Install the Playwright Chromium browser with `npx playwright install chromium` if needed. Run:

```sh
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npx playwright test
```

The browser suite seeds aggregate documents directly in the local emulator and checks rendered metrics, zero states, filters, rankings and access. Set `PLAYWRIGHT_BASE_URL` for another localhost port or `PLAYWRIGHT_CHANNEL=chrome` to use installed Chrome.

## Historical backfill

Confirmed [CSV imports](IMPORT_ARCHITECTURE.md) call the live aggregation functions using the normalized historical timestamp. A paid historical bill contributes to daily, monthly, hourly, product, customer, staff, and profit analytics as applicable. Product metrics retain historical snapshots and incremental counts. Imported expenses use the same daily and monthly profit deltas as recorded expenses. Inventory movements apply lifetime movement deltas and preserve the newest recorded movement timestamp. Customer summary dates use the earliest and latest sales from both sources. Processed import markers, the corresponding documents, aggregates, and the job cursor commit atomically for each record.

## Customer identity and cost coverage

A merge rebuilds the selected group’s customer profiles and customer rollups from paid bills without changing the original financial snapshots. Owner/admin reports exclude unresolved phone groups from canonical cohorts. Pro and Enterprise can read [RFM](RFM_ANALYTICS.md) and [Menu Engineering](MENU_ENGINEERING.md) under their existing analytics permissions. Profit coverage uses priced sold units divided by all sold units and works with existing sales and profit rollups. See [Customer identity](CUSTOMER_IDENTITY.md) for cutover and support limits.
