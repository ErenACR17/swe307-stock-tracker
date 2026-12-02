> **DRAFT** — Report section 5.6 (decision table with rule reduction). Drafted with Claude (AI); to be checked and understood by the Value / QA analyst before submission. It is built on UC4, UC6, UC7 and UC8 in 5.6 and on the strategies in `docs/database-schema.md`.
>
> **Team decision (2 December 2026):** UC7 suggests a reorder for every product at or below its minimum, also when an order for it is already open. The table therefore has no condition for open orders.

## 5.6 Decision Table: Low-Stock Alert and Reorder Suggestion

When a stock movement is saved, the system decides whether to raise or close an alert and which reorder quantity to suggest. Two conditions give 2 × 3 = 6 rules; rule reduction merges them into 4.

**Conditions**
- C1: quantity on hand is at or below the minimum level (Y / N)
- C2: reorder strategy of the product: F = fixed min/max, D = daily consumption, L = lead-time consumption

**Actions**
- A1: raise a low-stock alert, or update the open alert if there already is one (UC4 step 8 and 8a)
- A2: suggest maximum level − current stock (strategy F)
- A3: suggest average daily usage of the last 7 days × 7 (strategy D)
- A4: suggest average daily usage × supplier lead time in days (strategy L)
- A5: resolve the open low-stock alert of this product, if there is one (UC4: an alert closes automatically when the stock is above the minimum again)

A suggestion is never negative (US7). Whether an order for the product is already open does not change the rules.

### Full table (6 rules)

| Rule | C1 | C2 | Actions |
| --- | --- | --- | --- |
| R1 | Y | F | A1, A2 |
| R2 | Y | D | A1, A3 |
| R3 | Y | L | A1, A4 |
| R4 | N | F | A5 |
| R5 | N | D | A5 |
| R6 | N | L | A5 |

### Rule reduction

1. **R4–R6 merge into one rule.** When C1 = N the stock is above the minimum, so no alert and no suggestion are needed whatever the strategy is; the only action is A5, which closes an alert that may still be open.
2. **R1, R2 and R3 stay separate**, because each strategy gives a different suggestion formula.

### Reduced table (4 rules)

| Rule | C1 | C2 | Actions | Covers |
| --- | --- | --- | --- | --- |
| D1 | N | - | A5 | R4–R6 (3 rules) |
| D2 | Y | F | A1, A2 | R1 |
| D3 | Y | D | A1, A3 | R2 |
| D4 | Y | L | A1, A4 | R3 |

Check: 3 + 1 + 1 + 1 = 6 rules covered, so the reduced table is complete and has no contradictions.

### Example with the demo data

| Product | Stock | Min | Max | Strategy | Rule | Result |
| --- | --- | --- | --- | --- | --- | --- |
| SUT-003 White Cheese 500 g | 4 | 5 | 20 | F | D2 | Alert; suggest 20 − 4 = 16 |
| GDA-003 Sunflower Oil 1 L | 6 | 8 | 36 | F | D2 | Alert; suggest 36 − 6 = 30 |
| SUT-001 Milk 1 L (after selling 6) | 12 | 12 | 48 | D | D3 | Alert; suggest average daily usage × 7 |
| SUT-002 Yogurt 1 kg (after write-off of 1) | 7 | 6 | 24 | F | D1 | No new alert, no suggestion; an open alert is resolved (A5) |
