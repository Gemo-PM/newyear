-- Reveal show (exchange day). The creator opens the show on a big screen; that device makes an RSA key pair and keeps
-- the private key to itself. On the exchange date each dwarf "gets ready": their phone seals {name, photo, pick} to the
-- screen's public key and uploads it with the dwarf token, so the database only ever holds sealed packets.
-- The screen opens them and reveals people one at a time; only what it has already shown is published in the clear
-- (show_reveals), so phones can follow along. Nothing here holds an account id.

create table if not exists exchange.show (
  event_id uuid primary key references exchange.events(id) on delete cascade,
  pub jsonb not null,                       -- the screen's RSA-OAEP public key (JWK)
  now jsonb not null default '{}'::jsonb,   -- what the screen shows right now: {k, g, r}
  opened_at timestamptz not null default now()
);
create table if not exists exchange.show_packets (
  event_id uuid not null references exchange.events(id) on delete cascade,
  alias text not null,
  enc text not null check (char_length(enc) <= 600000),
  at timestamptz not null default now(),
  primary key (event_id, alias)
);
create table if not exists exchange.show_reveals (
  event_id uuid not null references exchange.events(id) on delete cascade,
  alias text not null,
  name text not null check (char_length(name) between 1 and 40),
  photo text check (photo is null or (char_length(photo) <= 300000 and photo like 'data:image/jpeg;base64,%')),
  ord int not null,
  primary key (event_id, alias)
);
alter table exchange.show enable row level security;
alter table exchange.show_packets enable row level security;
alter table exchange.show_reveals enable row level security;

-- the exchange date has come (Asia/Manila); no date set means the show cannot start
create or replace function exchange.show_day(ev exchange.events) returns boolean
language sql stable set search_path = '' as $$
  select ev.exchange_date is not null and (now() at time zone 'Asia/Manila')::date >= ev.exchange_date
$$;

-- creator, on the big screen: open (or move) the show to this device's key. A new key drops the old packets.
create or replace function public.ny_show_open(p_event uuid, p_pub jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ev exchange.events; s exchange.show;
begin
  select * into ev from exchange.events where id = p_event and created_by = auth.uid();
  if not found then raise exception 'Only the creator can run the reveal show'; end if;
  if ev.status <> 'drawn' then raise exception 'Start the draw first'; end if;
  if ev.exchange_date is null then raise exception 'Set the exchange date first'; end if;
  if not exchange.show_day(ev) then raise exception 'The reveal show opens on the exchange day (%)', to_char(ev.exchange_date,'FMMonth FMDD, YYYY'); end if;
  if p_pub is null or p_pub->>'kty' <> 'RSA' or p_pub ? 'd' then raise exception 'Bad key'; end if;
  select * into s from exchange.show where event_id = p_event for update;
  if s.event_id is null then
    insert into exchange.show(event_id, pub) values (p_event, p_pub);
  elsif s.pub <> p_pub then
    update exchange.show set pub = p_pub, opened_at = now() where event_id = p_event;
    delete from exchange.show_packets where event_id = p_event;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- creator: the sealed packets the screen does not have yet
create or replace function public.ny_show_packets(p_event uuid, p_have text[] default '{}') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from exchange.events where id = p_event and created_by = auth.uid()) then
    raise exception 'Only the creator can run the reveal show'; end if;
  return jsonb_build_object(
    'total', (select count(*) from exchange.participants where event_id = p_event),
    'packets', (select coalesce(jsonb_agg(jsonb_build_object('alias', alias, 'enc', enc)), '[]'::jsonb)
                from exchange.show_packets where event_id = p_event and not (alias = any(coalesce(p_have,'{}')))),
    'ready', (select coalesce(jsonb_agg(alias), '[]'::jsonb) from exchange.show_packets where event_id = p_event));
end $$;

-- creator: publish what the screen shows now, and a person it just revealed
create or replace function public.ny_show_publish(p_event uuid, p_now jsonb, p_reveal jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from exchange.events where id = p_event and created_by = auth.uid()) then
    raise exception 'Only the creator can run the reveal show'; end if;
  update exchange.show set now = coalesce(p_now, '{}'::jsonb) where event_id = p_event;
  if p_reveal is not null then
    if not exists (select 1 from exchange.participants where event_id = p_event and alias = p_reveal->>'a') then
      raise exception 'Unknown character'; end if;
    insert into exchange.show_reveals(event_id, alias, name, photo, ord)
    values (p_event, p_reveal->>'a', left(btrim(p_reveal->>'n'), 40), nullif(p_reveal->>'p', ''),
            (select count(*) from exchange.show_reveals where event_id = p_event))
    on conflict (event_id, alias) do nothing;
  end if;
end $$;

-- a dwarf's phone: is the show open, its key, whether my packet is in, and what has been revealed so far
create or replace function public.ny_show_state(p_token text, p_have int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me exchange.participants; ev exchange.events; s exchange.show;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  select * into ev from exchange.events where id = me.event_id;
  select * into s from exchange.show where event_id = me.event_id;
  return jsonb_build_object('day', exchange.show_day(ev), 'open', s.event_id is not null, 'pub', s.pub, 'now', s.now,
    'ready', exists (select 1 from exchange.show_packets where event_id = me.event_id and alias = me.alias),
    'count', (select count(*) from exchange.show_reveals where event_id = me.event_id),
    'reveals', (select coalesce(jsonb_agg(jsonb_build_object('a', alias, 'n', name, 'p', photo, 'o', ord) order by ord), '[]'::jsonb)
                from exchange.show_reveals where event_id = me.event_id and ord >= coalesce(p_have, 0)));
end $$;

-- a dwarf's phone: hand in my sealed packet (only on the exchange day, once the screen is open)
create or replace function public.ny_show_ready(p_token text, p_enc text) returns void
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; ev exchange.events;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  select * into ev from exchange.events where id = me.event_id;
  if not exchange.show_day(ev) then raise exception 'Getting ready opens on the exchange day'; end if;
  if not exists (select 1 from exchange.show where event_id = me.event_id) then raise exception 'Wait for the creator to open the reveal show'; end if;
  if p_enc is null or char_length(p_enc) > 600000 then raise exception 'That photo is too big'; end if;
  insert into exchange.show_packets(event_id, alias, enc) values (me.event_id, me.alias, p_enc)
  on conflict (event_id, alias) do update set enc = excluded.enc, at = now();
end $$;

create or replace function public.ny_reset_draw(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update exchange.events set status = 'open', theme = null, first_giver = null, first_at = null, first_noticed = false
   where id = p_event and created_by = auth.uid();
  if not found then raise exception 'Only the creator can reset the draw'; end if;
  delete from exchange.participants where event_id = p_event;
  delete from exchange.messages where event_id = p_event;
  delete from exchange.show where event_id = p_event;
  delete from exchange.show_packets where event_id = p_event;
  delete from exchange.show_reveals where event_id = p_event;
  update exchange.members set sealed = null where event_id = p_event;
end $$;

revoke all on function public.ny_show_open(uuid,jsonb) from public, anon;
revoke all on function public.ny_show_packets(uuid,text[]) from public, anon;
revoke all on function public.ny_show_publish(uuid,jsonb,jsonb) from public, anon;
grant execute on function public.ny_show_open(uuid,jsonb) to authenticated;
grant execute on function public.ny_show_packets(uuid,text[]) to authenticated;
grant execute on function public.ny_show_publish(uuid,jsonb,jsonb) to authenticated;
revoke all on function public.ny_show_state(text,int) from public;
revoke all on function public.ny_show_ready(text,text) from public;
grant execute on function public.ny_show_state(text,int) to anon, authenticated;
grant execute on function public.ny_show_ready(text,text) to anon, authenticated;
