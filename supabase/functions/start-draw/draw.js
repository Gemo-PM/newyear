// Makes the pairing and seals each person's paper with their own public key.
// The person<->character mapping only exists in memory here; it is never stored or logged.
import { GROUPS, MAX } from './groups.js';
export const ALIASES = GROUPS[0].names; // Seven Dwarfs, the default for older apps
const ALG = { name: 'RSA-OAEP', hash: 'SHA-256' };

function rnd(n) { // unbiased random int in [0, n)
  const lim = Math.floor(0x100000000 / n) * n, a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= lim);
  return a[0] % n;
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const b64 = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const b64u = bytes => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function sha256hex(s) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].map(b => b.toString(16).padStart(2, '0')).join('');
}

// theme: a group id ('dwarfs', 'fruits', ...) or 'mix'. A group needs exactly its own number of people,
// except the dwarfs, which (as before 2.0) also take 3 to 7. A mix takes one of every name, up to MAX people.
export function pickNames(n, theme = 'dwarfs') {
  if (n < 3) throw new Error('You need at least 3 people');
  if (n > MAX) throw new Error(`A draw can have up to ${MAX} people`);
  if (theme === 'mix') {
    const pool = [...new Set(GROUPS.flatMap(g => g.names))];
    return shuffle(pool).slice(0, n).sort().map((a, i) => ({ a, ord: i }));
  }
  const g = GROUPS.find(x => x.id === theme);
  if (!g) throw new Error('Pick a character group first');
  if (g.id === 'dwarfs' ? n > g.names.length : n !== g.names.length)
    throw new Error(`${g.name} is for exactly ${g.names.length} people. This draw has ${n}.`);
  return shuffle(g.names.map((a, i) => ({ a, ord: i }))).slice(0, n);
}

export async function makeDraw(members, theme = 'dwarfs') {
  const n = members.length;
  const picked = pickNames(n, theme), aliases = picked.map(p => p.a), ords = picked.map(p => p.ord);
  const order = shuffle(members.slice());
  const tokens = order.map(() => b64u(crypto.getRandomValues(new Uint8Array(32))));
  // read keys: only the giver's paper holds the key to their recipient's wishlist
  const reads = order.map(() => b64u(crypto.getRandomValues(new Uint8Array(32))));
  const participants = [], sealed = [];
  for (let i = 0; i < n; i++) {
    participants.push({ alias: aliases[i], ord: ords[i], token_hash: await sha256hex(tokens[i]), read_hash: await sha256hex(reads[i]) });
    // one random circle: each dwarf gives to the next, nobody gets themselves
    const paper = JSON.stringify({ a: aliases[i], t: tokens[i], r: aliases[(i + 1) % n], k: reads[(i + 1) % n] });
    const key = await crypto.subtle.importKey('jwk', order[i].pub, ALG, false, ['encrypt']);
    const ct = new Uint8Array(await crypto.subtle.encrypt(ALG, key, new TextEncoder().encode(paper)));
    sealed.push({ user_id: order[i].user_id, sealed: b64(ct) });
  }
  participants.sort((x, y) => x.ord - y.ord);
  sealed.sort((x, y) => (x.user_id < y.user_id ? -1 : 1));
  return { participants, sealed, theme };
}
