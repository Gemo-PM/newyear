// Opens a shop share link (vt.tiktok.com, s.shopee.ph, ph.shp.ee, s.lazada...) and returns the address it leads to,
// so the app can save the plain product page instead of a link that is tied to whoever shared it.
//   {u: 'https://vt.tiktok.com/...'} -> {u: 'https://www.tiktok.com/view/product/...'} (the app then strips the tracking)
// Called without a sign-in (verify JWT off), like the dwarf actions. Only follows shop hosts, never returns page content,
// and logs nothing about the link.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// where a share link may start, and every host it may pass through on the way
const START = /^(vt\.tiktok\.com|vm\.tiktok\.com|(www\.)?tiktok\.com|s\.shopee\.[a-z.]+|([a-z]+\.)?shp\.ee|s\.lazada\.[a-z.]+|c\.lazada\.[a-z.]+)$/i;
const SHOP = /(^|\.)(tiktok\.com|tiktokv\.com|shopee\.[a-z.]+|shp\.ee|lazada\.[a-z.]+)$/i;
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

function shopUrl(s: string, base?: string): URL | null {
  try { const u = new URL(s, base); return u.protocol === 'https:' && SHOP.test(u.hostname) ? u : null; } catch { return null; }
}
// a page that moves on with a meta refresh, og:url or a script, instead of a redirect
function nextFromPage(html: string, base: string): URL | null {
  const pats = [
    /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url=([^"'>]+)/i,
    /<meta[^>]+property=["']og:url["'][^>]+content=["']([^"']+)/i,
    /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i,
    /(?:window\.)?location(?:\.href)?\s*=\s*["']([^"']+)/i,
  ];
  for (const p of pats) { const m = html.match(p); if (m) { const u = shopUrl(m[1].replace(/&amp;/g, '&'), base); if (u) return u; } }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let body: any; try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  let url = shopUrl(String(body?.u || '').trim());
  if (!url || !START.test(url.hostname)) return json({ error: 'Not a shop share link' }, 400);
  try {
    for (let hop = 0; hop < 8; hop++) {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(url.href, { redirect: 'manual', signal: ctl.signal, headers: { 'User-Agent': UA, 'Accept-Language': 'en-PH,en;q=0.9' } });
      clearTimeout(t);
      const loc = r.headers.get('location');
      if (r.status >= 300 && r.status < 400 && loc) {
        await r.body?.cancel();
        const next = shopUrl(loc, url.href);
        if (!next) break;
        url = next; continue;
      }
      // still on a short-link host: look inside the page for where it goes
      if (START.test(url.hostname) && !/^(www\.)?tiktok\.com$/i.test(url.hostname)) {
        const html = (await r.text()).slice(0, 300000);
        const next = nextFromPage(html, url.href);
        if (next && next.href !== url.href) { url = next; continue; }
      } else await r.body?.cancel();
      break;
    }
  } catch { /* timed out or refused: fall through with what we have */ }
  // Shopee's app link wrapper: https://shopee.ph/universal-link/product/1/2 -> https://shopee.ph/product/1/2
  if (/(^|\.)shopee\./i.test(url.hostname)) url.pathname = url.pathname.replace(/^\/universal-link(?=\/)/, '');
  if (START.test(url.hostname) && !/^(www\.)?tiktok\.com$/i.test(url.hostname)) return json({ error: "Couldn't open that link" }, 422);
  return json({ u: url.href });
});
