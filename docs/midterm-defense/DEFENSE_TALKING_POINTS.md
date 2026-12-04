# Mid-Term Defense Talking Points

## 30-second project introduction

TasteTrack is a cloud-based restaurant management and business intelligence system designed for cafes in Nepal. Staff can save table or takeaway orders, record payment and issue a receipt. Each completed sale also updates the relevant business summaries. Owners can view sales, stock movement, customer activity and estimated profit, and can bring in older records through a reviewed CSV import. The mid-term implementation delivers these operational and descriptive features. Forecasting and other advanced analyses remain for later development.

## Defense narrative

| Topic | Talking point |
| --- | --- |
| Problem | A cafe sale creates related records for service, payment, customers and stock. When these are maintained independently, managers must reconcile them before interpreting business activity. |
| Difference from a normal POS/RMS | The design treats operations as the source for BI. It maintains cafe- and branch-scoped summaries from completed events and feeds imported historical sales into the same calculations. |
| Architecture | Next.js provides the workspace and Node.js routes. Firebase Auth supplies the identity. Firestore rules govern supported client access. Trusted endpoints verify the caller and use Firebase Admin for compound writes. |
| Strongest implemented workflows | Demonstrate table save/reopen and checkout, then follow the receipt into the dashboard. Show a validated historical CSV extending the visible sales history. |
| Analytics | Net sales and associated measures are derived from paid snapshots. The dashboards read small period or entity records. Business Insights uses fixed computations and entitlement-aware inputs. |
| Security | A UID establishes identity. Membership and document scope establish what the caller can access. Staff sales are limited to assigned branches. Financial and analytics writes use authorized transactions. |
| Testing evidence | Lint, the emulator-mode production build and tracked diff check passed. All 18 Node integration and seven Playwright suite cases passed locally with synthetic data. |
| Limitations | Cost estimates depend on captured inputs and recorded expenses. Entity rankings mostly cover lifetime activity for the selected branch. Imported stock movements leave current balances unchanged. |
| Remaining work | Improve cost coverage, evaluate segmentation and forecasting, develop feedback analytics and strengthen production verification. |

[Validation evidence](report-evidence/VALIDATION.md) · [Implementation status](IMPLEMENTATION_STATUS.md)

## Likely panel questions

| Question | Concise answer |
| --- | --- |
| What is the principal academic contribution? | The project demonstrates a consistent path from restaurant operations and historical records to descriptive BI. The next research step is to evaluate the selected advanced analytical methods using documented inputs and baselines. |
| Why choose Firestore? | Its scoped document queries, composite indexes and transactions fit the current data model. The design also needs careful index planning and introduces a write for each relevant summary dimension. |
| What stops two staff members opening the same table? | The first successful save updates the table and the order together. A competing save sees the active order reference, and a stale update sees a revision conflict. |
| What happens if payment is recorded and the response is lost? | The same checkout ID and matching request identify the original successful transaction. Retrying returns that receipt and avoids issuing another sale. |
| What do you mean by payment recording? | The cashier records Cash, Digital Wallet, QR / Bank or Card. The app treats it as a recorded settlement method. Provider authorization and paid refunds are deferred. |
| What happens if an ingredient runs out? | Checkout checks configured ingredients against the branch balance. A shortage leaves the unpaid order open and the related writes uncommitted. |
| Is estimated operating result the same as gross profit? | Gross profit subtracts captured food cost from net sales. Operating result subtracts recorded expenses from net sales. Cost and expense coverage affect interpretation. |
| How does the dashboard avoid scanning orders? | Paid checkout writes daily, monthly, hourly and applicable entity summaries. Dashboards read scoped summaries, with indexed aggregate queries for selected totals. |
| How do you handle walk-ins? | Walk-ins contribute to sales and order mix. Customer spending, visits and return measures use linked contacts. |
| How do you avoid double-importing a sale? | An import uses a scoped external identity or a file digest and source row as a fallback. The deduplication marker and writes commit together. Changed files without stable IDs have weaker deduplication. |
| Why do imported inventory movements leave balances unchanged? | Historical movement records may be incomplete and current stock may already reflect them. The import records the movement for analytical history while preserving operational stock. |
| What has the browser suite proved? | The existing suite verifies dashboards, filters, plan and tenant access, and import through to the dashboard. Its fixtures are synthetic and its rules run in the emulator. |
| Where is predictive analytics in the title reflected? | The current project is preparing recorded and historical data for it. The forecasting page marks the future pipeline and the report proposes chronological evaluation against simple baselines. |
| Can ambience effects establish causation? | Correlation does not establish causation. Time, branch and other confounding factors must be addressed when interpreting any relationship. |
| What remains before production deployment? | Confirm credentials, cloud rules and index readiness, validate retention and recovery, and measure cost and performance against representative data. |

[Live demo script](DEMO_SCRIPT.md) · [Full report](MIDTERM_REPORT.md)
