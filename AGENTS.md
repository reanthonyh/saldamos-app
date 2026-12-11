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

1. **Config** — `src/domain/config/supabase.ts` exports `supabaseConfig` (baseUrl + anonKey) from `VITE_*` env vars.
2. **Client** — `SupabaseEdgeFunctionClient` wraps `fetch` with auth headers, typed GET/POST/DELETE, throws `SupabaseError` on non-ok responses.
3. **Controllers** — one controller per domain (groups, expenses, balances, settlements), each instantiated with the client and exposing typed methods that call Edge Functions at fixed paths.
4. **UI wiring** — screens instantiate the client + controller and replace localStorage logic with controller calls. On success, navigate to the result; on error, set an error state shown by the component.
5. **Edge Function paths expected by controllers:**
   - `POST /functions/v1/groups` → `{ group }`
   - `GET /functions/v1/groups/recent` → `{ group }[]`
   - `POST /functions/v1/groups/{code}/join` → `{ group }`
   - `GET /functions/v1/expenses?groupCode=` → `ExpenseItemData[]`
   - `POST /functions/v1/expenses` → `{ expense }`
   - `DELETE /functions/v1/expenses/{id}` → 204
   - `GET /functions/v1/balances?groupCode=` → `ParticipantBalance[]`
   - `GET /functions/v1/settlements?groupCode=` → `SettlementTransfer[]`

### Edge Function response contract

- `POST /groups` returns `201` with `{ group: { code, name, participants } }`.
- `GET /groups/recent` returns `200` with `RecentGroup[]`.
- `POST /groups/{code}/join` returns `200` with `{ group }`.
- Business validation and unknown-code responses may use `2xx` through `4xx`, but must include `{ error: string }` when the UI needs a business-level message.
- A mutating `2xx` response should return the created or updated resource when the frontend uses it for navigation or state.
- Monetary values in every API payload remain integer cents, never floats.

### CORS requirements

- Authorization and apikey custom headers trigger a browser CORS preflight, including simple GET requests.
- Every Edge Function must define CORS headers once and spread them into every response, including `OPTIONS`, success, `4xx`, and `500` responses.
- The deployed baseline headers are:

```ts
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-group-code",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
};
```

- Answer `OPTIONS` before application logic and include the CORS headers.
- Always include `Access-Control-Allow-Origin` on the actual response. Preflight CORS headers alone do not allow the browser to read a successful or failed response.
- List every custom header read by the function in `Access-Control-Allow-Headers`.
- Cover every routed HTTP method in `Access-Control-Allow-Methods`.
- `*` is acceptable for the MVP's public anon-key API. Use explicit origins when authentication is added.
- If DevTools shows a successful status but fetch reports `Failed to fetch`, treat it as missing CORS headers on the real response, not merely a preflight failure.

### Empty-body responses

- `SupabaseEdgeFunctionClient.request()` must read the body as text before JSON parsing and return `undefined` for an empty body.
- Only `204` may short-circuit without reading the body.
- An empty successful body is success without payload, not an error.
- Controller fallbacks:
  - `createGroup` returns `Group | null`.
  - `joinGroup` rebuilds a minimal group from the known code: `{ code, name: code, participants: [] }`.
  - `listRecentGroups` defaults to `[]`.
- UI group creation may recover from `null` through `GET /groups/recent`, navigate when the code is found, otherwise place it in recent groups. Do not show a false server error.

### Edge Function verification

- Verify preflight with `OPTIONS` and confirm `access-control-allow-origin` on the response.
- Verify a real request with apikey and Origin, and confirm CORS headers on the actual response.
- Check console logs for `[Supabase] <METHOD> <path> -> <status>` after browser requests.
- Never log the anon key.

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

## Product scope and MVP constraints

- This is a three-week React, Vite, TypeScript, and Supabase MVP for four users recording and settling five expenses.
- MVP features: create a group with participants through a short URL, enter a group by code, record expenses with equal splits, delete expenses, calculate individual balances, and show settlement transfers.
- Out of scope: custom amounts, expense editing, multi-currency, user accounts, export, filters, notifications, advanced responsive design, and E2E tests.
- Store monetary values only as integer cents. Never use floating-point decimals for money calculations.
- An expense is valid only when `amount_cents > 0` and at least one participant is selected. The payer may be outside the split.
- Split an amount as `floor(amount_cents / participant_count)`, with the remainder assigned deterministically to the first participant by insertion order.
- Participant balance is `Paid - Consumed`. The sum of all balances must always be zero.
- Settlements use the greedy largest-debtor/largest-creditor approach and must leave every balance at zero with at most `n - 1` transfers, where `n` is the participant count.
- Prefer Edge Functions for all financial writes and calculations: `add-expense` validates and creates shares, while `settle-group` calculates balances and transfers.
- Reads may use `supabase-js`; writes must go through Edge Functions to isolate financial logic.
- Required success checks: cent rounding, zero-balance sum, single-person behavior, zero-expense rejection, deletion recalculation, and at most `n - 1` settlement transfers.

## Roles and business rules

- The MVP has no login or authenticated identity. A participant name is visible information, not a credential.
- The group code grants shared operational access. Every operation must validate the group's current code.
- Any participant with the current code can create and delete expenses.
- Deletion requires confirmation with the exact Spanish text: `¿Eliminar este gasto? Los saldos se recalcularán.`
- Deleting an expense removes it and its shares atomically, recalculates balances, and recalculates settlements immediately.
- An expense should preserve the selected creator, payer, amount, participant shares, date, and description for clear audit context.
- Only the initial leader can regenerate the code or delegate leadership. Other participants cannot change group administration.
- Delegation requires acceptance by the selected participant. An unaccepted delegation can be cancelled by the leader.
- Code regeneration invalidates the previous code and must expose the new code only after leader permission is verified.
- If leadership is lost without delegation, expenses remain operable with the current code, but administration remains unavailable until a recovery feature is added.
- Never interpret `created_by` or a selected name as proof of identity.
- No expense editing or login is implemented in the MVP.
- All writes must pass a central operation that validates the group code and data before modifying records.

## Supabase data model

```mermaid
erDiagram
    groups {
        uuid id PK
        text code UK "código corto en la URL"
        text name
        timestamptz created_at
    }

    participants {
        uuid id PK
        uuid group_id FK
        text name
        timestamptz created_at
    }

    expenses {
        uuid id PK
        uuid group_id FK
        uuid paid_by FK "participants.id"
        text description
        int amount_cents "CHECK amount_cents > 0"
        date expense_date
        timestamptz created_at
    }

    expense_shares {
        uuid expense_id PK, FK
        uuid participant_id PK, FK
        int share_cents "CHECK share_cents >= 0"
    }

    settlements {
        uuid id PK
        uuid group_id FK
        uuid from_participant_id FK "quien paga"
        uuid to_participant_id FK "quien recibe"
        int amount_cents "CHECK amount_cents > 0"
        timestamptz created_at
    }

    groups ||--o{ participants : "has"
    groups ||--o{ expenses : "has"
    groups ||--o{ settlements : "has"
    participants ||--o{ expenses : "pays"
    expenses ||--|{ expense_shares : "divides on"
    participants ||--o{ expense_shares : "consume"
    participants ||--o{ settlements : "sent"
    participants ||--o{ settlements : "receives"
```

## Screen routes and behavior

- `/`: Inicio.
- `/g/:codigo`: group screen with Gastos, Saldos, and Liquidar tabs.
- `/g/:codigo` for a nonexistent code: group-not-found screen.
- Adding an expense is a dialog/overlay and does not change the route.
- The interface is in Spanish and uses soles (`S/`).
- Participants are fixed after group creation and cannot be edited in the MVP.

### Inicio

- Show the application name, a create-group form, an enter-group form, and recent groups visited in the browser.
- Create-group fields: group name and at least two participant names.
- Create success: navigate to `/g/:codigo`.
- Enter success: navigate to `/g/:codigo` when the code exists.
- Validation text:
  - `Ponle un nombre al grupo.`
  - `Agrega al menos dos participantes.`
  - `Escribe el código del grupo.`
  - `No existe un grupo con ese código.`
- Loading: `Creando…` disables repeated submission.
- Create error: `No pudimos crear el grupo. Inténtalo de nuevo.`
- Hide the recent-groups list when it is empty.

### Group header

- Always show the group name, copyable group code, and Gastos, Saldos, and Liquidar tabs.
- The code is the only MVP mechanism for entering the group.
- Administrative actions are visible only to the leader.

### Gastos

- Show the newest expenses first.
- Each expense shows description, payer, total amount, split count, and delete action.
- Empty: `Aún no hay gastos. Agrega el primero.`
- Loading: show three skeleton rows.
- Load error: `No se pudieron cargar los gastos.` with `Reintentar`.
- Delete error: `No se pudo eliminar el gasto. Inténtalo de nuevo.` and keep the expense visible.
- Opening the add-expense dialog does not navigate.
- A successful deletion updates the list, balances, and settlement immediately.

### Saldos

- Show one row per participant with name, total paid, consumed total, and explicit final balance.
- Negative: `Debe S/ 20.00`.
- Positive: `Le deben S/ 20.00`.
- Zero: `Está al día`.
- The footer total must always show `S/ 0.00`.
- Loading: show skeleton rows.
- Error: `No se pudieron calcular los saldos.` with `Reintentar`.
- Never communicate balance or status through color or icons alone.

### Liquidar

- Show transfers in natural language, for example: `Ana paga a Luis S/ 20.00`.
- Footer: `Se muestran como máximo n−1 transferencias, donde n es el número de participantes.`
- Empty: `Todo saldado. Nadie debe nada.`
- Loading: show two skeleton rows.
- Error: `No se pudo calcular la liquidación.` with `Reintentar`.

### Add expense dialog

- Fields: description, amount in soles, payer, and split participants.
- Default all participants as selected for the split.
- Payer selection may be inside or outside the split.
- Show a live split preview once the amount is valid, including the remainder recipient.
- Example: `S/ 33.34 cada uno. El centavo sobrante va a Ana.`
- Inline validation text:
  - `Describe el gasto.`
  - `El monto debe ser mayor que cero.`
  - `Selecciona al menos una persona.`
- Loading: `Guardando…` disables the save button.
- Server error: `No se pudo guardar el gasto. Tus datos siguen aquí, inténtalo de nuevo.`
- Success closes the dialog and adds the expense to the list.

### Group not found

- Show `No encontramos este grupo. Revisa el enlace o el código.`
- Provide a link back to Inicio.

## Shared UI state and copy rules

- Implement empty, loading, error, and success states only where applicable.
- Use the exact user-facing Spanish strings defined above; do not add competing explanatory copy.
- States must not communicate information only through color or icons.
- Keep server form data in place after recoverable errors.

## Implementation and test expectations

- Backend work: PostgreSQL schema, Edge Functions, and Deno tests.
- Frontend work: React forms, routing, `supabase-js` integration, and Vitest component tests.
- Harness/QA work: maintain agent instructions, money-rules checks, README usage and AI declarations, commit coordination, and manual validation.
- Validate shared and administrative permissions, current-code invalidation, delegation behavior, transaction-safe deletion, zero balance sum, cent rounding, single-person groups, and zero-expense rejection.
- Cancellation of deletion must leave all data unchanged.
