# Firestore logical recovery on Spark

Production has no verified recovery point. [The local utility](../scripts/firestore-backup.mjs) takes an encrypted logical archive of Firestore documents. It uses the installed Firebase Admin SDK for ADC in explicit cloud export mode and uses ordinary paginated Firestore REST reads. Managed export/import, scheduled backups and PITR are outside this workflow. It cannot recover arbitrary historical points or restore an entire Firebase project. Production export and cloud restore remain unverified.

## Archive design

- Archive version 1 records source metadata, paths and IDs, discovered collections, documents, per-collection counts, and a terminal count record. The content and collection inventory are encrypted.
- Paginated `listCollectionIds` discovers root and child collections. Each collection uses paginated `ListDocuments` with `showMissing=true`. Missing parents are traversed and remain missing on restore. Discovered empty collections have count zero. Firestore does not persist a collection independently of its documents and descendants.
- REST values retain 64-bit integer strings, timestamps, binary, booleans, geolocation, maps, arrays and references. A resolved server timestamp is a stored value. Original system `createTime` and `updateTime` are archived, and restored documents get new system metadata. References inside the source database are mapped to the isolated destination. External references retain their target.
- Cloud export passes a shared `readTime` to every list and discovery call. Without PITR, eligible read timestamps are restricted to the past hour. An expired timestamp, failed traversal or exhausted quota fails the export. Cloud timestamp behavior remains untested. Local emulator export reads a quiescent synthetic source. [Firestore read-time and missing-document API](https://cloud.google.com/firestore/docs/reference/rpc/google.firestore.v1)
- AES-256-GCM authenticates the archive. The private outer manifest contains format, nonce, authentication tag and ciphertext SHA-256. The full logical tree and counts must verify before publication. Store the 32-byte encryption key separately in an approved secret store. File and directory permissions are private. Use approved private storage and keep keys and artifacts outside repositories, public directories and logs.

## Local rehearsal

Use a disposable Firestore emulator containing only synthetic data. Run `firebase emulators:start --only firestore --project demo-tastetrack` from this repository. Use a different disposable `demo-*` project ID for restore.

```bash
umask 077
DRILL_DIR="$(mktemp -d "${TMPDIR:-/tmp}/tastetrack-recovery.XXXXXX")"
openssl rand -base64 32 > "$DRILL_DIR/key"
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
node scripts/firestore-backup.mjs export --project demo-tastetrack \
  --dir "$DRILL_DIR/source" --key-file "$DRILL_DIR/key" --page-size 25
node scripts/firestore-backup.mjs verify --dir "$DRILL_DIR/source" --key-file "$DRILL_DIR/key"
node scripts/firestore-backup.mjs restore --project demo-tastetrack-restore \
  --dir "$DRILL_DIR/source" --key-file "$DRILL_DIR/key"
node scripts/firestore-backup.mjs restore --project demo-tastetrack-restore \
  --dir "$DRILL_DIR/source" --key-file "$DRILL_DIR/key"
```

Restore authenticates a private encrypted copy and checks the entire tree before writes. Each create requires an absent target. An identical existing document is verified and skipped. A divergent existing document stops restore without replacement. Repeat an interrupted restore in the same isolated target. An interrupted export lacks a completed manifest and must be rerun into a new directory. A second successful restore should report zero creates. The utility re-reads archived documents; the operator verifies destination counts and absence of unrelated records.

```bash
CI=true firebase emulators:exec --only firestore --project demo-tastetrack \
  'node --test tests/firestore-backup.test.mjs'
```

## Cloud recovery gate

1. Authorize read-only ADC on the exact source, such as `roles/datastore.viewer` or equivalent document get/list permissions. Keep the principal separate from deployment and write identities. The explicit future `export --cloud-read --project <approved-project>` mode requires emulator variables unset. The utility supports only local emulator restore.
2. Measure source size, read quota headroom and time against Spark's limits. Count document reads, page and descendant discovery, and transfer alongside normal use. Use an accurate UTC clock. Authorize any real export separately. A full run exceeding the read quota or timestamp window remains a release blocker.
3. Compare authenticated per-collection and nested counts and verify canonical customer and phone links, bills and order totals, table pointers, branch stock, import cursors, idempotency markers and analytics. Record the verified snapshot timestamp, elapsed time, preservation and retention. A real approved isolated recovery route and measured RPO/RTO are required. Keep live data out of functional staging.

## Separate recovery scope

Auth users, providers and domains are separate from cafe profiles. Recovery requires separately approved access and preserves UIDs where membership and sale links depend on them. Password hashes, when required, use restricted credentials and storage. Preserve deployed rules, index states, Firebase settings, IAM bindings, runtime configuration and artifacts separately. Secrets remain in the approved secret store. External media is outside the Firestore archive. [Auth export](https://firebase.google.com/docs/cli/auth) · [Firestore limits](https://firebase.google.com/docs/firestore/quotas)
