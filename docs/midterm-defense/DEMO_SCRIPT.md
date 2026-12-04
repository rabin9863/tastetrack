# TasteTrack Mid-Term Defense Demo Script

## Preparation

Use a local Auth and Firestore emulator project named `demo-tastetrack`, with an emulator-mode app at `127.0.0.1:3012`. Prepare a synthetic active cafe and branch, an eligible owner on Growth, Pro or Enterprise, available tables, and at least two active menu items. Add a test contact, and optionally provide a configured recipe and enough branch stock to demonstrate the deduction. Create a linked staff profile for the sale issuer if showing Staff Analytics. Reserve a small synthetic CSV for the import. Select a historical date within the plan's visible history and a unique external order or bill number for each intended new import. Keep a previously completed synthetic job available to show history if the live import is interrupted. [Auth emulator setup](../AUTH_SETUP.md) · [Recipe setup](../POS_ARCHITECTURE.md) · [Import architecture](../IMPORT_ARCHITECTURE.md)

## Live sequence

| Step | On screen | Narration and checkpoint |
| --- | --- | --- |
| 1. Login | Sign in at `/login` using the prepared owner account. | The account resolves to a cafe workspace. Confirm the selected branch. |
| 2. Tables | Open `/tables`. | Show the branch floor and identify one available table. |
| 3. Open table | Select **Open Order**. | The table workspace loads the live menu and the cart. |
| 4. Add item | Add one active item. If using a contact, look it up by synthetic local Nepal number. | The normalized lookup links a cafe contact. Walk-in also works. |
| 5. Save | Select **Save Order** and return to Tables. | The table is occupied and shows the summary. The order is unpaid. |
| 6. Reopen | Open that occupied table. | The same order and saved item are present. |
| 7. Add another item | Add a second item and save again. | Saving updates the revision and floor summary. |
| 8. Checkout | Select **Checkout**, review amounts and record Cash or another manual method. | Settlement commits the order, bill, applicable stock/customer changes and analytics. The table returns to Available. |
| 9. Bill | Select **View Bill**. Show **Print Bill** or print preview if time allows. | The receipt preserves line snapshots, the issued number and the recorded payment method. |
| 10. Expense | Create a small dated expense for the same branch and business day. | The recorded expense will appear in the corresponding profit period. |
| 11. Business Overview | Open `/dashboard`. Confirm today's Kathmandu business date and branch. | Connect the paid sale to the observed operational metrics. |
| 12. Profit Analytics | Open `/analytics/profit` for the same scope and date. | Show net sales, captured food cost, recorded expenses and the operating estimate. Explain any missing unit costs. |
| 13. Historical Import | Upload the prepared sales CSV at `/data-import`. Check the mapping, validate, preview, confirm and open the finished entry from Import history. | Show source identity, the job result and the historical sales date in Sales Analytics. An existing job serves as the fallback if there is insufficient time to complete the live import. |

The sequence begins with service, connects settlement to its evidence in the bill, and then shows the analytical effects of sales and expenses. Historical import closes the demonstration by showing how earlier activity contributes to the same reporting system.

## Sample Historical Import Mapping

Use the following synthetic CSV as a template. Replace the example date with a recent prior date in the demonstration plan's history. Supply a default branch for the upload, and use catalog names that match the prepared workspace. The repeated external order and bill numbers form one historical sale with two product lines.

```csv
date,time,order_number,bill_number,item,qty,unit_price,unit_cost,order_type,payment_method
2026-11-20,11:15,DEMO-LEGACY-001,DEMO-RECEIPT-001,Latte,2,180.00,60.00,takeaway,cash
2026-11-20,11:15,DEMO-LEGACY-001,DEMO-RECEIPT-001,Cake,1,120.00,45.00,takeaway,cash
```

| CSV source | TasteTrack destination |
| --- | --- |
| `date`, `time` | Business date and optional local sale time |
| `order_number`, `bill_number` | External order and bill numbers |
| `item` | Product name |
| `qty`, `unit_price`, `unit_cost` | Quantity, NPR unit price and optional estimated unit cost |
| `order_type`, `payment_method` | Takeaway and Cash |
| Upload default branch | Target branch for both lines |

Check the mapping manually when necessary. With a valid branch, compatible products and unused IDs, the preview should show one order, one bill, net sales of NPR 480 and the chosen business date. The import can demonstrate outcome independently of current stock and the live order sequence. Re-uploading the same confirmed source should be shown only when demonstrating duplicate handling. [Import normalization](../../src/services/server/imports/normalize.ts) · [Import workflow](DIAGRAMS.md#6-historical-import-workflow)

[Figure checklist](SCREENSHOT_CHECKLIST.md) · [Talking points](DEFENSE_TALKING_POINTS.md)
