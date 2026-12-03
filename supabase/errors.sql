-- Crash reports from players' devices (js/errors.js). Anyone can add one; nobody can read them with the
-- publishable key (read them in the Supabase dashboard / SQL editor).
create table if not exists public.client_errors (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  msg text not null check (length(msg) <= 500),
  stack text check (length(stack) <= 2000),
  ver text check (length(ver) <= 40),
  ua text check (length(ua) <= 200)
);
alter table public.client_errors enable row level security;
drop policy if exists "anyone can report" on public.client_errors;
create policy "anyone can report" on public.client_errors for insert to anon, authenticated with check (true);
grant insert on public.client_errors to anon, authenticated;
