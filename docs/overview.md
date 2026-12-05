# Project Overview (MVP in 3 Weeks)

## ⏱️ Time Budget
Assuming 2.5h/day (Mon-Fri) and 4h on Saturdays:
- Per week: 16.5 h/person
- Per project: ~50 h/person
- Team total: **~150 h**

Scope must fit within ~100h, leaving buffer for Supabase/Edge Function learning and troubleshooting.

## ✅ MVP Scope (5 Features)
**IN:**
1. Create group & add participants (via short URL, no login).
2. Record expense (description, amount, payer, split equally).
3. Expense list with deletion.
4. Individual balances (Paid - Owed).
5. Settlement list (transfer plan).

**OUT (Future):** Custom amounts, expense editing, multi-currency, user accounts, export, filters, notifications, advanced responsive design, E2E tests. (Excluding these shows scope control, not oversight.)

## 📜 Business Rules & Constraints
*Detailed access control and edge case handling are defined in `docs/bussines-logic.md`.*
- Amounts are stored as **integer cents**, never floating-point decimals.
- Expense amount > 0, at least one participant. Payer inclusion is optional.
- **Split:** amount ÷ n participants. Remainder goes deterministically to the first participant by insertion order.
- **Balance:** Paid - Consumed. Sum of all balances must always be 0.
- **Settlement:** Greedy algorithm (largest debtor pays largest creditor, repeat). Guarantees $\le n-1$ transfers. *Note: Success criteria must state "$\le n-1$", not "minimum."*

## 🏗️ Architecture
**Frontend (React + Vite + TypeScript):** Two views: 1) Group entry/creation, 2) Group view (participants, expenses, balances, settlement).

**Supabase:**
- **PostgreSQL:** 4 tables: `groups`, `participants`, `expenses`, `expense_shares`.
- **Edge Functions:**
  - `add-expense`: Validates data and calculates shares in cents.
  - `settle-group`: Calculates balances and transfers.
- **Data Access:** Reads directly from React (`supabase-js`). **Writes** must go *through* Edge Functions to centralize financial logic.
- **Security:** Simple RLS. (Known limitation: public access via code, no login—see `docs/bussines-logic.md` Section 2).

*Rationale: Isolating money logic in Edge Functions justifies their use for the course and keeps sensitive logic isolated/testable.*

## 👥 Team Distribution
- **Person A (Backend):** SQL schema, Edge Functions, Deno tests.
- **Person B (Frontend):** React, routing, forms, `supabase-js` integration (Vitest for key components).
- **Person C (Harness/QA):** `AGENTS.md` (mini-ODD), `odd/tasks`, money rules skill, README (AI declaration), commit coordination.

*Recommendation: Rotate roles to ensure full system knowledge.*

## 📅 Timeline (3 Weeks)
| Week | Focus | Deliverables |
| :--- | :--- | :--- |
| **1** | Fundamentals | Repo, `AGENTS.md`, specs v1, SQL schema, React scaffold, `add-expense` with tests |
| **2** | Core Logic | Group creation, expense recording/listing, balances, `settle-group` with tests |
| **3** | Finalization | UI Settlement, deploy, manual testing, bug fixes, README, demo |

**Feature Freeze:** End of Week 2. Week 3 is purely for polishing, correcting, and documenting.

## 📊 Tasks & Estimation
| # | Task | Est. Hours |
| :--- | :--- | :--- |
| T1 | Setup (Repo, Vite+React, Supabase local, `AGENTS.md`) | 8 |
| T2 | Specs (`odd/tasks`) & SQL schema | 6 |
| T3 | Edge Function `add-expense` + tests | 12 |
| T4 | Group/Participant creation (Data + UI) | 12 |
| T5 | Record/List expenses (UI) | 14 |
| T6 | Edge Function `settle-group` + tests | 12 |
| T7 | Balance/Transfer UI | 8 |
| T8 | Money Rules Skill & test hook | 4 |
| T9 | Integration, deploy, manual testing | 10 |
| T10 | README, AI declaration, log, demo | 8 |
| **Total** | | **94 h** |

*Buffer: ~30h (25%) is necessary due to Supabase/Edge Function learning curve.*

## ⚠️ Risks & Decisions
- **Supabase/Edge Function Learning Curve:** Mitigate by tackling T1 & T3 in the first two days.
- **Edge Function Deploy Issues:** **Decision Point:** If stuck, migrate calculation to TypeScript frontend, reusing existing tests. *This decision must be made before mid-Week 2.*
- **Scope Creep:** Strictly adhere to "Out of MVP" list; new ideas go to backlog.

## ✅ Success Criteria
- 4 users record 5 expenses with partial splits and see correct balances.
- Tests pass covering: sum of balances = 0, cent rounding, single-person group, 0 expense rejection.
- Settlement leaves all balances at zero with $\le n-1$ transfers.
- Commit history follows task sequence.
- README declares AI usage and execution steps.

**➡️ Next Action:** Implement T3 (`add-expense`) focusing on the cent math and validation rules from `docs/bussines-logic.md` to start Week 1.