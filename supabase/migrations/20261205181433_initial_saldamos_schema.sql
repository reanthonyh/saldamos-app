-- Initial Saldamos schema.
--
-- Money rule: every monetary value is stored as integer cents, never numeric/float.
--
-- Access model:
--   reads  -> anon + authenticated, via SELECT-only RLS policies (public shareable links, no login)
--   writes -> Edge Functions only (add-expense, settle-group) running as service_role,
--             which bypasses RLS. They hold the only write grants; no INSERT/UPDATE/DELETE
--             policy exists, so any future client write is denied twice (grant + policy).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.groups (
  id         uuid        primary key default gen_random_uuid(),
  code       text        not null,
  name       text        not null,
  created_at timestamptz not null default now(),
  constraint groups_code_key unique (code),
  constraint groups_code_not_blank check (code <> ''),
  constraint groups_name_not_blank check (name <> '')
);

create table public.participants (
  id         uuid        primary key default gen_random_uuid(),
  group_id   uuid        not null references public.groups (id) on delete cascade,
  name       text        not null,
  created_at timestamptz not null default now(),
  constraint participants_name_not_blank check (name <> '')
);

create table public.expenses (
  id           uuid        primary key default gen_random_uuid(),
  group_id     uuid        not null references public.groups (id) on delete cascade,
  -- NO ACTION (default) keeps expenses from being silently deleted along with a
  -- participant. It is NOT deferrable here, so it is still checked at the end of
  -- each nested command; migration 20261205182952 makes it deferrable so a group
  -- delete can cascade through participants.
  paid_by      uuid        not null references public.participants (id),
  description  text        not null,
  amount_cents integer     not null,
  expense_date date        not null default current_date,
  created_at   timestamptz not null default now(),
  constraint expenses_amount_cents_positive check (amount_cents > 0),
  constraint expenses_description_not_blank check (description <> '')
);

-- Composite primary key: one share row per (expense, participant).
-- It also provides the B-tree index for expense_id, since a composite index
-- serves its leading column. participant_id needs its own index below.
create table public.expense_shares (
  expense_id     uuid    not null references public.expenses (id) on delete cascade,
  participant_id uuid    not null references public.participants (id),
  share_cents    integer not null,
  constraint expense_shares_pkey primary key (expense_id, participant_id),
  constraint expense_shares_share_cents_non_negative check (share_cents >= 0)
);

create table public.settlements (
  id                  uuid        primary key default gen_random_uuid(),
  group_id            uuid        not null references public.groups (id) on delete cascade,
  from_participant_id uuid        not null references public.participants (id),
  to_participant_id   uuid        not null references public.participants (id),
  amount_cents        integer     not null,
  created_at          timestamptz not null default now(),
  constraint settlements_amount_cents_positive check (amount_cents > 0),
  constraint settlements_participants_differ check (from_participant_id <> to_participant_id)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
-- groups.code is already indexed by the groups_code_key unique constraint
-- (a unique constraint is backed by a B-tree index), so no second index here.

create index participants_group_id_idx             on public.participants  (group_id);
create index expenses_group_id_idx                 on public.expenses      (group_id);
create index expenses_paid_by_idx                  on public.expenses      (paid_by);
create index expense_shares_participant_id_idx     on public.expense_shares (participant_id);
create index settlements_group_id_idx              on public.settlements   (group_id);
create index settlements_from_participant_id_idx   on public.settlements   (from_participant_id);
create index settlements_to_participant_id_idx     on public.settlements   (to_participant_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
-- Verified on the live project: pg_default_acl for tables created by postgres in
-- public grants anon, authenticated and service_role only TRUNCATE, REFERENCES,
-- TRIGGER and MAINTAIN. DML must therefore be granted explicitly, and service_role
-- gets its own grants in 20261205181545.
--
-- The revoke below is not redundant: it strips TRUNCATE from the clients, and
-- TRUNCATE ignores row level security entirely. After the revoke only SELECT is
-- reachable by clients, and the SELECT policies below scope it to readable rows.

alter table public.groups         enable row level security;
alter table public.participants   enable row level security;
alter table public.expenses       enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements    enable row level security;

revoke all on table public.groups         from anon, authenticated;
revoke all on table public.participants   from anon, authenticated;
revoke all on table public.expenses       from anon, authenticated;
revoke all on table public.expense_shares from anon, authenticated;
revoke all on table public.settlements    from anon, authenticated;

grant select on table public.groups         to anon, authenticated;
grant select on table public.participants   to anon, authenticated;
grant select on table public.expenses       to anon, authenticated;
grant select on table public.expense_shares to anon, authenticated;
grant select on table public.settlements    to anon, authenticated;

-- Known limitation, accepted in the spec: access is by shareable code, not by
-- user identity. Anyone holding a publishable key can read these tables, and a
-- group's rows are not scoped to its code at the database level.

create policy groups_select_public on public.groups
  for select to anon, authenticated
  using (true);

create policy participants_select_public on public.participants
  for select to anon, authenticated
  using (true);

create policy expenses_select_public on public.expenses
  for select to anon, authenticated
  using (true);

create policy expense_shares_select_public on public.expense_shares
  for select to anon, authenticated
  using (true);

create policy settlements_select_public on public.settlements
  for select to anon, authenticated
  using (true);
