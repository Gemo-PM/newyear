-- New Year Draw: close side channels that could give away who is behind a dwarf.
--  * ny_board no longer lists other dwarfs' wishlists or who has drawn: only aliases, and a total "drawn" count.
--  * Each dwarf gets a random "read key". Only the hash is stored; the key itself is sealed in the paper of the
--    person who gives to that dwarf. ny_recipient(token, key) returns that one wishlist, so the server still
--    never learns who gives to whom, and nobody can read (or watch changes in) any other wishlist.
--  * Draws made before this have no read keys; for them ny_board still returns the wishlists (legacy) until reset.

alter table exchange.participants add column if not exists read_hash text unique;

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
    insert into exchange.participants(event_id, alias, token_hash, read_hash)
    values (p_event, it->>'alias', it->>'token_hash', nullif(it->>'read_hash',''));
  end loop;
  for it in select * from jsonb_array_elements(p_sealed) loop
    update exchange.members set sealed = it->>'sealed' where event_id = p_event and user_id = (it->>'user_id')::uuid;
    if not found then raise exception 'Someone left while drawing. Try again.'; end if;
  end loop;
  update exchange.events set status = 'drawn', first_giver = null, first_at = null, first_noticed = false where id = p_event;
end $$;

create or replace function public.ny_board(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me exchange.participants; ev exchange.events; legacy boolean;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  select * into ev from exchange.events where id = me.event_id;
  legacy := me.read_hash is null;
  return jsonb_build_object('alias',me.alias,'wishlist',me.wishlist,'revealed',me.revealed,
    'date',ev.exchange_date,'today',(now() at time zone 'Asia/Manila')::date,'first',ev.first_giver,'first_at',ev.first_at,
    'total',(select count(*) from exchange.participants where event_id = me.event_id),
    'drawn',(select count(*) from exchange.participants where event_id = me.event_id and revealed),
    'board',(select coalesce(jsonb_agg(case when legacy then jsonb_build_object('alias',alias,'wishlist',wishlist) else jsonb_build_object('alias',alias) end
             order by array_position(array['Doc','Grumpy','Happy','Sleepy','Bashful','Sneezy','Dopey'], alias)),'[]'::jsonb)
             from exchange.participants where event_id = me.event_id));
end $$;

create or replace function public.ny_recipient(p_token text, p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me exchange.participants; r exchange.participants;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  select * into r from exchange.participants
   where event_id = me.event_id and read_hash = encode(sha256(convert_to(coalesce(p_key,''),'UTF8')),'hex');
  if r.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  return jsonb_build_object('alias',r.alias,'wishlist',r.wishlist);
end $$;

revoke all on function public.ny_recipient(text,text) from public;
grant execute on function public.ny_recipient(text,text) to anon, authenticated;
