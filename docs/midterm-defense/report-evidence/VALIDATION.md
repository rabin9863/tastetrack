# Mid-Term Validation Evidence

Verified on 24 November 2026 against the working tree with Next.js 16.3.3, Node.js 24.5.0, Firebase CLI 14.4.0 and Firestore emulator 1.19.8. The production build ran in emulator mode. The application served localhost on port 3012 and used local Auth and Firestore under `demo-tastetrack`. The Playwright run used its configured single worker and default Chromium. Test data was synthetic.

| Check or suite | Result | Evidence |
| --- | --- | --- |
| Repository lint | Passed | `npm run lint` exited successfully. |
| Production build | Passed | `NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run build` compiled and completed TypeScript, page generation and route output. Network access was required for the configured Google fonts. |
| Tracked diff whitespace | Passed | `git diff --check` exited successfully on the existing tracked changes. |
| Table and sales integration | 4 passed | Table management, save/reopen, stale edits, concurrent table claims, checkout replay, recipe shortage, takeaway queue, unpaid cancellation and cafe/branch access. [Test file](../../../tests/table-operations.test.mjs) |
| Analytics aggregation integration | 5 passed | Paid-only and exactly-once rollups, walk-ins, expenses across scope and date changes, inventory quantities/costs, and role/plan and write restrictions. [Test file](../../../tests/analytics-aggregation.test.mjs) |
| Historical import integration | 9 passed | Historical snapshots, grouping and matching, expense and analytics-only stock imports, date validation, contacts, scoped permissions, retry, chunk resume, line discounts and conflict handling. [Test file](../../../tests/imports.test.mjs) |
| Playwright analytics suite | 6 passed | Overview, filters, totals, ranking pagination, deterministic insights, gating and cross-cafe analytics denial. Five cases use browser pages. One checks the Firestore client and API directly. [Test file](../../../tests/browser/analytics.spec.mjs) |
| Playwright import suite | 1 passed | Upload and review a CSV, confirm it, reopen the job, and check the historical sale on the dashboard. [Test file](../../../tests/browser/imports.spec.mjs) |
| **Integration and Playwright total** | **25 passed** | **18 Node.js integration cases and seven Playwright suite cases**, with zero failures. The shared import fixture registers no test cases. |

### Representative verified behaviors

- Two simultaneous table saves yield one active order. Stale edits are rejected. Reopening preserves saved prices and the order number.
- A configured stock shortage leaves the unpaid table order, customer totals and bill state unchanged. Two concurrent matching checkout requests produce the same successful result.
- Separate takeaway orders can reopen and complete independently. Branch and cross-cafe restrictions prevent unauthorized table access.
- Only eligible paid events produce sales summaries. Expense amendments apply balanced deltas. Rules block untrusted aggregate writes.
- Replayed and overlapping import requests apply each accepted source record once. Historical inventory imports leave the current balance intact.
- Live dashboard reads reflect authorized aggregates. A verified CSV workflow reaches the existing dashboard through the import pipeline.

### Defense material checks

- The sample CSV in the demo script was uploaded, reviewed and confirmed using local fixture data. It produced one order, one bill and NPR 480 in the scoped historical daily sales aggregate. This documentation check is separate from the repository test count.
- All seven Mermaid sources parsed successfully. The Markdown deliverables were checked for local links, section anchors and whitespace.

### Reproduction commands

Run the emulator and the application in separate terminal sessions. The build and runtime both need emulator mode.

```sh
firebase emulators:start --only auth,firestore --project demo-tastetrack
```

```sh
NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run build
NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run start -- --hostname 127.0.0.1 --port 3012
```

```sh
npm run lint
git diff --check
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
  node --test --test-concurrency=1 tests/table-operations.test.mjs tests/analytics-aggregation.test.mjs tests/imports.test.mjs
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
  npx playwright test
```

Production deployment, composite index readiness, human participant results, financial compliance, physical printing and performance benchmarks require independent evidence.
