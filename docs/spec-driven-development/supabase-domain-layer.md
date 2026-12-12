# Feature: domain + controller layer for Supabase Edge Functions

Objective: create `src/domain/` holding domain models (extracted verbatim from components) and controller logic to call Supabase Edge Functions, deduplicating `formatSoles`, with components importing the shared models.

Branch: feature/frontend
Delivery strategy: ask-on-risk
Test runner: `tsc -b && vite build` (typecheck) and `oxlint` (lint)

## Specs

S1: Domain models extracted from components into `src/domain/models/` verbatim: `ParticipantBalance`, `ExpenseItemData`, `ExpenseParticipant`, `AddExpenseInput`, `SettlementTransfer`, `RecentGroup`, `CreateGroupInput`, `Group`, `GroupTab`. No field added, removed, or renamed.

S2: Shared `formatSoles(amountCents): string` utility in `src/domain/utils/` replacing the 4 duplicated copies (BalanceSummary, ExpenseItem, AddExpenseDialog, SettlementList). Same `S/ ${soles}.${cents}`, `es-PE` output.

S3: Supabase Edge Function base client in `src/domain/controllers/supabase-client.ts`: fetch wrapper, base URL + anon key from `VITE_*` env, `Authorization: Bearer` + `apikey` headers, typed GET/POST/DELETE, `SupabaseError` on non-ok responses.

S4: Controllers in `src/domain/controllers/` for group, expense, balance, and settlement operations, each instantiated with the Supabase client and exposing typed methods that call Edge Functions (paths are constants the user will point at deployed functions).

S5: Barrel exports (`src/domain/index.ts`, `src/domain/models/index.ts`, `src/domain/controllers/index.ts`) so the layer is importable; components import shared models from `src/domain/models/` (single source of truth), no runtime behavior change.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1 | inline | done | a5dd1e9+ |
| T2 | S2 | inline | done | a5dd1e9+ |
| T3 | S3 | inline | done | a5dd1e9+ |
| T4 | S4 | inline | done | a5dd1e9+ |
| T5 | S5 | inline | done | a5dd1e9+ |
| T6 | S1-S5 | inline | done | a5dd1e9+ |
| T7 | all | inline | done | a5dd1e9+ |

## Log

L1: Search for the models from a domain layer in Clean Architecture. There are some examples under the Components. And create a separate layer ('directory') where I will put the domain and controller logic to communicate this frontend with a Supabase's Edge Functions. Then provide me an explanation.

L2: Created src/domain/ with models (ParticipantBalance, ExpenseItemData, ExpenseParticipant, AddExpenseInput, SettlementTransfer, RecentGroup, CreateGroupInput, Group, GroupTab), shared formatSoles util, Supabase Edge Function base client + group/expense/balance/settlement controllers, barrel exports. Migrated components to import shared models. Verification: tsc -b pass, vite build pass, oxlint pass (0 errors).
