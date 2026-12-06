-- Mind the Neighbours: house storage.
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- Each neighborhood code gets one row holding its house layout (walls, floors, furniture).

create table if not exists public.lots (
  code       text primary key check (char_length(code) between 1 and 24),
  layout     jsonb not null check (octet_length(layout::text) < 200000),
  updated_at timestamptz not null default now()
);

alter table public.lots enable row level security;

-- Newer projects don't grant table access to the API roles automatically.
-- (No DELETE: houses can't be wiped from the game.)
grant select, insert, update on public.lots to anon, authenticated;

-- Anyone playing can read and build houses (no accounts yet). Nobody can delete rows.
drop policy if exists "lots are readable" on public.lots;
create policy "lots are readable" on public.lots
  for select to anon, authenticated using (true);

drop policy if exists "lots can be created" on public.lots;
create policy "lots can be created" on public.lots
  for insert to anon, authenticated with check (true);

drop policy if exists "lots can be updated" on public.lots;
create policy "lots can be updated" on public.lots
  for update to anon, authenticated using (true) with check (true);
