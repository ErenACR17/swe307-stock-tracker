> **DRAFT** — Report section 5.6 (decision table with rule reduction). Drafted with Claude (AI); to be checked and understood by the Value / QA analyst before submission. It is built on UC4, UC6, UC7 and UC8 in 5.6 and on the strategies in `docs/database-schema.md`.
>
> **Team decision needed (Efe Orhan, Zülal):** UC7 currently suggests a reorder for every product at or below its minimum, even when an order for it is already open (the demo data has products "on an open order"; since 1 December an open order means Draft, Sent or Confirmed). The survey reported forgotten and duplicate orders, so rule D2 below marks such a product as "already on order" instead of suggesting again. If the team does not want this, delete condition C2 and rule D2; rules D3–D5 then apply whether or not an order is open.

## 5.6 Decision Table: Low-Stock Alert and Reorder Suggestion

When a stock movement is saved, the system decides whether to raise an alert and which reorder quantity to suggest. Three conditions give 2 × 2 × 3 = 12 rules; rule reduction merges them into 5.

**Conditions**
- C1: quantity on hand is at or below the minimum level (Y / N)
- C2: an open purchase order (Draft, Sent or Confirmed) already contains this product (Y / N)
- C3: reorder strategy of the product: F = fixed min/max, D = daily consumption, L = lead-time consumption

**Actions**
- A1: raise a low-stock alert, or update the open alert if there already is one (UC4 step 8 and 8a)
- A2: show "already on order", no new suggestion
- A3: suggest maximum level − current stock (strategy F)
- A4: suggest average daily usage of the last 7 days × 7 (strategy D)
- A5: suggest average daily usage × supplier lead time in days (strategy L)
- A6: resolve the open low-stock alert of this product, if there is one (UC4: an alert closes automatically when the stock is above the minimum again)

A suggestion is never negative (US7).

### Full table (12 rules)

| Rule | C1 | C2 | C3 | Actions |
| --- | --- | --- | --- | --- |
| R1 | Y | Y | F | A1, A2 |
| R2 | Y | Y | D | A1, A2 |
| R3 | Y | Y | L | A1, A2 |
| R4 | Y | N | F | A1, A3 |
| R5 | Y | N | D | A1, A4 |
| R6 | Y | N | L | A1, A5 |
| R7 | N | Y | F | A6 |
| R8 | N | Y | D | A6 |
| R9 | N | Y | L | A6 |
| R10 | N | N | F | A6 |
| R11 | N | N | D | A6 |
| R12 | N | N | L | A6 |

### Rule reduction

1. **R7–R12 merge into one rule.** When C1 = N the stock is above the minimum, so no alert and no suggestion are needed whatever C2 and C3 are; the only action is A6, which closes an alert that may still be open.
2. **R1–R3 merge into one rule.** When C1 = Y and C2 = Y the product is already on order, so the actions are the same for every strategy (C3 becomes "-").
3. **R4, R5 and R6 stay separate**, because each strategy gives a different suggestion formula.

### Reduced table (5 rules)

| Rule | C1 | C2 | C3 | Actions | Covers |
| --- | --- | --- | --- | --- | --- |
| D1 | N | - | - | A6 | R7–R12 (6 rules) |
| D2 | Y | Y | - | A1, A2 | R1–R3 (3 rules) |
| D3 | Y | N | F | A1, A3 | R4 |
| D4 | Y | N | D | A1, A4 | R5 |
| D5 | Y | N | L | A1, A5 | R6 |

Check: 6 + 3 + 1 + 1 + 1 = 12 rules covered, so the reduced table is complete and has no contradictions.

### Example with the demo data

| Product | Stock | Min | Max | Strategy | Rule | Result |
| --- | --- | --- | --- | --- | --- | --- |
| SUT-003 White Cheese 500 g | 4 | 5 | 20 | F | D3 | Alert; suggest 20 − 4 = 16 |
| GDA-003 Sunflower Oil 1 L | 6 | 8 | 36 | F | D3 | Alert; suggest 36 − 6 = 30 |
| SUT-001 Milk 1 L (after selling 6) | 12 | 12 | 48 | D | D4 | Alert; suggest average daily usage × 7 |
| SUT-002 Yogurt 1 kg (after write-off of 1) | 7 | 6 | 24 | F | D1 | No new alert, no suggestion; an open alert is resolved (A6) |
