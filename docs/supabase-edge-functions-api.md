# Supabase Edge Functions API — Serverless Backend

This document defines every Edge Function that must be deployed on Supabase so the React frontend (`src/domain/controllers/`) can work against a fully functional serverless backend.

The tables already exist in the Supabase PostgreSQL database (`docs/dataModel.md`), but **without constraints**. Section **SQL Constraints & RLS** lists what to add.

---

## Architecture Summary

| Layer | Responsibility |
|-------|----------------|
| Frontend (React + Vite + TS) | Reads directly via `supabase-js`; **all writes go through Edge Functions** |
| Supabase Edge Functions (Deno) | Centralized financial logic: validation, cent math, transactions |
| PostgreSQL | Storage for `groups`, `participants`, `expenses`, `expense_shares`, `settlements` |

**Key rule from `docs/bussines-logic.md`:** The MVP has **no login**. The group code is the only access key. A participant's name is visible data, **not** authenticated identity. Every write re-validates the **current** group code.

---

## Environment Variables

Create `.env` at the project root (never commit real values):

```
VITE_SUPABASE_EDGE_FUNCTIONS_BASE_URL=https://<project-ref>.supabase.co/functions/v1
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
```

These are read by `src/domain/config/supabase.ts` and injected into every Edge Function request as `Authorization: Bearer <key>` and `apikey: <key>` headers.

---

## Edge Function Index

| # | Function | Method | Path | Status | Purpose |
|---|----------|--------|------|--------|---------|
| 1 | `groups` | `POST` | `/functions/v1/groups` | ✅ Deployed & tested | Create group + participants |
| 2 | `groups` | `GET` | `/functions/v1/groups/recent` | ✅ Deployed & tested | List recently visited groups |
| 3 | `groups` | `POST` | `/functions/v1/groups/{code}/join` | ✅ Deployed & tested | Join a group by code |
| 4 | `expenses` | `POST` | `/functions/v1/expenses` | ✅ Deployed & tested | Add expense + calculate shares in cents |
| 5 | `expenses` | `GET` | `/functions/v1/expenses?groupCode=` | ✅ Deployed & tested | List expenses for a group |
| 6 | `expenses` | `DELETE` | `/functions/v1/expenses/{id}` | ✅ Deployed & tested | Delete expense + shares (transaction) |
| 7 | `balances` | `GET` | `/functions/v1/balances?groupCode=` | ✅ Deployed & tested | Calculate per-participant balances |
| 8 | `settlements` | `GET` | `/functions/v1/settlements?groupCode=` | ✅ Deployed & tested | Calculate greedy settlement transfers |
| 9 | `groups` | `POST` | `/functions/v1/groups/{code}/regenerate` | ✅ Deployed & tested | Regenerate group code (leader only) |
| 10 | `groups` | `POST` | `/functions/v1/groups/{code}/delegate` | ✅ Deployed & tested | Delegate leadership (leader only) |

All 10 functions are deployed on project `ocbxrdybvflwqlgedznq` and tested against the frontend controller contracts. Functions are implemented as sub-paths of `groups` and `expenses` (Supabase Edge Functions route by function name, so sub-paths like `/functions/v1/groups/recent` are handled by the `groups` function).

---

## 1. Create Group (`groups`)

**Method:** `POST`  
**Path:** `/functions/v1/groups`  
**Controller:** `GroupController.createGroup` → `POST /functions/v1/groups`

### Request Body

```ts
interface CreateGroupRequest {
  name: string;           // Group name (non-empty)
  participants: string[]; // Participant names, ≥ 2
}
```

### Response (201)

```ts
interface CreateGroupResponse {
  group: {
    code: string;         // Short code for URL entry
    name: string;
    participants: string[]; // Names as entered
  };
}
```

### Business Logic

1. Validate `name` is non-empty.
2. Validate `participants` has at least 2 names (per `docs/screens.md` validation: "Agrega al menos dos participantes").
3. Generate a short, unique `code` (e.g. 6 alphanumeric chars).
4. Insert row into `groups` (`code`, `name`, `created_at`).
5. Insert one row into `participants` per name, linked by `group_id`. The **first participant is the leader**.
6. Return `{ group }`.

### Errors

- `400` — Missing or invalid `name` / `participants`.
- `500` — Database insert failure.

---

## 2. List Recent Groups (`groups/recent`)

**Method:** `GET`  
**Path:** `/functions/v1/groups/recent`  
**Controller:** `GroupController.listRecentGroups` → `GET /functions/v1/groups/recent`

### Response (200)

```ts
interface RecentGroup {
  code: string;
  name: string;
}
// Response: RecentGroup[]
```

### Business Logic

Return groups the current browser has recently visited. In the MVP this is backed by `localStorage` on the frontend (`src/screens/Inicio/Inicio.tsx` reads/writes `saldamos.recentGroups`). If the Edge Function implements it server-side, query `groups` ordered by `created_at DESC` and limit to a reasonable number.

---

## 3. Join Group by Code (`groups/{code}/join`)

**Method:** `POST`  
**Path:** `/functions/v1/groups/{code}/join`  
**Controller:** `GroupController.joinGroup(code)` → `POST /functions/v1/groups/{code}/join`

### Request Body

```ts
{} // empty body
```

### Response (200)

```ts
interface JoinGroupResponse {
  group: {
    code: string;
    name: string;
    participants: string[];
  };
}
```

### Business Logic

1. Look up `groups` where `code` = the path parameter (current code).
2. If not found → `404` "No existe un grupo con ese código."
3. Fetch participants for that group.
4. Return `{ group }`.

### Security Note

Every operation re-validates the **current** group code (`docs/bussines-logic.md` Section 4: "Code leaked"). The code is not authentication; it is the entry key.

---

## 4. Add Expense (`expenses`)

**Method:** `POST`  
**Path:** `/functions/v1/expenses`  
**Controller:** `ExpenseController.addExpense(input)` → `POST /functions/v1/expenses`

### Request Body

```ts
interface AddExpenseInput {
  description: string;           // Non-empty
  amountCents: number;           // Integer cents, > 0
  payerId: string;               // participants.id (UUID)
  splitParticipantIds: string[]; // ≥ 1 participant IDs; payer inclusion optional
}
```

### Response (201)

```ts
interface AddExpenseResponse {
  expense: {
    id: string;
    description: string;
    payerName: string;
    amountCents: number;
    participantCount: number;
    createdByName: string;
    createdAt: string;
  };
}
```

### Business Logic (from `docs/overview.md` & `docs/bussines-logic.md`)

1. **Validate group code** — the request must carry the current group code (via header or body) and it must match `groups.code`.
2. **Validate `amountCents` > 0.** Zero or negative amounts are rejected ("No se puede guardar un gasto de cero").
3. **Validate `splitParticipantIds` length ≥ 1.** At least one participant required.
4. **Validate all participant IDs belong to the group.**
5. **Validate `payerId` belongs to the group.** (Payer inclusion in the split is optional, but the payer must be a group participant.)
6. **Split calculation (integer cents):**
   - `baseShare = floor(amountCents / n)`
   - `remainder = amountCents % n`
   - First `remainder` participants (by insertion order in `splitParticipantIds`) get `baseShare + 1`; the rest get `baseShare`.
   - The remainder goes **deterministically to the first participant by insertion order**.
7. Insert into `expenses` (`group_id`, `paid_by`, `description`, `amount_cents`, `expense_date`, `created_at`).
8. Insert into `expense_shares` (`expense_id`, `participant_id`, `share_cents`) for each split participant.
9. Return the created expense with payer name and created-by name.

### Errors

- `400` — `amountCents` ≤ 0, no participants, invalid IDs, missing group code.
- `404` — Group not found / code mismatch.
- `500` — Database failure.

### Example

Amount S/ 50.00 (5000 cents), 3 participants:
- baseShare = floor(5000 / 3) = 1666
- remainder = 5000 % 3 = 2
- Participant 1: 1667, Participant 2: 1667, Participant 3: 1666
- Sum = 5000 ✓

---

## 5. List Expenses (`expenses`)

**Method:** `GET`  
**Path:** `/functions/v1/expenses?groupCode=`  
**Controller:** `ExpenseController.listExpenses(groupCode)` → `GET /functions/v1/expenses?groupCode=`

### Query Params

| Param | Type | Required |
|-------|------|----------|
| `groupCode` | string | Yes |

### Response (200)

```ts
// ExpenseItemData[]
{
  id: string;
  description: string;
  payerName: string;
  amountCents: number;
  participantCount: number;
  createdByName: string;
  createdAt: string;
}[]
```

### Business Logic

1. Validate `groupCode` matches current `groups.code`.
2. Query `expenses` for the group, joined with `participants` to resolve `payerName` and `createdByName`, ordered by `created_at DESC` (most recent first).
3. Count `expense_shares` per expense for `participantCount`.
4. Return array.

### Errors

- `404` — Group not found / code mismatch.
- `500` — Database failure.

---

## 6. Delete Expense (`expenses/{id}`)

**Method:** `DELETE`  
**Path:** `/functions/v1/expenses/{id}`  
**Controller:** `ExpenseController.deleteExpense(expenseId)` → `DELETE /functions/v1/expenses/{id}`

### Response (204)

No content on success.

### Business Logic

1. Validate group code (current code).
2. Verify the expense exists and belongs to the group.
3. **In a transaction:**
   - Delete rows from `expense_shares` where `expense_id` = the expense.
   - Delete row from `expenses` where `id` = the expense.
4. Return 204.

### Rules from `docs/bussines-logic.md`

- Any participant with the code can delete any expense (shared operational access).
- Deletion requires confirmation on the frontend: "¿Eliminar este gasto? Los saldos se recalcularán."
- Deletion recalculates balances and settlement immediately.
- A deletion cannot leave expenses, shares, or balances inconsistent — the transaction guarantees atomicity.

### Errors

- `404` — Expense not found / not in group.
- `500` — Database failure.

---

## 7. Calculate Balances (`balances`)

**Method:** `GET`  
**Path:** `/functions/v1/balances?groupCode=`  
**Controller:** `BalanceController.calculateBalances(groupCode)` → `GET /functions/v1/balances?groupCode=`

### Query Params

| Param | Type | Required |
|-------|------|----------|
| `groupCode` | string | Yes |

### Response (200)

```ts
// ParticipantBalance[]
{
  participantId: string;
  participantName: string;
  amountPaidCents: number;
  amountConsumedCents: number;
}[]
```

### Business Logic

1. Validate `groupCode`.
2. For each participant:
   - `amountPaidCents` = SUM of `expenses.amount_cents` where `paid_by` = participant.id.
   - `amountConsumedCents` = SUM of `expense_shares.share_cents` where `participant_id` = participant.id.
3. **Balance = Paid - Consumed.**
4. **Invariant:** SUM of all balances must equal 0. If not, return `500` (data inconsistency).
5. Return array.

### Errors

- `404` — Group not found.
- `500` — Balance sum ≠ 0 (inconsistent data).

---

## 8. Calculate Settlements (`settlements`)

**Method:** `GET`  
**Path:** `/functions/v1/settlements?groupCode=`  
**Controller:** `SettlementController.calculateSettlements(groupCode)` → `GET /functions/v1/settlements?groupCode=`

### Query Params

| Param | Type | Required |
|-------|------|----------|
| `groupCode` | string | Yes |

### Response (200)

```ts
// SettlementTransfer[]
{
  id: string;
  debtorName: string;
  creditorName: string;
  amountCents: number;
}[]
```

### Business Logic (Greedy Algorithm)

1. Validate `groupCode`.
2. Compute balances (same as Section 7).
3. Separate into:
   - **Debtors:** balance < 0 (owe money).
   - **Creditors:** balance > 0 (are owed money).
4. Repeatedly:
   - Take the largest debtor (most negative) and largest creditor (most positive).
   - `transfer = min(|debtor balance|, |creditor balance|)`.
   - Emit transfer: debtor pays creditor `transfer`.
   - Reduce both balances by `transfer`.
   - Remove any participant whose balance reaches 0.
5. Repeat until all balances are zero.
6. **Guarantee:** ≤ n-1 transfers (where n = number of participants). This is a success criterion, **not** "minimum."
7. Optionally persist to `settlements` table for audit/history.
8. Return array.

### Empty State

If all balances are zero → return `[]` (frontend shows "Todo saldado. Nadie debe nada.").

### Errors

- `404` — Group not found.
- `500` — Calculation failure.

---

## 9. Regenerate Group Code (`groups/{code}/regenerate`)

**Method:** `POST`  
**Path:** `/functions/v1/groups/{code}/regenerate`  
**Controller:** Not yet in frontend; administrative operation from `docs/bussines-logic.md` Section 3.

### Request Body

```ts
{
  leaderParticipantId: string; // UUID of the current leader
}
```

### Response (200)

```ts
{
  group: {
    code: string;   // NEW code
    name: string;
  };
}
```

### Business Logic (Leader Only)

1. Validate the **current** group code matches `groups.code`.
2. Verify `leaderParticipantId` is the **leader** of the group (the participant designated as leader, initially the creator).
3. If not the leader → `403` "Solo el líder puede regenerar el código."
4. Generate a new unique code.
5. Update `groups.code` to the new code (old code is invalidated).
6. Return `{ group }` with the new code.

### Rules

- Only the leader can regenerate (`docs/bussines-logic.md` Section 3, Administrative Operations).
- Regeneration invalidates the previous code ("Regenerar el código invalida el código anterior").
- The interface must hide the new code from non-leader participants.
- Name is visible data, not authenticated identity — do not assume `created_by` proves who is calling.

---

## 10. Delegate Leadership (`groups/{code}/delegate`)

**Method:** `POST`  
**Path:** `/functions/v1/groups/{code}/delegate`  
**Controller:** Not yet in frontend; administrative operation from `docs/bussines-logic.md` Section 3.

### Request Body

```ts
{
  currentLeaderId: string;   // UUID of the current leader
  newLeaderId: string;       // UUID of the participant to receive leadership
}
```

### Response (200)

```ts
{
  group: {
    code: string;
    name: string;
    leaderId: string; // new leader
  };
}
```

### Business Logic (Leader Only)

1. Validate current group code.
2. Verify `currentLeaderId` is the current leader.
3. Verify `newLeaderId` is a participant in the group.
4. Update the group's leader to `newLeaderId`.
5. The former leader loses administrative capacity.
6. Return updated group.

### Rules

- Only the leader can delegate (`docs/bussines-logic.md` Section 3).
- Delegation requires the new leader's acceptance (conceptual; in MVP, the call itself effectives the change).
- "Cancelar una delegación que aún no haya sido aceptada" — future version; not required for MVP.

---

## Access Control Model (Mixed)

From `docs/bussines-logic.md` Section 5:

| Operation | Who can do it | Enforcement |
|-----------|--------------|-------------|
| Create expense | Any participant with code | Validate group code |
| Delete expense | Any participant with code | Validate group code + expense ownership |
| List expenses / balances / settlements | Any participant with code | Validate group code |
| Create / join group | Anyone | Code validation for join |
| Regenerate code | **Leader only** | Check `leaderParticipantId` |
| Delegate leadership | **Leader only** | Check `leaderParticipantId` |

**Important:** The group code is **not authentication**. Do not use it to decide who a person is. `created_by` / `paid_by` are references to participants, not credentials.

---

## SQL Constraints & RLS

The tables already exist (`docs/dataModel.md`) but **without constraints**. Add these:

### 1. `groups`

```sql
ALTER TABLE groups
  ADD CONSTRAINT groups_name_not_empty CHECK (length(trim(name)) > 0),
  ADD CONSTRAINT groups_code_not_empty CHECK (length(trim(code)) > 0),
  ADD CONSTRAINT groups_code_unique UNIQUE (code);
```

### 2. `participants`

```sql
ALTER TABLE participants
  ADD CONSTRAINT participants_name_not_empty CHECK (length(trim(name)) > 0),
  ADD CONSTRAINT participants_group_id_fkey FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE;
```

Add a `leader_id` column if not present:

```sql
ALTER TABLE participants ADD COLUMN IF NOT EXISTS leader_id UUID;
-- Or add leader directly on groups:
ALTER TABLE groups ADD COLUMN IF NOT EXISTS leader_id UUID REFERENCES participants(id);
```

### 3. `expenses`

```sql
ALTER TABLE expenses
  ADD CONSTRAINT expenses_amount_cents_positive CHECK (amount_cents > 0),
  ADD CONSTRAINT expenses_description_not_empty CHECK (length(trim(description)) > 0),
  ADD CONSTRAINT expenses_paid_by_fkey FOREIGN KEY (paid_by) REFERENCES participants(id),
  ADD CONSTRAINT expenses_group_id_fkey FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE;
```

### 4. `expense_shares`

```sql
ALTER TABLE expense_shares
  ADD CONSTRAINT expense_shares_share_cents_non_negative CHECK (share_cents >= 0),
  ADD CONSTRAINT expense_shares_expense_fkey FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE CASCADE,
  ADD CONSTRAINT expense_shares_participant_fkey FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE,
  ADD CONSTRAINT expense_shares_unique UNIQUE (expense_id, participant_id);
```

### 5. `settlements`

```sql
ALTER TABLE settlements
  ADD CONSTRAINT settlements_amount_cents_positive CHECK (amount_cents > 0),
  ADD CONSTRAINT settlements_from_fkey FOREIGN KEY (from_participant_id) REFERENCES participants(id),
  ADD CONSTRAINT settlements_to_fkey FOREIGN KEY (to_participant_id) REFERENCES participants(id),
  ADD CONSTRAINT settlements_group_id_fkey FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE;
```

### 6. Row Level Security (RLS) & Table Privileges

RLS is already enabled on all tables. The `private.request_group_code()` function reads the `x-group-code` HTTP header to enforce group-level access on writes. Edge Functions must send this header in write requests.

**Table-level privileges granted to `anon` (required for Edge Functions using the anon key):**

```sql
-- groups: anon needed INSERT + SELECT + UPDATE for group creation and code regeneration
GRANT INSERT, SELECT, UPDATE ON public.groups TO anon;

-- participants, expenses, expense_shares, settlements: already had full CRUD for anon
-- (verified: SELECT, INSERT, UPDATE, DELETE all granted)
```

**Existing RLS policies (already in place):**
- `groups_select_public` — SELECT on groups (anon, authenticated)
- `groups_insert_by_code` — INSERT on groups with `code >= 32 chars` check
- `groups_update_by_code` — UPDATE with `group_code_matches(id)` (requires `x-group-code` header)
- `groups_delete_by_code` — DELETE with `group_code_matches(id)`
- Similar policies exist for participants, expenses, expense_shares, settlements

**Important:** The `groups_insert_by_code` policy requires `char_length(code) >= 32`. Group codes must be at least 32 characters (e.g., 64-char hex). This is already enforced by the database.

**`x-group-code` header:** All write requests from Edge Functions to the Supabase REST API must include `x-group-code: <current-group-code>` header. The RLS private functions read this header via `current_setting('request.headers', true)::jsonb ->> 'x-group-code'`.

---

## CORS

Enable CORS on each Edge Function for your app's origin so the browser can call them directly:

```ts
// In each Edge Function handler
const corsHeaders = {
  'Access-Control-Allow-Origin': '*', // or your specific frontend origin
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
};

if (req.method === 'OPTIONS') {
  return new Response('ok', { headers: corsHeaders });
}
```

The `SupabaseEdgeFunctionClient` already sends `Authorization: Bearer <key>` and `apikey: <key>` headers on every request.

---

## Debug Logging

Console logs are added at all three layers (`docs/AGENTS.md` "Debug logging"):

- `[Supabase] <METHOD> <path> -> <status>` — every request/response (client layer)
- `[Supabase] <METHOD> <path> ERROR <status>: <body>` — failed responses (client layer)
- `[GroupController] <method> <params>` / `OK <result>` — controller entry/exit
- `[Inicio] handleCreateGroup|handleJoinGroup start|success|error` — UI layer

The anon key is **never** logged.

---

## Success Criteria (Backend)

From `docs/overview.md` Section "Success Criteria":

1. **4 users record 5 expenses with partial splits** and see correct balances.
2. **Tests pass** covering:
   - Sum of balances = 0
   - Cent rounding (remainder to first participant)
   - Single-person group
   - 0 expense rejection (amount ≤ 0 rejected)
3. **Settlement** leaves all balances at zero with **≤ n-1 transfers** (not "minimum").
4. Commit history follows task sequence (`odd/tasks/`).

---

## Deployment Checklist

- [ ] Create `.env` with `VITE_SUPABASE_EDGE_FUNCTIONS_BASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- [ ] Add SQL constraints (Section "SQL Constraints & RLS") to existing tables.
- [ ] Enable RLS and create SELECT policies for frontend reads.
- [ ] Deploy all 10 Edge Functions to Supabase.
- [ ] Enable CORS for the frontend origin.
- [ ] Verify each controller path maps to a deployed function (see Edge Function Index).
- [ ] Run `bun run test` (vitest) and `bun run build` (`tsc -b && vite build`) on the frontend.
- [ ] Manual testing: create group, add expenses, check balances, run settlement, delete an expense, verify balances recalculate to 0.

---

## Related Documents

- `docs/overview.md` — Project scope, timeline, success criteria.
- `docs/bussines-logic.md` — Business rules, access control, edge cases.
- `docs/dataModel.md` — ER diagram and table definitions.
- `docs/screens.md` — Screen-by-screen UI specifications.
- `src/domain/controllers/` — Frontend controller contracts (defines expected request/response shapes).
