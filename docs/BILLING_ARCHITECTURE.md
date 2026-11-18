# Billing architecture

A paid checkout creates one immutable bill at `bills/{billId}` with the same document ID as the order. The bill links to the order and copies the line, amount, cafe, branch, customer, and staff snapshots. It records the issuer, issue timestamp, and selected payment method. Checkout allocates the bill number from its branch’s daily bill sequence. A previously saved order retains the order number assigned when it opened. See [Order architecture](ORDER_ARCHITECTURE.md).

## Money and discounts

TasteTrack rounds unit prices to two decimal places and multiplies quantities in integer paisa. A fixed discount is an NPR amount expressed in paisa internally. A percentage is rounded to hundredths of a percent, with the resulting deduction rounded to the nearest paisa. The server validates the percentage range from 0 to 100 and rejects fixed discounts above the subtotal. It stores discount type, value, and amount on the order, and copies the resulting amounts to the bill. Totals display in NPR using Nepal locale grouping.

## Receipt and printing

The Bills page uses branch, date, and payment filters with cursor pagination. Its detail page renders a receipt with quantities, rates, amounts, subtotal, discount, grand total, and payment method. **Print Bill** opens browser printing. Print CSS omits workspace chrome and action controls. Browser print destinations can include a physical printer or a local PDF.

Cash, Digital Wallet, QR / Bank, and Card are manual payment records. The receipt is labeled “Receipt.” Provider authorization, bank reconciliation, invoicing compliance, and refunds require future work. A gateway integration should verify provider confirmations on the server and use idempotent settlement before issuing the immutable receipt.
