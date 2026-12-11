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

## Remaining setup
1. Create a Supabase project in the user's **Suguan** organization (ask which region; Singapore `ap-southeast-1` is closest to PH).
2. Apply `supabase/schema.sql` as a migration.
3. Deploy Edge Function `start-draw` from `supabase/functions/start-draw/` (verify JWT on).
4. Fill `config.js` with the project URL and publishable key; commit and push to `main`.
5. Remind the user to: turn off Authentication → Email → Confirm email; set Site URL + Redirect URL to the Pages address.
