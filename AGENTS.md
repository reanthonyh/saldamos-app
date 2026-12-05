<<<<<<< HEAD
=======
Instructions from: /home/anthonyhf/Projects/saldamos/AGENTS.md

>>>>>>> develop
# Project Description

This codebase is a modern expense-splitting application built with **React** and **Vite**, using **TypeScript**. Package management supports **Bun, pnpm, or npm**.

The architecture adheres to **Clean Architecture**, separating business logic from infrastructure concerns.

**Backend Communication:** The application communicates with backend logic exclusively through **Supabase Edge Functions** (used for financial logic isolation). These functions handle critical tasks like expense validation, share calculation, and balance settlement, ensuring monetary values are always stored as **integer cents**.
<<<<<<< HEAD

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
        BalanceSummary.tsx
        BalanceSummary.css
    expenses/
      ExpenseList/
        ExpenseList.tsx
        ExpenseList.css
      ExpenseItem/
        ExpenseItem.tsx
        ExpenseItem.css
      AddExpenseDialog/
        AddExpenseDialog.tsx
        AddExpenseDialog.css
    groups/
      HomeScreen/
        HomeScreen.tsx
        HomeScreen.css
      GroupNotFound/
        GroupNotFound.tsx
        GroupNotFound.css
      GroupHeader/
        GroupHeader.tsx
        GroupHeader.css
    settlements/
      SettlementList/
        SettlementList.tsx
        SettlementList.css
```

## Component conventions (learned)

- Each component lives in its own folder under `src/components/<domain>/<ComponentName>/` containing `<ComponentName>.tsx` + `<ComponentName>.css`.
- Components use **CSS custom properties** from `src/styles/tokens.css` (`--text`, `--text-h`, `--bg`, `--border`, `--surface`, `--accent`, `--accent-bg`, `--accent-border`, `--danger`, `--shadow`, `--space-1..7`, `--radius-sm/md/lg`, `--sans`, `--heading`, `--mono`).
- All component root elements set `container-type: inline-size` for container queries.
- Data-carrying components share a props shape: `state: 'loading' | 'error' | 'ready'`, `onRetry: () => void`, plus data arrays and action callbacks.
- Monetary values are **integer cents**; formatted locally with a duplicated `formatSoles` helper in each component (`BalanceSummary`, `ExpenseItem`, `SettlementList`, `AddExpenseDialog`) using `S/ ${soles}.${cents}` with `es-PE` locale.
- Accessibility: sections use `aria-labelledby`, state blocks use `role="alert"`, decorative images use `aria-hidden="true"`.
- Each component duplicates its own `formatSoles` helper — there is no shared formatting utility yet.
- CSS uses nesting (`&`) and is processed by Vite; no CSS preprocessor is installed.
- There is **no test framework** installed; `tsc` is not available locally (Vite strips types via `@vitejs/plugin-react` + `babel-plugin-react-compiler`).
- Scripts: `dev` (vite), `build` (`tsc -b && vite build`), `lint` (oxlint), `preview`.

## App book (src/App.tsx)

`App.tsx` renders a component book with all 8 components live (not just descriptions), each with demo data and state-toggle buttons for `loading`/`error`/`ready`. `AddExpenseDialog` save is wired into `ExpenseList` so added expenses appear in the list.
=======
>>>>>>> develop
