-- New Year Draw: exchange day. On the exchange date (Philippine time) any dwarf can ask the app to pick
-- who gives first; the pick is random, made once, and stored as an alias only (never an account).
-- Then whoever just got a gift gives next: the draw is one circle, so this reaches everyone.

alter table exchange.events add column if not exists first_giver   text;
alter table exchange.events add column if not exists first_at      timestamptz;
alter table exchange.events add column if not exists first_noticed boolean not null default false;

create or replace function public.ny_board(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me exchange.participants; ev exchange.events;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  select * into ev from exchange.events where id = me.event_id;
  return jsonb_build_object('alias',me.alias,'wishlist',me.wishlist,'revealed',me.revealed,
    'date',ev.exchange_date,'today',(now() at time zone 'Asia/Manila')::date,'first',ev.first_giver,'first_at',ev.first_at,
    'board',(select coalesce(jsonb_agg(jsonb_build_object('alias',alias,'wishlist',wishlist,'revealed',revealed)
             order by array_position(array['Doc','Grumpy','Happy','Sleepy','Bashful','Sneezy','Dopey'], alias)),'[]'::jsonb)
             from exchange.participants where event_id = me.event_id));
end $$;

create or replace function public.ny_exchange_start(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; ev exchange.events; a text;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  select * into ev from exchange.events where id = me.event_id for update;
  if ev.first_giver is not null then return jsonb_build_object('first',ev.first_giver,'first_at',ev.first_at); end if;
  if ev.exchange_date is not null and (now() at time zone 'Asia/Manila')::date < ev.exchange_date then
    raise exception 'Wait for the exchange day (%) to pick who gives first', to_char(ev.exchange_date,'FMMonth FMDD, YYYY');
  end if;
  select alias into a from exchange.participants where event_id = ev.id order by random() limit 1;
  update exchange.events set first_giver = a, first_at = now(), first_noticed = false where id = ev.id;
  insert into exchange.messages(event_id, alias, body) values (ev.id, '*',
    '🎁 Gift exchange time! The app picked ' || a || ' to give first. After that, whoever just got a gift gives next, until everyone has given.');
  return jsonb_build_object('first',a,'first_at',now());
end $$;

-- push: only the first call after a pick gets targets, so the group hears about it once
create or replace function public.ny_internal_exchange_notice(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; f text;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then return null; end if;
  update exchange.events set first_noticed = true
   where id = me.event_id and first_giver is not null and not first_noticed returning first_giver into f;
  if f is null then return null; end if;
  return public.ny_internal_push_targets(me.event_id) || jsonb_build_object('event_id', me.event_id, 'first', f);
end $$;

create or replace function public.ny_reset_draw(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update exchange.events set status = 'open', first_giver = null, first_at = null, first_noticed = false
   where id = p_event and created_by = auth.uid();
  if not found then raise exception 'Only the creator can reset the draw'; end if;
  delete from exchange.participants where event_id = p_event;
  delete from exchange.messages where event_id = p_event;
  update exchange.members set sealed = null where event_id = p_event;
end $$;

revoke all on function public.ny_exchange_start(text) from public;
grant execute on function public.ny_exchange_start(text) to anon, authenticated;
revoke all on function public.ny_internal_exchange_notice(text) from public, anon, authenticated;
grant execute on function public.ny_internal_exchange_notice(text) to service_role;
