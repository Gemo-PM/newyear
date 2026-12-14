# New Year Draw

Static PWA (no build step) + Supabase. Site files live at the repo root and are served by GitHub Pages.

- `index.html`, `app.css`, `app.js` — the app; `dwarfs.js` — original SVG dwarf avatars; `chars.js` — character groups
  (v2: 3–30 people, a group of exact size or `mix`) and their avatars (names only, generic hints, no logos or copied costumes).
  `tools/gen-groups.mjs` writes `supabase/functions/start-draw/groups.js` from chars.js; run it after changing groups (`--check` verifies).
- `config.js` — Supabase URL + publishable key (empty until the project exists)
- `sw.js`, `manifest.webmanifest`, `icons/` — installable app; bump the cache name in `sw.js` when shell files change
- `vendor/supabase.js` — supabase-js 2.119.2 UMD bundle (vendored)
- `supabase/schema.sql` — private `exchange` schema + `ny_*` RPC functions
- `supabase/functions/start-draw/` — Edge Function (`index.ts` + `draw.js`) that assigns dwarfs and seals papers

## Privacy rule (do not break)
Nothing stored may link an account (auth user id) to a dwarf alias or to a pick.
Dwarf actions (`ny_board`, `ny_reveal`, `ny_set_wishlist`, `ny_messages`, `ny_send_message`) are called
through the unauthenticated client with the dwarf token. Read README.md "Privacy model" before changing data flow.

## Android app and Cloudflare
- `mobile/` — Capacitor 9 wrapper. `prepare-www.mjs` copies the site files into `www/` (no sw.js), `customize-android.mjs`
  sets icons (`mobile/res/`), splash and version. `android/` is generated in CI, never committed.
- `.github/workflows/android.yml` builds an APK signed with `mobile/debug.keystore` (set in app/build.gradle by customize-android.mjs; CI fails on any other certificate, or updates would not install) and publishes it as release `app-1.0.<run>`
  (stable link: releases/latest/download/new-year-draw.apk). Inside the app the page is `https://localhost`, so
  `config.js` `site` is used for invite and email links (`NATIVE` in app.js).
- Cloudflare Worker `newyear-draw` (static assets, `wrangler.jsonc` + `.assetsignore`, Git-connected, no build) serves the website at https://newyear-draw.jmsmemoracion.workers.dev/; `_headers` keeps sw.js/config.js uncached.

## Supabase
Lives in the existing **Suguan** project (ref `dvzmbmhtrncoccnhkhzp`, org Suguan; the free org had no room for a second project).
That project also runs other apps (`suguan_*`, `km_*` tables) and shares `auth.users`: its trigger `suguan_user_created`
adds every new account to `suguan_members` with role `pending`. Do not touch those objects, and do not change project-wide
auth settings (Site URL, email confirmation) without asking — they affect the other apps.
- Schema applied as migration `newyear_draw_v2`; Edge Function `start-draw` deployed (verify JWT on).
- Website push: `supabase/push.sql` (migration `newyear_draw_push`): `exchange.push_subs` (per account), `push_keys` (VAPID pair,
  made by the `notify` function on first use, service role only), `push_state` (chat notice throttle, 15 s per event).
  Edge Function `notify` (verify JWT off; `kind:'key'` gives the public key, `kind:'chat'` takes a dwarf token + message id and
  notifies every member, so the sender is never identified; it is shown on every phone, the sender's too, and the APK shows it in the foreground via `presentationOptions`). `start-draw` also notifies.
  `push.js` (Web Crypto VAPID + aes128gcm, no npm) is copied into each function folder; keep the copies identical.
- Android app push: Firebase Cloud Messaging (Firebase project `new-year-draw`). `mobile/google-services.json` is committed
  (not a secret); `config.js` `fcm: true` turns the switch on in the app. `supabase/push_fcm.sql` (migration
  `newyear_draw_push_fcm`): `exchange.push_fcm` tokens per account. `sendFcm` in push.js signs in with the service
  account from the Edge Function secret `FCM_SERVICE_ACCOUNT` (set by the user in the dashboard; never in chat or the repo).
  prepare-www.mjs injects the Capacitor core + push plugin scripts into `www/index.html` (app build only).
- Exchange day: `supabase/exchange_day.sql` (migration `newyear_draw_exchange_day`): `events.first_giver` (an alias only),
  `ny_exchange_start(token)` picks once on/after the exchange date (Asia/Manila) and posts a chat line with alias `*`
  (shown as a system message); `notify` `kind:'exchange'` pushes it once (`first_noticed`).
- Update notice: after a release, android.yml POSTs `notify` `{kind:'release'}`; notify reads GitHub's latest release and
  `ny_internal_release_claim` (`supabase/app_release.sql`, migration `newyear_draw_app_release`, table `exchange.app_release`)
  lets it push to all app (FCM) devices once per newer version. Tapping it opens Me and checks for updates.
- Privacy (`supabase/privacy.sql`, migration `newyear_draw_privacy`): per-dwarf read key (`participants.read_hash`), key sealed
  in the giver's paper as `k`; `ny_recipient(token,key)`; `ny_board` gives aliases + `drawn`/`total` only (legacy draws without
  read keys still get wishlists until reset). Never show per-dwarf activity (counts, drawn state) in the UI.
- Groups (`supabase/groups.sql`, migration `newyear_draw_groups`): `events.theme` (null = dwarfs, for draws made before v2),
  `participants.ord`, 30-person limit, 5-arg `ny_internal_apply_draw(..., p_theme)`; start-draw takes `theme` in its body.
  App versions (from 2.1.0): `mobile/next-version.mjs` counts up from the last GitHub release, each part 0-9 with carry
  (2.1.9 -> 2.2.0); android.yml sets `APP_VERSION`. versionCode stays the run number.
- Gift marks (`supabase/gifts.sql`, migration `newyear_draw_gifts`): `participants.gift` ({s:ordered|bought,f}) and `cant`
  ({fingerprint: reason}); `ny_gift_mark(token,key,fp,state,reason)` needs the giver's read key. The recipient sees which item
  was ordered/bought (`ny_board` `gift_f`, migration `newyear_draw_gift_item` in `supabase/gift_item.sql`; only that item
  warns before edit/delete) and per-item "can't get" reasons, never who the giver is; never show marks on the board.
- Reveal show (`supabase/show.sql`, migration `newyear_draw_show`): only on/after the exchange date. The creator's big screen
  (`?t=show`) makes an RSA key pair (private key in that device's localStorage) via `ny_show_open`; phones seal {name, photo, pick}
  to it and send with the dwarf token (`ny_show_ready`, packets in `exchange.show_packets`). The screen opens them, steps with Next,
  and publishes only what it has shown (`ny_show_publish` -> `show_reveals`, read by phones via `ny_show_state`). People can Get ready any time
  after the draw; photos stay on the phone until sent on the day, under `ny-prep-<event>-<hash of the paper token>` so each account
  on a shared phone has its own (never key it by event alone or by alias). The APK asks for CAMERA (customize-android.mjs).
- Anonymous chat (`supabase/chat_anon.sql`, migration `newyear_draw_chat_anon`): `ny_send_message(token, body, anon)` saves an
  anonymous message with alias `?` and no sender at all; the sender's phone keeps its own ids (`ny-anon-<event>-<token hash>`).
  `ny_internal_chat_notice` lets any member ask a push for a fresh `?` message (still throttled).
- Private line (`supabase/pm.sql`, migration `newyear_draw_pm`): `exchange.pm` keeps one thread per pick under the pick's alias
  (`rcpt`, `from_giver`); the giver proves themselves with their read key (`ny_pm`, `ny_pm_send`), so nothing stores who the
  giver is. Chat tab has Group / My pick / My giver. No push for these (it would need an alias-to-account link).
- Share links: Edge Function `open-link` (verify JWT off, called with the anon client) follows a shop short link
  (vt.tiktok.com, s.shopee.*, shp.ee, s.lazada.*) on the server, only through shop hosts, and returns where it leads;
  `openShort` in app.js then keeps only the product page (`cleanLink`). It returns no page content and logs nothing.
- Android resume: `wake()` in app.js forces a repaint when the app comes back; MainActivity (written by customize-android.mjs)
  recreates the screen if the WebView renderer died and repaints on resume; the tab bar has no blur in the app.
- android.yml also builds on `claude/**` branches as a test, but only `main` publishes a release.

## Still for the user (dashboard)
- Redirect URLs: `https://gemo-pm.github.io/newyear/**` (done) and `https://newyear-draw.jmsmemoracion.workers.dev/**` (keep the existing Site URL).
