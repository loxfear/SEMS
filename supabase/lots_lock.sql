-- Mind the Neighbours: only the people who live in a house can rebuild it.
-- Run once in Supabase → SQL Editor (after setup.sql and players.sql).
--
-- Houses used to be open to anyone with the public key. Now they're saved through save_lot(), which takes your
-- secret character code:
--  · you live there (it's home-<your pid>, or the one you moved into together): anything goes;
--  · you're visiting: the walls, floors, roof and the house's notes stay as they are, and the furniture only changes
--    the way a visit can change it (mess and gifts left, mess and gifts cleared, broken things fixed, plants grown).
-- Reading houses stays open (visiting needs it).

create or replace function public.save_lot(p_code text, p_player text, p_layout jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  me jsonb; old jsonb; resident boolean;
  -- what a visitor may take away: junk, broken things (fixed into the real thing), and things left on the doorstep
  removable text[] := array['rottenfence','roofleak','trash','pizzaboxes','newspapers','bottles','stain','hole','cups',
    'bogroll','poop','puke','raccoons','mattress','gnome','parcel','doornote','firebag','rotfloor','damp','wallhole'];
begin
  if p_code !~ '^[a-z0-9-]{1,24}$' then raise exception 'bad house code'; end if;
  if octet_length(p_layout::text) >= 200000 then raise exception 'too big'; end if;
  select data into me from public.players where code = upper(p_player);
  select layout into old from public.lots where code = p_code;

  if p_code !~ '^home-' then -- (nobody's home: fair game, like before)
    resident := true;
  else
    resident := coalesce(me is not null and (p_code = 'home-' || (me->>'pid') or me->'shared'->>'lot' = p_code), false);
  end if;

  if not resident then
    if me is null then return 'denied'; end if;           -- (not a real character)
    if old is not null then
      -- the house itself stays as it is
      if (p_layout - 'items' - 'rev') is distinct from (old - 'items' - 'rev') then return 'denied'; end if;
      -- nothing of theirs moved, swapped or taken (except what a visitor can clear away)
      if exists (
        select 1 from jsonb_array_elements(old->'items') o
        left join lateral (select n from jsonb_array_elements(p_layout->'items') n where n->>'uid' = o->>'uid' limit 1) x on true
        where not (o->>'type' = any(removable) or o->>'type' like 'broken\_%')
          and (x.n is null or x.n->>'type' is distinct from o->>'type'
            or x.n->'x' is distinct from o->'x' or x.n->'z' is distinct from o->'z'
            or x.n->'face' is distinct from o->'face' or coalesce(x.n->'l', '0') is distinct from coalesce(o->'l', '0'))
      ) then return 'denied'; end if;
      -- and only a handful of new things at a time
      if (select count(*) from jsonb_array_elements(p_layout->'items') n
          where not exists (select 1 from jsonb_array_elements(old->'items') o where o->>'uid' = n->>'uid')) > 10
      then return 'denied'; end if;
    end if;
  end if;

  insert into public.lots (code, layout, updated_at) values (p_code, p_layout, now())
  on conflict (code) do update set layout = excluded.layout, updated_at = now();
  return 'ok';
end $$;

revoke all on function public.save_lot(text, text, jsonb) from public;
grant execute on function public.save_lot(text, text, jsonb) to anon, authenticated;

-- the old open door: closed (houses are only written through save_lot now)
drop policy if exists "lots can be created" on public.lots;
drop policy if exists "lots can be updated" on public.lots;
revoke insert, update, delete on public.lots from anon, authenticated;

notify pgrst, 'reload schema';
