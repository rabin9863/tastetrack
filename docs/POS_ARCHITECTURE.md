# Point of sale

Open POS in an active cafe workspace and select the branch in the top bar. Filter active menu items by cafe category, search the current page by name, and add items to the cart. The cart supports quantity changes, removal, Dine In or Takeaway, and optional notes. Walk-in is the default. The customer picker looks up an exact Nepal mobile number normalized to `+977` and lets permitted staff add a customer from the same screen.

Checkout reviews the subtotal, optional fixed or percentage discount, total, and payment method. Cash, Digital Wallet, QR / Bank, and Card record the method the cashier selects. A successful checkout opens the bill actions for printing, viewing the receipt, or starting a new sale.

## Reads and validation

The menu query uses `cafeId`, active status, and an optional category, sorted by creation time. Menu and category reads are paginated in sets of 20 with one look-ahead document. Name search covers the active menu page already loaded. Category browsing changes the Firestore query. Customer lookup is one bounded query by cafe, active status, and normalized phone number. The POS uses one-time reads.

The server re-reads the menu and customer during checkout, validates current price and availability, and snapshots the items. If a price or availability changes, return to the cart, refresh the menu, and remove or re-add the affected item before trying again. Cart state belongs to the open cafe and branch session. After an interrupted response, use **Retry checkout** on the open dialog to confirm the same attempt.

## Recipe deductions

Define a recipe at `menuItemIngredients/{menuItemId}` with the following fields.

```json
{
  "cafeId": "CAFE_ID",
  "menuItemId": "MENU_ITEM_ID",
  "ingredients": [
    { "inventoryItemId": "MILK_ITEM_ID", "quantityRequired": 250, "unit": "ml" },
    { "inventoryItemId": "BEANS_ITEM_ID", "quantityRequired": 18, "unit": "g" }
  ]
}
```

Set the menu item's `trackInventory` field to true. Provision recipe documents through a trusted Admin SDK script or the Firebase Console. Each ingredient must be an active inventory item in the same cafe and use its configured stock unit. Quantities support three decimal places. Enter up to 30 ingredient lines per recipe. Record branch opening stock or purchases through the existing Inventory module.

The transaction scales recipe lines by cart quantity and combines deductions for shared ingredients. It writes one usage movement and one stock update per ingredient in the active branch. A missing or empty recipe and a disabled inventory tracking setting both allow the sale to proceed. A configured shortage names the ingredient and affected menu items and leaves the order, bill, stock, customer, and counter unchanged.

## Local testing

Start Firebase Auth and Firestore with `firebase emulators:start --project demo-tastetrack --only auth,firestore`. In another terminal run `NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run dev`. Provision an owner or admin, a staff membership with an assigned branch, active menu items, a customer, and a recipe with branch stock. Test desktop checkout, a staff checkout, a recipe shortage, a sale without a recipe, retry, and printing. See [Order architecture](ORDER_ARCHITECTURE.md) and [Firestore architecture](FIRESTORE_ARCHITECTURE.md).
