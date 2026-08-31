# Firebase Architecture

Guiding principle: **Write once, aggregate once, read small forever.**

## Future Data Rules

- Never load entire large collections for dashboards.
- Every tenant-owned record will have `cafeId`.
- Branch-owned data may additionally contain `branchId`.
- Operational lists will use pagination.
- Analytics dashboards will use pre-aggregated analytics documents.
- Plan for an `analyticsDaily` collection.
- Plan for an `analyticsMonthly` collection.
- Plan for product, customer, and inventory summary documents.
- Avoid real-time listeners for historical analytics.
- Cache slow-changing configuration where appropriate.
- Historical imports will be processed once and aggregated.
- Dashboards will not repeatedly calculate metrics from all raw orders.

## Cost Direction

Firestore costs should stay predictable by keeping dashboard reads small. Raw operational collections can grow large, but analytics pages should read compact documents prepared by aggregation workflows.

## Import Direction

Historical imports should not become permanent client-side calculation jobs. Imported records should be validated, written once, aggregated once, and then queried through summary collections.
