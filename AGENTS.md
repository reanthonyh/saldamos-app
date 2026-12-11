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
   - `POST /functions/v1/groups/{code}/join` → `{ group }`
   - `GET /functions/v1/expenses?groupCode=` → `ExpenseItemData[]`
   - `POST /functions/v1/expenses` → `{ expense }`
   - `DELETE /functions/v1/expenses/{id}` → 204
   - `GET /functions/v1/balances?groupCode=` → `ParticipantBalance[]`
   - `GET /functions/v1/settlements?groupCode=` → `SettlementTransfer[]`

## Component conventions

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

# Reglas de negocio

## 1. Problema

Quien puede crear, eliminar o administrar los gastos y que pasa si una persona
se enferma, abandona el viaje, pierde el celular o se lo roban.

Los participantes se nombran dentro del grupo y el creador aparece como lider.
Sin embargo, el MVP no tiene inicio de sesion: el nombre de una persona no
demuestra su identidad. Tener el codigo permite entrar y realizar operaciones
normales, mientras que el liderazgo define solo permisos administrativos.

## 2. Limite del MVP

Sin login, el sistema no puede autenticar a ninguna persona ni garantizar por
completo quien realizo una accion. El codigo del grupo permite entrar y tiene
permisos compartidos para operar gastos.

El nombre seleccionado como creador o pagador es una referencia al
participante, no una credencial. Por eso:

- Cualquier participante puede registrar gastos.
- Cualquier participante puede eliminarlos.
- Solo el lider puede regenerar el codigo o delegar su liderazgo.
- El lider no puede impedir que los demas participen en gastos.

## 3. Gestion de gastos

### Operaciones compartidas

Cualquier persona con el codigo puede:

- Crear gastos.
- Seleccionar el pagador y las personas incluidas en el reparto.
- Eliminar cualquier gasto existente.

Antes de eliminar, se muestra:
"¿Eliminar este gasto? Los saldos se recalcularan."

La libertad compartida se controla por confirmacion y registro visible, no
por privilegios individuales:

- Toda eliminacion requiere confirmacion.
- El gasto muestra descripcion, pagador, monto, participantes y fecha.
- Cada integrante puede modificar sus propios gastos.
- El registro tambien puede mostrar quien selecciono su eliminacion.
- Eliminar recalcula saldos y liquidacion inmediatamente.
- Una eliminacion no puede dejar gastos, repartos o saldos inconsistentes.

Estas reglas permiten que el grupo siga funcionando sin depender de que el
lider este disponible.

### Operaciones administrativas

Solo el lider puede:

- Regenerar el codigo del grupo.
- Delegar el liderazgo a otro participante.
- Cancelar una delegacion que aun no haya sido aceptada.

Los demas participantes no pueden cambiar el codigo ni la administracion del
grupo.

## 4. Casos limite

- El lider se enferma o se va del viaje.
- El lider pierde el celular o alguien usa su telefono.
- Alguien registra un gasto que no le corresponde.
- Un gasto se registra con el pagador equivocado.
- Alguien elimina un gasto ya usado en un calculo.
- Se filtra el codigo del grupo.

### Soluciones

- **Lider ausente:** el grupo continua operando. Cualquier participante puede
  crear y eliminar gastos.
- **Celular perdido o robado:** solo el lider puede regenerar el codigo. Antes
  de abandonar el dispositivo, debe tener disponibles las personas
  participantes y el metodo acordado para recuperar su control.
- **Codigo robado o compartido fuera del grupo:** el lider lo puede regenerar.
  Los dispositivos con el codigo anterior pierden acceso a nuevas operaciones
  o deben volver a entrar con el codigo nuevo.
- **Uso del telefono del lider por otra persona:** por falta de autenticacion
  no puede saberse quien usa el dispositivo. Para reducir este riesgo, el lider
  debe proteger el telefono y la sesion. El acceso compartido no permite a
  quien usa el dispositivo regenerar el codigo a menos que exista una credencial
  administrativa.
- **Delegacion:** si el lider no podra continuar, puede delegar el liderazgo
  antes de perder el acceso. Mientras no exista login, la delegacion debe
  confirmarse dentro del grupo y por el participante seleccionado.
- **Perdida permanente sin delegacion:** el grupo conserva todos los gastos,
  saldos y participantes, pero no tendra administracion hasta asignar un nuevo
  lider. Una asignacion manual por otros participantes puede quedar fuera del
  MVP; operar gastos seguira disponible con el codigo vigente.
- **Gasto registrado por la persona equivocada:** la vista previa confirma
  pagador y participantes antes de guardar. Despues de guardado, el gasto puede
  eliminarse y registrarse nuevamente.
- **Pagador incorrecto:** corregirlo antes de guardar permite recalcular. Si ya
  fue guardado, eliminarlo con confirmacion y registrar uno nuevo.
- **Eliminacion usada en un calculo:** la operacion elimina el gasto y sus
  repartos, recalcula los saldos y recalcula la liquidacion.
- **Acciones simultaneas:** todas las escrituras pasan por una operacion
  central que valida el codigo del grupo y el gasto antes de modificar datos.
- **Gasto no reconocido:** se conserva creador seleccionado, pagador, monto,
  participantes, fecha y descripcion para identificar el origen del registro.

Para que la regeneracion no produzca inconsistencias:

- Existe una sola persona que conserva el derecho administrativo: el lider.
- La regeneracion invalida el codigo anterior.
- La interfaz impide mostrar el codigo nuevo a participantes sin permiso.
- Al entrar, cada operacion vuelve a validar el codigo actual del grupo.
- El codigo no debe utilizarse como autenticacion para decidir quien es una
  persona.

## 5. Decision

Se adopta un modelo mixto para el MVP:

- Permisos compartidos: todos pueden crear y eliminar gastos.
- Confirmacion obligatoria para eliminar.
- Permisos administrativos: solo el lider puede regenerar el codigo o delegar
  el liderazgo.
- El nombre seleccionado como creador se registra como informacion visible,
  no como identidad autenticada.
- Si se pierde el liderazgo, el liderazgo puede delegarse si ocurrio antes de
  perder el acceso; si no ocurrio, el grupo sigue operando con gastos compartidos
  pero queda sin administracion hasta definir recuperacion en una version
  posterior.
- No se implementa edicion completa de gastos ni inicio de sesion en el MVP.

Esta separacion evita que todos puedan cambiar el acceso del grupo mientras
permite que el trabajo diario continue aunque el lider no este disponible.

Una version posterior puede agregar inicio de sesion, recuperacion por correo,
usuarios vinculados a participantes y sustitucion segura del lider.

## 6. Impacto

- Pantallas afectadas (`screens.md`).
- Campos de la Edge Function `add-expense`, por ejemplo `created_by`.
- Operacion administrativa para regenerar codigo.
- Operacion administrativa para delegar liderazgo.
- Pruebas de permisos compartidos y administrativos.

### Pantallas

- Inicio: cualquier persona puede entrar con el codigo actual.
- Encabezado del grupo: solo el lider ve las acciones administrativas.
- Agregar gasto: muestra pagador, participantes y vista previa.
- Gastos: muestra quien selecciono cada registro y pide confirmacion antes de
  eliminar.
- Saldos y Liquidar: recalculan automaticamente despues de guardar o eliminar.
- Confirmacion de eliminacion: mantiene el texto
  "¿Eliminar este gasto? Los saldos se recalcularan."

### API

- `add-expense` recibe creador seleccionado, pagador, monto, descripcion y
  participantes.
- La operacion de eliminar requiere pertenecer al grupo y elimina el gasto con
  sus repartos dentro de una transaccion.
- La operacion de regenerar codigo requiere comprobar que quien la solicita es
  el lider administrativo actual.
- La operacion de delegar liderazgo requiere la aceptacion del nuevo lider.
- Las funciones no deben asumir que `created_by` demuestra identidad.
- Las respuestas conservan los datos del formulario ante errores del servidor.

### Pruebas

- Cualquier participante puede crear y eliminar gastos mientras tenga el
  codigo actual.
- Eliminar un gasto recalcula sus repartos y deja la suma de saldos en cero.
- Solo el lider puede solicitar la regeneracion del codigo.
- Regenerar el codigo invalida el codigo anterior.
- Solo el lider puede delegar el liderazgo.
- Si el lider delega correctamente, el nuevo lider puede administrar el codigo
  y el lider anterior pierde esa capacidad.
- No se puede guardar un gasto de cero o sin participantes.
- Cancelar una eliminacion no modifica datos.

# Pantallas de Saldamos

Este documento define el contenido de cada pantalla del MVP: que informacion muestra,
que acciones ofrece y que mensajes aparecen. No define diseño visual ni disposicion de elementos.

## Supuestos

- Moneda: soles (S/).
- Los participantes se definen al crear el grupo y no se editan despues.
- La interfaz es solo en español.

## Rutas

| Ruta | Pantalla |
|---|---|
| `/` | Inicio |
| `/g/:codigo` | Grupo, con las pestañas Gastos, Saldos y Liquidar |
| `/g/:codigo` con codigo inexistente | Grupo no encontrado |

"Agregar gasto" no es una ruta: es una superposicion sobre la pantalla de grupo.

## 1. Inicio (`/`)

**Contenido**
- Nombre de la aplicacion.
- Formulario "Crear grupo": nombre del grupo, lista de participantes con un campo para agregar cada uno, y boton "Crear grupo".
- Formulario "Entrar a un grupo": campo para el codigo y boton "Entrar".
- Lista de grupos recientes con nombre y codigo, solo si el usuario ya visito alguno. Se guarda en el navegador.

**Acciones**
- Crear grupo: crea el grupo y lleva a `/g/:codigo`.
- Entrar a un grupo: lleva a `/g/:codigo` si el codigo existe.
- Abrir un grupo reciente: lleva a su pantalla.

**Validaciones**
- Nombre vacio: "Ponle un nombre al grupo."
- Menos de dos participantes: "Agrega al menos dos participantes."
- Codigo vacio: "Escribe el codigo del grupo."
- Codigo inexistente: "No existe un grupo con ese codigo."

**Estados**
- Vacio: no se muestra la lista de grupos recientes.
- Cargando: el boton "Crear grupo" muestra "Creando..." y no se puede pulsar otra vez.
- Error al crear: "No pudimos crear el grupo. Intentalo de nuevo."
- Exito: redirige a la pantalla del grupo.

## 2. Grupo (`/g/:codigo`)

Las tres pestañas comparten un encabezado.

**Encabezado (en todas las pestañas)**
- Nombre del grupo.
- Codigo del grupo, con una accion para copiarlo. Como no hay inicio de sesion, el codigo es la unica forma de entrar al grupo.
- Pestañas: Gastos, Saldos y Liquidar.

### 2.1 Pestaña Gastos

**Contenido**
- Lista de gastos, del mas reciente al mas antiguo. Cada gasto muestra:
  - Descripcion.
  - Quien pago.
  - Monto total.
  - Cantidad de personas entre las que se dividio.
  - Accion para eliminar.
- Boton "Agregar gasto", que abre la superposicion de nuevo gasto.

**Acciones**
- Agregar gasto: abre la superposicion.
- Eliminar gasto: pide confirmacion antes de borrarlo. Al confirmar, el gasto sale de la lista y los saldos se recalculan.

**Mensajes**
- Gasto de ejemplo en la fila: "Pago Ana - dividido entre 4".
- Confirmacion de eliminacion: "¿Eliminar este gasto? Los saldos se recalcularan."

**Estados**
- Vacio: "Aun no hay gastos. Agrega el primero."
- Cargando: se muestran tres filas de marcador de carga.
- Error al cargar: "No se pudieron cargar los gastos." con la accion "Reintentar".
- Error al eliminar: "No se pudo eliminar el gasto. Intentalo de nuevo." El gasto sigue en la lista.
- Exito: la lista se actualiza sin mensaje adicional.

### 2.2 Pestaña Saldos

**Contenido**
- Una fila por participante, con:
  - Nombre.
  - Total pagado.
  - Total que le corresponde pagar.
  - Saldo final, con texto explicito.
- Total al pie, que siempre debe mostrar S/ 0.00.

**Textos de saldo**
- Saldo negativo: "Debe S/ 20.00".
- Saldo positivo: "Le deben S/ 20.00".
- Saldo cero: "Esta al dia".

El saldo siempre se expresa con texto, no solo con un color o un signo.

**Estados**
- Cargando: filas de marcador de carga.
- Error: "No se pudieron calcular los saldos." con la accion "Reintentar".
- Vacio y exito: no aplican, porque un grupo siempre tiene al menos dos participantes.

### 2.3 Pestaña Liquidar

**Contenido**
- Lista de transferencias en lenguaje natural, por ejemplo: "Ana paga a Luis S/ 20.00".
- Nota al pie: "Se muestran como maximo n-1 transferencias, donde n es el numero de participantes."

**Estados**
- Vacio (todos los saldos en cero): "Todo saldado. Nadie debe nada."
- Cargando: dos filas de marcador de carga.
- Error: "No se pudo calcular la liquidacion." con la accion "Reintentar".

## 3. Agregar gasto (superposicion)

Se abre desde la pestaña Gastos y no cambia la ruta.

**Contenido**
- Titulo: "Agregar gasto".
- Campo Descripcion.
- Campo Monto (S/).
- Selector "¿Quien pago?", con los participantes del grupo.
- Lista de casillas "¿Entre quienes dividimos?", con todos los participantes marcados por defecto.
- Vista previa del reparto, que aparece cuando el monto es valido. Indica cuanto le toca a cada persona y quien recibe el centavo sobrante. Por ejemplo: "S/ 33.34 cada uno. El centavo sobrante va a Ana."
- Acciones: "Cancelar" y "Guardar gasto".

**Validaciones (en linea, mientras se escribe)**
- Descripcion vacia: "Describe el gasto."
- Monto en cero o vacio: "El monto debe ser mayor que cero."
- Ninguna persona seleccionada: "Selecciona al menos una persona."

El pagador puede estar o no entre las personas seleccionadas.

**Estados**
- Vacio: campos en blanco y sin vista previa.
- Cargando: el boton "Guardar gasto" muestra "Guardando..." y se deshabilita.
- Error del servidor: "No se pudo guardar el gasto. Tus datos siguen aqui, intentalo de nuevo."
- Exito: la superposicion se cierra y el gasto aparece en la lista.

## 4. Grupo no encontrado

**Contenido**
- Mensaje: "No encontramos este grupo. Revisa el enlace o el codigo."
- Enlace para volver a Inicio.

## Reglas comunes

- Cada pantalla implementa sus estados de vacio, cargando, error y exito, cuando apliquen.
- Los textos de esta especificacion son los que se muestran en la interfaz. No se agregan textos adicionales.
- Ningun estado se comunica solo con color o con un icono.

# Project Overview (MVP in 3 Weeks)

## Time Budget

Assuming 2.5h/day (Mon-Fri) and 4h on Saturdays:
- Per week: 16.5 h/person
- Per project: ~50 h/person
- Team total: ~150 h

Scope must fit within ~100h, leaving buffer for Supabase/Edge Function learning and troubleshooting.

## MVP Scope (5 Features)

**IN:**
1. Create group & add participants (via short URL, no login).
2. Record expense (description, amount, payer, split equally).
3. Expense list with deletion.
4. Individual balances (Paid - Owed).
5. Settlement list (transfer plan).

**OUT (Future):** Custom amounts, expense editing, multi-currency, user accounts, export, filters, notifications, advanced responsive design, E2E tests.

## Business Rules & Constraints

- Amounts are stored as integer cents, never floating-point decimals.
- Expense amount > 0, at least one participant. Payer inclusion is optional.
- **Split:** amount / n participants. Remainder goes deterministically to the first participant by insertion order.
- **Balance:** Paid - Consumed. Sum of all balances must always be 0.
- **Settlement:** Greedy algorithm (largest debtor pays largest creditor, repeat). Guarantees <= n-1 transfers.

## Architecture

**Frontend (React + Vite + TypeScript):** Two views: 1) Group entry/creation, 2) Group view (participants, expenses, balances, settlement).

**Supabase:**
- **PostgreSQL:** 4 tables: `groups`, `participants`, `expenses`, `expense_shares`.
- **Edge Functions:**
  - `add-expense`: Validates data and calculates shares in cents.
  - `settle-group`: Calculates balances and transfers.
- **Data Access:** Reads directly from React (`supabase-js`). Writes must go through Edge Functions to centralize financial logic.
- **Security:** Simple RLS. Public access via code, no login.

## Team Distribution

- **Person A (Backend):** SQL schema, Edge Functions, Deno tests.
- **Person B (Frontend):** React, routing, forms, `supabase-js` integration (Vitest for key components).
- **Person C (Harness/QA):** `AGENTS.md`, odd/tasks, money rules skill, README (AI declaration), commit coordination.

## Timeline (3 Weeks)

| Week | Focus | Deliverables |
| :--- | :--- | :--- |
| 1 | Fundamentals | Repo, AGENTS.md, specs v1, SQL schema, React scaffold, add-expense with tests |
| 2 | Core Logic | Group creation, expense recording/listing, balances, settle-group with tests |
| 3 | Finalization | UI Settlement, deploy, manual testing, bug fixes, README, demo |

**Feature Freeze:** End of Week 2. Week 3 is purely for polishing, correcting, and documenting.

## Tasks & Estimation

| # | Task | Est. Hours |
| :--- | :--- | :--- |
| T1 | Setup | 8 |
| T2 | Specs (odd/tasks) & SQL schema | 6 |
| T3 | Edge Function add-expense + tests | 12 |
| T4 | Group/Participant creation (Data + UI) | 12 |
| T5 | Record/List expenses (UI) | 14 |
| T6 | Edge Function settle-group + tests | 12 |
| T7 | Balance/Transfer UI | 8 |
| T8 | Money Rules Skill & test hook | 4 |
| T9 | Integration, deploy, manual testing | 10 |
| T10 | README, AI declaration, log, demo | 8 |
| **Total** | | **94 h** |

**Buffer:** ~30h (25%) is necessary due to Supabase/Edge Function learning curve.

## Risks & Decisions

- **Supabase/Edge Function Learning Curve:** Mitigate by tackling T1 & T3 in the first two days.
- **Edge Function Deploy Issues:** If stuck, migrate calculation to TypeScript frontend, reusing existing tests. This decision must be made before mid-Week 2.
- **Scope Creep:** Strictly adhere to the out-of-MVP list; new ideas go to backlog.

## Success Criteria

- 4 users record 5 expenses with partial splits and see correct balances.
- Tests pass covering: sum of balances = 0, cent rounding, single-person group, 0 expense rejection.
- Settlement leaves all balances at zero with <= n-1 transfers.
- Commit history follows task sequence.
- README declares AI usage and execution steps.

**Next Action:** Implement T3 (`add-expense`) focusing on the cent math and validation rules.

# Edge Functions Communication Playbook

How the frontend talks to Supabase Edge Functions, the contract both sides follow,
and the CORS incident that caused group creation to fail with "Failed to fetch"
on a `201 Created`, so future features replay the same pattern instead of re-debugging it.

## Request Flow (3 layers)

```
HomeScreen (UI)
   -> Inicio.tsx (screen wiring: state + error handling)
      -> GroupController (domain/controllers/*-controller.ts)
         -> SupabaseEdgeFunctionClient (fetch wrapper, auth headers)
            -> Edge Function (Deno) -> Supabase REST (PostgREST)
```

- The client injects `Authorization: Bearer <anonKey>` and `apikey` on every request
  (`src/domain/config/supabase.ts` + `src/domain/controllers/supabase-client.ts`).
- These custom headers mean every request triggers a CORS preflight (`OPTIONS`),
  even simple GETs.
- Debug logging lives at all three layers: `[Supabase]`, `[GroupController]`, `[Inicio]`.

## Response Contract

| Route | Status | Body |
|---|---|---|
| `POST /groups` | 201 | `{ group: { code, name, participants } }` |
| `GET /groups/recent` | 200 | `RecentGroup[]` |
| `POST /groups/{code}/join` | 200 | `{ group }` |
| Business error (invalid input, unknown code) | 2xx-4xx | `{ error: string }` |

Rules:
- A 2xx for a mutating call should return the created/updated resource in the body.
- `{ error }` in the body is a business-level message the controller surfaces to the UI.
- Monetary values are integer cents, never floats.

## CORS Rules for Every Edge Function

**Symptom:** DevTools shows `201 Created`, the function logs success, but `fetch`
rejects with `TypeError: Failed to fetch` and the response body looks empty.

**Cause:** The preflight (`OPTIONS`) handler had CORS headers, but the actual
responses did not. The browser blocks any cross-origin response missing
`Access-Control-Allow-Origin`; status code and body become unreadable to JS.

**Fix:** reuse this pattern for every Edge Function:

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
  return new Response(JSON.stringify({ group }), {
    status: 201,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
```

Checklist:
- [ ] `OPTIONS` answered first, with the CORS headers.
- [ ] Every `new Response(...)` spreads `...corsHeaders`: success, 4xx, and 500.
- [ ] `Access-Control-Allow-Headers` lists every custom header the function reads,
      for example `x-group-code`.
- [ ] `Access-Control-Allow-Methods` covers every method routed, including `PATCH`.
- [ ] `*` is acceptable while the API only needs the public anon key; switch to
      explicit origins when adding auth.

## Empty-Body 2xx Handling (client side)

The Edge Function layer must never crash on a successful response without a body.

- `SupabaseEdgeFunctionClient.request()` reads the body as text first and returns
  `undefined` when it is empty (only `204` short-circuits before that).
- Controllers treat `undefined` as success without payload:
  - `createGroup` returns `Group | null`.
  - `joinGroup` rebuilds a minimal `{ code, name: code, participants: [] }`.
  - `listRecentGroups` defaults to `[]`.
- `Inicio.tsx` handles a `null` group by recovering the code from
  `GET /groups/recent` and navigating if found; otherwise the group appears in
  "Grupos recientes". No false error is shown.

## Verification Playbook

After deploying a function:

1. Preflight: `curl -i -X OPTIONS <url>/functions/v1/<fn> -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: POST"`; expect `200` plus `access-control-allow-origin`.
2. Real request: `curl -i <url>/functions/v1/<fn>/... -H "apikey: <anon>" -H "Origin: ..."`; expect the CORS header on the actual response.
3. In the app, check DevTools Console for `[Supabase] <METHOD> <path> -> <status>`.
   If the Network tab shows success but the console says "Failed to fetch",
   recheck CORS on the actual response.

# Data Model

```mermaid
erDiagram
    groups {
        uuid id PK
        text code UK "codigo corto en la URL"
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
