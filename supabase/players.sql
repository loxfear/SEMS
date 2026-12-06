-- Mind the Neighbours: characters that follow you between devices.
-- Run once in Supabase → SQL Editor → New query → paste → Run.
--
-- Each character has a secret 12-character code. The table itself is locked;
-- the game can only fetch or save ONE character by its exact code (via the two
-- functions below), so nobody can list or browse other people's codes.

create table if not exists public.players (
  code       text primary key check (code ~ '^[A-Z0-9]{12}$'),
  data       jsonb not null check (octet_length(data::text) < 20000),
  updated_at timestamptz not null default now()
);

alter table public.players enable row level security;
revoke all on public.players from anon, authenticated;

create or replace function public.get_player(p_code text) returns jsonb
language sql security definer set search_path = public stable as $$
  select data from public.players where code = upper(p_code);
$$;

create or replace function public.save_player(p_code text, p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_code !~ '^[A-Z0-9]{12}$' then raise exception 'bad code'; end if;
  if octet_length(p_data::text) >= 20000 then raise exception 'too big'; end if;
  insert into public.players (code, data, updated_at) values (p_code, p_data, now())
  on conflict (code) do update set data = excluded.data, updated_at = now();
end $$;

revoke all on function public.get_player(text) from public;
revoke all on function public.save_player(text, jsonb) from public;
grant execute on function public.get_player(text) to anon, authenticated;
grant execute on function public.save_player(text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
