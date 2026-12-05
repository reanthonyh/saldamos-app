# Saldamos App

## Commands

Run package scripts from the repository root:

```powershell
npm run dev
npm run build
npm run lint
npm run preview
```

- `npm run build` runs `tsc -b` and creates the Vite production bundle.
- `npm run lint` runs Oxlint.
- There is no test script or test runner configured yet; do not assume a single-test command exists.

## Architecture

The current application is a Vite + React + TypeScript frontend. `src/main.tsx` mounts `src/App.tsx`; Vite uses the React compiler in `vite.config.ts`.

The UI is organized by product domain under `src/components/`: each component belongs in its own folder with its TSX and CSS together, for example `src/components/expenses/ExpenseList/`. Keep shared design tokens in `src/styles/tokens.css` and global resets in `src/index.css`. Keep page composition separate from domain component styles.

The MVP is intended to use Supabase: React reads group and expense data, while Edge Functions centralize expense creation and settlement calculations. PostgreSQL is planned to store `groups`, `participants`, `expenses`, and `expense_shares`. Do not add backend features or assume those services exist until their files and dependencies are present.

## Product rules

- `docs/screens.md` is the source of truth for routes, Spanish UI copy, validations, and loading, empty, error, and success states.
- `docs/bussines-logic.md` defines the current mixed permission model: anyone with the group code may create or delete expenses; only the leader may regenerate the code or delegate leadership.
- The group code is shared access, not user authentication. A participant name or `created_by` field is not proof of identity. Administrative actions need a real credential or recovery design before they can be secured.
- Deletion requires confirmation and must recalculate balances and settlement consistently.
- The business rules mention modifying a participant's own expenses, but `docs/screens.md` currently specifies deletion only. Do not add an edit flow until the screen specification records its UI and behavior.
- Store and calculate money as integer centavos. Split remainders go one cent at a time in participant insertion order; the payer need not be included in the split.
- A participant's balance is amount paid minus amount consumed; all balances must sum to zero. Settlement uses the greedy largest-debtor/largest-creditor algorithm and returns at most `n-1` transfers; it need not minimize the transfer count globally.

## Frontend conventions

- Use React function components and hooks with the strict TypeScript configuration; `noUnusedLocals` and `noUnusedParameters` are enabled.
- Keep each component's styles beside its TSX file. Use only CSS custom properties from `src/styles/tokens.css` in component styles.
- Design mobile-first, use container queries for component adaptation, and only use `40rem`, `48rem`, `64rem`, and `80rem` media breakpoints.
- Keep the UI usable at 320 px and review responsive components at 320 px, 768 px, and 1280 px. Avoid fixed pixel layout widths and ensure interactive targets are at least 44 px.
- Use the Spanish text from `docs/screens.md`; do not add unapproved screen copy.
