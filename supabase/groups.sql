-- New Year Draw 2.0: character groups. A draw can use any group (Seven Dwarfs, Lucky Fruits, Marvel, ...)
-- or a mix, and an event can have up to 30 people. The group is stored as an id only (events.theme);
-- participants.ord keeps the board in the group's own order, so row order says nothing about who is who.
-- Draws made before this keep working unchanged: theme null means Seven Dwarfs.

alter table exchange.participants drop constraint if exists participants_alias_check;
alter table exchange.participants drop constraint if exists participants_alias_ok;
alter table exchange.participants add constraint participants_alias_ok check (char_length(alias) between 1 and 40 and alias <> '*');
alter table exchange.participants add column if not exists ord int not null default 0;
alter table exchange.events add column if not exists theme text check (theme is null or theme ~ '^[a-z0-9]{1,20}$');

create or replace function public.ny_join_event(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare ev exchange.events; n int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from exchange.user_keys where user_id = auth.uid()) then raise exception 'Sign in again to finish setting up your account'; end if;
  select * into ev from exchange.events where invite_code = upper(btrim(p_code)) for update;
  if not found then raise exception 'No event with that code'; end if;
  if exists (select 1 from exchange.members where event_id = ev.id and user_id = auth.uid()) then return ev.id; end if;
  if ev.status <> 'open' then raise exception 'This draw has already started'; end if;
  select count(*) into n from exchange.members where event_id = ev.id;
  if n >= 30 then raise exception 'This event is full (30 people max)'; end if;
  insert into exchange.members(event_id, user_id) values (ev.id, auth.uid());
  return ev.id;
end $$;

drop function if exists public.ny_internal_apply_draw(uuid, uuid, jsonb, jsonb);
create or replace function public.ny_internal_apply_draw(p_event uuid, p_user uuid, p_participants jsonb, p_sealed jsonb, p_theme text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare ev exchange.events; it jsonb;
begin
  select * into ev from exchange.events where id = p_event for update;
  if ev.id is null or ev.created_by <> p_user then raise exception 'Only the creator can start the draw'; end if;
  if ev.status <> 'open' then raise exception 'The draw has already started'; end if;
  if jsonb_array_length(p_participants) <> (select count(*) from exchange.members where event_id = p_event)
     or jsonb_array_length(p_sealed) <> jsonb_array_length(p_participants) then
    raise exception 'Someone joined or left while drawing. Try again.'; end if;
  delete from exchange.participants where event_id = p_event;
  delete from exchange.messages where event_id = p_event;
  -- inserted in the group's order so row order says nothing about who is who
  for it in select x from jsonb_array_elements(p_participants) x order by coalesce((x->>'ord')::int, 0), x->>'alias' loop
    insert into exchange.participants(event_id, alias, token_hash, read_hash, ord)
    values (p_event, it->>'alias', it->>'token_hash', nullif(it->>'read_hash',''), coalesce((it->>'ord')::int, 0));
  end loop;
  for it in select * from jsonb_array_elements(p_sealed) loop
    update exchange.members set sealed = it->>'sealed' where event_id = p_event and user_id = (it->>'user_id')::uuid;
    if not found then raise exception 'Someone left while drawing. Try again.'; end if;
  end loop;
  update exchange.events set status = 'drawn', theme = nullif(p_theme, ''), first_giver = null, first_at = null, first_noticed = false
   where id = p_event;
end $$;
revoke all on function public.ny_internal_apply_draw(uuid, uuid, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.ny_internal_apply_draw(uuid, uuid, jsonb, jsonb, text) to service_role;

create or replace function public.ny_board(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me exchange.participants; ev exchange.events; legacy boolean;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  select * into ev from exchange.events where id = me.event_id;
  legacy := me.read_hash is null;
  return jsonb_build_object('alias',me.alias,'wishlist',me.wishlist,'revealed',me.revealed,'theme',coalesce(ev.theme,'dwarfs'),
    'date',ev.exchange_date,'today',(now() at time zone 'Asia/Manila')::date,'first',ev.first_giver,'first_at',ev.first_at,
    'total',(select count(*) from exchange.participants where event_id = me.event_id),
    'drawn',(select count(*) from exchange.participants where event_id = me.event_id and revealed),
    'board',(select coalesce(jsonb_agg(case when legacy then jsonb_build_object('alias',alias,'wishlist',wishlist) else jsonb_build_object('alias',alias) end
             order by ord, array_position(array['Doc','Grumpy','Happy','Sleepy','Bashful','Sneezy','Dopey'], alias), alias),'[]'::jsonb)
             from exchange.participants where event_id = me.event_id));
end $$;

create or replace function public.ny_event(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m exchange.members; ev exchange.events;
begin
  select * into m from exchange.members where event_id = p_event and user_id = auth.uid();
  if not found then raise exception 'You are not in this event'; end if;
  select * into ev from exchange.events where id = p_event;
  return jsonb_build_object('id',ev.id,'name',ev.name,'budget',ev.budget,'date',ev.exchange_date,'status',ev.status,
    'code',ev.invite_code,'is_creator',ev.created_by = auth.uid(),
    'members',(select count(*) from exchange.members where event_id = p_event),
    'theme',case when ev.status = 'drawn' then coalesce(ev.theme,'dwarfs') end,
    'sealed',m.sealed);
end $$;

drop function if exists public.ny_my_events();
create function public.ny_my_events()
returns table(id uuid, name text, budget text, exchange_date date, status text, is_creator boolean, members int, theme text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.name, e.budget, e.exchange_date, e.status, e.created_by = auth.uid(),
         (select count(*)::int from exchange.members q where q.event_id = e.id),
         case when e.status = 'drawn' then coalesce(e.theme,'dwarfs') end
  from exchange.members m join exchange.events e on e.id = m.event_id
  where m.user_id = auth.uid()
  order by e.created_at desc;
$$;
revoke all on function public.ny_my_events() from public, anon;
grant execute on function public.ny_my_events() to authenticated;

create or replace function public.ny_reset_draw(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update exchange.events set status = 'open', theme = null, first_giver = null, first_at = null, first_noticed = false
   where id = p_event and created_by = auth.uid();
  if not found then raise exception 'Only the creator can reset the draw'; end if;
  delete from exchange.participants where event_id = p_event;
  delete from exchange.messages where event_id = p_event;
  update exchange.members set sealed = null where event_id = p_event;
end $$;
