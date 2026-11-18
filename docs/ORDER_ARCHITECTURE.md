# Order architecture

Orders live at `orders/{orderId}`. Each completed sale records the cafe, branch, customer when selected, authenticated creator, linked active staff profile when available, order type, payment and discount, notes, and timestamps. Each line snapshots the menu item and category IDs, name, quantity, unit price, estimated unit cost when present, and line amounts. Cafe, branch, staff, and customer display names are captured at checkout for historical display.

## Lifecycle

A table order or saved takeaway begins in `open` with an unpaid payment status. Checkout advances the same document to `completed`. Immediate takeaway checkout creates a completed order directly. The `tableId` and `tableName` snapshots are optional on older records and null for takeaway. The first addition of each saved line records its actor and time. An existing line retains its original price, cost, and addition metadata as its quantity changes.

Owners and admins may cancel unpaid open orders. The same transaction releases an attached table. Open orders have no inventory movements to restore. Existing unpaid draft and confirmed orders retain their previous cancellation and stock-restoration behavior. Paid or billed orders return “Refund workflow not implemented.”

## Transactions and numbering

The Node.js sales routes verify the Firebase ID token and check profile, role, cafe, branch assignment, and subscription. Saving uses the order revision and updates the attached table and its floor summary atomically. Checkout validates the saved revision and active table reference before writing the paid order, immutable bill, customer summary, recipe stock movements, and table release together. [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions)

A saved order keeps its original ID through payment. Its bill uses that same document ID. For an immediate takeaway, both IDs are the checkout UUID. A successful checkout retains its request UUID, actor, and hash so a retry of the same normalized request returns the original receipt.

The counter at `salesCounters/{cafeId}/branches/{branchId}/days/{YYYYMMDD}` uses the Asia/Kathmandu date and tracks order and bill sequences independently. The first open-order save allocates an `ORD` number. Checkout allocates the `BILL` number on the day payment is recorded. An immediate takeaway allocates both. Existing counters use their legacy sequence as the starting order number. Numbers are unique within their cafe and branch. Order and bill suffixes can differ.

## Customer summary

An attached active customer gains one visit and one order for each committed sale. The transaction adds the paid total, updates last visit, sets first visit when empty, and computes average order value from the updated total and order count. Customer history scans are unnecessary. Walk-in orders skip the customer write.

## History and later analytics

Order history distinguishes open, completed, and cancelled orders. It displays the table snapshot when available and filters by branch, Nepal calendar date, status, and payment method with Firestore cursor pagination. Detail pages render historical snapshots. Future analytics can consume the saved transaction dimensions and maintain separate aggregates for sales, products, margins, staff, customers, and time of day.
