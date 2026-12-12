# New Year Draw (v2)

Gift-exchange draw that works as a website and installs as an app (PWA).
Everyone plays as a secret character from one group (the Seven Dwarfs, Powerpuff Girls, Ninja Turtles, planets, fruits and more, 3 to 30 people) or a mix, with a group chat where everyone talks as their character.

## Files
- Repo root — the static site/app (`index.html`, `app.js`, …), served by GitHub Pages from `main` / root.
- `supabase/schema.sql` — database: private `exchange` schema + `ny_*` functions.
- `supabase/functions/start-draw/` — Edge Function that makes the pairing and seals the papers.

## Privacy model (nobody can link an account to a dwarf, including in the database)
- On first sign-in, the browser makes an RSA key pair. The private key is encrypted in the
  browser with a key derived from the user's password (PBKDF2 + AES-GCM). Only the encrypted
  copy is stored. The server never sees the password-derived key.
- When the creator starts the draw, the `start-draw` Edge Function assigns random dwarfs, makes
  one random gift circle, and creates a secret token per dwarf. Each person's paper
  `{their dwarf, their token, who they give to}` is encrypted with that person's public key.
  The mapping exists only in memory during that call.
- The database stores: members (account + sealed paper), participants (dwarf, token hash,
  wishlist, no account), messages (dwarf + text). Nothing links an account to a dwarf, and
  picks are only inside the sealed papers.
- Dwarf actions (wishlist, chat, reveal) are sent without the user's sign-in, using the dwarf token.
- Side channels are closed too: each dwarf has a random read key (only its hash is stored), sealed in
  the paper of the person who gives to that dwarf, so only the giver can read that wishlist (`ny_recipient`).
  `ny_board` returns aliases and a total "drawn" count only, never per-dwarf wishlists or who has drawn.
  Push notifications ring every member's phone, the sender's too. Shop share links are cleaned of
  sharer/tracking parameters, and short share links are refused. An optional privacy screen blurs your
  dwarf and your pick until tapped.

Limits worth knowing:
- If someone resets their password after the draw, their old paper can't be opened; the
  creator resets the draw. (Before the draw it doesn't matter.)
- Supabase keeps short-lived request logs (IP address and time). Someone with dashboard access
  could try to match timing in those logs. The database contents themselves don't reveal it.
- Whoever controls the Supabase project could deploy different code in the future.

## Setup (done by Claude once the Supabase org is connected)
1. Create the Supabase project, run `supabase/schema.sql`.
2. Deploy the Edge Function `start-draw` (files in `supabase/functions/start-draw/`), JWT verification on.
3. Put the project URL and publishable key in `config.js`.
4. GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.

## Settings only the project owner can change (Supabase dashboard)
- Authentication → Sign In / Providers → Email: turn off **Confirm email**
  (the built-in mailer only delivers to the project's team members).
- Authentication → URL Configuration: **Site URL** = the GitHub Pages address, and add it to
  **Redirect URLs** (needed for "Forgot password").
