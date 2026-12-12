# SDD: Tailwind CSS UI and Components

## Context

Saldamos is a React, TypeScript, and Vite web application for managing shared expenses. Its interface consists of screens and reusable components that present groups, participants, expenses, balances, and settlement transfers.

Tailwind CSS is the styling strategy for the interface. Components express their presentation with Tailwind utilities in JSX markup and share the project's visual tokens. Styling must not alter existing contracts, business rules, or interactions.

## Objective

Implement Saldamos UI components with a responsive, accessible, and consistent presentation while preserving the MVP's functional flows.

## Scope

- Home screen for creating groups, joining with a code, and opening recent groups.
- Group header, tab navigation, and existing administrative actions.
- Expense list, individual expense item, and add-expense dialog.
- Balance summary and settlement transfer list.
- Group-not-found state.
- Component showcase and its current presentation.
- Responsive styles and visual states required by the screens above.

## Requirements

### RF-01: Tailwind CSS presentation

Components and screens in scope must define their presentation with Tailwind utilities in JSX. The project must retain its Tailwind entry point and shared color, spacing, typography, border, radius, and shadow tokens.

### RF-02: Preserve functional behavior

Presentation changes must not modify existing props, types, state, callbacks, validation, navigation, persistence, or domain operations. Forms, confirmations, errors, loading, and results must retain their current interactions.

### RF-03: Preserve financial rules

Amounts remain represented in integer cents. Existing rules for calculating and displaying amounts, splits, balances, and transfers must be preserved.

### RF-04: Responsiveness

Components must maintain usable layouts in narrow and wide spaces. When a layout depends on the component's available space, use Tailwind container-query utilities.

### RF-05: Accessibility and states

Preserve existing semantic and accessibility attributes, including labels, `aria-labelledby`, `aria-describedby`, `aria-invalid`, alert roles, and accessible loading states. Loading animations must respect `prefers-reduced-motion` wherever applicable.

### RF-06: Shared global styles

Global CSS is limited to the Tailwind entry point and the definition/import of shared tokens. Do not add component- or screen-specific CSS stylesheets.

## Constraints

- Do not change the domain architecture or communication with Supabase Edge Functions.
- Do not modify validation rules, error handling, or functional messages.
- Do not add component libraries or styling dependencies.
- Keep components organized by domain under `src/components/`.

## Acceptance criteria

- [ ] Components in scope use Tailwind classes and do not import component-specific stylesheets.
- [ ] The Home screen preserves group creation, joining, errors, and access to recent groups.
- [ ] Expenses preserve their presentation, deletion confirmation, empty/loading/error states, and add action.
- [ ] The dialog preserves validation, participant selection, split preview, cancellation, and saving.
- [ ] Balances and settlement preserve their states and messages without changing any calculations.
- [ ] The header keeps its tabs and shows administrative actions only when the current props allow them.
- [ ] The group-not-found screen preserves its message and link to Home.
- [ ] The interface retains its accessibility attributes and responsive styles.
- [ ] `npm run build`, `npm test`, and `npm run lint` complete successfully.

## Implementation traceability

| Requirement | Components / screens |
|---|---|
| RF-01, RF-04, RF-06 | `src/components/**`, `src/screens/Inicio/Inicio.tsx`, `src/Showcase.tsx`, `src/index.css` |
| RF-02, RF-03 | `src/components/expenses/**`, `src/components/balances/BalanceSummary/**`, `src/components/settlements/SettlementList/**` |
| RF-05 | All components in scope |
