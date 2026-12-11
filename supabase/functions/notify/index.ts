// Website push notifications.
//   {kind:'key'}               -> {pub}  the public VAPID key (made on first use)
//   {kind:'chat', token, id}   -> tells every member of the dwarf's event that a new message arrived
// Called without a sign-in, like the other dwarf actions, so it never learns who the sender is.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { sendPush, sendFcm, makeVapidKeys } from './push.js';

const SUBJECT = 'https://newyear-draw.jmsmemoracion.workers.dev';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const SA = (() => { try { return JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') || 'null'); } catch { return null; } })();
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function vapidKeys() {
  const { data } = await admin.rpc('ny_internal_push_keys');
  if (data) return data;
  const k = await makeVapidKeys();
  const { data: saved, error } = await admin.rpc('ny_internal_push_set_keys', { p_pub: k.pub, p_priv: k.priv });
  if (error) throw error;
  return saved;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }
  try {
    if (body.kind === 'key') return json({ pub: (await vapidKeys()).pub });
    if (body.kind === 'chat') {
      if (typeof body.token !== 'string' || !Number.isInteger(body.id)) return json({ error: 'Bad request' }, 400);
      const { data: n } = await admin.rpc('ny_internal_chat_notice', { p_token: body.token, p_msg: body.id });
      if (!n || (!n.subs.length && !n.fcm?.length)) return json({ sent: 0 });
      const msg = { title: `💬 ${n.name}`, body: `${n.alias}: ${n.body}`, url: `?t=chat&e=${n.event_id}`, tag: `chat-${n.event_id}` };
      const [web, app] = await Promise.allSettled([
        n.subs.length ? sendPush(n.subs, msg, await vapidKeys(), SUBJECT) : [],
        sendFcm(n.fcm || [], msg, SA)]);
      if (web.status === 'fulfilled' && web.value.length) await admin.rpc('ny_internal_push_drop', { p_endpoints: web.value });
      if (app.status === 'fulfilled' && app.value.length) await admin.rpc('ny_internal_push_fcm_drop', { p_tokens: app.value });
      return json({ ok: true });
    }
    return json({ error: 'Unknown request' }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
