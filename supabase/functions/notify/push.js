// Web Push sender (RFC 8291 message encryption + RFC 8292 VAPID), Web Crypto only.
// Used by the Edge Functions; the same file sits in each function folder.
const te = new TextEncoder();
const b64u = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

// keys: { pub: base64url raw P-256 point (65 bytes), priv: base64url private scalar d }
async function vapidHeader(endpoint, keys, subject) {
  const pub = unb64u(keys.pub);
  const jwk = { kty: 'EC', crv: 'P-256', d: keys.priv, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${keys.pub}`;
}

async function encrypt(sub, payload) {
  const uaPub = unb64u(sub.p256dh), auth = unb64u(sub.auth);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const prkKey = await hmac(auth, shared);
  const ikm = await hmac(prkKey, cat(te.encode('WebPush: info\0'), uaPub, asPub, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(te.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(te.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(te.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // record size 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

// subs: [{endpoint,p256dh,auth}]; returns the endpoints that are gone (404/410) so the caller can delete them
export async function sendPush(subs, message, keys, subject) {
  const payload = JSON.stringify(message), gone = [];
  await Promise.allSettled(subs.map(async s => {
    const res = await fetch(s.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidHeader(s.endpoint, keys, subject),
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
        TTL: '43200', Urgency: 'high',
      },
      body: await encrypt(s, payload),
    });
    if (res.status === 404 || res.status === 410) gone.push(s.endpoint);
    await res.body?.cancel();
  }));
  return gone;
}

// one-off helper to make a VAPID key pair
export async function makeVapidKeys() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  return { pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)), priv: jwk.d };
}

// ---------- Firebase Cloud Messaging (Android app) ----------
// sa = the Firebase service account JSON (Edge Function secret FCM_SERVICE_ACCOUNT)
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let fcmAuth = null;
async function fcmAccessToken(sa) {
  if (fcmAuth && fcmAuth.key === sa.client_email && fcmAuth.exp > Date.now() + 60e3) return fcmAuth.token;
  const der = unb64(sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000), aud = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const head = b64u(te.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claims = b64u(te.encode(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud, iat: now, exp: now + 3600 })));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, te.encode(head + '.' + claims));
  const res = await fetch(aud, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${b64u(sig)}` }) });
  const j = await res.json();
  if (!res.ok) throw new Error('FCM sign-in failed: ' + (j.error_description || j.error || res.status));
  fcmAuth = { key: sa.client_email, token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return fcmAuth.token;
}
// tokens: FCM registration tokens; returns the tokens that are no longer valid
export async function sendFcm(tokens, message, sa) {
  if (!tokens.length || !sa) return [];
  const at = await fcmAccessToken(sa), gone = [], base = sa.fcm_base || 'https://fcm.googleapis.com';
  await Promise.allSettled(tokens.map(async t => {
    const res = await fetch(`${base}/v1/projects/${sa.project_id}/messages:send`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: {
        token: t,
        notification: { title: message.title, body: message.body },
        data: { url: message.url || '' },
        android: { priority: 'HIGH', collapse_key: message.tag,
          notification: { tag: message.tag, channel_id: 'ny', icon: 'ic_stat_ny', color: '#F2D48A', sound: 'default' } },
      } }),
    });
    const txt = await res.text();
    if (res.status === 404 || (res.status === 400 && /registration token|UNREGISTERED/i.test(txt))) gone.push(t);
  }));
  return gone;
}
