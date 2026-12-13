-- Gift marks: the giver can mark an item of their pick's wishlist as ordered, bought, or "I can't get this" (with a reason).
-- The giver acts with their own dwarf token plus the read key from their paper (the same proof ny_recipient uses), so only
-- the one person who gives to a dwarf can mark that dwarf's items, and nothing links the mark to an account.
-- The dwarf (recipient) sees only: that their gift was ordered/bought (not which item), and per item the "can't get" reason.
-- Marks are tied to an item fingerprint, so a "can't get" tag goes away when the recipient edits or removes that item.

alter table exchange.participants add column if not exists gift jsonb;                 -- {"s":"ordered"|"bought","f":fingerprint}
alter table exchange.participants add column if not exists cant jsonb not null default '{}'::jsonb; -- {fingerprint: reason}

create or replace function exchange.item_fp(it jsonb) returns text
language sql immutable set search_path = '' as $$
  select left(md5(coalesce(it->>'t','') || chr(31) || coalesce(it->>'u','') || chr(31) || coalesce(it->>'n','')), 16)
$$;

-- wishlist items with their fingerprint (f) and, when set, the giver's "can't get" reason (x)
create or replace function exchange.with_marks(w jsonb, c jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(case when coalesce(c,'{}'::jsonb) ? exchange.item_fp(it)
           then it || jsonb_build_object('f', exchange.item_fp(it), 'x', c->>exchange.item_fp(it))
           else it || jsonb_build_object('f', exchange.item_fp(it)) end order by i), '[]'::jsonb)
  from jsonb_array_elements(coalesce(w,'[]'::jsonb)) with ordinality as e(it, i)
$$;

create or replace function public.ny_set_wishlist(p_token text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; w jsonb; c jsonb;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  w := exchange.clean_wishlist(p_items);
  -- a "can't get" tag only stays on an item that is still there unchanged
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into c from jsonb_each(me.cant) as x(k, v)
   where k in (select exchange.item_fp(it) from jsonb_array_elements(w) it);
  update exchange.participants set wishlist = w, cant = c where token_hash = me.token_hash;
  return exchange.with_marks(w, c);
end $$;

create or replace function public.ny_board(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me exchange.participants; ev exchange.events; legacy boolean;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  select * into ev from exchange.events where id = me.event_id;
  legacy := me.read_hash is null;
  return jsonb_build_object('alias',me.alias,'wishlist',exchange.with_marks(me.wishlist, me.cant),'gift',me.gift->>'s',
    'revealed',me.revealed,'theme',coalesce(ev.theme,'dwarfs'),
    'date',ev.exchange_date,'today',(now() at time zone 'Asia/Manila')::date,'first',ev.first_giver,'first_at',ev.first_at,
    'total',(select count(*) from exchange.participants where event_id = me.event_id),
    'drawn',(select count(*) from exchange.participants where event_id = me.event_id and revealed),
    'board',(select coalesce(jsonb_agg(case when legacy then jsonb_build_object('alias',alias,'wishlist',wishlist) else jsonb_build_object('alias',alias) end
             order by ord, array_position(array['Doc','Grumpy','Happy','Sleepy','Bashful','Sneezy','Dopey'], alias), alias),'[]'::jsonb)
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
  return jsonb_build_object('alias',r.alias,'wishlist',exchange.with_marks(r.wishlist, r.cant),'gift',r.gift);
end $$;

-- p_state: 'ordered' | 'bought' | 'cant' (with p_reason) | 'clear'
create or replace function public.ny_gift_mark(p_token text, p_key text, p_fp text, p_state text, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me exchange.participants; r exchange.participants; g jsonb; c jsonb;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  select * into r from exchange.participants
   where event_id = me.event_id and read_hash = encode(sha256(convert_to(coalesce(p_key,''),'UTF8')),'hex') for update;
  if r.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  g := r.gift; c := r.cant;
  if p_state = 'clear' then
    c := c - coalesce(p_fp,'');
    if g->>'f' = p_fp then g := null; end if;
  else
    if p_fp is null or not exists (select 1 from jsonb_array_elements(r.wishlist) it where exchange.item_fp(it) = p_fp) then
      raise exception 'That item was changed or removed. Check the wishlist again.'; end if;
    if p_state in ('ordered','bought') then
      g := jsonb_build_object('s', p_state, 'f', p_fp); c := c - p_fp;
    elsif p_state = 'cant' then
      if p_reason is null or p_reason not in ('stock','budget','area','link','details') then raise exception 'Pick a reason'; end if;
      c := c || jsonb_build_object(p_fp, p_reason);
      if g->>'f' = p_fp then g := null; end if;
    else raise exception 'Unknown mark'; end if;
  end if;
  update exchange.participants set gift = g, cant = c where token_hash = r.token_hash;
  return jsonb_build_object('alias',r.alias,'wishlist',exchange.with_marks(r.wishlist, c),'gift',g);
end $$;
revoke all on function public.ny_gift_mark(text,text,text,text,text) from public;
grant execute on function public.ny_gift_mark(text,text,text,text,text) to anon, authenticated;
