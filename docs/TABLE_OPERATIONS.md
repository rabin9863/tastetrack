# Table operations

Use the workspace branch selector to choose the floor. Owners and cafe admins can add tables, edit their name, code, capacity, and sort order, and enable or disable tables. The floor shows Available, Occupied, Reserved, and Disabled. Available tables offer **Open Order**. Occupied tables show the saved total, item count, customer, and opening time. Reserved and disabled tables cannot accept an order. Reservations are a status only.

## Dine In

Open a table from **Tables**, add items, and choose **Save Order**. A first save creates an unpaid open order and assigns it to the table. On reopening the table, the same order is loaded. Staff can add or remove items, change quantities, update notes, and switch between a customer and a walk-in. Save the latest changes before checkout.

Saving an order creates no bill, deducts no stock, and leaves customer summaries unchanged. Final checkout records payment, creates the bill, updates the customer summary and recipe stock, and releases the table in one transaction. Failure leaves the order open and the table occupied. Owners and admins may cancel an unpaid order and free its table. Paid orders follow the existing refund restriction.

## Takeaway

Choose **Takeaway → New Takeaway** to start an order. Save it to keep it in the open takeaway queue, or check out directly. Several unpaid takeaways can remain open at once. Reopen an order from the queue, update its contents, save, and check out when the customer pays. Takeaways carry a null table ID.

## Storage and concurrency

Table documents live at `tables/{id}` with a cafe and branch, a status, and an active order reference and summary. An active order lives in the existing `orders` collection under the same document ID throughout its lifecycle. The server updates the table, order, and floor summary together, so two devices cannot open separate orders for a single table. Each save checks the saved revision, and the latest save can be retried with its original mutation ID. Reload after a concurrent change to work from the latest revision. Checkout rechecks the revision and the table's active order reference.

Signed-in staff can view and operate tables in assigned branches. Table management and unpaid cancellation require owner or admin permissions. Firestore authorizes client reads by cafe membership, branch assignment, and subscription. All table and order mutations go through the authenticated server.

## Local verification

With the local Auth and Firestore emulators running for `demo-tastetrack`, start the app using `NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run dev -- --port 3012`. Run:

```sh
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node --test tests/table-operations.test.mjs
```

The tests use synthetic fixtures and require local emulator addresses. Set `TABLE_TEST_ORIGIN` if the localhost app uses a different port.
