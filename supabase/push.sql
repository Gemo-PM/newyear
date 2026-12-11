-- New Year Draw: website push notifications (applied after schema.sql).
-- Subscriptions belong to accounts, never to dwarfs. Chat notices go to every member of the
-- event (the sender's own device hides it), so nothing here links an account to an alias.

create table if not exists exchange.push_subs (
  endpoint   text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subs_user_idx on exchange.push_subs(user_id);

-- VAPID key pair, made by the notify Edge Function on first use; only the service role can read it
create table if not exists exchange.push_keys (
  id   int primary key default 1 check (id = 1),
  pub  text not null,
  priv text not null
);

-- at most one chat notice per event every few seconds
create table if not exists exchange.push_state (
  event_id  uuid primary key references exchange.events(id) on delete cascade,
  last_chat timestamptz not null
);

alter table exchange.push_subs enable row level security;
alter table exchange.push_keys enable row level security;
alter table exchange.push_state enable row level security;
revoke all on exchange.push_subs, exchange.push_keys, exchange.push_state from public, anon, authenticated;

create or replace function public.ny_push_subscribe(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000 or char_length(p_p256dh) > 200 or char_length(p_auth) > 100 then
    raise exception 'Bad subscription'; end if;
  insert into exchange.push_subs(endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  -- keep it tidy: at most 10 devices per account
  delete from exchange.push_subs where user_id = auth.uid() and endpoint in
    (select endpoint from exchange.push_subs where user_id = auth.uid() order by created_at desc offset 10);
end $$;

create or replace function public.ny_push_unsubscribe(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from exchange.push_subs where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- ---------- service role only (notify / start-draw Edge Functions) ----------
create or replace function public.ny_internal_push_keys() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('pub', pub, 'priv', priv) from exchange.push_keys where id = 1;
$$;

create or replace function public.ny_internal_push_set_keys(p_pub text, p_priv text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into exchange.push_keys(id, pub, priv) values (1, p_pub, p_priv) on conflict (id) do nothing;
  return (select jsonb_build_object('pub', pub, 'priv', priv) from exchange.push_keys where id = 1);
end $$;

create or replace function public.ny_internal_push_targets(p_event uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', e.name,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
                      from exchange.members m join exchange.push_subs s on s.user_id = m.user_id
                      where m.event_id = e.id), '[]'::jsonb))
  from exchange.events e where e.id = p_event;
$$;

-- Called after a dwarf sends a message. Returns null when throttled or not valid.
create or replace function public.ny_internal_chat_notice(p_token text, p_msg bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; m exchange.messages; n int;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then return null; end if;
  select * into m from exchange.messages where id = p_msg and event_id = me.event_id and alias = me.alias;
  if m.id is null then return null; end if;
  insert into exchange.push_state(event_id, last_chat) values (me.event_id, now())
  on conflict (event_id) do update set last_chat = now()
    where exchange.push_state.last_chat < now() - interval '15 seconds';
  get diagnostics n = row_count;
  if n = 0 then return null; end if;
  return public.ny_internal_push_targets(me.event_id) || jsonb_build_object('event_id', me.event_id, 'alias', m.alias, 'body', left(m.body, 140));
end $$;

create or replace function public.ny_internal_push_drop(p_endpoints text[]) returns void
language sql security definer set search_path = '' as $$
  delete from exchange.push_subs where endpoint = any(p_endpoints);
$$;

do $$
declare f text;
begin
  foreach f in array array['ny_push_subscribe(text,text,text)','ny_push_unsubscribe(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['ny_internal_push_keys()','ny_internal_push_set_keys(text,text)','ny_internal_push_targets(uuid)',
    'ny_internal_chat_notice(text,bigint)','ny_internal_push_drop(text[])'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
