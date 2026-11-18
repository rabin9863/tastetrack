# Order architecture

Orders live at `orders/{orderId}`. Each completed sale records the cafe, branch, customer when selected, authenticated creator, linked active staff profile when available, order type, payment and discount, notes, and timestamps. Each line snapshots the menu item and category IDs, name, quantity, unit price, estimated unit cost when present, and line amounts. Cafe, branch, staff, and customer display names are captured at checkout for historical display.

## Lifecycle

The cashier's cart stays in the browser until checkout. A paid checkout creates a completed order with confirmation and completion timestamps together with its receipt. The model also supports unpaid draft and confirmed orders as a foundation for future workflows. Owners and admins may cancel an unpaid draft or confirmed order. Cancellation records the actor and time and restores previously deducted stock from the recorded deductions in the same transaction. Subsequent cancellation attempts return the existing cancellation. Paid or billed orders return “Refund workflow not implemented.” Order and bill history is retained.

## Atomic checkout and numbering

The Node.js sales route verifies the Firebase ID token and checks the user's profile, role, cafe, branch assignment, and subscription. One Firestore transaction validates current prices and records, increments the sequence, and creates the order, bill, customer summary change, and recipe stock movements together. Firestore retries conflicting transactions against a fresh view of the documents. [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions)

The checkout UUID is both document IDs. A retry by the same actor with the same normalized request returns the original receipt. A different request targeting an existing UUID receives a conflict. The browser also disables submission while it awaits confirmation.

A shared sequence lives at `salesCounters/{cafeId}/branches/{branchId}/days/{YYYYMMDD}` and uses the Asia/Kathmandu date at checkout start. One committed transaction gives the matching `ORD-YYYYMMDD-0001` and `BILL-YYYYMMDD-0001` suffixes. The counter serializes checkouts for one branch and day, so numbers are unique within that scope and can repeat across branches. Separate branches write separate counters. Keep counter documents with their corresponding financial records to preserve numbering continuity.

## Customer summary

An attached active customer gains one visit and one order for each committed sale. The transaction adds the paid total, updates last visit, sets first visit when empty, and computes average order value from the updated total and order count. Customer history scans are unnecessary. Walk-in orders skip the customer write.

## History and later analytics

Order history filters by branch, Nepal calendar date, status, and payment method with Firestore cursor pagination. Detail pages render historical snapshots. Future analytics can consume the saved transaction dimensions and maintain separate aggregates for sales, products, margins, staff, customers, and time of day.
