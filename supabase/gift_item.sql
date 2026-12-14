-- The recipient now sees which item their giver marked as ordered/bought (gift_f, the item's fingerprint), so only that
-- item is asked not to change. Still nothing about who the giver is. ny_board is otherwise as in gifts.sql.

create or replace function public.ny_board(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me exchange.participants; ev exchange.events; legacy boolean;
begin
  me := exchange.by_token(p_token);
  if me.alias is null then raise exception 'Your paper is not valid anymore'; end if;
  select * into ev from exchange.events where id = me.event_id;
  legacy := me.read_hash is null;
  return jsonb_build_object('alias',me.alias,'wishlist',exchange.with_marks(me.wishlist, me.cant),'gift',me.gift->>'s','gift_f',me.gift->>'f',
    'revealed',me.revealed,'theme',coalesce(ev.theme,'dwarfs'),
    'date',ev.exchange_date,'today',(now() at time zone 'Asia/Manila')::date,'first',ev.first_giver,'first_at',ev.first_at,
    'total',(select count(*) from exchange.participants where event_id = me.event_id),
    'drawn',(select count(*) from exchange.participants where event_id = me.event_id and revealed),
    'board',(select coalesce(jsonb_agg(case when legacy then jsonb_build_object('alias',alias,'wishlist',wishlist) else jsonb_build_object('alias',alias) end
             order by ord, array_position(array['Doc','Grumpy','Happy','Sleepy','Bashful','Sneezy','Dopey'], alias), alias),'[]'::jsonb)
             from exchange.participants where event_id = me.event_id));
end $$;
