alter table public.settlements
  add column image_url text null;

alter table public.settlements
  add column status text not null default 'OWE';

alter table public.settlements
  add constraint settlements_status_check check (status in ('OWE', 'PAID'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'settlement-receipts',
  'settlement-receipts',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists settlement_receipts_select on storage.objects;
drop policy if exists settlement_receipts_insert on storage.objects;

create policy settlement_receipts_select on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'settlement-receipts');

create policy settlement_receipts_insert on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'settlement-receipts');
