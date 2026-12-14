-- Group chat: a message can be sent as Anonymous. It is saved with alias '?' and nothing about who sent it
-- (no token, no character), so not even the database can tell. The sender's phone remembers its own message ids.

drop function if exists public.ny_send_message(text, text);
create or replace function public.ny_send_message(p_token text, p_body text, p_anon boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; b text := btrim(coalesce(p_body,'')); r exchange.messages;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  if b = '' then raise exception 'Type a message first'; end if;
  insert into exchange.messages(event_id, alias, body)
  values (me.event_id, case when coalesce(p_anon,false) then '?' else me.alias end, left(b,1000)) returning * into r;
  return jsonb_build_object('id',r.id,'alias',r.alias,'body',r.body,'at',r.created_at);
end $$;
revoke all on function public.ny_send_message(text, text, boolean) from public;
grant execute on function public.ny_send_message(text, text, boolean) to anon, authenticated;

-- push for a new chat message: an anonymous one can't be checked against its sender (nothing records it),
-- so any member may ask for a notice about a fresh anonymous message in their own event (still 15 s throttled)
create or replace function public.ny_internal_chat_notice(p_token text, p_msg bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; m exchange.messages; n int;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then return null; end if;
  select * into m from exchange.messages where id = p_msg and event_id = me.event_id
     and (alias = me.alias or (alias = '?' and created_at > now() - interval '1 minute'));
  if m.id is null then return null; end if;
  insert into exchange.push_state(event_id, last_chat) values (me.event_id, now())
  on conflict (event_id) do update set last_chat = now()
    where exchange.push_state.last_chat < now() - interval '15 seconds';
  get diagnostics n = row_count;
  if n = 0 then return null; end if;
  return public.ny_internal_push_targets(me.event_id) || jsonb_build_object('event_id', me.event_id,
    'alias', case when m.alias = '?' then 'Anonymous' else m.alias end, 'body', left(m.body, 140));
end $$;
revoke all on function public.ny_internal_chat_notice(text, bigint) from public, anon, authenticated;
grant execute on function public.ny_internal_chat_notice(text, bigint) to service_role;
