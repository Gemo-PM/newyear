-- New Year Draw v2: Seven Dwarfs aliases, private picks, alias group chat.
--
-- PRIVACY: nothing stored here links a person to their dwarf.
--   members       who joined which event (+ a sealed paper only that person can open)
--   participants  dwarf rows (alias, wishlist) with NO user id, only a hash of a secret token
--   messages      chat lines signed by alias only
-- The token for a dwarf exists only inside the sealed paper, encrypted with the member's
-- own public key. The matching private key is stored encrypted with the member's password,
-- which the server never sees. Picks (who gives to whom) are only inside the sealed papers.
-- Tables sit in the private `exchange` schema, which the API never exposes.

create schema if not exists exchange;
revoke all on schema exchange from public, anon, authenticated;

create table if not exists exchange.events (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 1 and 60),
  budget        text not null default '' check (char_length(budget) <= 20),
  exchange_date date,
  invite_code   text not null unique,
  status        text not null default 'open' check (status in ('open','drawn')),
  created_by    uuid not null references auth.users(id) on delete cascade,
  created_at    timestamptz not null default now()
);

-- Each person's key pair. enc_priv is the private key encrypted in the browser
-- with a key derived from their password (PBKDF2 + AES-GCM).
create table if not exists exchange.user_keys (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  pub      jsonb not null,
  salt     text not null,
  iv       text not null,
  enc_priv text not null
);

create table if not exists exchange.members (
  event_id uuid not null references exchange.events(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  sealed   text,
  primary key (event_id, user_id)
);

create table if not exists exchange.participants (
  event_id   uuid not null references exchange.events(id) on delete cascade,
  alias      text not null check (alias in ('Doc','Grumpy','Happy','Sleepy','Bashful','Sneezy','Dopey')),
  token_hash text not null unique,
  wishlist   jsonb not null default '[]'::jsonb,
  revealed   boolean not null default false,
  primary key (event_id, alias)
);

create table if not exists exchange.messages (
  id         bigint generated always as identity primary key,
  event_id   uuid not null references exchange.events(id) on delete cascade,
  alias      text not null,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists messages_event_idx on exchange.messages(event_id, id);

alter table exchange.events enable row level security;
alter table exchange.user_keys enable row level security;
alter table exchange.members enable row level security;
alter table exchange.participants enable row level security;
alter table exchange.messages enable row level security;
revoke all on all tables in schema exchange from public, anon, authenticated;

-- ---------- helpers ----------
create or replace function exchange.new_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random()*32)::int, 1), '')
  from generate_series(1,6);
$$;

create or replace function exchange.by_token(p_token text) returns exchange.participants
language sql stable set search_path = '' as $$
  select p.* from exchange.participants p
   where p.token_hash = encode(sha256(convert_to(coalesce(p_token,''),'UTF8')),'hex');
$$;

create or replace function exchange.clean_wishlist(p jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare out jsonb := '[]'::jsonb; it jsonb; t text; u text; n text;
begin
  if p is null or jsonb_typeof(p) <> 'array' then raise exception 'Wishlist must be a list'; end if;
  if jsonb_array_length(p) > 25 then raise exception 'Up to 25 items only'; end if;
  for it in select * from jsonb_array_elements(p) loop
    t := left(btrim(coalesce(it->>'t','')), 120);
    u := left(btrim(coalesce(it->>'u','')), 500);
    n := left(btrim(coalesce(it->>'n','')), 200);
    if t = '' then continue; end if;
    if u <> '' and u !~* '^https://' then u := ''; end if;
    out := out || jsonb_build_array(jsonb_build_object('t',t,'u',u,'n',n));
  end loop;
  return out;
end $$;

-- ---------- signed-in API (knows who you are, never your dwarf) ----------
create or replace function public.ny_get_keys() returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(k) - 'user_id' from exchange.user_keys k where k.user_id = auth.uid();
$$;

create or replace function public.ny_set_keys(p_pub jsonb, p_salt text, p_iv text, p_enc_priv text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into exchange.user_keys(user_id, pub, salt, iv, enc_priv) values (auth.uid(), p_pub, p_salt, p_iv, p_enc_priv)
  on conflict (user_id) do update set pub = excluded.pub, salt = excluded.salt, iv = excluded.iv, enc_priv = excluded.enc_priv;
end $$;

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
  if n >= 7 then raise exception 'This event is full (7 dwarfs max)'; end if;
  insert into exchange.members(event_id, user_id) values (ev.id, auth.uid());
  return ev.id;
end $$;

create or replace function public.ny_create_event(p_name text, p_budget text default '', p_date date default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e uuid; code text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  loop
    code := exchange.new_code();
    exit when not exists (select 1 from exchange.events where invite_code = code);
  end loop;
  insert into exchange.events(name, budget, exchange_date, invite_code, created_by)
  values (left(btrim(p_name),60), left(btrim(coalesce(p_budget,'')),20), p_date, code, auth.uid())
  returning id into e;
  perform public.ny_join_event(code);   -- the creator plays too
  return e;
end $$;

create or replace function public.ny_my_events()
returns table(id uuid, name text, budget text, exchange_date date, status text, is_creator boolean, members int)
language sql stable security definer set search_path = '' as $$
  select e.id, e.name, e.budget, e.exchange_date, e.status, e.created_by = auth.uid(),
         (select count(*)::int from exchange.members q where q.event_id = e.id)
  from exchange.members m join exchange.events e on e.id = m.event_id
  where m.user_id = auth.uid()
  order by e.created_at desc;
$$;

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
    'sealed',m.sealed);
end $$;

create or replace function public.ny_update_event(p_event uuid, p_name text, p_budget text, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update exchange.events set name = left(btrim(p_name),60), budget = left(btrim(coalesce(p_budget,'')),20), exchange_date = p_date
   where id = p_event and created_by = auth.uid();
  if not found then raise exception 'Only the creator can edit this event'; end if;
end $$;

create or replace function public.ny_reset_draw(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update exchange.events set status = 'open' where id = p_event and created_by = auth.uid();
  if not found then raise exception 'Only the creator can reset the draw'; end if;
  delete from exchange.participants where event_id = p_event;
  delete from exchange.messages where event_id = p_event;
  update exchange.members set sealed = null where event_id = p_event;
end $$;

create or replace function public.ny_leave_event(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare ev exchange.events;
begin
  select * into ev from exchange.events where id = p_event;
  if ev.status <> 'open' then raise exception 'You can only leave before the draw starts'; end if;
  if ev.created_by = auth.uid() then raise exception 'The creator can delete the event instead'; end if;
  delete from exchange.members where event_id = p_event and user_id = auth.uid();
end $$;

create or replace function public.ny_delete_event(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from exchange.events where id = p_event and created_by = auth.uid();
  if not found then raise exception 'Only the creator can delete this event'; end if;
end $$;

-- ---------- dwarf API: called WITHOUT a sign-in, using the secret token from the sealed paper ----------
create or replace function public.ny_board(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me exchange.participants;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  return jsonb_build_object('alias',me.alias,'wishlist',me.wishlist,'revealed',me.revealed,
    'board',(select coalesce(jsonb_agg(jsonb_build_object('alias',alias,'wishlist',wishlist,'revealed',revealed)
             order by array_position(array['Doc','Grumpy','Happy','Sleepy','Bashful','Sneezy','Dopey'], alias)),'[]'::jsonb)
             from exchange.participants where event_id = me.event_id));
end $$;

create or replace function public.ny_reveal(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update exchange.participants set revealed = true
   where token_hash = encode(sha256(convert_to(coalesce(p_token,''),'UTF8')),'hex');
  if not found then raise exception 'Your paper is not valid anymore'; end if;
end $$;

create or replace function public.ny_set_wishlist(p_token text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; w jsonb;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  w := exchange.clean_wishlist(p_items);
  update exchange.participants set wishlist = w where token_hash = me.token_hash;
  return w;
end $$;

create or replace function public.ny_messages(p_token text, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me exchange.participants;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'alias',alias,'body',body,'at',created_at) order by id),'[]'::jsonb)
          from (select * from exchange.messages where event_id = me.event_id and id > coalesce(p_after,0) order by id desc limit 200) x);
end $$;

create or replace function public.ny_send_message(p_token text, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; b text := btrim(coalesce(p_body,'')); r exchange.messages;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  if b = '' then raise exception 'Type a message first'; end if;
  insert into exchange.messages(event_id, alias, body) values (me.event_id, me.alias, left(b,1000)) returning * into r;
  return jsonb_build_object('id',r.id,'alias',r.alias,'body',r.body,'at',r.created_at);
end $$;

-- ---------- used only by the start-draw Edge Function (service role) ----------
create or replace function public.ny_internal_draw_inputs(p_event uuid, p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ev exchange.events; out jsonb;
begin
  select * into ev from exchange.events where id = p_event;
  if ev.id is null or ev.created_by <> p_user then raise exception 'Only the creator can start the draw'; end if;
  if ev.status <> 'open' then raise exception 'The draw has already started'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('user_id',m.user_id,'pub',k.pub)),'[]'::jsonb) into out
    from exchange.members m join exchange.user_keys k on k.user_id = m.user_id where m.event_id = p_event;
  if jsonb_array_length(out) < 3 then raise exception 'You need at least 3 people'; end if;
  if jsonb_array_length(out) <> (select count(*) from exchange.members where event_id = p_event) then
    raise exception 'Someone has not finished setting up their account. Ask them to sign in again.'; end if;
  return out;
end $$;

create or replace function public.ny_internal_apply_draw(p_event uuid, p_user uuid, p_participants jsonb, p_sealed jsonb) returns void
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
  -- inserted in alias order so row order says nothing about who is who
  for it in select x from jsonb_array_elements(p_participants) x
            order by array_position(array['Doc','Grumpy','Happy','Sleepy','Bashful','Sneezy','Dopey'], x->>'alias') loop
    insert into exchange.participants(event_id, alias, token_hash) values (p_event, it->>'alias', it->>'token_hash');
  end loop;
  for it in select * from jsonb_array_elements(p_sealed) loop
    update exchange.members set sealed = it->>'sealed' where event_id = p_event and user_id = (it->>'user_id')::uuid;
    if not found then raise exception 'Someone left while drawing. Try again.'; end if;
  end loop;
  update exchange.events set status = 'drawn' where id = p_event;
end $$;

-- ---------- permissions ----------
do $$
declare f text;
begin
  foreach f in array array['ny_get_keys()','ny_set_keys(jsonb,text,text,text)','ny_join_event(text)','ny_create_event(text,text,date)',
    'ny_my_events()','ny_event(uuid)','ny_update_event(uuid,text,text,date)','ny_reset_draw(uuid)','ny_leave_event(uuid)','ny_delete_event(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['ny_board(text)','ny_reveal(text)','ny_set_wishlist(text,jsonb)','ny_messages(text,bigint)','ny_send_message(text,text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
  foreach f in array array['ny_internal_draw_inputs(uuid,uuid)','ny_internal_apply_draw(uuid,uuid,jsonb,jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
revoke all on all functions in schema exchange from public, anon, authenticated;
