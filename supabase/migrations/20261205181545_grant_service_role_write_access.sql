-- service_role write access for Edge Functions.
--
-- Why this migration exists:
-- This project does not inherit Supabase's legacy default table grants, so tables
-- created in public end up with no privileges for service_role at all. Verified on
-- the live project with has_table_privilege(): before this migration service_role
-- could not SELECT, INSERT, UPDATE or DELETE any of the five tables.
--
-- Edge Functions (add-expense, settle-group) authenticate with the secret/service
-- key and therefore run as service_role. That role bypasses RLS, but it still needs
-- table grants to touch a table. Without them every write from an Edge Function
-- fails with 42501.
--
-- Scope: DML only, and only for service_role. anon and authenticated keep the
-- SELECT-only grants from the initial migration; their writes stay impossible
-- (no grant, and no INSERT/UPDATE/DELETE policy).

grant select, insert, update, delete on table public.groups         to service_role;
grant select, insert, update, delete on table public.participants   to service_role;
grant select, insert, update, delete on table public.expenses       to service_role;
grant select, insert, update, delete on table public.expense_shares to service_role;
grant select, insert, update, delete on table public.settlements    to service_role;
