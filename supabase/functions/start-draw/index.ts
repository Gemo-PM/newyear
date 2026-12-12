import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { makeDraw } from './draw.js';
import { sendPush, sendFcm } from './push.js';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await admin.auth.getUser(jwt);
  if (!u?.user) return json({ error: 'Sign in first' }, 401);
  let eventId = '', theme = 'dwarfs';
  try { const b = await req.json(); eventId = b.event_id; if (typeof b.theme === 'string' && b.theme) theme = b.theme; } catch { /* handled below */ }
  if (!eventId) return json({ error: 'Missing event' }, 400);

  const { data: members, error: e1 } = await admin.rpc('ny_internal_draw_inputs', { p_event: eventId, p_user: u.user.id });
  if (e1) return json({ error: e1.message }, 400);
  let draw;
  try { draw = await makeDraw(members, theme); } catch (e) { return json({ error: (e as Error).message }, 400); }
  const { error: e2 } = await admin.rpc('ny_internal_apply_draw', {
    p_event: eventId, p_user: u.user.id, p_participants: draw.participants, p_sealed: draw.sealed, p_theme: theme,
  });
  if (e2) return json({ error: e2.message }, 400);
  // tell everyone (best effort; the draw already worked)
  try {
    const [{ data: t }, { data: keys }] = await Promise.all([
      admin.rpc('ny_internal_push_targets', { p_event: eventId }), admin.rpc('ny_internal_push_keys')]);
    const msg = { title: '🎉 The draw has started!', body: `${t?.name}: open the app and pick your paper from the bowl.`,
      url: `?t=draw&e=${eventId}`, tag: `draw-${eventId}` };
    let sa = null; try { sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') || 'null'); } catch { /* not set up */ }
    const [web, app] = await Promise.allSettled([
      t && keys && t.subs.length ? sendPush(t.subs, msg, keys, 'https://newyear-draw.jmsmemoracion.workers.dev') : [],
      t ? sendFcm(t.fcm || [], msg, sa) : []]);
    if (web.status === 'fulfilled' && web.value.length) await admin.rpc('ny_internal_push_drop', { p_endpoints: web.value });
    if (app.status === 'fulfilled' && app.value.length) await admin.rpc('ny_internal_push_fcm_drop', { p_tokens: app.value });
  } catch { /* notifications are optional */ }
  return json({ ok: true, count: draw.participants.length });
});
