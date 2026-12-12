# Project flows & problem solving

Mermaid diagrams and text explaining how the four financial entities relate,
where balances come from, and how settlements close the loop.

---

## 1. Data model overview

The project has **five** PostgreSQL tables and one **computed** concept:

| Table / concept | Persisted? | Key columns | What it represents |
|---|---|---|---|
| `groups` | ✅ | `id`, `code`, `name` | A cost‑sharing container; identified by its short URL code |
| `participants` | ✅ | `id`, `group_id`, `name` | People in the group; chosen at creation, not editable in the MVP |
| `expenses` | ✅ | `id`, `group_id`, `paid_by`, `amount_cents`, `description`, `expense_date` | A purchase event: who paid, how much total, why, when |
| `expense_shares` | ✅ | `expense_id`, `participant_id`, `share_cents` | Each participant's slice of **one** expense; shares always sum to the expense's `amount_cents` (remainder goes to first participants in insertion order) |
| `settlements` | ✅ | `id`, `group_id`, `from_participant_id`, `to_participant_id`, `amount_cents`, `status` (`OWE`/`PAID`), `image_url` (nullable) | A recorded payment from one participant to another; `status` flips from `OWE` to `PAID` when a receipt is uploaded and the payment is "registered" |
| **Balances** | ❌ **computed** | `participantId`, `amountPaidCents`, `amountConsumedCents` | Per‑person `paid − consumed`; never stored; recalculated on every view after any expense/share change |

**Relationship diagram (mermaid):**

```mermaid
erDiagram
    groups ||--o{ participants : has
    groups ||--o{ expenses : has
    groups ||--o{ settlements : has
    participants ||--o{ expenses : pays
    expenses ||--|{ expense_shares : divides_into
    participants ||--o{ expense_shares : consumes
    participants ||--o{ settlements : sends
    participants ||--o{ settlements : receives
```

*Notes*:
- `expense_shares` is the **many‑to‑many bridge** between `expenses` and `participants`. One expense → many shares; one participant → many shares (across different expenses).
- `settlements` rows are **independent** of the balance calculation. They overlay onto a computed transfer only when `(from_participant_id, to_participant_id, amount_cents)` matches exactly; they do **not** reduce the balance number itself.

---

## 2. From expenses to balances (the "who owes what" engine)

The `GET /functions/v1/balances?groupCode=` endpoint computes a participant's balance by **aggregating two sums**:

```text
amountPaidCents   = SUM( expenses.amount_cents WHERE paid_by = participantId )
amountConsumedCents = SUM( expense_shares.share_cents WHERE participant_id = participantId )
balance = amountPaidCents − amountConsumedCents
```

**Flow diagram:**

```mermaid
flowchart TD
    A[expenses table] -->|paid_by| B[participant A]
    A -->|paid_by| C[participant B]
    A -->|paid_by| D[participant C]

    B -->|is paid_by| E[SUM amounts]
    C -->|is paid_by| E
    D -->|is paid_by| E

    F[expense_shares] -->|participant_id| G[SUM shares per person]
    G --> H[balance equals paid minus consumed]
    H --> I[display Debe S/ X.XX Le deben S/ X.XX Esta al dia]
```

**Problem it solves**: Without this computation, the UI would have to maintain a `balances` table that goes stale whenever an expense is added, edited, or deleted. By keeping it *derived*, the system guarantees the **financial invariant**: the sum of all group balances is always zero.

---

## 3. Settlement calculation (greedy algorithm, ≤ n−1 transfers)

When the user opens the **Liquidar** tab, the system runs a greedy match between debtors and creditors. The result uses **at most n−1 transfers** (where n = number of participants).

**Algorithm (high‑level, mermaid):**

```mermaid
flowchart TD
    subgraph Setup
        D[Compute net for each participant: paid minus consumed]
        DL[List debtors with negative net] -->|absolute value| DC[List creditors with positive net]
    end

    subgraph Loop
        L1[Sort debtors by amount descending] --> L2[Sort creditors by amount descending]
        L3[Take top debtor and top creditor] --> L4[Transfer equals min of both amounts]
        L5[Create transfer from debtor to creditor] --> L6[Subtract transfer from both amounts]
        L7[If debtor amount is zero remove debtor] --> L8[If creditor amount is zero remove creditor]
        L9[If debtors and creditors remain go to L1] -->|loop end| L10[STOP at most n minus 1 transfers created]
    end
```

**Why ≤ n−1?** Each transfer either zeroes a debtor or a creditor. In the worst case you pair n−1 people and the last person ends with a zero balance automatically. This is a proven bound for the greedy approach.

**Problem it solves**: Users need a *minimal* payment plan so few people have to move money. The guarantee of n−1 transfers means the plan is concise and easy to communicate ("Ana pays Luis S/ 20, Beto pays Marta S/ 10" vs. a chaotic 7‑person web).

---

## 4. Recording a settlement (closing a debt with proof)

When a user clicks **Registrar pago** on a transfer row:

1. **If no receipt is picked** → `PATCH /settlements/{id}` with `{status: 'PAID'}`. The persisted row flips from `OWE` → `PAID`; the computed transfer now matches exactly and is overlaid in the list.
2. **If a receipt is picked** → first upload the image to the `settlement-receipts` bucket (direct browser → Storage, anon key), then `PATCH /settlements/{id}` with `{status: 'PAID', imageUrl: '<public URL>'}`.

**Flow diagram (receipt upload + settlement record):**

```mermaid
flowchart TD
    A[User taps Registrar pago] --> B{Receipt picked?}
    B -- No --> C[PATCH settlements id status PAID]
    B -- Yes --> D[Upload image to storage bucket settlement receipts]
    D -->|resolves to public URL| E[PATCH settlements id status PAID imageUrl]
    C --> F[GET settlements overlays saved row on matching transfer]
    E --> F[GET settlements overlays saved row on matching transfer]
    F --> G[Row shows Pagado plus thumbnail Ver comprobante]
```

**Problem it solves**: Users often need to prove "I actually paid that". Before this feature, the only record was the abstract settlement plan (no document). Now each `PAID` settlement can carry a public‑URL receipt (restaurant bill, transfer screenshot, etc.) that lives in the `settlement-receipts` bucket. The UI shows a "Ver comprobante" link that opens the image in a new tab.

---

## 5. Financial invariants (what the system guarantees)

| Invariant | Where it lives | How it’s enforced |
|---|---|---|
| **Money is integer cents** | Edge Functions + Postgres `CHECK amount_cents > 0` | No floats ever touch the DB; `formatSoles` always uses `S/ ${soles}.${cents}` |
| **Sum of group balances = 0** | Derived from `expenses` + `expense_shares` | Recalculated on every view; deleting an expense removes its shares and instantly re‑balances |
| **Settlement uses ≤ n−1 transfers** | Greedy algorithm in `settlement-controller.ts` | Proven bound; UI always shows the computed plan, never claims global minimality |
| **A persisted settlement only overlays when `(from, to, amount)` matches** | GET `/settlements?groupCode=` logic | Prevents a random `PAID` row from hiding a different computed transfer; the UI stays predictable |

---

## 6. Quick reference: when to use which table

| Goal | Query / entity |
|---|---|
| "Who fronted S/ 50 for the pizza?" | `expenses` row ( `paid_by`, `amount_cents` ) |
| "How much did Ana consume from the pizza?" | `expense_shares` rows for that `expense_id` |
| "What’s Beto’s total balance right now?" | `GET /functions/v1/balances?groupCode=` (computed) |
| "Show me a payment plan that clears all balances." | `GET /functions/v1/settlements?groupCode=` (computed plan, ≤ n−1 transfers) |
| "Ana just paid S/ 20 to Beto – here’s the receipt." | `POST /settlements` / `PATCH /settlements/{id}` → stores `status: 'PAID'` + optional `image_url` |
| "Did Ana actually pay that? Show me the receipt." | Click "Ver comprobante" → public URL in `settlement-receipts` bucket |

---

**Bottom line**:  
Expenses record *what happened*; shares split the cost; balances are the *derived snapshot* of who owes whom; settlements are the *recorded close‑out* of a debt, optionally with a receipt image. The system never stores balances — it always recomputes them, which is why the financial invariant (sum zero) can always be verified.
