# Customer identity

TasteTrack reserves each normalized Nepal mobile number for one customer profile within a cafe. The same number can identify a separate profile in another cafe. Inactive profiles retain their reservation and can be reactivated by a cafe owner or admin. Profiles without a mobile number are separate contacts and cannot be matched by phone. An unlinked sale remains a walk-in.

A customer profile is a cafe-owned operational record. The optional `userId` points to a global sign-in identity when a trusted account-linking workflow has established that relationship. Having a cafe customer profile or matching a phone number grants no account access, membership, or access to another cafe’s profile.

## Write and lookup paths

The shared `normalizeNepalPhoneNumber` utility converts numbers such as `9812345678`, `09812345678`, `9779812345678`, and `+977 (981) 234-5678` to `+9779812345678`. It removes spaces, parentheses, and hyphens and validates the resulting Nepal mobile. `normalizedPhone` records the identity key. `phoneNumber` mirrors the same value for existing operational readers. Both fields are written together.

The authenticated Node.js API handles the Customers page and the customer picker shared by POS, table orders, and takeaways. CSV contact and optional sales-customer creation reuse the same server-side identity functions. A Firestore transaction reads the relevant phone index and existing profiles before creating a customer and claiming the index. Simultaneous submissions for one cafe and phone converge on the same customer. The UI offers the existing record if one is already present.

The index document is `customerPhoneIndex/{sha256(JSON.stringify([cafeId, normalizedPhone]))}`. It stores `cafeId`, `normalizedPhone`, `customerId`, `createdAt`, and `updatedAt`. Clients have no direct access. A phone change claims the new index and releases the old reservation in one transaction. An unchanged number retains the reservation. The indexed lookup also checks exact legacy stored formats and refuses to select a customer from an unresolved duplicate group. Before `customerIdentityState/{cafeId}` certifies that non-merged profiles can be found with exact queries, a bounded cafe-only check also covers legacy values with spaces or punctuation.

## Review and deploy

1. Deploy the indexes, wait for them to build, and coordinate the authenticated app endpoints with the matching Firestore rules.
2. In each cafe, open **Customers → Review duplicate phones**. Review groups and their existing profiles before choosing a canonical record. The review shows up to 100 groups at a time.
3. Confirm each merge individually. The server rechecks the reviewed group before applying the merge, and a replay of an applied selection reports its existing result. Run **Backfill phone index** to create missing entries for unique profiles and normalize their stored phone fields. The operation is repeatable and works in pages of 200. Any conflicting index ownership is preserved and counted for manual reconciliation. Resolve invalid stored numbers by editing their profiles.
4. Verify a local-format phone lookup, a repeat customer submission, and a migrated profile’s paid history using the selected cafe. Test a separate cafe with the same mobile number under its own membership.

Merge preserves the chosen name and contact details, keeps an existing compatible linked user if one is present, and rejects groups linked to different global accounts. The transaction reconstructs cafe-wide summary fields and branch customer aggregates from paid bill snapshots. Bills sharing the same branch and order ID, or the same external bill number within a branch and Nepal business date, contribute once to the customer summary. The resulting summary uses the earliest and latest retained paid visit, order and visit count, net spend, and average bill. Customer aliases keep their original documents and point to the canonical ID with merge audit fields. The workflow can repoint earlier aliases to keep them readable. It leaves bill and order documents intact. Future sales resolve aliases before writing customer IDs, and customer analytics use the rebuilt aggregate.

The in-app tools support up to 5,000 profiles per cafe and up to 25 identities, 1,500 bills, and 300 existing customer aggregate rows per merge. Larger or conflicting histories require an administrator-led reconciliation. Unsubstantiated entry-era counters are excluded from the rebuilt totals. A duplicate sale without a shared reliable identifier cannot be detected automatically. Merge adjusts customer summaries and customer aggregates. Existing sales, profit, and inventory totals retain their recorded financial events.
