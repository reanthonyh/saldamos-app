---
id: supabase-edge-functions-connection
name: Supabase Edge Functions connection
description: Trigger: connecting a React screen to Supabase Edge Functions via the Clean Architecture domain layer (client → controller → UI). Covers env vars, client instantiation, controller methods, error handling, and navigation.
---

# Supabase Edge Functions connection

**Trigger:** You need to wire a React screen (or any UI layer) to call Supabase Edge Functions through the existing domain layer (`src/domain/`).

**Goal:** Replace local-only state (e.g. `localStorage`) with real Edge Function calls, keeping the domain layer as the single point of backend communication.

## Steps

### 1. Confirm environment variables

Ensure `.env` at the project root contains:

```
VITE_SUPABASE_EDGE_FUNCTIONS_BASE_URL=https://<project-ref>.supabase.co/functions/v1
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
```

These are read by `src/domain/config/supabase.ts` (`supabaseConfig`). Never commit real values.

### 2. Instantiate client + controller

In the screen file, create module-level instances:

```ts
import { GroupController } from '../../domain/controllers/group-controller'
import { SupabaseEdgeFunctionClient } from '../../domain/controllers/supabase-client'
import { supabaseConfig } from '../../domain/config/supabase'

const groupClient = new SupabaseEdgeFunctionClient(supabaseConfig)
const groupController = new GroupController(groupClient)
```

One client can be shared across controllers in the same screen if needed.

### 3. Replace local logic with controller calls

Swap any localStorage / mock logic for async controller methods:

| Action | Controller method | Edge Function path |
|--------|-------------------|--------------------|
| Create group | `createGroup({ name, participants })` | `POST /functions/v1/groups` |
| List recent | `listRecentGroups()` | `GET /functions/v1/groups/recent` |
| Group detail | `getGroup(code)` | `GET /functions/v1/groups/{code}` |
| Join group | `joinGroup(code)` | `POST /functions/v1/groups/{code}/join` |
| List expenses | `listExpenses(groupCode)` | `GET /functions/v1/expenses?groupCode=` |
| Add expense | `addExpense(input, groupCode)` | `POST /functions/v1/expenses` |
| Delete expense | `deleteExpense(expenseId, groupCode)` | `DELETE /functions/v1/expenses/{id}` |
| Calculate balances | `calculateBalances(groupCode)` | `GET /functions/v1/balances?groupCode=` |
| Calculate settlements | `calculateSettlements(groupCode)` | `GET /functions/v1/settlements?groupCode=` |

Every one of those calls sends `x-group-code: <groupCode>` (the controllers add it
through `groupCodeHeaders()` in `supabase-client.ts`), and `amountCents` /
`share_cents` are always integer cents. `getGroup` is the only source of
participant ids, which `addExpense` needs for `payerId` and
`splitParticipantIds`.

Example (create):

```ts
const handleCreateGroup = useCallback(
  async (input: { name: string; participants: string[] }) => {
    setCreateError(undefined)
    if (creating) return
    setCreating(true)
    try {
      const group = await groupController.createGroup({
        name: input.name.trim(),
        participants: input.participants,
      })
      setRecentGroups(addRecent(group.code, group.name))
      navigate(`/g/${group.code}`)
    } catch {
      setCreateError('No pudimos crear el grupo. Inténtalo de nuevo.')
    } finally {
      setCreating(false)
    }
  },
  [creating, navigate],
)
```

### 4. Error and loading state

- Set a `creating`/`joining` boolean before the call and clear it in `finally` — the component already disables submit buttons while these are true.
- On rejection, set an error string (`setCreateError` / `setJoinError`) — the component renders it in `<p role="alert">`.
- Do not swallow errors silently; always surface a user-facing message.

### 5. Navigation

On success, navigate to the group route using the `navigate` prop:

```ts
navigate(`/g/${group.code}`)
```

### 6. Verify

- `bunx tsc -b` — typecheck passes (including the screen).
- `bun run test` — vitest unit tests pass (client + controller tests mock `fetch`, no real credentials needed).
- `bun run build` — production build succeeds.

## Edge Function contract expected by controllers

Each controller calls a fixed path. Your Supabase Edge Functions must:

- Accept `Authorization: Bearer <anon-key>` and `apikey: <anon-key>` headers (added automatically by `SupabaseEdgeFunctionClient`).
- Return JSON bodies matching the controller's expected shape (e.g. `{ group }`, `{ expense }`, arrays).
- Return appropriate status codes (200/201 for success, 204 for deletes, 4xx/5xx for errors → `SupabaseError`).
- Enable CORS for your app's origin.

## Debug logging (manual testing)

Logs are added at all three layers so you can trace failures in DevTools → Console:

- `[Supabase] <METHOD> <path> -> <status>` — every request/response (client layer)
- `[Supabase] <METHOD> <path> ERROR <status>: <body>` — failed responses (client layer)
- `[GroupController] <method> <params>` / `OK <result>` — controller entry/exit
- `[Inicio] handleCreateGroup|handleJoinGroup start|success|error` — UI layer

The anon key is never logged.

## Do NOT

- Do not call `fetch` directly in screens; always go through a controller.
- Do not duplicate the `supabaseConfig` or client instantiation logic in each screen; import from `src/domain/config/supabase` and `src/domain/controllers/supabase-client`.
- Do not commit real `.env` values; use `.env.example` for placeholders.
