-- Mind the Neighbours: notifications while you're away (already applied to the live project).
-- Phones' push subscriptions, a log for rate limits, and the VAPID key pair the `notify` edge function
-- (supabase/functions/notify) signs with. All locked: only that function (service role) reads them.
-- The key pair is NOT in this file: generate one and insert it by hand (k = 'vapid_public' / 'vapid_private');
-- the public half also goes in js/push.js.

create table if not exists public.push_subs (
  pid text primary key check (pid ~ '^[a-z0-9]{6,16}$'),
  sub jsonb not null check (octet_length(sub::text) < 4000),
  updated_at timestamptz not null default now()
);
create table if not exists public.push_log (
  to_pid text not null, from_pid text not null, kind text not null, at timestamptz not null default now()
);
create index if not exists push_log_idx on public.push_log (to_pid, kind, from_pid, at desc);
create table if not exists public.push_config (k text primary key, v text not null);
alter table public.push_subs enable row level security;
alter table public.push_log enable row level security;
alter table public.push_config enable row level security;
revoke all on public.push_subs, public.push_log, public.push_config from anon, authenticated;
grant select on public.players to service_role;
grant select, insert, update, delete on public.push_subs, public.push_log to service_role;
grant select on public.push_config to service_role;

-- Save (or with null, forget) this character's phone for notifications. Needs the character's secret code.
create or replace function public.save_push_sub(p_code text, p_sub jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_pid text;
begin
  select data->>'pid' into v_pid from public.players where code = upper(p_code);
  if v_pid is null or v_pid !~ '^[a-z0-9]{6,16}$' then return false; end if;
  if p_sub is null then delete from public.push_subs where pid = v_pid; return true; end if;
  if octet_length(p_sub::text) >= 4000 or coalesce(p_sub->>'endpoint', '') !~ '^https://' then return false; end if;
  insert into public.push_subs (pid, sub, updated_at) values (v_pid, p_sub, now())
  on conflict (pid) do update set sub = excluded.sub, updated_at = now();
  return true;
end $$;
revoke all on function public.save_push_sub(text, jsonb) from public;
grant execute on function public.save_push_sub(text, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
