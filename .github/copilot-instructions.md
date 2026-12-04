# Saldamos App

## Repository status

The repository currently contains a Vite + React + TypeScript frontend scaffold. The README describes a planned Supabase backend, but no `supabase/`, `odd/`, `AGENTS.md`, or test directories are present yet. Keep implementation changes aligned with the MVP specification below without inventing backend files or features that are outside the README scope.

## Commands

Run all npm commands from `frontend/`:

```powershell
cd frontend
npm install
npm run dev
npm run build
npm run lint
npm run preview
```

- `npm run dev` starts the Vite development server.
- `npm run build` runs `tsc -b` and then creates the production bundle in `frontend/dist/`.
- `npm run lint` runs ESLint over the frontend.
- `npm run preview` serves the production build locally.

There is currently no test script or test runner dependency in `frontend/package.json`. Do not document or assume Vitest commands until tests and a Vitest dependency are actually added. The README's target also mentions Deno tests for Supabase Edge Functions, but those files and tooling are not in the repository yet.

## Architecture

The intended MVP is a single-page React frontend backed by Supabase:

- React reads group and expense data directly with `supabase-js`.
- Expense creation and settlement are intended to use Supabase Edge Functions so money calculations are centralized and testable.
- `add-expense` validates the expense and converts the split to integer centavos.
- `settle-group` calculates balances and produces the greedy debt transfers.
- PostgreSQL stores `groups`, `participants`, `expenses`, and `expense_shares`.
- Group access is code-based through the URL; there is no user login. RLS policies and the short group code must not be assumed to provide authentication.

Current frontend entry points:

- `frontend/src/main.tsx` mounts the React application.
- `frontend/src/App.tsx` currently contains the Vite starter UI.
- `frontend/src/App.css` contains component/page styles, while `frontend/src/index.css` contains global tokens and base layout styles.
- `frontend/public/icons.svg` contains SVG symbols used by the starter UI.
- `frontend/vite.config.ts` enables React with the React compiler and Vite devtools.

## Money and settlement conventions

These rules from the root README are required for backend implementation and tests:

- Store and process amounts as integer cents; never use floating-point decimals for money.
- An expense amount must be greater than zero and must divide among at least one participant.
- The payer need not be included in the split.
- Split `amount_cents / participant_count`; assign the remainder cent to participants in insertion order, one cent each, deterministically.
- A participant's balance is `amount_paid - amount_consumed`.
- The sum of all balances must be exactly zero.
- Settlement uses the greedy largest-debtor/largest-creditor algorithm. It is accepted for the result to have `n-1` or fewer transfers, not to be the globally minimum number of transfers.
- Do not silently round or redistribute cents outside this insertion-order rule.

## Product and authorization decisions

- `docs/screens.md` is the source of truth for routes, Spanish copy, validations, and UI states.
- `docs/bussines-logic.md` records unresolved expense creation and deletion permission scenarios. Do not invent a final role model until that document has a recorded decision.
- The MVP has no authentication: a group code grants access and whoever has the code is not an authenticated person.
- The MVP permission model is mixed: anyone with the group code may create and delete expenses, but only the group leader may regenerate the code or delegate leadership.
- A leader's name or a selected `created_by` value is not authentication. Administrative actions require a separate leader credential or recovery mechanism rather than a participant name.
- Creation and deletion UI behavior must remain consistent with `docs/bussines-logic.md`: confirm expense deletion, recalculate balances and settlement atomically, and preserve the current code until the leader regenerates it.
- A code regeneration must invalidate the previous code. Do not allow ordinary participants to see or execute the regeneration action.
- Screen copy and behavior must include the states defined in `docs/screens.md`; empty, loading, error, and success states are part of the implementation, not optional additions.
- Maintain the 360 px minimum viewport without horizontal scrolling.

## Frontend conventions

- Keep the frontend package commands scoped to `frontend/`; package metadata and lockfiles live there.
- Use React function components and hooks in the existing TypeScript/TSX structure.
- The React compiler is enabled through `@vitejs/plugin-react` and `reactCompilerPreset()` in `frontend/vite.config.ts`; avoid code patterns that conflict with React compiler rules.
- Global CSS variables and the dark/light color scheme live in `frontend/src/index.css`. Component-specific styles live in `frontend/src/App.css` unless the application grows enough to warrant a clearly matched module structure.
- TypeScript is strict for unused locals and parameters (`noUnusedLocals` and `noUnusedParameters`) and emits no JavaScript from `tsconfig.app.json`; Vite performs bundling.

## Product screens and design

- Screen specifications live in `docs/screens.md`. Read the full section for a screen before implementing it.
- Visual tokens and design rules live in `docs/DESIGN.md`. Use only those tokens; do not introduce ad-hoc colors, fonts, or spacing values.
- Use the Spanish copy exactly as written in the specs. Do not invent microcopy.
- Every screen must implement the empty, loading, error, and success states described in its spec.
- Screens must work from 360 px wide without horizontal scrolling.

## Responsive y componentes
- Diseña mobile-first: estilos base para móvil y `min-width` para pantallas grandes.
- Usa solo estos breakpoints: 40rem, 48rem, 64rem y 80rem. Las variables CSS no funcionan dentro de @media, así que escribe el valor literal.
- Los componentes se adaptan a su contenedor con container queries (`container-type: inline-size`), no a `window.innerWidth` ni a breakpoints dentro del componente.
- Para grillas usa `repeat(auto-fit, minmax(min(100%, 16rem), 1fr))` o flexbox con `flex-wrap`. No uses anchos fijos en px para layouts.
- Tipografía y espaciado fluidos con `clamp()`, leyendo los valores de `src/styles/tokens.css`.
- Imágenes: `max-width: 100%; height: auto;`.
- Elementos interactivos de mínimo 44×44 px.
- Las tablas anchas van dentro de un contenedor con `overflow-x: auto` o se muestran como tarjetas en móvil.
- Usa un hook tipo `useMediaQuery` solo si el comportamiento en JS depende del tamaño (por ejemplo, un menú que pasa a modal). Para estilos usa CSS.
- Las variantes se manejan con props (`size`, `variant`), no con estilos duplicados por pantalla.
- No uses `!important` para resolver responsive.
- Todo componente nuevo debe revisarse en 320px, 768px y 1280px.