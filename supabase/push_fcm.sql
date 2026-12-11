-- New Year Draw: Android app push through Firebase Cloud Messaging (applied after push.sql).
-- Like web subscriptions, FCM tokens belong to accounts, never to dwarfs.

create table if not exists exchange.push_fcm (
  token      text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists push_fcm_user_idx on exchange.push_fcm(user_id);
alter table exchange.push_fcm enable row level security;
revoke all on exchange.push_fcm from public, anon, authenticated;

create or replace function public.ny_push_fcm_subscribe(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if coalesce(p_token,'') !~ '^[A-Za-z0-9_:\-]+$' or char_length(p_token) not between 20 and 4096 then raise exception 'Bad token'; end if;
  insert into exchange.push_fcm(token, user_id) values (p_token, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id;
  delete from exchange.push_fcm where user_id = auth.uid() and token in
    (select token from exchange.push_fcm where user_id = auth.uid() order by created_at desc offset 10);
end $$;

create or replace function public.ny_push_fcm_unsubscribe(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from exchange.push_fcm where token = p_token and user_id = auth.uid();
$$;

-- targets now carry both web subscriptions and app tokens
create or replace function public.ny_internal_push_targets(p_event uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', e.name,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
                      from exchange.members m join exchange.push_subs s on s.user_id = m.user_id
                      where m.event_id = e.id), '[]'::jsonb),
    'fcm', coalesce((select jsonb_agg(f.token)
                     from exchange.members m join exchange.push_fcm f on f.user_id = m.user_id
                     where m.event_id = e.id), '[]'::jsonb))
  from exchange.events e where e.id = p_event;
$$;

create or replace function public.ny_internal_push_fcm_drop(p_tokens text[]) returns void
language sql security definer set search_path = '' as $$
  delete from exchange.push_fcm where token = any(p_tokens);
$$;

do $$
declare f text;
begin
  foreach f in array array['ny_push_fcm_subscribe(text)','ny_push_fcm_unsubscribe(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['ny_internal_push_targets(uuid)','ny_internal_push_fcm_drop(text[])'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
