# SDD: Saldamos MVP Screens

- **Status**: Draft for approval
- **Date**: 2026-12-11
- **Requirements document**: [`docs/screens.md`](../screens.md)
- **Related artifacts**: [`supabase-domain-layer.md`](./supabase-domain-layer.md), [`ui-components-tailwind.md`](./ui-components-tailwind.md)

> This document defines the specification and task plan for completing the screens. Only documentation is changed in this phase; implementation is out of scope.

## 1. Specification

### 1.1 Objective

Allow a visitor to create or open a group and use its expenses, balances, and settlement screens, with clear Spanish messages and states. The screens must use existing domain operations and preserve the MVP's financial rules.

### 1.2 Scope

The seven UI surfaces described in `docs/screens.md` are in scope:

1. Home.
2. Group container and header.
3. Expenses tab.
4. Balances tab.
5. Settle tab.
6. Add Expense overlay.
7. Group not found.

Keep the existing routes: `/` for Home and `/g/:code` for a group. Adding an expense is an overlay and does not add a route.

### 1.3 Out of scope

- Sign-in, identity-based permissions, or editing participants.
- Editing expenses, custom splits, multiple currencies, filters, exports, and notifications.
- Changes to Edge Functions, the database schema, or domain contracts.
- Design changes that add visual libraries, component-specific CSS, or functionality not described in `docs/screens.md`.
- End-to-end tests.

### 1.4 Assumptions and decisions

- The interface is in Spanish and uses Peruvian soles.
- Amounts sent to and received from the domain are integer cents. The server remains authoritative for validation and financial calculations.
- The split preview is informational; if it shows amounts, it must use integer cents and distribute remainder cents in the established participant order.
- Screens call operations through `SupabaseEdgeFunctionClient` and the domain controllers; they do not add direct `supabase-js` access.
- **Recent groups resolution**: `docs/screens.md` says recent groups are stored in the browser, while the current domain contract includes `GroupController.listRecentGroups()` and requires group communication to go through controllers. This SDD treats the controller as the source for recent groups; it does not add a second source of truth through direct `localStorage` access.
- Production screen composition belongs in `src/pages/HomePage.tsx` and `src/pages/GroupPage.tsx`.
- Reuse existing visual components under `src/components/`; do not recreate their presentation in the page files.

### 1.5 User scenarios and acceptance tests

#### US1 — Create a group or return to an existing one (Priority: P1)

As a visitor, I want to create a group, join with a code, or return to a recent group so I can start sharing expenses without signing in.

**Independent test**: From `/`, create a valid group and verify navigation to that group; also try joining with a valid code and opening a group from the recent list.

**Scenarios**

1. **Given** I am on Home, **when** I submit an empty name, **then** I see “Ponle un nombre al grupo.”
2. **Given** I am on Home, **when** I try to create a group with fewer than two participants, **then** I see “Agrega al menos dos participantes.”
3. **Given** the creation form is valid, **when** I create the group, **then** the button shows “Creando…” while the operation is in progress and I navigate to `/g/:code` when it completes.
4. **Given** group creation fails, **when** the operation finishes, **then** I see “No pudimos crear el grupo. Inténtalo de nuevo.” and can retry.
5. **Given** I am on Home, **when** I submit an empty code, **then** I see “Escribe el código del grupo.”
6. **Given** a code that does not match a group, **when** I try to join, **then** I see “No existe un grupo con ese código.”
7. **Given** recent groups are available, **when** I select one, **then** I navigate to that group's route.

#### US2 — View and manage expenses (Priority: P1)

As a participant, I want to view, add, and delete expenses so that everyone's amounts owed stay up to date.

**Independent test**: Open a group, exercise the list states, add a valid expense, verify it appears, then confirm its deletion.

**Scenarios**

1. **Given** a group with no expenses, **when** I open Expenses, **then** I see “Aún no hay gastos. Agrega el primero.”
2. **Given** expenses are loading, **when** the list is not yet available, **then** I see three loading rows.
3. **Given** loading fails, **when** the error is displayed, **then** I see “No se pudieron cargar los gastos.” and a “Reintentar” action.
4. **Given** an existing expense, **when** I choose to delete it, **then** I am asked to confirm with “¿Eliminar este gasto? Los saldos se recalcularán.”
5. **Given** deletion fails, **when** the operation finishes, **then** I see “No se pudo eliminar el gasto. Inténtalo de nuevo.” and the expense remains visible.
6. **Given** I open Add Expense, **when** I save a valid expense, **then** the overlay closes and the expense appears in the list.
7. **Given** saving fails, **when** the operation finishes, **then** I see “No se pudo guardar el gasto. Tus datos siguen aquí, inténtalo de nuevo.” and the entered data is preserved.

#### US3 — Review balances and settle the group (Priority: P1)

As a participant, I want to understand how much each person paid and owes, and see the transfers needed to settle the group.

**Independent test**: Using known group data, compare the displayed balances and transfers with the results returned by the controllers.

**Scenarios**

1. **Given** a loaded group, **when** I open Balances, **then** I see one row per participant with the amount paid, consumed amount, and a text description of the balance.
2. **Given** balances cannot be loaded, **when** the error is displayed, **then** I see “No se pudieron calcular los saldos.” and “Reintentar”.
3. **Given** all balances are zero, **when** I open Settle, **then** I see “Todo saldado. Nadie debe nada.”
4. **Given** there are outstanding balances, **when** I open Settle, **then** I see transfers in natural language and a note about the `n−1` transfer limit.
5. **Given** settlement calculation fails, **when** the error is displayed, **then** I see “No se pudo calcular la liquidación.” and “Reintentar”.

#### US4 — Navigate the group and understand its states (Priority: P1)

As a visitor, I want to recognize the current group, switch tabs, and recover from invalid links so I know where I am and how to continue.

**Independent test**: Open an existing group code, switch between the three tabs, copy the code, and open a nonexistent code or route.

**Scenarios**

1. **Given** a valid group code, **when** I open `/g/:code`, **then** I see the name, code, copy action, and Expenses, Balances, and Settle tabs.
2. **Given** a nonexistent group code, **when** I open its route, **then** I see “No encontramos este grupo. Revisa el enlace o el código.” and a link to Home.
3. **Given** any applicable error state, **when** it is communicated, **then** its message does not rely on color or an icon alone.





### 1.6 Functional requirements

- **REQ-001**: The application MUST show Home at `/`, the group at `/g/:code`, and the group-not-found state when the code does not exist. Add Expense MUST remain an overlay without changing the route.
- **REQ-002**: Home MUST offer group creation with a name and participants, and group entry by code. It MUST validate an empty name, fewer than two participants, and an empty code using the messages defined in `docs/screens.md`.
- **REQ-003**: The creation flow MUST disable repeat submissions while loading, show “Creando…”, and navigate to the group when complete. On failure, it MUST show the specified error and allow retry.
- **REQ-004**: Home MUST allow visitors to open recent groups and retrieve their data through the group controller, according to this SDD's data-source decision.
- **REQ-005**: The group header MUST show the name, code, copy action, and Expenses, Balances, and Settle tabs. Each tab MUST show the content and state for the active group.
- **REQ-006**: Expenses MUST list items from newest to oldest and show the description, payer, amount, participant count, and delete action. It MUST present the empty, loading, error-with-retry, and success states defined in `docs/screens.md`.
- **REQ-007**: Add Expense MUST open an overlay with description, amount, payer, participant selection, split preview, and Cancel and Save actions. All participants are selected by default; the payer does not have to be included in the split.
- **REQ-008**: Add Expense MUST validate an empty description, an empty or non-positive amount, and an empty participant selection. While saving, it MUST disable the button, preserve entered data on failure, and close the overlay on success.
- **REQ-009**: Delete Expense MUST request confirmation before deletion. After successful deletion, the screen MUST refresh expenses, balances, and settlement; if deletion fails, the item must remain visible and the specified error must be shown.
- **REQ-010**: Balances MUST show each participant's total paid, total consumed, and final balance using “Debe S/…”, “Le deben S/…”, or “Está al día”. The group total MUST be S/ 0.00. Loading, error, and retry MUST follow `docs/screens.md`.
- **REQ-011**: Settle MUST show transfers in natural language, indicate when there are no outstanding balances, and display the `n−1` maximum-transfer note. It MUST NOT claim the plan is globally minimal.
- **REQ-012**: The texts specified in `docs/screens.md` MUST remain in Spanish, and no UI messages outside that specification may be added.
- **REQ-013**: Screens MUST preserve labels, accessible names, relationships between validation messages and fields, alert roles, and accessible loading states. No state may be communicated using color or an icon alone.
- **REQ-014**: Remote reads and writes MUST use the existing domain controllers and Edge Function client. Screens MUST treat amounts as integer cents and must not duplicate the server's validation or persistence authority.
- **REQ-015**: Screens MUST follow the organization and UI conventions documented in `ui-components-tailwind.md`: Tailwind and shared tokens, no new visual dependencies, and no component-specific stylesheets.

### 1.7 Edge cases

- A malformed group code or unknown route must result in a recoverable state and provide a way back to Home.
- Loading, saving, deletion, and calculations can fail independently; a failure must not be presented as success.
- The expense form must allow the payer to be absent from the split and reject an empty participant selection.
- Amounts in the split preview must remain integer cents; any remainder cents follow participant insertion order.
- The group may be fully settled; in that case, the transfer list is empty and the completed-settlement message is shown.
- Switching tabs must not accidentally discard expense-form data while the overlay remains open.

### 1.8 Key entities

- **Group**: code, name, and associated participants.
- **Participant**: identity and name within a group.
- **Expense**: description, amount in cents, payer, and split participants.
- **Balance**: total paid, total consumed, and difference for each participant.
- **Settlement transfer**: payer, recipient, and amount in cents.
- **Recent group**: a reference to a group the visitor can reopen.

### 1.9 Success criteria

- **SC-001**: All four user journeys and their acceptance scenarios complete successfully.
- **SC-002**: 100% of in-scope validations display the specified messages and block invalid actions.
- **SC-003**: For the acceptance data, the displayed balance total is S/ 0.00 and amounts match the domain results.
- **SC-004**: The displayed transfers settle the acceptance balances and their count does not exceed `n−1`.
- **SC-005**: All applicable loading and error states have accessible text and a retry action where specified.
- **SC-006**: `npm run build`, `npm test`, and `npm run lint` complete successfully after implementation.

## 2. Implementation plan

### 2.1 Summary

Complete the integration of the MVP routes and screens by reusing existing components, keeping remote operations in the current controllers, and verifying the states and text in `docs/screens.md`.

### 2.2 Technical context

- **Platform**: React, TypeScript, and Vite.
- **Routes**: Reuse the current router in `src/router.tsx`.
- **Screens**: Create production page composition in `src/pages/HomePage.tsx` and `src/pages/GroupPage.tsx`.
- **Components**: Reuse the Home, group, expense, balance, and settlement components under `src/components/`.
- **Data access**: Use the existing client and controllers under `src/domain/controllers/`; do not add direct Supabase access.
- **Presentation**: Follow `docs/spec-driven-development/ui-components-tailwind.md` and the shared design tokens.
- **Validation**: Run `npm run build`, `npm test`, and `npm run lint`, plus the manual scenarios defined in this specification.
- **End-to-end tests**: Excluded from the MVP.

### 2.3 Principles and guidelines review

- **Project constitution**: No `constitution.md` was found; apply the MVP boundaries and `AGENTS.md` instructions.
- **Architecture**: Compliant if screens use the controllers and add no direct database access.
- **Financial rules**: Compliant if the UI preserves integer cents, delegates validation/persistence to the current contract, and does not change domain results.
- **Scope**: Compliant if no features outside `docs/screens.md` and the MVP are added.
- **Migration guidelines**: No migration guideline applies to this screen implementation.






### 2.4 Implementation steps

#### Step 1: Routing and group container

- **Plan 1.1 — Routes**: REQ-001; resolve Home, group codes, unknown routes, and browser navigation.
- **Plan 1.2 — Container**: REQ-005; load the group and show its header, tabs, and not-found state.
- **Inputs**: `docs/screens.md`, `src/router.tsx`, `src/pages/GroupPage.tsx`.
- **Description**: Complete handling for the root route, group codes, loading, tab changes, missing groups, and returning to Home; preserve browser navigation.

#### Step 2: Home and group access

- **Plan 2.1 — Create and join**: REQ-002, REQ-003; forms, validation, loading, errors, and navigation.
- **Plan 2.2 — Recent groups**: REQ-004; retrieve and open recent groups through the controller.
- **Inputs**: `docs/screens.md`, `src/components/groups/HomeScreen/HomeScreen.tsx`, `src/pages/HomePage.tsx`, `GroupController`.
- **Description**: Complete forms, validation, loading and error states, navigation after create/join, and recent-group access through the controller.

#### Step 3: Expenses

- **Plan 3.1 — List and deletion**: REQ-006, REQ-009; show expenses, states, confirmation, and refresh after deletion.
- **Plan 3.2 — Add expense**: REQ-007, REQ-008; overlay, validation, preview, and saving.
- **Inputs**: `docs/screens.md`, `src/components/expenses/ExpenseList/ExpenseList.tsx`, `src/components/expenses/ExpenseItem/ExpenseItem.tsx`, `src/components/expenses/AddExpenseDialog/AddExpenseDialog.tsx`, `src/pages/GroupPage.tsx`.
- **Description**: Complete the list, states, delete confirmation, expense form, preview, preservation of entries after a save failure, and refresh of balances/settlement after changes.

#### Step 4: Balances and settlement

- **Plan 4.1 — Balances**: REQ-010; show amounts, text, group total, and states.
- **Plan 4.2 — Settlement**: REQ-011; show transfers, the no-debt state, and the transfer-limit note.
- **Inputs**: `docs/screens.md`, `src/components/balances/BalanceSummary/BalanceSummary.tsx`, `src/components/settlements/SettlementList/SettlementList.tsx`, `src/pages/GroupPage.tsx`.
- **Description**: Complete the views and messages using `BalanceController` and `SettlementController` results, without recalculating financial logic in the screen.

#### Step 5: Accessibility, consistency, and verification

- **Plan 5.1 — Cross-cutting review**: REQ-012, REQ-013, REQ-014, REQ-015; review text, accessibility, domain boundaries, presentation, and validation.
- **Inputs**: All components and screens listed in the previous steps; `docs/spec-driven-development/ui-components-tailwind.md`.
- **Description**: Review text, semantics, accessible states, token usage, and domain boundaries; run checks and walk through the acceptance criteria.



### 2.5 Tasks

#### Phase 1 — Foundation: routes and group

- [x] T001 [Plan:1.1] Complete routing for `/` and `/g/:code`, including invalid codes and back/forward navigation, in `src/router.tsx`.
- [x] T002 [Plan:1.2] Create the production group page with group loading, header, tabs, not-found state, and return to Home in `src/pages/GroupPage.tsx`, reusing `src/components/groups/GroupHeader/GroupHeader.tsx` and `src/components/groups/GroupNotFound/GroupNotFound.tsx`.

#### Phase 2 — US1: create or open a group

- [x] T003 [US1] [Plan:2.1] Complete the create and join forms, their validation, and the messages specified in REQ-002 in `src/components/groups/HomeScreen/HomeScreen.tsx`.
- [x] T004 [US1] [Plan:2.1] Complete create/join states, navigation, and error handling through `GroupController` in `src/pages/HomePage.tsx`.
- [x] T005 [US1] [Plan:2.2] Connect the recent-groups list to `GroupController.listRecentGroups()` and allow each group to be opened in `src/pages/HomePage.tsx` and `src/components/groups/HomeScreen/HomeScreen.tsx`.

#### Phase 3 — US2: view and manage expenses

- [x] T006 [US2] [Plan:3.1] Complete sort order, displayed data, delete confirmation, and list states in `src/components/expenses/ExpenseList/ExpenseList.tsx` and `src/components/expenses/ExpenseItem/ExpenseItem.tsx`.
- [x] T007 [US2] [Plan:3.1] Connect deletion to `ExpenseController` and refresh expenses, balances, and settlement after successful deletion in `src/pages/GroupPage.tsx`.
- [x] T008 [US2] [Plan:3.2] Complete fields, validation, initial participant selection, cents-based preview, and saving states in `src/components/expenses/AddExpenseDialog/AddExpenseDialog.tsx`.
- [x] T009 [US2] [Plan:3.2] Connect saving to `ExpenseController`, preserve data after an error, and refresh dependent views in `src/pages/GroupPage.tsx`.

#### Phase 4 — US3: balances and settlement

- [ ] T010 [US3] [Plan:4.1] Complete amounts, balance text, zero total, loading, error, and retry states in `src/components/balances/BalanceSummary/BalanceSummary.tsx`.
- [ ] T011 [US3] [Plan:4.1] Connect the balances view to `BalanceController` and refresh it after expense changes in `src/pages/GroupPage.tsx`.
- [ ] T012 [US3] [Plan:4.2] Complete transfer presentation, the “Todo saldado” state, and the `n−1` limit note in `src/components/settlements/SettlementList/SettlementList.tsx`.
- [ ] T013 [US3] [Plan:4.2] Connect settlement to `SettlementController` and refresh it after expense changes in `src/pages/GroupPage.tsx`.

#### Phase 5 — Cross-cutting polish and validation

- [ ] T014 [Plan:5.1] Review exact text, labels, error/loading announcements, keyboard navigation, and Tailwind conventions across in-scope screens and components.
- [ ] T015 [Plan:5.1] Run `npm run build`, `npm test`, and `npm run lint`, then manually verify the US1–US4 acceptance scenarios without adding end-to-end tests.

### 2.6 Requirement mapping

| Requirement | Plan items | Tasks | Expected evidence |
|---|---|---|---|
| REQ-001 | 1.1 | T001 | `src/router.tsx`, `src/components/groups/GroupNotFound/GroupNotFound.tsx` |
| REQ-002 | 2.1 | T003 | `src/components/groups/HomeScreen/HomeScreen.tsx` |
| REQ-003 | 2.1 | T004 | `src/pages/HomePage.tsx` |
| REQ-004 | 2.2 | T005 | `src/pages/HomePage.tsx`, `src/components/groups/HomeScreen/HomeScreen.tsx` |
| REQ-005 | 1.2 | T002 | `src/pages/GroupPage.tsx`, `src/components/groups/GroupHeader/GroupHeader.tsx` |
| REQ-006 | 3.1 | T006 | `src/components/expenses/ExpenseList/ExpenseList.tsx`, `src/components/expenses/ExpenseItem/ExpenseItem.tsx` |
| REQ-007 | 3.2 | T008 | `src/components/expenses/AddExpenseDialog/AddExpenseDialog.tsx` |
| REQ-008 | 3.2 | T008, T009 | `src/components/expenses/AddExpenseDialog/AddExpenseDialog.tsx`, `src/pages/GroupPage.tsx` |
| REQ-009 | 3.1 | T006, T007 | `src/components/expenses/ExpenseList/ExpenseList.tsx`, `src/pages/GroupPage.tsx` |
| REQ-010 | 4.1 | T010, T011 | `src/components/balances/BalanceSummary/BalanceSummary.tsx`, `src/pages/GroupPage.tsx` |
| REQ-011 | 4.2 | T012, T013 | `src/components/settlements/SettlementList/SettlementList.tsx`, `src/pages/GroupPage.tsx` |
| REQ-012 | 5.1 | T014 | UI text across all in-scope components |
| REQ-013 | 5.1 | T014 | Accessible semantics and states across all screens |
| REQ-014 | 2.1, 2.2, 3.1, 3.2, 4.1, 4.2 | T004, T005, T007, T009, T011, T013 | Existing controllers in `src/domain/controllers/` |
| REQ-015 | 5.1 | T014 | Screen components and conventions in `ui-components-tailwind.md` |

## 3. Review record

- `docs/screens.md` is the source for content, text, states, and routes.
- `docs/spec-driven-development/supabase-domain-layer.md` defines the controllers to use; no alternative data-access layer is proposed.
- `docs/spec-driven-development/ui-components-tailwind.md` defines the visual and accessibility conventions.
- This SDD does not change those documents or implement the tasks.
