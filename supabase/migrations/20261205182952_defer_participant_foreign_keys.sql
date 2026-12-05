-- Make participant references deferrable so group deletion can cascade.
--
-- Why this migration exists:
-- Deleting a group cascades to participants, expenses, expense_shares and
-- settlements. Postgres fires those cascade actions in foreign key creation
-- order, so participants are deleted before expenses, expense_shares and
-- settlements. With non-deferrable NO ACTION the check ran at the end of that
-- nested DELETE and aborted the whole group delete with SQLSTATE 23503.
-- Reproduced on the live project before this migration.
--
-- Moving these four foreign keys to INITIALLY DEFERRED moves the check to commit
-- time, when the cascades have already removed the referencing rows. Deleting a
-- participant on its own still raises 23503, because the reference is still there
-- at commit, so expenses are never silently orphaned.

alter table public.expenses
  alter constraint expenses_paid_by_fkey deferrable initially deferred;

alter table public.expense_shares
  alter constraint expense_shares_participant_id_fkey deferrable initially deferred;

alter table public.settlements
  alter constraint settlements_from_participant_id_fkey deferrable initially deferred;

alter table public.settlements
  alter constraint settlements_to_participant_id_fkey deferrable initially deferred;
