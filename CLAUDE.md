# New Year Draw

Static PWA (no build step) + Supabase. Site files live at the repo root and are served by GitHub Pages.

- `index.html`, `app.css`, `app.js` — the app; `dwarfs.js` — original SVG dwarf avatars
- `config.js` — Supabase URL + publishable key (empty until the project exists)
- `sw.js`, `manifest.webmanifest`, `icons/` — installable app; bump the cache name in `sw.js` when shell files change
- `vendor/supabase.js` — supabase-js 2.119.2 UMD bundle (vendored)
- `supabase/schema.sql` — private `exchange` schema + `ny_*` RPC functions
- `supabase/functions/start-draw/` — Edge Function (`index.ts` + `draw.js`) that assigns dwarfs and seals papers

## Privacy rule (do not break)
Nothing stored may link an account (auth user id) to a dwarf alias or to a pick.
Dwarf actions (`ny_board`, `ny_reveal`, `ny_set_wishlist`, `ny_messages`, `ny_send_message`) are called
through the unauthenticated client with the dwarf token. Read README.md "Privacy model" before changing data flow.

## Supabase
Lives in the existing **Suguan** project (ref `dvzmbmhtrncoccnhkhzp`, org Suguan; the free org had no room for a second project).
That project also runs other apps (`suguan_*`, `km_*` tables) and shares `auth.users`: its trigger `suguan_user_created`
adds every new account to `suguan_members` with role `pending`. Do not touch those objects, and do not change project-wide
auth settings (Site URL, email confirmation) without asking — they affect the other apps.
- Schema applied as migration `newyear_draw_v2`; Edge Function `start-draw` deployed (verify JWT on).

## Still for the user (dashboard)
- Authentication → URL Configuration → add `https://gemo-pm.github.io/newyear/**` to Redirect URLs (keep the existing Site URL).
