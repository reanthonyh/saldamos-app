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
      RecordSettlementDialog/
  domain/               # Clean Architecture domain layer
    config/
      supabase.ts           # SupabaseConfig + supabaseConfig (reads VITE_* env vars)
      supabase-types.ts     # SupabaseConfig interface
    controllers/
      supabase-client.ts    # SupabaseEdgeFunctionClient (fetch wrapper, GET/POST/PATCH/DELETE, Storage upload)
      group-controller.ts   # GroupController (createGroup, listRecentGroups, joinGroup)
      expense-controller.ts # ExpenseController (listExpenses, addExpense, deleteExpense)
      balance-controller.ts # BalanceController (calculateBalances)
      settlement-controller.ts # SettlementController (calculateSettlements, createSettlement, updateSettlement, uploadReceipt, recordSettlementPayment)
      index.ts              # barrel exports
    models/               # domain models (types only)
    utils/                # shared utilities (formatSoles)
    __tests__/              # vitest unit tests for client + controllers
    index.ts              # barrel exports
  screens/
    Inicio/               # Home screen: connects controllers to UI
    Grupo/                # Group screen (/g/:code): Expenses, Balances, Settle tabs (incl. record-payment dialog wiring)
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
2. **Client** — `SupabaseEdgeFunctionClient` wraps `fetch` with auth headers, typed GET/POST/PATCH/DELETE, throws `SupabaseError` on non-ok responses. It also exposes `uploadObject(bucket, objectPath, file)` for direct Supabase Storage uploads (settlement receipts — see "Settlement receipts" in the playbook below), because the JSON client cannot send file bytes.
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
   - `GET /functions/v1/settlements?groupCode=` → `SettlementTransfer[]` (includes `fromParticipantId`, `toParticipantId`, `settlementId`, `status`, `imageUrl`)
   - `POST /functions/v1/settlements` → `{ settlement }` (201)
   - `PATCH /functions/v1/settlements/{id}` → `{ settlement }` (200)
   - `POST /storage/v1/object/settlement-receipts/{path}` → public receipt URL (direct browser → Storage, not an Edge Function; see playbook)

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
- `[SettlementController] createSettlement|updateSettlement|uploadReceipt ...` — settlement writes and receipt uploads (object path and public URL logged, never the file content or the anon key)
- `[Supabase] POST storage/<bucket>/<path> -> <status>` — Storage receipt upload (client layer)
- `[Inicio] handleCreateGroup|handleJoinGroup start|success|error` — UI layer
- `[Grupo] handleRecordSettlementPayment error` — record-payment failures (UI layer)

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
5. Show a settlement transfer plan and record payments against it, optionally attaching a receipt image.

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
- **Current implementation contract:** frontend reads and writes go through the `SupabaseEdgeFunctionClient` and domain controllers. Do not add direct `supabase-js` data access. A source planning document proposed direct reads, but that proposal is superseded by this current Edge Function-only contract. **One documented exception:** settlement receipt images are uploaded by the browser directly to the `settlement-receipts` Storage bucket (Storage REST API via `SupabaseEdgeFunctionClient.uploadObject`, anon key) because the settlements Edge Function accepts only a pre-uploaded public `imageUrl` — it cannot receive file bytes. The resulting URL is then persisted through the Edge Function like any other write.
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

# Screen requirements

## Routes and shared assumptions

| Route | Screen |
|---|---|
| `/` | Home |
| `/g/:code` | Group with Expenses, Balances, and Settle tabs |
| `/g/:code` when the code does not exist | Group not found |

Adding an expense is a dialog overlay on the group screen, not a separate route.

## Home (`/`)

### Content

- Application name.
- "Crear grupo" form with a group name, participant fields, an action to add another participant, and a "Crear grupo" button.
- "Entrar a un grupo" form with a group-code field and an "Entrar" button.
- Recent groups, each showing its name and code, only when the browser has stored a previously visited group.

### Actions and validation

- Create a group and navigate to `/g/:code` on success.
- Join a group by code and navigate to `/g/:code` when it exists.
- Open a recent group and navigate to its group screen.
- Empty name: `Ponle un nombre al grupo.`
- Fewer than two participants: `Agrega al menos dos participantes.`
- Empty code: `Escribe el código del grupo.`
- Unknown code: `No existe un grupo con ese código.`

### States and messages

- No recent groups: do not show the recent-groups list.
- Creating: the create button reads `Creando…` and cannot be submitted again.
- Create failure: `No pudimos crear el grupo. Inténtalo de nuevo.`
- Success: navigate to the group screen.

## Group (`/g/:code`)

All three tabs share a header showing the group name, group code, a copy-code action, and tabs for `Gastos`, `Saldos`, and `Liquidar`. Without login, the group code is the mechanism for joining; it is not proof of an individual's identity.

### Expenses tab

Show expenses from newest to oldest. Each item includes its description, payer, total amount, number of participants in the split, and a delete action. The example payer summary is `Pagó Ana · dividido entre 4`.

- `Agregar gasto` opens the add-expense dialog.
- Deletion always requires confirmation: `¿Eliminar este gasto? Los saldos se recalcularán.`
- On successful deletion, remove the expense and recalculate balances and settlements without an extra success message.
- Loading: show three skeleton rows.
- Empty: `Aún no hay gastos. Agrega el primero.`
- Load error: `No se pudieron cargar los gastos.` and a `Reintentar` action.
- Delete error: `No se pudo eliminar el gasto. Inténtalo de nuevo.` Keep the expense in the list.

### Balances tab

Show one row per participant with their name, total paid, total consumed/owed, and an explicit text balance. Always show a footer total of `S/ 0.00`.

- Negative balance: `Debe S/ 20.00`.
- Positive balance: `Le deben S/ 20.00`.
- Zero balance: `Está al día`.
- Loading: show balance skeleton rows.
- Error: `No se pudieron calcular los saldos.` with a `Reintentar` action.
- Empty state does not apply because a group has at least two participants.
- Do not communicate balance meaning using only color or a sign.

### Settle tab

Show transfers in natural language, for example `Ana paga a Luis S/ 20.00`. Include the note: `Se muestran como máximo n−1 transferencias, donde n es el número de participantes.`

Each row also shows:

- Explicit status text — `Debe` or `Pagado` (never color alone).
- When a receipt exists, a `Ver comprobante` link (thumbnail) to its public `imageUrl`, opening in a new tab.
- A `Registrar pago` action (`Actualizar pago` when already `PAID`), which opens the record-payment dialog for that transfer.

- No transfers: `Todo saldado. Nadie debe nada.`
- Loading: show two skeleton rows.
- Error: `No se pudo calcular la liquidación.` with a `Reintentar` action.

### Record settlement payment (dialog)

The dialog opens from a transfer row in the Settle tab without changing the route. The debtor, creditor, and amount are fixed by the selected transfer and shown as a summary — they are **not editable** (see the overlay-matching note in the playbook). It contains:

- Title `Registrar pago`.
- Summary line, e.g. `Beto paga a Ana: S/ 5.00`, plus `Estado actual: Debe`.
- `Comprobante (opcional)` file input (`accept="image/*"`), with a thumbnail preview and `Quitar imagen` action once a file is picked.
- `Cancelar` and `Guardar pago` actions.

Inline validation:

- Non-image file: `El archivo debe ser una imagen.`
- Image over 5 MB (client-side cap `MAX_RECEIPT_BYTES` in `RecordSettlementDialog`): `La imagen no debe superar los 5 MB.`

The image is optional: saving without one still records the payment. On save, the participants and integer `amountCents` come from the transfer, the status becomes `PAID`, and the flow uploads the receipt first (when picked) and then creates or updates the persisted settlement (see "Settlement receipts" in the playbook).

- Initial state: no file selected, no preview.
- Saving: the button reads `Guardando…` and is disabled.
- Server error: shown in the dialog; the selected file and preview are preserved so the user can retry without re-picking it.
- Success: close the dialog and reload the settlement list (balances are unaffected by settlements).

## Add expense (dialog)

The dialog opens from the Expenses tab without changing the route. It contains:

- Title `Agregar gasto`.
- `Descripción` and `Monto (S/)` fields.
- `¿Quién pagó?` selector containing the group's participants.
- `¿Entre quiénes dividimos?` checkboxes, with all participants selected by default.
- When the amount is valid, a preview of each share and which participant receives any remainder cent.
- `Cancelar` and `Guardar gasto` actions.

Inline validation:

- Empty description: `Describe el gasto.`
- Empty or zero amount: `El monto debe ser mayor que cero.`
- No selected participants: `Selecciona al menos una persona.`

The payer may be excluded from the split. On save, submit integer cents and the selected participant IDs.

- Initial state: blank fields and no preview.
- Saving: the button reads `Guardando…` and is disabled.
- Server error: `No se pudo guardar el gasto. Tus datos siguen aquí, inténtalo de nuevo.`
- Success: close the dialog and show the new expense in the list.

## Group not found and common UI rules

- Show `No encontramos este grupo. Revisa el enlace o el código.` and a link back to Home.
- Implement empty, loading, error, and success states where applicable.
- Use the exact user-facing messages specified here; do not add extra messages.
- Never communicate a state using color or an icon alone.

# Business rules and permissions

## MVP identity limitation

There is no login. The system cannot authenticate a person or guarantee who performed an action. A participant name selected as creator or payer is visible data, not a credential. Possession of the current group code grants the shared operational access described here.

## Shared operations

Any person with the current group code may create an expense, select a payer and split participants, and delete an existing expense. All expense deletions require a visible confirmation. A group must continue to function if its leader is unavailable.

No complete expense-editing feature is in the MVP. A conflicting draft in the supplied business-rules file said each participant could edit their own expenses; that statement conflicts with both the MVP exclusion of expense editing and the no-login identity limitation, so it is not an active requirement.

## Administrative operations

Only the current group leader may regenerate the group code, delegate leadership, or cancel a delegation that has not been accepted. The initial group creator is the leader. A leadership delegation must be accepted by the selected participant before it takes effect. Other participants cannot change the group code or administration.

## Edge cases and integrity

- Leader absent or phone unavailable: shared expense operations continue. Delegation must happen before the leader loses access; otherwise administration is unavailable until a recovery policy is explicitly defined.
- Leaked code: the leader can regenerate it. Code regeneration invalidates the old code, and every operation validates the current code, not just the registration code.
- Protect the new code from participants without administrative permission.
- Wrong description, payer, or split: show a preview before saving. A saved expense can be deleted with confirmation and entered again; full edit is out of scope.
- Deleting an expense removes its shares and recalculates balances and settlement results atomically.
- All writes pass through a central operation that validates the group code and the target expense to maintain consistency during concurrent actions.
- Retain the selected creator, payer, amount, description, participant set, and date when needed to explain an expense record. Do not present `created_by` as authenticated identity.

## API and test implications

- `add-expense` receives the selected creator when available, payer, amount in cents, description, and split participants.
- Delete must validate group access and remove an expense and its shares within a transaction.
- Code regeneration must verify the current administrative leader.
- Leadership delegation must be initiated by the leader and accepted by the selected new leader.
- Record-payment (`settlements` POST/PATCH): the recorded payment uses the suggested transfer's `fromParticipantId`/`toParticipantId`/`amountCents` unchanged and sets `status: 'PAID'`; the receipt image is optional. Persisted settlements do **not** reduce the computed transfers or balances — GET only overlays a saved row onto a computed transfer when `(from, to, amount)` matches exactly, so recording arbitrary amounts would create rows that never appear in the UI. That is why the dialog fixes the transfer's participants and amount.
- Preserve form values when a server operation fails (including the picked receipt file in the record-payment dialog).
- Test shared versus administrative permissions, cancellation of deletion, zero and no-participant rejection, balance sum zero after deletion, code rotation, and the `n - 1` settlement bound.

## Source-document conflict note

The supplied `bussines-logic.md` contains unresolved merge-conflict markers. Its conflicting draft has been consolidated according to the MVP scope and current no-login implementation above; the markers and contradictory edit requirement are not copied as active rules.

# Data model

The supplied ER diagram defines the following PostgreSQL entities and constraints:

```mermaid
erDiagram
    groups {
        uuid id PK
        text code UK "Short code used in the URL"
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
        uuid from_participant_id FK "Payer"
        uuid to_participant_id FK "Recipient"
        int amount_cents "CHECK amount_cents > 0"
        text status "OWE | PAID, default OWE"
        text image_url "Public settlement-receipts URL, nullable"
        timestamptz created_at
    }

    groups ||--o{ participants : has
    groups ||--o{ expenses : has
    groups ||--o{ settlements : has
    participants ||--o{ expenses : pays
    expenses ||--|{ expense_shares : divides_into
    participants ||--o{ expense_shares : consumes
    participants ||--o{ settlements : sends
    participants ||--o{ settlements : receives
```

**Schema decision (resolved):** `settlements` is a real, persisted table (see `supabase/migrations/20261212013420_remote_schema.sql`), with `status` (`OWE`/`PAID`, default `OWE`) and nullable `image_url` columns. A row is created the first time a recommended transfer is recorded as paid and updated afterwards; receipt images live in the public `settlement-receipts` Storage bucket (`anon` INSERT + SELECT policies) and `image_url` stores the object's public URL. Frontend models: `SettlementTransfer` (computed transfer overlaid with any persisted row) and `SettlementRecord` (the row returned by POST/PATCH).

# Edge Functions Communication Playbook

## Request flow

```text
HomeScreen (UI)
  -> Inicio.tsx (screen state and error handling)
    -> domain controller
      -> SupabaseEdgeFunctionClient (fetch wrapper and auth headers)
        -> Supabase Edge Function (Deno) -> Supabase REST/PostgREST
```

The client uses `src/domain/config/supabase.ts` and `src/domain/controllers/supabase-client.ts`. It sends `Authorization: Bearer <anonKey>` and `apikey: <anonKey>` with every request. These headers cause a CORS preflight even for GET requests. Debug logs are emitted at the Supabase client, controller, and screen layers; never log the anon key.

## Frontend function contract

| Request | Expected response |
|---|---|
| `POST /functions/v1/groups` | `{ group }` (may be empty on 2xx for legacy deployed functions) |
| `GET /functions/v1/groups/recent` | `RecentGroup[]` |
| `POST /functions/v1/groups/{code}/join` | `{ group }` (may be empty on 2xx) |
| `GET /functions/v1/expenses?groupCode=` | `ExpenseItemData[]` |
| `POST /functions/v1/expenses` | `{ expense }` |
| `DELETE /functions/v1/expenses/{id}` | `204` |
| `GET /functions/v1/balances?groupCode=` | `ParticipantBalance[]` |
| `GET /functions/v1/settlements?groupCode=` (or `x-group-code` header) | `SettlementTransfer[]` with `fromParticipantId`, `toParticipantId`, `settlementId` (`null` if never recorded), `status` (`OWE` default, `PAID` once recorded), `imageUrl` (`null` if none) |
| `POST /functions/v1/settlements` (header `x-group-code`) | `201 { settlement }` — body `{ fromParticipantId, toParticipantId, amountCents, status?, imageUrl? }`; `status` defaults to `OWE`, `imageUrl` must be `null` or a `settlement-receipts` public URL |
| `PATCH /functions/v1/settlements/{id}` (header `x-group-code`) | `200 { settlement }` — body `{ status?, imageUrl? }`, at least one field required; same `status`/`imageUrl` validation |
| `POST /storage/v1/object/settlement-receipts/{path}` (direct, not an Edge Function) | public URL `…/storage/v1/object/public/settlement-receipts/{path}` |

For mutating calls, a 2xx response should include the created or updated resource so the frontend can use it, such as `group.code`. A response body `{ error: string }` describes a business-level error and must be surfaced to the UI even if the HTTP status is 2xx. Monetary values are integer cents, never floats.

## CORS requirements for every Edge Function

A previous group-creation incident returned `201 Created` and logged success, but the browser's `fetch` rejected with `TypeError: Failed to fetch`. The preflight response contained CORS headers, but the actual success response did not. The browser blocks a cross-origin response without `Access-Control-Allow-Origin`, making its status and body unreadable to JavaScript. An `Access-Control-Allow-Origin` header on a request to Supabase REST does not solve this; it must be present on responses to the browser.

Use the common CORS headers on preflight and **every** actual response, including success, 4xx, and 500:

```ts
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-group-code",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Spread corsHeaders into every response, including errors.
  return new Response(JSON.stringify({ group }), {
    status: 201,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
```

CORS checklist:

- Handle `OPTIONS` first and include CORS headers.
- Spread `...corsHeaders` into every `new Response(...)`, including error responses.
- Include every custom request header read by the function (for example `x-group-code`).
- Allow all routed methods, including `PATCH` when used.
- `*` is acceptable while the API uses only the public anon key. Configure explicit origins when adding authentication.

## Empty-body 2xx handling

An Edge Function may successfully return 2xx with no body and no `content-length` header. The client must read the body as text before parsing JSON, return `undefined` for an empty body, and short-circuit `204`; do not call `response.json()` on an empty body.

Current controller behavior:

- `createGroup` returns `Group | null`; `null` means a successful response without a payload.
- `joinGroup` can reconstruct `{ code, name: code, participants: [] }` because the code is known from user input.
- `listRecentGroups` defaults an empty response to `[]`.
- `Inicio.tsx` handles an empty create response by checking `GET /groups/recent` and navigating if it finds the new group; do not report a false failure for a successful empty response.

## Settlement receipts (image upload)

**Important:** the deployed `settlements` Edge Function does **not** receive or process file bytes. It parses JSON only and validates `imageUrl` must be `null` or start with `https://<project-ref>.supabase.co/storage/v1/object/public/settlement-receipts/`. The browser therefore uploads the image **directly to Supabase Storage** and passes the resulting public URL to POST/PATCH. Do not send multipart/form-data to the function expecting it to save the file — it will fail JSON parsing/validation.

Current flow (`SettlementController.recordSettlementPayment`, used from `Grupo.tsx` via `RecordSettlementDialog`):

1. If the user picked a file, upload it first: `POST /storage/v1/object/settlement-receipts/{groupCode}/{uuid}-{sanitizedFileName}` with headers `Authorization: Bearer <anonKey>`, `apikey: <anonKey>`, `Content-Type: <file.type>`, `x-upsert: false`. This goes through `SupabaseEdgeFunctionClient.uploadObject`, which derives the project origin from `VITE_SUPABASE_EDGE_FUNCTIONS_BASE_URL` (same host) — no extra env var and no `supabase-js`. It resolves to the public URL `…/storage/v1/object/public/settlement-receipts/{path}`, which is the only URL shape the function accepts.
2. Send `PATCH /settlements/{settlementId}` with `{ status: 'PAID', imageUrl }` when the transfer already has a persisted row (`settlementId !== null`), otherwise `POST /settlements` with `{ fromParticipantId, toParticipantId, amountCents, status: 'PAID', imageUrl }`. Both carry the `x-group-code` header; both return `{ settlement }`. Without a file, step 1 is skipped and the write carries no `imageUrl` change (PATCH) or `imageUrl: null` (POST).
3. Reload settlements with GET. GET computes transfers from expenses/shares and overlays a persisted row only when `(from_participant_id, to_participant_id, amount_cents)` matches the computed transfer exactly — persisted settlements never reduce balances or amounts. Recording an arbitrary amount would save a row that never appears in the list, which is why the dialog fixes the transfer's participants/amount.

Bucket prerequisites (verify in the Supabase Dashboard if uploads fail):

- Bucket `settlement-receipts` exists and is **public** (the `/object/public/` URL must be reachable without auth).
- Storage RLS policies allow `anon` INSERT and SELECT on `bucket_id = 'settlement-receipts'` (see `supabase/migrations/20261212013420_remote_schema.sql`: `settlement_receipts_insert` / `settlement_receipts_select`). Without INSERT the upload returns 403; without SELECT/public access the returned URL 404s in the UI.
- Storage API CORS is handled by Supabase itself; no Edge Function CORS change is needed for the upload. PATCH on the Edge Function is already allowed by `supabase/functions/_shared/cors.ts`.

Failure mode to know: upload-then-write is not atomic. If the POST/PATCH fails after a successful upload, the object stays in the bucket unused (orphan) and no settlement row references it. The dialog keeps the picked file selected so retrying re-uploads under a new UUID path rather than reusing the orphaned URL — acceptable for the MVP, but note it when reasoning about storage growth.

Verification:

```sh
# Upload a receipt directly (expects 200, empty/{Key} body)
curl -i -X POST '<url>/storage/v1/object/settlement-receipts/TESTGRP/probe.png' \
  -H "apikey: <anon>" -H "Authorization: Bearer <anon>" \
  -H "Content-Type: image/png" -H "x-upsert: false" \
  --data-binary @probe.png

# The returned public URL must be reachable and is the imageUrl to send:
curl -i '<url>/storage/v1/object/public/settlement-receipts/TESTGRP/probe.png' \
  -H "apikey: <anon>"
```

Then record a payment in the app (Liquidar tab → `Registrar pago`) and confirm in DevTools Console: `[Supabase] POST storage/settlement-receipts/... -> 200`, `[SettlementController] uploadReceipt OK`, followed by a 201/200 on `/settlements`, and the row showing `Pagado` with the receipt thumbnail.

## Deployment and verification

After deploying a function (Supabase Dashboard -> Edge Functions -> function -> Edit code -> Deploy):

1. Verify preflight:

   ```sh
   curl -i -X OPTIONS <url>/functions/v1/<fn> \
     -H "Origin: http://localhost:5173" \
     -H "Access-Control-Request-Method: POST"
   ```

   Expect a successful response with `access-control-allow-origin`.

2. Verify a real request and confirm the CORS header is on the actual response:

   ```sh
   curl -i <url>/functions/v1/<fn>/... \
     -H "apikey: <anon>" \
     -H "Origin: http://localhost:5173"
   ```

3. In the app, check DevTools Console for `[Supabase] <METHOD> <path> -> <status>`. If Network shows a success status but JavaScript reports `Failed to fetch`, recheck CORS headers on the actual response, not only preflight.
