# Edge Functions Communication Playbook

How the frontend talks to Supabase Edge Functions, the contract both sides follow,
and the **CORS incident** (group creation failing with "Failed to fetch" on a `201 Created`)
so future features replay the same pattern instead of re-debugging it.

## 🔀 Request Flow (3 layers)

```
HomeScreen (UI)
   → Inicio.tsx (screen wiring: state + error handling)
      → GroupController (domain/controllers/*-controller.ts)
         → SupabaseEdgeFunctionClient (fetch wrapper, auth headers)
            → Edge Function (Deno) → Supabase REST (PostgREST)
```

- The client injects `Authorization: Bearer <anonKey>` and `apikey` on every request
  (`src/domain/config/supabase.ts` + `src/domain/controllers/supabase-client.ts`).
- These custom headers mean **every request triggers a CORS preflight** (`OPTIONS`) —
  even simple GETs.
- Debug logging lives at all three layers: `[Supabase]`, `[GroupController]`, `[Inicio]`.

## 📄 Response Contract

| Route | Status | Body |
|---|---|---|
| `POST /groups` | 201 | `{ group: { code, name, participants } }` |
| `GET /groups/recent` | 200 | `RecentGroup[]` |
| `GET /groups/{code}` | 200 | `{ group: { code, name, participants: [{ id, name }] } }` |
| `POST /groups/{code}/join` | 200 | `{ group }` |
| Business error (invalid input, unknown code) | 2xx–4xx | `{ error: string }` |

Rules:
- **A 2xx for a mutating call should return the created/updated resource in the body.**
  The frontend navigates using that payload (e.g. `group.code`).
- `GET /groups/{code}` is the only route that exposes participant **ids**;
  `POST /expenses` needs `payerId` and `splitParticipantIds`, and names alone
  cannot identify a participant.
- `{ error }` in the body is a business-level message the controller surfaces to the UI.
- Monetary values are integer cents, never floats.

## ⚠️ CORS Rules for Every Edge Function (the incident)

**Symptom:** DevTools shows `201 Created`, the function logs success, but `fetch`
rejects with `TypeError: Failed to fetch` and the response body looks empty.

**Cause:** The preflight (`OPTIONS`) handler had CORS headers, but the **actual
responses did not**. The browser blocks any cross-origin response missing
`Access-Control-Allow-Origin` — status code and body become unreadable to JS.
(Note: an `Access-Control-Allow-Origin` header on the *outgoing request* to
Supabase REST does nothing; it only counts on responses sent to the browser.)

**Fix — deployed to `groups` (v6), reuse everywhere:**

```ts
// supabase/functions/_shared/cors.ts — single source of truth, deployed with
// every function (MCP deploy: upload it as "../_shared/cors.ts").
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-group-code",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
};

export function preflightResponse(): Response {
  return new Response("ok", { status: 200, headers: corsHeaders });
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function errorResponse(message: string, status: number): Response {
  return jsonResponse({ error: message }, status);
}
```

Each function then does `import { ... } from "../_shared/cors.ts"`, answers `OPTIONS`
with `preflightResponse()` and returns every other response through
`jsonResponse` / `errorResponse` / `upstreamResponse` / `emptyResponse` (204).
No `new Response(...)` is built by hand anymore, so no response can forget the
CORS headers.

Checklist:
- [ ] `OPTIONS` answered first, with the CORS headers and status `200`.
- [ ] **Every** response goes through `_shared/cors.ts` — success, 204, 4xx and 500.
- [ ] `Access-Control-Allow-Headers` lists every custom header the function reads
      (e.g. `x-group-code`).
- [ ] `Access-Control-Allow-Methods` covers every method routed (incl. `PATCH`).
- [ ] `*` is acceptable while the API only needs the public anon key; switch to
      explicit origins when adding auth.

## 🫙 Empty-Body 2xx Handling (client side)

The Edge Function layer must never crash on a successful response without a body
(e.g. `201 Created` with no payload and no `content-length` header).

- `SupabaseEdgeFunctionClient.request()` reads the body as **text first** and returns
  `undefined` when it is empty (only `204` short-circuits before that). It no longer
  calls `response.json()` on empty input.
- Controllers treat `undefined` as **success without payload**, not an error:
  - `createGroup` → returns `Group | null`.
  - `joinGroup` → rebuilds a minimal `{ code, name: code, participants: [] }`
    (the code is known from user input).
  - `listRecentGroups` → defaults to `[]`.
- `Inicio.tsx` handles a `null` group by recovering the code from
  `GET /groups/recent` and navigating if found; otherwise the group appears in
  "Grupos recientes". No false error is shown.

## ✅ Verification Playbook

After deploying a function (Dashboard → Edge Functions → *function* → Edit code → Deploy):

1. **Preflight:** `curl -i -X OPTIONS <url>/functions/v1/<fn> -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: POST"` → expect `200` + `access-control-allow-origin`.
2. **Real request:** `curl -i <url>/functions/v1/<fn>/... -H "apikey: <anon>" -H "Origin: ..."` → expect the CORS header on the **actual** response, not just the preflight.
3. In the app, check DevTools Console for `[Supabase] <METHOD> <path> -> <status>`.
   If the Network tab shows a success status but the console says "Failed to fetch",
   it is CORS on the real response — recheck rule above.
