# Project Description

This codebase is a modern expense-splitting application built with **React** and **Vite**, using **TypeScript**. Package management supports **Bun, pnpm, or npm**.

The architecture adheres to **Clean Architecture**, separating business logic from infrastructure concerns.

**Backend Communication:** The application communicates with backend logic exclusively through **Supabase Edge Functions** (used for financial logic isolation). These functions handle critical tasks like expense validation, share calculation, and balance settlement, ensuring monetary values are always stored as **integer cents**.

## Directory structure

```
src/
  main.tsx              # React entry point
  index.css             # Global reset, typography, form/button resets
  styles/tokens.css     # CSS custom properties (colors, spacing, radius, shadows, fonts)
  App.tsx               # App root: component book rendering all components live with demo data
  App.css               # App book layout styles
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

**Before building any new Edge Function or controller, read `docs/edge-functions-communication.md`** — it documents the response contract, the mandatory CORS pattern (every response must carry CORS headers, not just the preflight) and empty-body 2xx handling learned from the group-creation "Failed to fetch" incident.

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

- Each component lives in its own folder under `src/components/<domain>/<ComponentName>/` containing `<ComponentName>.tsx` + `<ComponentName>.css`.
- Components use **CSS custom properties** from `src/styles/tokens.css` (`--text`, `--text-h`, `--bg`, `--border`, `--surface`, `--accent`, `--accent-bg`, `--accent-border`, `--danger`, `--shadow`, `--space-1..7`, `--radius-sm/md/lg`, `--sans`, `--heading`, `--mono`).
- All component root elements set `container-type: inline-size` for container queries.
- Data-carrying components share a props shape: `state: 'loading' | 'error' | 'ready'`, `onRetry: () => void`, plus data arrays and action callbacks.
- Monetary values are **integer cents**; formatted locally with a duplicated `formatSoles` helper in each component (`BalanceSummary`, `ExpenseItem`, `SettlementList`, `AddExpenseDialog`) using `S/ ${soles}.${cents}` with `es-PE` locale.
- Accessibility: sections use `aria-labelledby`, state blocks use `role="alert"`, decorative images use `aria-hidden="true"`.
- CSS uses nesting (`&`) and is processed by Vite; no CSS preprocessor is installed.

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
