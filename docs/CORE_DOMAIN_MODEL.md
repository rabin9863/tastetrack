# Core cafe domain

The authenticated menu, customers, staff, expenses, and inventory panels use Firestore. Every operational record has a cafe ID. Branch-specific records also carry a branch ID. The document ID is exposed by the service and originates from Firestore. Use server timestamps for creation, updates, and stock movements.

| Collection or path | Purpose and key fields |
| --- | --- |
| `categories/{id}` | Menu grouping with name, optional description, numeric sort order, and active or inactive status. |
| `menuItems/{id}` | Category reference, name, description, selling price and optional estimated cost in NPR, SKU, availability, optional HTTPS image URL, and inventory-tracking preference. Margin preview is price less estimated cost. |
| `customers/{id}` | Cafe-owned name, optional Nepal mobile, email and notes, status, visit dates, maintained counters, spending, average bill, and loyalty points. Optional `userId` is reserved for trusted account linking. |
| `staffProfiles/{id}` | Employment record with name, optional contact, job title, joined date and avatar, employment status, primary and additional branches, and optional link to a verified Firebase identity and its same-cafe membership. |
| `expenses/{id}` | Expense category, description, positive NPR amount, expense date, optional branch, payment method and notes, and creator and updater UIDs. An omitted branch indicates a cafe-wide expense. |
| `inventoryItems/{id}` | Cafe-level item definition with name, SKU, immutable unit, default reorder level, estimated cost in NPR, and active or inactive status. |
| `cafes/{cafeId}/branchInventory/{branchId}/items/{itemId}` | Branch balance in integer thousandths of the item's unit, linked to its last stock movement. |
| `inventoryTransactions/{id}` | Immutable movement with cafe, branch, item, type, quantity in integer thousandths, optional unit cost and reason, actor UID, and server timestamps. |

Menu and staff images are optional URL metadata. The directory uses initials for a consistent fallback, and upload and delivery are reserved for the Cloudinary milestone. A staff profile can be created with zero branch assignments, four at most, and no account. The owner manages login access on the existing record. Firebase verification and invitation acceptance create or reactivate the canonical cafe membership. The customer create flow makes a local record, optionally normalizes a Nepal mobile number to `+977`, and initializes the summaries to zero. Trusted operational workflows can maintain customer summaries in later milestones.

## Stock balances and movements

Each branch starts at zero for each inventory definition. Creating an item with opening stock records an adjustment in the same write batch. The manual movement transaction reads the existing balance, computes the next balance, writes the new balance, and appends the movement. Firestore rules check both sides with `getAfter()`, verify the actor and active branch, validate the arithmetic, and deny negative balances and ledger edits. Thousandths avoid rounding drift for fractional quantities. A stale balance can trigger a bounded transaction retry after a fresh read confirms that the quantity changed.

A purchase increases the balance. Usage and waste decrease the balance. An adjustment records the counted balance after reconciliation and requires a reason. The ledger is append-only. Unit changes require a separate inventory definition so historical ledger quantities remain interpretable. The branch balance is authoritative, and the definition can be reused at any branch of the same cafe.

Menu items already store the inventory-tracking preference. A future `MenuItemIngredient` relationship can link a menu item to an inventory definition with required quantity and unit. The later POS integration can record stock movements and update customer summaries as orders complete. Analytics will consume maintained summaries, with incremental updates from source events.

## Local example shapes

Use the forms against the emulator to create records. The following field values omit server timestamp fields and use local example IDs.

| Record | Sample values |
| --- | --- |
| Category | `cafeId=demo-cafe, name=Coffee, sortOrder=0, status=active` |
| Menu item | `cafeId=demo-cafe, categoryId=coffee-id, name=Flat white, sellingPriceNpr=280, trackInventory=true, status=active` |
| Customer | `cafeId=demo-cafe, name=Walk-in customer, status=active, totalVisits=0` with the other summary fields initialized to zero |
| Staff record | `cafeId=demo-cafe, displayName=Morning barista, branchIds=[], employmentStatus=active` |
| Expense | `cafeId=demo-cafe, category=ingredients, description=Coffee delivery, amountNpr=850` with the expense date and authenticated creator and updater |
| Inventory item | `cafeId=demo-cafe, name=Coffee beans, unit=kg, reorderLevel=1.5, status=active` |
| Movement | `cafeId=demo-cafe, branchId=main-id, inventoryItemId=beans-id, type=purchase, quantityMilli=2500` with the authenticated actor and the paired branch balance update |

See [Firestore architecture](FIRESTORE_ARCHITECTURE.md) for deployed indexes, queries, and emulator setup.
