-- One participant name per group.
--
-- Why this migration exists:
-- Nothing stopped the same person from being inserted twice. Validation only
-- trimmed names, the repository inserted one row per name, and the table's only
-- constraint was a non-blank check. Typing the same name twice in the create form
-- produced two participants with identical names.
--
-- That is not cosmetic: the expense dialog shows the payer and the split
-- checkboxes using the name only, so two "Ana" rows make the payer picker
-- ambiguous. The wrong person gets charged and the balances stay consistent, so
-- nothing warns the group.
--
-- The application now rejects repeats before writing (domain.ts) and maps this
-- index's violation to a 400 (repository.ts). The index exists because
-- service_role is the only writer today and other Edge Functions will write here
-- later: the invariant belongs to the database, not to each caller. It is also
-- atomic, while a check-then-insert in application code is not.
--
-- lower(btrim(name)) and not a plain (group_id, name): a unique constraint on
-- text is case- and whitespace-sensitive, so 'Ana', 'ana' and 'Ana ' would still
-- slip through. lower() and btrim() are immutable, so the expression is a valid
-- index key.

create unique index participants_group_id_name_key
  on public.participants (group_id, lower(btrim(name)));

-- The previous check was `name <> ''`, which accepts a name made only of spaces.
-- The application trims before inserting, but the database should not rely on it.
alter table public.participants
  drop constraint participants_name_not_blank,
  add constraint participants_name_not_blank check (btrim(name) <> '');
