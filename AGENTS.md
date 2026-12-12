# Project Description

This codebase is a modern expense-splitting application built with **React** and **Vite**, using **TypeScript**. Package management supports **Bun, pnpm, or npm**.

The architecture adheres to **Clean Architecture**, separating business logic from infrastructure concerns.

**Backend Communication:** The application communicates with backend logic exclusively through **Supabase Edge Functions** (used for financial logic isolation). These functions handle critical tasks like expense validation, share calculation, and balance settlement, ensuring monetary values are always stored as **integer cents**.

## Directory structure

```
src/
  main.tsx              # React entry point
  index.css             # Tailwind CSS entry point and global imports
  styles/tokens.css     # Design tokens (colors, spacing, radius, shadows, fonts)
  App.tsx               # App root: component book rendering all components live with demo data
  assets/               # hero.png, react.svg, vite.svg
  components/           # Domain-organized components, one folder per component
    balances/
      BalanceSummary/
    expenses/
      ExpenseList/
      ExpenseItem/
      AddExpenseDialog/
    groups/
      HomeScreen/
      GroupNotFound/
      GroupHeader/
    settlements/
      SettlementList/
  domain/               # Clean Architecture domain layer
    config/
      supabase.ts           # SupabaseConfig + supabaseConfig (reads VITE_* env vars)
      supabase-types.ts     # SupabaseConfig interface
    controllers/
      supabase-client.ts    # SupabaseEdgeFunctionClient (fetch wrapper, GET/POST/DELETE)
      group-controller.ts   # GroupController (createGroup, listRecentGroups, joinGroup)
      expense-controller.ts # ExpenseController (listExpenses, addExpense, deleteExpense)
      balance-controller.ts # BalanceController (calculateBalances)
      settlement-controller.ts # SettlementController (calculateSettlements)
      index.ts              # barrel exports
    models/               # domain models (types only)
    utils/                # shared utilities (formatSoles)
    __tests__/              # vitest unit tests for client + controllers
    index.ts              # barrel exports
  screens/
    Inicio/               # Home screen: connects controllers to UI
  router.tsx
```

## Environment variables

Create a `.env` at the project root (never commit real values):

```
VITE_SUPABASE_EDGE_FUNCTIONS_BASE_URL=https://<project-ref>.supabase.co/functions/v1
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
```

These are read by `src/domain/config/supabase.ts` and injected into every Edge Function request as `Authorization: Bearer <key>` and `apikey: <key>` headers.

## Supabase Edge Function connection pattern

**Before building any new Edge Function or controller, follow the Edge Functions Communication Playbook in this file** — it documents the response contract, the mandatory CORS pattern (every response must carry CORS headers, not just the preflight) and empty-body 2xx handling learned from the group-creation "Failed to fetch" incident.

1. **Config** — `src/domain/config/supabase.ts` exports `supabaseConfig` (baseUrl + anonKey) from `VITE_*` env vars.
2. **Client** — `SupabaseEdgeFunctionClient` wraps `fetch` with auth headers, typed GET/POST/DELETE, throws `SupabaseError` on non-ok responses.
3. **Controllers** — one controller per domain (groups, expenses, balances, settlements), each instantiated with the client and exposing typed methods that call Edge Functions at fixed paths.
4. **UI wiring** — screens instantiate the client + controller and replace localStorage logic with controller calls. On success, navigate to the result; on error, set an error state shown by the component.
5. **Edge Function paths expected by controllers:**
   - `POST /functions/v1/groups` → `{ group }`
   - `GET /functions/v1/groups/recent` → `{ group }[]`
   - `GET /functions/v1/groups/{code}` → `{ group: { code, name, participants: [{ id, name }] } }`
   - `POST /functions/v1/groups/{code}/join` → `{ group }`
   - `GET /functions/v1/expenses?groupCode=` → `ExpenseItemData[]`
   - `POST /functions/v1/expenses` → `{ expense }`
   - `DELETE /functions/v1/expenses/{id}` → 204
   - `GET /functions/v1/balances?groupCode=` → `ParticipantBalance[]`
   - `GET /functions/v1/settlements?groupCode=` → `SettlementTransfer[]`

## Component conventions (learned)

- Each component lives in `src/components/<domain>/<ComponentName>/` and uses Tailwind CSS utility classes in its TSX markup; component-specific CSS files are not used.
- Components use design tokens from `src/styles/tokens.css` (`--text`, `--text-h`, `--bg`, `--border`, `--surface`, `--accent`, `--accent-bg`, `--accent-border`, `--danger`, `--shadow`, `--space-1..7`, `--radius-sm/md/lg`, `--sans`, `--heading`, `--mono`) through Tailwind arbitrary values where needed.
- Components that need container queries use Tailwind's `@container` utility and container-query variants.
- Data-carrying components share a props shape: `state: 'loading' | 'error' | 'ready'`, `onRetry: () => void`, plus data arrays and action callbacks.
- Monetary values are **integer cents**; formatted locally with a duplicated `formatSoles` helper in each component (`BalanceSummary`, `ExpenseItem`, `SettlementList`, `AddExpenseDialog`) using `S/ ${soles}.${cents}` with `es-PE` locale.
- Accessibility: sections use `aria-labelledby`, state blocks use `role="alert"`, decorative images use `aria-hidden="true"`.
- Tailwind CSS v4 is integrated through the Vite plugin; global CSS is limited to the Tailwind entry point and shared design tokens.

## Testing

- **vitest** is installed as a dev dependency.
- Scripts: `test` (`vitest run`), `dev` (vite), `build` (`tsc -b && vite build`), `lint` (oxlint), `preview`.
- Unit tests live in `src/domain/__tests__/*.test.ts` and mock `fetch` / stub the client — no real Supabase credentials required.
- `tsc -b` typechecks the whole `src` tree including tests.

## Debug logging

Console logs are added at all three layers of the Edge Function communication path. Open **DevTools → Console** while running `bun run dev` to trace requests:

- `[Supabase] <METHOD> <path> -> <status>` — every request/response (client layer)
- `[Supabase] <METHOD> <path> ERROR <status>: <body>` — failed responses (client layer)
- `[GroupController] <method> <params>` / `OK <result>` — controller entry/exit
- `[Inicio] handleCreateGroup|handleJoinGroup start|success|error` — UI layer

The anon key is never logged.

## App book (src/App.tsx)

`App.tsx` renders a component book with all 8 components live (not just descriptions), each with demo data and state-toggle buttons for `loading`/`error`/`ready`. `AddExpenseDialog` save is wired into `ExpenseList` so added expenses appear in the list.

# Product overview and MVP

## Product assumptions

- Currency: Peruvian soles (S/).
- The interface is in Spanish.
- Participants are chosen when a group is created and cannot be edited afterward in the MVP.
- Groups are accessible through a short code; there is no user login.
- Screens and behaviors are specified below; these requirements do not prescribe visual design or element layout.

## MVP scope

### Included

1. Create a group and add participants without login.
2. Record an expense with a description, amount, payer, and equal split.
3. List and delete expenses.
4. Show each participant's balance (paid minus consumed).
5. Show a settlement transfer plan.

### Excluded from the MVP

Custom split amounts, expense editing, multiple currencies, user accounts, exports, filters, notifications, advanced responsive design beyond usable layouts, and end-to-end tests. New functionality outside this list requires an explicit scope decision.

## Financial invariants

- Store money as integer cents; never use floating-point values for financial calculations or persistence.
- An expense amount must be greater than zero and include at least one participant. The payer does not have to be included in the split.
- Split an amount equally among the selected participants. Distribute any remainder cents deterministically, in participant insertion order.
- A participant's balance is `amountPaidCents - amountConsumedCents`. The sum of group balances must always equal zero.
- Settlement uses a greedy algorithm: repeatedly match the largest debtor with the largest creditor. The resulting plan uses at most `n - 1` transfers; do not claim it is globally minimal.

## Architecture and access

- The frontend is React + Vite + TypeScript.
- The backend uses Supabase PostgreSQL and Edge Functions for financial and group operations.
- **Current implementation contract:** frontend reads and writes go through the `SupabaseEdgeFunctionClient` and domain controllers. Do not add direct `supabase-js` data access. A source planning document proposed direct reads, but that proposal is superseded by this current Edge Function-only contract.
- Edge Functions validate expense data, calculate shares, balances, and settlement transfers, and centralize write operations.
- Database access uses RLS. Public access through a group code without login is a known MVP limitation, not authenticated identity.

## Initial planning baseline

The original planning estimate was approximately 2.5 hours per weekday and 4 hours on Saturdays, about 16.5 hours per person per week and 50 hours per person over three weeks. The planned team capacity was about 150 hours; the MVP work estimate was 94 hours with a buffer for learning and troubleshooting Supabase/Edge Functions.

| Week | Focus | Planned deliverables |
|---|---|---|
| 1 | Fundamentals | Repository, `AGENTS.md`, initial specs, SQL schema, React scaffold, tested `add-expense` |
| 2 | Core logic | Group creation, expense recording/listing, balances, tested `settle-group` |
| 3 | Finalization | Settlement UI, deployment, manual testing, fixes, README, demo |

Feature freeze was planned for the end of Week 2; Week 3 was reserved for polish, fixes, and documentation.

| Task | Estimate |
|---|---:|
| Repository, Vite/React, local Supabase setup, `AGENTS.md` | 8 h |
| Specifications and SQL schema | 6 h |
| `add-expense` Edge Function and tests | 12 h |
| Group and participant creation (data + UI) | 12 h |
| Expense recording/listing UI | 14 h |
| `settle-group` Edge Function and tests | 12 h |
| Balance/transfer UI | 8 h |
| Money rules skill and test hook | 4 h |
| Integration, deployment, manual testing | 10 h |
| README, AI declaration, log, demo | 8 h |
| **Total** | **94 h** |

Planned team roles:

- Backend: SQL schema, Edge Functions, and Deno tests.
- Frontend: React, routing, forms, and integration with domain APIs; Vitest for key components.
- Harness/QA: `AGENTS.md`, task artifacts, money rules, README/AI declaration, and commit coordination.
- Rotate roles when practical so knowledge is shared across the team.

## Risks and planning decisions

- Start Supabase and Edge Function learning early to reduce integration risk.
- The original plan allowed a decision before mid-Week 2 to move calculations into TypeScript if Edge Function deployment was blocked. This is a contingency only; the current implementation contract remains Edge Function-only unless explicitly changed.
- Keep the MVP boundary strict; route new features to a backlog.
- If Edge Function deployment fails, surface the failure and request an explicit architecture decision before changing the current contract.

## MVP success criteria

- Four users can record five expenses, including partial participant splits, and see correct balances.
- Tests cover zero-sum balances, remainder-cent distribution, rejection of zero-value expenses, and a single-person split case (where supported by the domain contract).
- Settlement leaves all balances at zero and uses at most `n - 1` transfers.
- Commit history follows the agreed task sequence.
- README documents AI usage and the steps to run the project.

The initial planning document's next action was to implement T3 (`add-expense`) and test cent arithmetic and validation. This is historical planning context, not an instruction to repeat completed work.
