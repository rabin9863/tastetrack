# TasteTrack deployment readiness

The [v1.0 Phase A checkpoint](V1_PHASE_A.md) records the latest local implementation, verification and staging gates. The cloud inventory below is the November 2026 assessment.

**27 November 2026 · NO-GO for production.** The review covers the working tree on `feature/pos-orders-billing` at `ca4e21b`, including uncommitted milestone files and the local Menu Engineering fix. The configured Firebase target `taste-track-f3182` uses the `(default)` Firestore Native Standard database in Mumbai (`asia-south1`).

## Release gates

| Gate | Evidence and required action |
| --- | --- |
| Menu Engineering query | **Fixed locally.** The original range inherited ascending order and Cloud Query Explain returned `FAILED_PRECONDITION` / `no matching index found`. The candidate explicitly sorts daily totals by `businessDate DESC`. Query Explain confirmed the existing `analyticsDaily(cafeId ASC, branchId ASC, businessDate DESC)` index. The totals are mapped by date, so the change preserves completeness checks, line snapshots, classifications, and contribution margins. The product-day query keeps its ascending order and still needs its declared index. Verify both queries against the real indexes in cloud staging. [Query implementation](../src/services/server/analytics/advanced.ts) · [Firestore query ordering](https://docs.cloud.google.com/firestore/docs/reference/rest/v1/StructuredQuery) |
| Index rollout | **Blocked pending index readiness.** The live recheck found 42 of 48 composites `READY`, six missing composites, two missing field exemptions, and zero cloud-only composites. The manifest is unchanged. Its 48 composites and 14 field overrides fit the limits of 200 each on Spark. No changes were deployed. |
| Recovery | **Blocked on a verified Spark recovery point.** The owner chose to stay on Spark. Managed recovery is unavailable. The encrypted logical tool passed emulator and negative tests. A quota-approved real export and verified production recovery procedure remain pending. [Spark recovery](SPARK_BACKUP_RECOVERY.md) |
| Release artifact and staging | **Blocked pending isolation and hosting verification.** The assessed staging project has two existing Auth users and one Realtime Database instance. Firestore remains disabled. Validate ownership/use, authorize the setup, and verify a protected Node host and stage-only ADC. [Staging setup](STAGING_SETUP.md) |

Cloud checks used authenticated metadata reads, an Auth user count, project IAM permission checks and planner-only queries with a synthetic cafe ID. The logical restore rehearsal used synthetic data in disposable localhost emulators. No cloud deployment, billing change, cloud resource creation, production export, customer merge, backfill or record write was performed. Commands that change cloud state are for a future approved release or recovery window.

## Firestore index audit

All 48 declarations are unique and collection-scoped. The table accounts for all 42 deployed composites. Every key starts with `cafeId ASC`. `b` denotes `branchId ASC`, an unmarked field is ascending, and `↓` denotes descending.

| Collection | Ready keys after `cafeId` | Count |
| --- | --- | ---: |
| customers | `phoneNumber`, `createdAt↓`, `status + createdAt↓` | 3 |
| importJobs | `createdAt↓` | 1 |
| categories | `sortOrder` | 1 |
| menuItems | `createdAt↓` with no filter, `status`, `categoryId`, or both `categoryId + status` as prefixes | 4 |
| staffProfiles | `createdAt↓`, `branchIds ARRAY_CONTAINS + createdAt↓` | 2 |
| inventoryItems | `createdAt↓`, `status + createdAt↓` | 2 |
| expenses | `expenseDate↓` with no filter, `b`, `category`, or both `b + category` as prefixes | 4 |
| inventoryTransactions | `b + inventoryItemId + occurredAt↓` | 1 |
| orders | `b + createdAt↓`, `b + status + createdAt↓`, `b + paymentMethod + createdAt↓`, `b + status + paymentMethod + createdAt↓`, `b + status + orderType + createdAt↓` | 5 |
| bills | `b + issuedAt↓`, `b + paymentMethod + issuedAt↓` | 2 |
| tables | `b + sortOrder` | 1 |
| analyticsDaily | `b + businessDate↓`, `businessDate↓` | 2 |
| analyticsMonthly | `b + businessMonth↓`, `businessMonth↓` | 2 |
| analyticsHourly | `b + hourKey↓`, `hourKey↓` | 2 |
| analyticsProducts | `b + unitsSold↓` | 1 |
| analyticsCustomers | `b + totalSpentPaisa↓`, `b + lastVisitAt↓`, `b + totalOrders↓`, `b + totalSpentPaisa↓ + totalVisits↓` | 4 |
| analyticsStaff | `b + orderCount↓` | 1 |
| analyticsInventory | `b + lastMovementAt↓`, `b + wasteCostPaisa↓` | 2 |
| analyticsProfit | `b + periodType + periodKey↓`, `periodType + periodKey↓` | 2 |

No composite was confirmed obsolete. The customer order-count and spend-plus-visits composites have no current candidate query counterpart. Keep them for prior-release compatibility until traffic evidence and the rollback window support a separate deletion review. Customer and bill equality composites that can use index merging are still declared, and a planner fallback by itself is insufficient evidence to remove them. Document-ID lookups use the primary index.

| Collection group | Query scope | Ordered fields | Cloud status and purpose |
| --- | --- | --- | --- |
| `customers` | `COLLECTION` | `cafeId ASC, status ASC, phoneNumber ASC` | Missing. Exact identity lookup uses two status values and four phone formats. Planning passed via the cafe/phone composite and the status single-field index. |
| `bills` | `COLLECTION` | `cafeId ASC, customerId ASC` | Missing. Paid history for a merge. Planning passed via automatic single-field indexes. |
| `analyticsCustomers` | `COLLECTION` | `cafeId ASC, customerId ASC` | Missing. Select branch rollups for a merge. Planning failed with the wildcard single-field exemption. |
| `analyticsProductDays` | `COLLECTION` | `cafeId ASC, branchId ASC, businessDate ASC` | Missing. Product-day range and single-day rebuild lookup. The range failed to plan. Recheck the equality-only rebuild query once its automatic single-field indexes are exempted. |
| `bills` | `COLLECTION` | `cafeId ASC, branchId ASC, customerId ASC, issuedAt DESC` | Missing. Branch customer detail across canonical and alias IDs. Planning failed. |
| `bills` | `COLLECTION` | `cafeId ASC, branchId ASC, issuedAt ASC` | Missing. Rebuild product history from bills in a Nepal business-day range. Planning failed. |

The live planner recheck separates four functional gaps from two definitions that currently have a working fallback. Customer history, merge rollup lookup, the Menu Engineering product-day range and rebuild bill scans returned `FAILED_PRECONDITION`. Keep the two equality composites in the reviewed release manifest for predictable plans and parity. They are not currently blocking their specific query shapes. The fixed descending daily query continues to plan on the live ready index.

The candidate has 14 empty single-field overrides. The 12 deployed matches are `json` on `importRaw`, `importRecords`, and `importReports`, plus `*` on `analyticsDaily`, `analyticsMonthly`, `analyticsHourly`, `analyticsProducts`, `analyticsCustomers`, `analyticsStaff`, `analyticsInventory`, `analyticsProfit`, and `analyticsEvents`. JSON blobs are read by ID. The database-wide default is separate from the 14 overrides. No TTL policy was listed. [Index definition reference](https://firebase.google.com/docs/reference/firestore/indexes)

| Collection group | Field | Query scopes and modes | Cloud status and purpose |
| --- | --- | --- | --- |
| `analyticsProductDays` | `*` | `indexes: []`, excluding all automatic single-field modes | Missing. Reduces rollup write fan-out. Live Query Explain planned the day rebuild equality lookup from automatic single-field indexes. Build the composite before applying the exemption, then recheck both day query shapes. |
| `customerPhoneIndex` | `*` | `indexes: []`, excluding all automatic single-field modes | Missing. Reduces unused index entries. The candidate always reads reservations by document ID, which remains indexed. The exemption does not change phone uniqueness, which the server enforces transactionally. |

Both overrides are part of the candidate's index configuration and limit automatic index storage. They are performance settings. The four rejected query shapes need usable composite indexes.

## Security rules and application compatibility

The deployed release `cloud.firestore` points to ruleset `34fbd9fb-4f5f-4cc8-98e8-977bb0ff74d1`, updated 18 November 2026 at 15:56 Nepal time. SHA-256 of the deployed source is `8d13f8e789650ae7318c3ea8740756a47fc9d3f8f8c683534899f0ebc2d1d1cc`. The candidate source hash is `42e82c722fe8421d722d9f09126c0f43ed6fd6f17b4e320ea0b7976c0c948cbc`. The deployed source also differs from Git HEAD.

- The actual deployed rules permit bounded tenant reads and client customer creates and manager updates. The deployed update validator tolerates existing import provenance fields. The candidate preserves scoped customer reads and removes direct client creates and updates. Staff creation and manager changes go through the authenticated `/api/customers` route. Old clients can fail those operations as soon as the candidate rules take effect.
- The candidate explicitly denies client access to `analyticsProductDays`, `customerIdentityState` and `customerPhoneIndex`. Import job documents and descendants are already explicitly denied in the deployed rules. The diff leaves existing order, bill, table, and analytics rules intact. The Admin SDK bypasses Firestore rules, so check the server role, cafe, branch, and plan enforcement independently.
- The old rules only accept an enumerated set of customer fields plus import provenance on updates. Candidate-created or normalized profiles add `normalizedPhone`, and merged records add alias fields and a new status. Reinstating the old rules would reopen a direct creation path that bypasses phone reservations and could reject updates to candidate-written profiles. The production rollback therefore retains the hardened customer rules. Rehearse the fallback app with those rules and candidate-written data before cutover.
- Customer creation, editing and imports use the same per-cafe phone reservation. Manager-only merge resolves canonical IDs and refuses conflicts. The checkout routes enforce actor, tenant, assigned branch, subscription and open-order revision as applicable. POS and takeaway checkout and table settlement resolve attached aliases before writing the paid bill, stock movements and rollups. Older app handlers can lose alias resolution or omit product-day rollups. Test open table and takeaway orders created on the prior app and paid on the candidate. Confirm foreign-cafe denial in the Admin routes and in browser Firestore reads.

## Staging and hosted runtime

The owner designated `taste-track-5af3b` for assessment. The project is on Spark and is separate from production. It has an existing web app, two Auth users and a Realtime Database instance. The Firestore API is disabled and its default rules release is absent. Its existing application use, protected host and hosted Admin identity remain unverified. Confirm isolation with the owner before activating it.

The new [staging template](../.env.staging.example) and Firebase guards require explicit environment intent, pin public project/app IDs and verify the registered API key. The backend also validates runtime intent against the built public settings. The current app has no Firebase Storage operations or bucket requirement. See [staging assessment and approvals](STAGING_SETUP.md) and [Spark compatibility](SPARK_COMPATIBILITY.md).

## Operator setup and read-only capture

Run commands in Bash from the repository root. Use a private evidence directory outside Git. The signed-in Firebase CLI user could read staging metadata and the production index inventory. Use separately authorized credentials for any future deploy operation.

```bash
set -euo pipefail
umask 077
PROD_PROJECT='taste-track-f3182'
FIRESTORE_DB='(default)'
FIRESTORE_LOCATION='asia-south1'
EVIDENCE_DIR="$(mktemp -d "${TMPDIR:-/tmp}/tastetrack-release.XXXXXX")"
gcloud auth list --filter=status:ACTIVE --format='value(account)'
git status --short
git rev-parse HEAD
shasum -a 256 firestore.rules firestore.indexes.json

google_get() {
  local token
  token="$(gcloud auth print-access-token)" || return
  printf 'Authorization: Bearer %s\n' "$token" |
    curl --silent --show-error --fail-with-body --header @- "$1"
}

capture_index_metadata() {
  local project="$1" folder="$2" db_base
  mkdir -p "$folder"
  db_base="https://firestore.googleapis.com/v1/projects/$project/databases/$FIRESTORE_DB"
  google_get "$db_base" > "$folder/database.json" || return
  google_get "$db_base/collectionGroups/-/indexes" > "$folder/indexes.json" || return
  google_get "$db_base/collectionGroups/-/fields?filter=indexConfig.usesAncestorConfig%3Dfalse%20OR%20ttlConfig%3A%2A" > "$folder/fields.json" || return
  jq -es 'all(.[]; (.nextPageToken // "") == "")' "$folder/indexes.json" "$folder/fields.json" >/dev/null
}

capture_firestore() {
  local project="$1" folder="$2" rules_base ruleset
  capture_index_metadata "$project" "$folder" || return
  rules_base='https://firebaserules.googleapis.com/v1'
  google_get "$rules_base/projects/$project/releases/cloud.firestore" > "$folder/release.json" || return
  ruleset="$(jq -er '.rulesetName' "$folder/release.json")" || return
  google_get "$rules_base/$ruleset" > "$folder/ruleset.json" || return
  jq -e '.source.files | length == 1 and .[0].name == "firestore.rules"' "$folder/ruleset.json" >/dev/null || return
  jq -ej '.source.files[0].content' "$folder/ruleset.json" > "$folder/firestore.rules"
}

capture_firestore "$PROD_PROJECT" "$EVIDENCE_DIR/before"
diff -u "$EVIDENCE_DIR/before/firestore.rules" firestore.rules || test "$?" -eq 1
gcloud firestore backups schedules list --project="$PROD_PROJECT" --database="$FIRESTORE_DB"
gcloud firestore backups list --project="$PROD_PROJECT" --location="$FIRESTORE_LOCATION"
gcloud firestore fields ttls list --project="$PROD_PROJECT" --database="$FIRESTORE_DB"
```

Check the release ID, index and field settings, TTLs and database identity again just before cutover. Keep the untouched `before` directory with the release evidence. Record an owner and the actual URLs or deployment IDs for the candidate and prior production deployments.

### Index readiness commands

Capture the target after each index rollout in a new evidence folder. The gate below matches group, scope, ordered fields and index modes, validates the implicit document ID sort, and checks that every requested override is active. The first production pass uses the interim manifest described in step 3. The final staging and production gates use the full manifest. Review any extra cloud definitions separately and preserve them during rollout.

```bash
# Set TARGET_PROJECT to the verified staging or approved production project.
: "${TARGET_PROJECT:?Set the exact Firebase project ID}"
INDEX_CHECK_DIR="$(mktemp -d "$EVIDENCE_DIR/index-check-$TARGET_PROJECT.XXXXXX")"
capture_index_metadata "$TARGET_PROJECT" "$INDEX_CHECK_DIR"
gcloud firestore operations list --project="$TARGET_PROJECT" --database="$FIRESTORE_DB"

jq -e --slurpfile live "$INDEX_CHECK_DIR/indexes.json" \
  --slurpfile overrides "$INDEX_CHECK_DIR/fields.json" '
  def signature:
    [.collectionGroup, .queryScope, [.fields[] | [.fieldPath, (.order // .arrayConfig)]]];
  def with_doc_id:
    if .fields[-1].fieldPath == "__name__" then .
    else .fields += [{fieldPath: "__name__", order: (.fields[-1].order // "ASCENDING")}]
    end;
  . as $desired
  | [($live[0].indexes // [])[] | . + {collectionGroup: (.name | split("/") | .[-3])}] as $deployed
  | ([
      ($desired.indexes[] | with_doc_id | signature) as $index
      | select(any($deployed[]; signature == $index and .state == "READY") | not)
      | {index: $index, problem: "absent or not READY"}
    ] + [
      $desired.fieldOverrides[] as $field
      | ("/collectionGroups/" + $field.collectionGroup + "/fields/" + $field.fieldPath) as $path
      | select(any(($overrides[0].fields // [])[];
          (.name | endswith($path)) and (.indexConfig != null)
          and (.indexConfig.usesAncestorConfig != true) and (.indexConfig.reverting != true)
          and ((.indexConfig.indexes // []) == $field.indexes)) | not)
      | {override: $path, problem: "absent, reverting, or mismatched"}
    ]) as $issues
  | if ($issues | length) == 0 then true else $issues, false end
' "${INDEX_MANIFEST:-firestore.indexes.json}"
```

Index deployment starts asynchronous builds. Require the JSON check to return `true` and ensure operations for the target indexes or fields completed without errors. During staging, run both Menu Engineering queries and reconcile actual counts. Recheck the deployed plan for the daily query before app promotion. The default below matches the fixed query. Set `ORDER_DIRECTION=IMPLICIT` only to reproduce the original failure. Planning-only Query Explain uses IAM and typically bills one read. Test browser rules separately. [Query Explain](https://firebase.google.com/docs/firestore/query-explain)

```bash
ORDER_DIRECTION="${ORDER_DIRECTION:-DESCENDING}"
jq -n --arg direction "$ORDER_DIRECTION" '
  def str($v): {stringValue:$v};
  def filter($f; $op; $val): {fieldFilter:{field:{fieldPath:$f},op:$op,value:str($val)}};
  {structuredQuery:{from:[{collectionId:"analyticsDaily"}],where:{compositeFilter:{op:"AND",filters:[
    filter("cafeId";"EQUAL";"__tastetrack_readonly_index_probe__"),
    filter("branchId";"EQUAL";"__tastetrack_readonly_index_probe__"),
    filter("businessDate";"GREATER_THAN_OR_EQUAL";"2026-11-24"),
    filter("businessDate";"LESS_THAN_OR_EQUAL";"2026-11-26")
  ]}},select:{fields:[{fieldPath:"businessDate"},{fieldPath:"itemQuantity"}]}},explainOptions:{analyze:false}}
  | if $direction == "IMPLICIT" then . else
      .structuredQuery.orderBy = [{field:{fieldPath:"businessDate"},direction:$direction}]
    end
' > "$EVIDENCE_DIR/menu-plan.json"
printf 'Authorization: Bearer %s\n' "$(gcloud auth print-access-token)" |
  curl --silent --show-error --fail-with-body --header @- --header 'Content-Type: application/json' \
    --data-binary @"$EVIDENCE_DIR/menu-plan.json" \
    "https://firestore.googleapis.com/v1/projects/$TARGET_PROJECT/databases/$FIRESTORE_DB/documents:runQuery"
```

After an approved index rollout, this planner-only matrix must succeed on the target. It uses synthetic IDs and covers the six missing composite shapes and the product-day equality lookup affected by its exemption. Also run the actual customer, product history and Menu Engineering paths with synthetic staging data.

```bash
TARGET_PROJECT="$TARGET_PROJECT" node --input-type=module <<'NODE'
import {execFileSync} from "node:child_process";
const project = process.env.TARGET_PROJECT;
if (!project) throw new Error("Set the verified Firebase project first.");
const token = execFileSync("gcloud", ["auth", "print-access-token"], {encoding:"utf8"}).trim();
const id = "synthetic-index-readiness";
const field = (fieldPath, op, value) => ({fieldFilter:{field:{fieldPath},op,value}});
const string = (stringValue) => ({stringValue});
const equal = (name, value = id) => field(name, "EQUAL", string(value));
const inValues = (name, values) => field(name, "IN", {arrayValue:{values:values.map(string)}});
const order = (fieldPath, direction) => [{field:{fieldPath},direction}];
const base = [equal("cafeId"), equal("branchId")];
const aliasIds = inValues("customerId", [id, id + "-alias"]);
const productDates = [field("businessDate","GREATER_THAN_OR_EQUAL",string("2026-11-24")),
  field("businessDate","LESS_THAN_OR_EQUAL",string("2026-11-26"))];
const issued = [field("issuedAt","GREATER_THAN_OR_EQUAL",{timestampValue:"2026-11-24T18:15:00Z"}),
  field("issuedAt","LESS_THAN",{timestampValue:"2026-11-25T18:15:00Z"})];
const queries = [
  ["Phone identity","customers",[base[0],inValues("status",["active","inactive"]),
    inValues("phoneNumber",["+9779812345678","9779812345678","9812345678","09812345678"])]],
  ["Merge bills","bills",[base[0],aliasIds]],
  ["Merge rollups","analyticsCustomers",[base[0],aliasIds]],
  ["Customer history","bills",[...base,aliasIds],order("issuedAt","DESCENDING")],
  ["Product range","analyticsProductDays",[...base,...productDates],order("businessDate","ASCENDING")],
  ["Product day lookup","analyticsProductDays",[...base,equal("businessDate","2026-11-26")]],
  ["Rebuild bills","bills",[...base,...issued]],
];
const url = "https://firestore.googleapis.com/v1/projects/" + project + "/databases/(default)/documents:runQuery";
for (const [label, collectionId, filters, orderBy] of queries) {
  const response = await fetch(url, {method:"POST", signal:AbortSignal.timeout(15_000),
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:JSON.stringify({explainOptions:{analyze:false},structuredQuery:{
      from:[{collectionId}],where:{compositeFilter:{op:"AND",filters}},orderBy,
    }}),
  });
  const body = await response.json();
  const plan = Array.isArray(body) && body.at(-1)?.explainMetrics?.planSummary?.indexesUsed;
  if (!response.ok || !plan) process.exitCode = 1;
  console.log(label, response.status, plan ? [...new Set(plan.map((index) => index.properties))] : "No verified plan");
}
NODE
```

## Backup and recovery on Spark

The owner elected to remain on **Spark**. The production database remains Native Standard, billing is unlinked, and PITR is disabled. No managed backup, schedule, completed export in the returned operations list, or project bucket was found. Managed export/import and PITR are unavailable. Production access in this review stayed read-only.

The [Spark recovery runbook](SPARK_BACKUP_RECOVERY.md) specifies an authenticated, encrypted logical archive with complete discovery and per-collection counts. The utility supports ordinary Firestore reads for a future approved cloud export and has a local-only restore path. It was tested with mock API responses and synthetic emulator data, including typed values, missing-parent traversal, incomplete export, corrupted archives, interrupted restore and conflict protection. It has never been run against production.

A verified Spark recovery point remains a production gate. The owner must authorize the source read principal, formal recovery destination and production rehearsal, confirm the daily quota and one-hour snapshot feasibility, and record RPO/RTO and reconciliation evidence. A local-only restore does not prove production recovery. Preserve Auth, IAM, rules, indexes, configuration and application release evidence separately.

## Staged deployment

1. **Freeze the release candidate.** Include the reviewed Menu Engineering fix and both regression checks. Record the complete candidate's immutable SHA and validate that tree with synthetic emulator fixtures. Preserve the approved app build artifacts and prior release references.

   ```bash
   npm ci
   npm run lint
   git diff --check
   NEXT_PUBLIC_TASTETRACK_ENV=emulator TASTETRACK_ENV=emulator NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run build
   npm exec -- tsc --noEmit --strict
   # Terminal 1
   firebase emulators:start --only auth,firestore --project demo-tastetrack
   # Terminal 2
   NEXT_PUBLIC_TASTETRACK_ENV=emulator TASTETRACK_ENV=emulator NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run start -- --hostname 127.0.0.1 --port 3012
   # Terminal 3
   export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
   node --test --test-concurrency=1 tests/*.test.mjs
   npx playwright test
   ```

2. **Cloud staging.** Complete staging preflight first. Run the commands below only in the approved isolated Firebase project, with the operator granted Firestore Index Admin and Firebase Rules deploy permission scoped to staging. Create the composites and wait for readiness before applying the field exemptions. Publish candidate rules and verify the app against real Cloud Firestore. Use synthetic fixtures for both subscription tiers, legacy customer rows and open-order snapshots, and an existing import job with progress. Rehearse the identity-safe rollback. Approve the separate Spark recovery procedure before handling any real data.

   ```bash
   : "${STAGE_PROJECT:?Set the isolated staging Firebase project ID}"
   test "$STAGE_PROJECT" != "$PROD_PROJECT"
   TARGET_PROJECT="$STAGE_PROJECT"
   # Use the same two index phases described in step 3, with this TARGET_PROJECT.
   ```

   After the staging index readiness gate passes, apply the candidate rules.

   ```bash
   test "$STAGE_PROJECT" != "$PROD_PROJECT"
   firebase deploy --only firestore:rules --project "$STAGE_PROJECT" --non-interactive
   capture_firestore "$STAGE_PROJECT" "$EVIDENCE_DIR/stage-rules"
   cmp firestore.rules "$EVIDENCE_DIR/stage-rules/firestore.rules"
   ```

   If Vercel is confirmed, launch the candidate from the approved, separately linked staging app project. Confirm its environment points to `$STAGE_PROJECT` before running this command. Use the provider equivalent if the verified host is different.

   ```bash
   : "${VERCEL_SCOPE:?Set the approved Vercel account or team slug}"
   vercel deploy --scope "$VERCEL_SCOPE"
   # Open the returned staging URL and run the smoke checklist.
   ```

3. **Production recovery point and index rollout.** After staging passes, capture fresh production metadata and obtain an authorized, verified Spark recovery point before any production deployment action. Review any unexpected drift before proceeding. Use these two index phases for both targets. Build the composites first, preserving deployed index and TTL settings. Apply the full manifest only after the composites are `READY`, so the product-day composite is usable before its wildcard exemption takes effect. Omit `--force` and retain compatibility indexes. Set `TARGET_PROJECT="$PROD_PROJECT"` for production only after owner approval.

   ```bash
   : "${TARGET_PROJECT:?Set the verified staging or separately approved production target}"
   INDEX_MANIFEST="$EVIDENCE_DIR/index-additions.json"
   jq '.fieldOverrides |= map(select(.fieldPath != "*" or
     (.collectionGroup != "analyticsProductDays" and .collectionGroup != "customerPhoneIndex")))' \
     firestore.indexes.json > "$INDEX_MANIFEST"
   cat > "$EVIDENCE_DIR/firebase.index-additions.json" <<'JSON'
   {"firestore":{"indexes":"index-additions.json"}}
   JSON
   (
     cd "$EVIDENCE_DIR"
     firebase deploy --config firebase.index-additions.json --only firestore:indexes \
       --project "$TARGET_PROJECT" --non-interactive
   )
   ```

   Run the index readiness commands against `$INDEX_MANIFEST`. When every composite is ready, deploy the complete manifest and re-run readiness and the query planner check.

   ```bash
   unset INDEX_MANIFEST
   firebase deploy --only firestore:indexes --project "$TARGET_PROJECT" --non-interactive
   ```

4. **Prepare the hosted app.** Once the host is confirmed, build from the reviewed commit with production settings and keep the deployment URL protected and unpromoted. Record the current app deployment ID and a staging-tested, identity-safe fallback. The example below applies only to a verified Vercel project. For another host, record its upload, promotion and rollback commands in the release ticket. [Vercel deployment](https://vercel.com/docs/cli/deploy)

   ```bash
   # Run in the verified linked production app worktree after approval.
   : "${VERCEL_SCOPE:?Set the approved Vercel account or team slug}"
   : "${PROD_APP_URL:?Set the current production app URL}"
   vercel inspect "$PROD_APP_URL" --scope "$VERCEL_SCOPE"
   vercel deploy --prod --skip-domain --scope "$VERCEL_SCOPE"
   # Record the resulting deployment URL as CANDIDATE_DEPLOYMENT_URL.
   ```

5. **Coordinated cutover.** Record the responsible operator for the rules release, app promotion and rollback. Drain sales in flight and pause imports, remediation, customer writes and other app mutations at the agreed maintenance boundary. Verify the recovery point still meets the approved data-loss window. A maintenance page can stop hosted requests but cannot revoke legacy browser access to Firestore. Keep the candidate URL protected and its writes paused until the new rules have propagated. The new rules close the legacy client path. Existing server endpoints require their own maintenance control.

   ```bash
   firebase deploy --only firestore:rules --project "$PROD_PROJECT" --non-interactive
   capture_firestore "$PROD_PROJECT" "$EVIDENCE_DIR/after"
   cmp firestore.rules "$EVIDENCE_DIR/after/firestore.rules"
   ```

   Wait for rule propagation and confirm the active candidate source before promotion. Google documents up to one minute for new queries and listeners and up to ten minutes for existing listeners. Allow the full window before reopening writes. Verify a fresh authorized session and supported read-only checks from the promoted app, and require a full reload on cashier devices. Reopen workflows in order of criticality, starting with POS. Production migrations, imports and mutating smoke cases need their own authorization. [Firebase rule propagation](https://docs.cloud.google.com/firestore/native/docs/security/get-started) · [Vercel promotion](https://vercel.com/docs/cli/promote)

   ```bash
   : "${CANDIDATE_DEPLOYMENT_URL:?Set the staged production deployment URL}"
   vercel promote "$CANDIDATE_DEPLOYMENT_URL" --scope "$VERCEL_SCOPE"
   vercel inspect "$PROD_APP_URL" --scope "$VERCEL_SCOPE"
   ```

## Customer identity migration and import controls

- A read-only duplicate review groups by normalized Nepal mobile per cafe. The exact lookup covers four common stored formats and prior punctuation via a fallback scan until `customerIdentityState/{cafeId}.exactLookupReady` is set. That flag certifies exact lookup coverage. Duplicate groups and conflicting reservations can still exist. An inactive customer keeps its reservation, and a matching phone grants no Auth account or cafe access.
- Inventory the cafes by customer count and identify unresolved duplicates, invalid numbers, divergent global user links, conflicting index owners and affected reports. Persist counts and record IDs only in restricted evidence. The in-app review scans a maximum of 5,000 profiles and displays the first 100 groups; the API returns 409 above its scan cap. Large cafes with no valid readiness state can also block phone lookup and phone-based import review. Require a cafe-owner decision on canonical IDs and a separate approved migration plan for out-of-cap or conflicting records.
- After a separate production authorization and recovery point, run one cafe at a time. In **Customers → Review duplicate phones**, reconcile each approved group individually and keep before/after evidence for the canonical profile, aliases, phone reservation and branch rollups. The merge rejects conflicting global user links, conflicting reservations, changed groups, and groups beyond 25 identities, 1,500 bills or 300 existing aggregate rows. It rebuilds paid history from bills and replaces customer rollups. Original bills and orders retain their IDs and customer references. Confirm totals, alias links, business dates and future checkout resolution. There is no unmerge endpoint.
- With separate approval, **Backfill phone index** scans the cafe on every request and advances unique phones in pages of 200 using its returned cursor. It normalizes both phone fields, skips ambiguous groups, and preserves conflicting reservations. Stop and reconcile any conflicts or scan-limit errors. Confirm stored state against actual lookups and repeat the read-only review. Phone lookup itself is read-only. Normal creation, some updates and sales import can write identity metadata lazily, which matters when rehearsing rollback. [Customer identity design](CUSTOMER_IDENTITY.md)
- Historical imports write orders, bills, customers or other operational records and analytics in resumable per-record transactions. Use stable external IDs for overlapping uploads. Exact file replay is idempotent, and a changed file without stable IDs can duplicate rows. Pause existing jobs at confirmed cursor boundaries and verify an old staged review/resume on a synthetic copy first. No automatic undo is available. No TTL was found for `importRaw.expiresAt`. The code stamps a 30-day expiry value on raw chunks. Before accepting production CSV uploads, approve restricted retention and cleanup for raw, staged and report data, including backups. Automatic TTL can delete already-expired documents and requires a separate approval. [Import architecture](IMPORT_ARCHITECTURE.md)
- Older paid sales can have daily totals without `analyticsProductDays`. Menu Engineering withholds classification on mismatched dates. An approved rebuild operates one day at a time, checks paid bill units against daily totals, and caps work at 400 bills and 400 product writes. Leave historical gaps visible until approved reconciliation. [Menu Engineering](MENU_ENGINEERING.md)

## Expected Firestore costs

Budget against Spark's usage limits in `asia-south1`. Current usage and forecast traffic are unverified. The eligible database has 50,000 reads, 20,000 writes and 20,000 deletes per day, 1 GiB storage and 10 GiB monthly outbound transfer. Exhausting quota can interrupt app operations. Include rule-dependent reads, query minimums, retries and index reads. [Firestore usage and limits](https://firebase.google.com/docs/firestore/quotas)

| Workload | Sizing basis |
| --- | --- |
| Customers and POS picker | Core list pages return up to 21 documents for 20 rows. A phone lookup reads access documents, the reservation, state and exact matches. The uncertified fallback can read 5,001 customer rows per lookup attempt. Include profile reads, repeated lookups and transaction contention. |
| Paid POS, takeaway and table checkout | Start with 9 write operations for counter, order, bill, idempotency event, daily/monthly/hourly and two profit buckets. Add 2 per order line for product aggregates, 2 for a linked customer, 1 for linked staff, 1 for a released table and generally 3 per distinct stocked ingredient for balance, movement and aggregate. Reads also include authorization, snapshots, recipe/stock and retries. Unpaid saves have a different, smaller transaction shape. |
| Historical Import | Count upload and review chunks, reference and idempotency-marker reads, job updates, normalized report storage and each source record's writes. A sale import uses the checkout aggregates plus paid order and bill, job cursor and one or two markers, without counter, table or stock writes. Cost and latency rise when phone resolution falls back to a cafe scan for each processed record. |
| RFM and Customer Analytics | Each cohort fetch reads up to 5,001 profiles and 5,001 branch rollups, plus typically six authorization/branch/subscription reads. The profile RFM request computes the full cohort. Separate summary and RFM requests may repeat those reads. |
| Menu Engineering | A report fetches up to 6,001 product-day rows plus daily total documents and access reads. A rebuild adds up to 401 bills and 401 existing product-day reads, the daily total, and up to 400 writes/deletes on successful reconciliation. |
| Profit Analytics | Reads the current and prior profit windows plus current sales-period documents. Daily, monthly and All Branches views have different cardinalities. Use page count and returned documents per filter. |
| Recovery | Logical export uses Firestore reads, discovery and outbound transfer. Measure actual quota headroom for a full run. The local restore runs only on a disconnected emulator target. |

Use Firestore monitoring to retain headroom for the logical export, product-day reads, checkout transactions and imports. Spark quotas reset daily for operations. A large export can consume reads that live checkout and reports need. Preserve a verified recovery point before production changes.

## Validation results

| Check | Result on the reviewed working tree |
| --- | --- |
| Lint | `npm run lint` passed. |
| Strict TypeScript | `npm exec -- tsc --noEmit --strict` passed. |
| Production build | `NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run build` passed on Next.js 16.3.3 and Node 24.5.0. Served the built app locally and exercised its API routes against the emulators. |
| Firestore SDK query regression | The isolated spec failed on the original query for the descending-order assertion and passed after the fix. It asserts both query shapes and the matching manifest entry using the real SDK query objects. [Query regression](../tests/browser/menu-engineering-query.spec.ts) |
| Emulator integration and backup | 4 December 2026: 34 of 34 passed (`tests/table-operations`, `analytics-aggregation`, `imports`, `customer-intelligence`, `firestore-backup`). Covered identity protections, POS, table and takeaway, recipes, reports and tenant gates, plus paginated discovery, corruption, missing subcollections, typed values and interrupted recovery. |
| Playwright | 4 December 2026: 19 of 19 passed, including the 7 production-readiness journeys (auth validation and private password reset, route/role/plan guards, POS confirmations) and the Firebase environment guard checks. |
| Git diff | `git diff --check` passed. |
| Secret scan | 4 December 2026: no private keys, service-account JSON, API keys or tokens in tracked or untracked files. The command is in the [README](../README.md#secrets-and-secret-scanning). |
| Cloud | Read-only staging metadata and counts, index-state inventory, and planner checks. Four missing composite shapes fail planning. The fixed descending daily Menu Engineering query still plans. Hosted staging and production recovery remain pending. |

## Remaining release approvals and checks

- [ ] **Project and hosting owner** — Confirm that the existing Auth users, registered app and Realtime Database on the staging candidate can be isolated. Approve staging Firestore, protected Node hosting and a staging-only keyless runtime identity. Identify the production provider and compatible rollback artifact.
- [ ] **Recovery owner** — Approve a quota-aware logical export and isolated recovery verification under Spark. Record an actual verified production recovery point, integrity evidence and RPO/RTO.
- [ ] **Release owner** — Record the immutable candidate SHA, stage the complete smoke checklist, and rehearse the rollback under hardened rules. Approve production index work separately. Wait for readiness before a coordinated rules/app cutover.

**NO-GO for production.** The local implementation is verified in synthetic tests. A real Spark recovery point, cloud staging and production index completion remain pending.

## Post-deployment smoke checklist

Run mutating scenarios in the isolated staging cafe. On production promotion, use existing authorized logins and records for the read-only checks. Production fixture writes or operational mutations require explicit approval. Record deployment ID, ruleset ID, branch, timestamps, request IDs, counts and pass/fail without retaining personal details.

- [ ] **Customers** — List active and inactive records, search and paginate. Open a legacy profile and check branch-filtered paid history across aliases. Look up one number in local and international formats. In staging, verify the same profile after concurrent creation, inactive reservation, changed-phone release, separate cafes and no-phone contact. Verify manager-only edit/remediation and direct browser write denial.
- [ ] **POS** — Verify branch catalog, prices, customer picker and receipt access. In staging, check a linked customer and walk-in, cash and QR or another allowed tender, discounted totals, idempotent checkout retry, and one order/bill, one inventory deduction and one analytics contribution.
- [ ] **Takeaway** — Verify the branch's open queue, reopen an existing draft and display saved lines/customer. In staging, save, reopen and pay one draft, cancel a separate unpaid draft, and confirm table occupancy did not change. Deny an unassigned branch and verify no duplicate receipt on retry.
- [ ] **Tables** — Verify floor ordering and existing occupied table links. In staging, open the same table from two devices, reject stale edits, reopen the saved order, and confirm payment or unpaid cancellation releases the table. Confirm a denied checkout leaves table, bill and stock consistent.
- [ ] **Historical Import** — Check authorized history pagination and existing job detail. In staging, test each CSV type, a rejected review, grouped dated sales, existing customer match, pause/resume via the saved cursor, exact replay, a conflicting external ID and denied staff/cross-cafe access. Reconcile bill counts and dates, historical expenses and inventory ledger with no current stock deduction, order counter increment or table change.
- [ ] **RFM** — Use a Pro/Enterprise or eligible trial owner/admin. Compare known branch visits, net NPR spend and Asia/Kathmandu recency, including an alias and an unresolved duplicate. Verify walk-ins are excluded, date filters change period order mix while RFM stays lifetime, cold/no-data displays correctly, and lower plans and cross-cafe access are denied.
- [ ] **Menu Engineering** — Verify product-day range and the daily totals reconciliation load against real cloud indexes. Compare two or more eligible products, net contribution, costs and expected quadrants. Verify missing-cost or incomplete-history rows remain unclassified. In staging, edit a recipe, verify new sale snapshots and preserved old bills, and repeat a reconciled daily rebuild to confirm idempotence.
- [ ] **Profit Analytics** — Use an entitled Growth-or-higher cafe owner/admin. Check known net sales, food cost, margin, expense categories and operating result. Verify all branches counts cafe-wide expenses once, current and prior periods align, zero-sold-unit coverage is blank, and unknown units reduce coverage and show the warning. Include a fully discounted unit and an older sale with unknown cost.
- [ ] **Access and health** — Check signed-out, foreign-cafe and wrong-branch access, assigned-staff operations and denial on server-owned collections. Verify a legitimate signed-in API read from the promoted runtime. Monitor Firestore failed-precondition and permission failures, API 5xx and latency, transaction retries, import conflicts, and Firestore usage. Investigate failed smoke checks before reopening the affected workflow.

## Rollback

Stop rollout on tenant access leakage, unexplained bill/stock/aggregate divergence, widespread failed checkouts, unexpected permission or index errors on a critical path, or failed reconciliation. Pause affected mutations, retain job IDs/cursors and the time range, and preserve current state and deployment logs. Keep the newly built composites in place so old and new read paths remain available.

**App rollback with hardened rules.** If cutover stops before the rules change, keep the current app/rules pair and stop promotion. Once candidate rules are active, retain the server-only customer write boundary. The captured legacy rules are audit and staging-rehearsal evidence. Republishing them in production would permit direct customer creation outside the reservation transaction, even when the old app is hidden. Roll back to a staging-tested app artifact compatible with the hardened rules and candidate-written records. If the only prior artifact still requires browser customer writes, keep affected mutations paused and ship a compatible corrective artifact before reopening. The Vercel example assumes that hosting has been verified.

```bash
: "${SAFE_ROLLBACK_DEPLOYMENT_URL:?Set the staging-tested identity-safe deployment URL}"
test -s "$EVIDENCE_DIR/after/firestore.rules"
capture_firestore "$PROD_PROJECT" "$EVIDENCE_DIR/pre-rollback"
cmp "$EVIDENCE_DIR/after/firestore.rules" "$EVIDENCE_DIR/pre-rollback/firestore.rules"
vercel rollback "$SAFE_ROLLBACK_DEPLOYMENT_URL" --scope "$VERCEL_SCOPE"
capture_firestore "$PROD_PROJECT" "$EVIDENCE_DIR/rolled-back"
cmp "$EVIDENCE_DIR/after/firestore.rules" "$EVIDENCE_DIR/rolled-back/firestore.rules"
vercel inspect "$PROD_APP_URL" --scope "$VERCEL_SCOPE"
```

App rollback leaves saved business events, identity changes, partial imports and aggregate rebuilds in place. Keep affected workflows paused and reconcile current and pre-change snapshots. For a small affected scope, compare and repair only approved records and derived aggregates using immutable bills and import markers, preserving valid post-cutover orders and inventory movements. For broad data corruption, restore into an isolated database, reconcile post-snapshot activity, and obtain separate approval for the recovery action. Re-run the relevant smoke cases and confirm bill numbers, open table pointers, identity state and import cursors before reopening. [Vercel rollback](https://vercel.com/docs/cli/rollback)
