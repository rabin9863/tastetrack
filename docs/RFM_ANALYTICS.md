# RFM analytics

The Customer Analytics report and customer profile use the selected branch. Frequency is the lifetime count of completed paid orders in that branch, with one paid order treated as one visit. Monetary is lifetime net spend after discounts, in NPR. Recency is the number of Asia/Kathmandu calendar dates since the latest paid visit. A visit earlier on the current Nepal business date has recency zero. Date controls on Customer Analytics affect its order mix. RFM uses lifetime branch data.

The server reads the branch’s `analyticsCustomers` rollups and cafe profiles, up to 5,000 of each. It excludes walk-ins, missing profiles, merged aliases, and unresolved duplicate phone groups. Customer merges rebuild rollups under the canonical ID from immutable bills. A linked customer with no paid visit has no score. Customer Analytics uses the same canonical cohort for its lifetime totals and rankings. Linked-order and walk-in totals come from the period’s daily sales records.

## Scores

Each metric is scored from 1 to 5. With at least 10 eligible customers, sort each metric from least to most favorable, using negative recency for that metric. For each tied group at zero-based ranks `start` through `end - 1`, the percentile is `(start + end) / (2 × cohort size)` and the score is `min(5, 1 + floor(5 × percentile))`. Identical metric values receive the same score.

| Score | Recency in days, fewer is better | Frequency, paid visits | Monetary, net spend in NPR |
| --- | --- | --- | --- |
| 5 | 0–7 | 10+ | 3,000+ |
| 4 | 8–14 | 6–9 | 1,500 to under 3,000 |
| 3 | 15–30 | 4–5 | 750 to under 1,500 |
| 2 | 31–60 | 2–3 | 300 to under 750 |
| 1 | 61+ | 1 | Under 300 |

The table defines the fixed fallback used for cohorts of fewer than 10 eligible customers. These are deterministic scoring rules. Segment rules are evaluated in order.

| Segment | First matching condition |
| --- | --- |
| Lost | Last visit at least 120 days ago |
| At Risk | Last visit at least 60 days ago and F or M is at least 4 |
| Need Attention | Last visit at least 60 days ago and neither F nor M meets the At Risk rule |
| New Customers | Exactly one paid order in the last 14 days |
| Champions | R, F, and M all at least 4 |
| Loyal Customers | R at least 3 and F at least 4 |
| Potential Loyalists | R at least 4 and at least two paid orders |
| Promising | R at least 3 |
| Need Attention | Any remaining eligible customer |

Access requires an active Pro or Enterprise subscription or eligible trial and the cafe owner/admin customer analytics permission. The server also verifies cafe and branch membership. Scores can change with the business date and the composition of the branch cohort. Business Insights calls a customer high-value when the Monetary score is at least 4.
