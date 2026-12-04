# Recipe costs and Menu Engineering

Cafe owners and admins can set the direct estimated cost in **Menu → Edit**. In **Menu → Recipe**, they can choose active cafe inventory items, quantities per serving, and each item’s recorded inventory unit. For stock-tracked products, checkout uses the recipe to deduct stock from the selected branch.

## Cost estimates and coverage

The recipe estimate is the sum of quantity per serving times the recorded estimated cost per inventory unit. Quantities support three decimal places. Inventory rates are converted to paisa, and the recipe total is rounded to the nearest paisa. Every line must have a positive quantity, a matching unit, and an active ingredient with a recorded nonnegative rate. A zero rate is treated as explicitly recorded. The estimate uses a complete recipe first, then the direct item cost. When both are unavailable, the item cost is unknown. Recipe estimates are based on the configured inventory rates. Units must match, so the app does not infer conversions or derive a rate from purchasing history.

Live sales use the unit estimate captured when the order line is created. Completed bills preserve it. Historical imports use the cost supplied in the CSV or mark it unknown. Editing recipe prices later affects new sale lines. Profit Analytics shows the percentage of sold units with recorded cost: `100 × (sold units − unknown-cost units) / sold units`. The sales period aggregates supply sold units and the profit period aggregates supply unknown-cost units. A period with no sold units has no percentage. A fully discounted unit still counts because preparing it can incur a cost. When costs are missing, the report warns that estimated profit may be overstated.

## Measures and classification

Menu Engineering is available to cafe owners and admins with Pro or Enterprise access. Choose a branch and dates. The selected Nepal business dates use aggregates from paid bill snapshots. Popularity is the item’s share of all recorded sold units in the branch and period. Contribution margin per unit is `(net item revenue − estimated cost of those units) / units sold`. The checkout and import code allocate discounts to line items in integer paisa, so price changes do not affect recorded revenue. Estimated cost shown in the table includes known line costs. The coverage column identifies any partially priced total.

Classification requires an analyzed period with complete product history, at least two eligible products, and 100% of the classified item’s units to have a cost snapshot. Popularity and contribution thresholds are the medians of units sold and contribution per unit across eligible items. Values equal to a median are high. Unclassified products still appear in the table.

| Quadrant | Popularity | Contribution per unit | Rule-based suggestion |
| --- | --- | --- | --- |
| Star | High | High | Maintain visibility and availability. |
| Plowhorse | High | Low | Review portion size or ingredient cost. |
| Puzzle | Low | High | Consider promotion or placement. |
| Dog | Low | Low | Review whether the item should remain on the menu. |

## Rebuilding product history

Live checkout and historical CSV import update `analyticsProductDays` atomically using the same line deltas as lifetime product aggregates. Reports read these daily product documents and compare units per day to the daily sales aggregates. A mismatch withholds period classifications. An authorized manager can use **Rebuild product history** to rebuild individual affected days from the branch’s paid bill snapshots. This replaces the derived product-day values and reconciles units to the daily total within the same transaction. Repeating the operation is safe. Normal report reads skip the bill scan. Each rebuild is limited to 400 bills and 400 product writes, and each report reads up to 6,000 product-day rows. Older snapshots with missing costs stay unknown after a rebuild. The report honors the plan history window and the existing 93-day range limit.
