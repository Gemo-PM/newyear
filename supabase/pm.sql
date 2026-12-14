-- Private line between a giver and their pick. One thread per pick, stored under the pick's alias only:
-- nothing records who the giver is (the giver proves it with the read key from their paper, like ny_gift_mark),
-- so the pick talks to "Your giver" without ever learning their character, and not even the database knows it.

create table if not exists exchange.pm (
  id         bigint generated always as identity primary key,
  event_id   uuid not null references exchange.events(id) on delete cascade,
  rcpt       text not null,               -- the pick's alias: the thread
  from_giver boolean not null,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists pm_thread_idx on exchange.pm(event_id, rcpt, id);
alter table exchange.pm enable row level security;
revoke all on exchange.pm from public, anon, authenticated;

-- the pick of the paper whose read key this is (null if the key doesn't belong to someone in the same event)
create or replace function exchange.pick_of(me exchange.participants, p_key text) returns exchange.participants
language sql stable set search_path = '' as $$
  select r.* from exchange.participants r
   where r.event_id = me.event_id and p_key is not null
     and r.read_hash = encode(sha256(convert_to(p_key,'UTF8')),'hex')
$$;

-- both threads of one paper: 'giver' (with your giver: you are the pick) and 'pick' (with your pick, needs p_key)
create or replace function public.ny_pm(p_token text, p_key text, p_after_giver bigint default 0, p_after_pick bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me exchange.participants; r exchange.participants;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  r := exchange.pick_of(me, p_key);
  return jsonb_build_object(
    'giver', (select coalesce(jsonb_agg(jsonb_build_object('id',id,'g',from_giver,'body',body,'at',created_at) order by id),'[]'::jsonb)
              from (select * from exchange.pm where event_id = me.event_id and rcpt = me.alias and id > coalesce(p_after_giver,0) order by id desc limit 300) x),
    'pick', case when r.alias is null then null else
            (select coalesce(jsonb_agg(jsonb_build_object('id',id,'g',from_giver,'body',body,'at',created_at) order by id),'[]'::jsonb)
              from (select * from exchange.pm where event_id = me.event_id and rcpt = r.alias and id > coalesce(p_after_pick,0) order by id desc limit 300) x) end);
end $$;

-- p_to: 'pick' (you write to your pick as "Your giver", needs p_key) or 'giver' (you write to your giver)
create or replace function public.ny_pm_send(p_token text, p_key text, p_to text, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; r exchange.participants; b text := btrim(coalesce(p_body,'')); m exchange.pm;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  if b = '' then raise exception 'Type a message first'; end if;
  if p_to = 'pick' then
    r := exchange.pick_of(me, p_key);
    if r.alias is null then raise exception 'Your paper is not valid anymore'; end if;
    insert into exchange.pm(event_id, rcpt, from_giver, body) values (me.event_id, r.alias, true, left(b,1000)) returning * into m;
  elsif p_to = 'giver' then
    insert into exchange.pm(event_id, rcpt, from_giver, body) values (me.event_id, me.alias, false, left(b,1000)) returning * into m;
  else raise exception 'Unknown chat'; end if;
  return jsonb_build_object('id',m.id,'g',m.from_giver,'body',m.body,'at',m.created_at);
end $$;

revoke all on function public.ny_pm(text,text,bigint,bigint) from public;
revoke all on function public.ny_pm_send(text,text,text,text) from public;
grant execute on function public.ny_pm(text,text,bigint,bigint) to anon, authenticated;
grant execute on function public.ny_pm_send(text,text,text,text) to anon, authenticated;
revoke all on function exchange.pick_of(exchange.participants,text) from public, anon, authenticated;

-- resetting the draw also clears private messages
create or replace function public.ny_reset_draw(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update exchange.events set status = 'open', theme = null, first_giver = null, first_at = null, first_noticed = false
   where id = p_event and created_by = auth.uid();
  if not found then raise exception 'Only the creator can reset the draw'; end if;
  delete from exchange.participants where event_id = p_event;
  delete from exchange.messages where event_id = p_event;
  delete from exchange.pm where event_id = p_event;
  delete from exchange.show where event_id = p_event;
  delete from exchange.show_packets where event_id = p_event;
  delete from exchange.show_reveals where event_id = p_event;
  update exchange.members set sealed = null where event_id = p_event;
end $$;
