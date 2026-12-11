(() => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NY = new Date().getMonth() === 0 ? new Date().getFullYear() : new Date().getFullYear() + 1;
const C = window.NY_CONFIG || {};
const DW = window.Dwarfs;
const av = (a, s) => a ? DW.svg(a, s) : DW.mystery(s);

let sb = null, anon = null, session = null, priv = null;
let ev = null, paper = null, board = null, busy = false, pollT = null, chatT = null, editIdx = -1, stKey = '';
let msgs = [], lastMsg = 0, authing = false, recovering = false;

/* ---------- decor: papers in the bowl + fireworks ---------- */
{let s=11;const r=()=>(s=(s*9301+49297)%233280)/233280;const cols=['#fffdf6','#f2d48a','#ffc2d1','#cfe0ff','#fff0c9','#e6d9ff'];let h='';
for(let i=0;i<22;i++){const y=130+r()*110,x=60+r()*200,a=r()*80-40,c=cols[i%cols.length];
h+=`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)})"><g class="pp" style="--d:${(3+r()*2.5).toFixed(2)}s;--dl:-${(r()*4).toFixed(2)}s;--x:${(r()*8-4).toFixed(1)}px;--r:${(r()*20-10).toFixed(0)}deg"><rect x="-19" y="-11" width="38" height="22" rx="2" fill="${c}" stroke="#000" stroke-opacity=".12"/><path d="M-19 0H19" stroke="#000" stroke-opacity=".12"/></g></g>`}
$('#papers').innerHTML=h}
{const cv=$('#fw'),cx=cv.getContext('2d');let W=0,H=0,parts=[],t=0;const cols=['#f2d48a','#ff6f91','#fff6dc','#8fd3ff','#ffb86b'];
 const size=()=>{const d=devicePixelRatio||1;W=cv.clientWidth;H=cv.clientHeight;cv.width=W*d;cv.height=H*d;cx.setTransform(d,0,0,d,0,0)};
 const fwRO=new ResizeObserver(size);fwRO.observe(cv);
 const burst=()=>{const x=W*(.08+Math.random()*.84),y=H*(.06+Math.random()*.3),c=cols[Math.floor(Math.random()*cols.length)],n=46;
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,v=1.2+Math.random()*1.8;parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,c})}};
 const tick=()=>{t++;if(!document.hidden&&(t%70===0||(t%70===35&&Math.random()<.5)))burst();
  cx.clearRect(0,0,W,H);cx.globalCompositeOperation='lighter';
  for(const p of parts){p.x+=p.vx;p.y+=p.vy;p.vy+=.025;p.vx*=.985;p.vy*=.985;p.l-=.011;cx.globalAlpha=Math.max(p.l,0)*.8;cx.fillStyle=p.c;cx.beginPath();cx.arc(p.x,p.y,1.8,0,7);cx.fill()}
  parts=parts.filter(p=>p.l>0);cx.globalAlpha=1;requestAnimationFrame(tick)};
 if(!RM){burst();requestAnimationFrame(tick)}}

/* ---------- helpers ---------- */
let tt;
function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),4000)}
function ask(msg,yes='OK'){return new Promise(res=>{$('#ovMsg').textContent=msg;$('#ovYes').textContent=yes;$('#ov').hidden=false;$('#ovYes').focus();
 const done=v=>{$('#ov').hidden=true;$('#ovYes').onclick=$('#ovNo').onclick=null;res(v)};$('#ovYes').onclick=()=>done(true);$('#ovNo').onclick=()=>done(false)})}
const errText=e=>{const m=(e&&e.message)||'';if(/fetch|network/i.test(m))return"Can't reach the server. Check your connection.";return m||'Something went wrong. Please try again.'};
async function rpc(fn,args){const {data,error}=await sb.rpc(fn,args||{});if(error)throw error;return data}
// Dwarf actions go out without your sign-in, so the server only ever sees the dwarf's secret token.
async function drpc(fn,args){const {data,error}=await anon.rpc(fn,args||{});if(error)throw error;return data}
const fixUrl=u=>{u=(u||'').trim();if(!u)return'';if(/^http:\/\//i.test(u))u='https://'+u.slice(7);if(!/^https:\/\//i.test(u))u='https://'+u.replace(/^\/+/,'');try{return new URL(u).href}catch{return''}};
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return'link'}};
const fmtDate=d=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(d||'');if(!m)return'';return new Date(+m[1],m[2]-1,+m[3]).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})};
const fmtTime=t=>{const d=new Date(t),now=new Date();const tm=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});return d.toDateString()===now.toDateString()?tm:d.toLocaleDateString('en-US',{month:'short',day:'numeric'})+', '+tm};
// In the Android app the page runs from https://localhost, so links that leave the app use the public site.
const NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())||(location.protocol==='https:'&&location.hostname==='localhost');
const SITE=NATIVE&&C.site?C.site:location.origin+location.pathname;
const inviteUrl=code=>SITE+'?join='+encodeURIComponent(code);
const hero=html=>{$('#heroBody').innerHTML=html};
const stage=html=>{$('#st').innerHTML=html};
function wlItem(it,i,edit){const u=/^https:\/\//i.test(it.u||'')?it.u:'';
 return`<li><span class="num">${i+1}</span><div class="tx"><b>${esc(it.t)}</b>${it.n?`<div class="nt2">${esc(it.n)}</div>`:''}${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(host(u))} ↗</a>`:''}</div>${edit?`<div class="acts"><button class="ghost sm" data-e="${i}">Edit</button><button class="ghost sm" data-d="${i}">Delete</button></div>`:''}</li>`}

/* ---------- keys: your private key is locked with your password, in this browser ---------- */
const RSA={name:'RSA-OAEP',hash:'SHA-256'};
const b64e=b=>{let s='';new Uint8Array(b).forEach(x=>s+=String.fromCharCode(x));return btoa(s)};
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function pwKey(pw,salt){const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('nydraw',1);r.onupgradeneeded=()=>r.result.createObjectStore('keys');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function idbGet(k){try{const d=await idb();return await new Promise(res=>{const q=d.transaction('keys').objectStore('keys').get(k);q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)})}catch{return null}}
async function idbSet(k,v){try{const d=await idb();await new Promise(res=>{const t=d.transaction('keys','readwrite');v==null?t.objectStore('keys').delete(k):t.objectStore('keys').put(v,k);t.oncomplete=res;t.onerror=res})}catch{}}
// Called whenever we have the password: unlock the stored key, or make a new key pair.
async function setupKeys(pw){
  const k=await rpc('ny_get_keys');
  if(k){try{const aes=await pwKey(pw,b64d(k.salt));const jwk=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(k.iv)},aes,b64d(k.enc_priv))));
    priv=await crypto.subtle.importKey('jwk',jwk,RSA,false,['decrypt']);await idbSet(session.user.id,priv);return'ok'}catch{}}
  const kp=await crypto.subtle.generateKey({...RSA,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['encrypt','decrypt']);
  const pub=await crypto.subtle.exportKey('jwk',kp.publicKey),pj=await crypto.subtle.exportKey('jwk',kp.privateKey);
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const enc=await crypto.subtle.encrypt({name:'AES-GCM',iv},await pwKey(pw,salt),new TextEncoder().encode(JSON.stringify(pj)));
  await rpc('ny_set_keys',{p_pub:pub,p_salt:b64e(salt),p_iv:b64e(iv),p_enc_priv:b64e(enc)});
  priv=await crypto.subtle.importKey('jwk',pj,RSA,false,['decrypt']);await idbSet(session.user.id,priv);
  return k?'replaced':'new';
}
async function openSealed(s){if(!s||!priv)return null;try{return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(RSA,priv,b64d(s))))}catch{return null}}

/* ---------- boot ---------- */
if(!C.url||!C.key||!window.supabase){
  hero('<h1>Almost ready</h1><p class="lead">This app has not been connected to its database yet.</p>');
  $('#main').innerHTML='<p class="empty">Add the Supabase URL and publishable key in config.js.</p>';return;
}
sb=window.supabase.createClient(C.url,C.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
anon=window.supabase.createClient(C.url,C.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'ny-anon'}});
sb.auth.onAuthStateChange((evt,s)=>{setTimeout(()=>{
  if(evt==='PASSWORD_RECOVERY'){recovering=true;session=s;renderNewPassword();return}
  const had=!!session;session=s;
  if(evt==='SIGNED_IN'&&!had&&!authing&&!recovering)route();
  if(evt==='SIGNED_OUT'){priv=null;route()}
},0)});
window.addEventListener('popstate',route);
document.addEventListener('click',e=>{const a=e.target.closest('a[data-nav]');if(!a)return;e.preventDefault();go(a.dataset.nav)});
function go(qs){history.pushState(null,'',qs?'?'+qs:location.pathname);route()}
$('#outBtn').onclick=async()=>{if(session)await idbSet(session.user.id,null);priv=null;await sb.auth.signOut();toast('Signed out.')};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ev){refresh();pollChat()}});

let deferred=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;$('#installBtn').hidden=false});
$('#installBtn').onclick=async()=>{if(!deferred)return;deferred.prompt();await deferred.userChoice;deferred=null;$('#installBtn').hidden=true};
window.addEventListener('appinstalled',()=>{$('#installBtn').hidden=true;toast('Installed! Open it from your home screen.')});
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
if(!NATIVE&&'serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

function stopTimers(){clearInterval(pollT);clearInterval(chatT);pollT=chatT=null}
async function route(){
  stopTimers();ev=null;paper=null;board=null;stKey='';editIdx=-1;msgs=[];lastMsg=0;
  if(recovering)return;
  const {data}=await sb.auth.getSession();session=data.session;
  $('#outBtn').hidden=!session;
  const p=new URLSearchParams(location.search);
  if(!session)return renderAuth(p.get('join'));
  if(!priv)priv=await idbGet(session.user.id);
  if(!priv)return renderUnlock();
  if(p.get('join')){const code=p.get('join');try{const id=await rpc('ny_join_event',{p_code:code});toast("You're in the bowl!");history.replaceState(null,'','?e='+id);return openEvent(id)}catch(e){toast(errText(e));history.replaceState(null,'',location.pathname)}}
  if(p.get('e'))return openEvent(p.get('e'));
  renderHome();
}
const lockIcon='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
async function afterPassword(pw){const r=await setupKeys(pw);if(r==='replaced')toast('Your password changed, so your secret key was renewed. If a draw already started, ask its creator to reset it.')}

/* ---------- sign in ---------- */
function renderAuth(code){
  showPit(false);stage('');document.title='New Year Draw';
  hero(`<h1>A gift exchange where everyone is a secret dwarf</h1>
  <p class="lead">${code?`You've been invited to a draw (code <b>${esc(code)}</b>). `:''}When the draw starts you become one of the Seven Dwarfs. Nobody can tell which one is you: not the other players, not the creator, and not the database.</p>
  <div class="dwarfrow">${DW.NAMES.map(n=>av(n,46)).join('')}</div>
  <form class="auth form" id="af" autocomplete="on">
    <label>Email<input id="aE" type="email" autocomplete="email" required></label>
    <label>Password<input id="aP" type="password" autocomplete="current-password" minlength="8" required></label>
    <div class="row"><button class="gold" id="aGo">Sign in</button><button type="button" class="linkbtn" id="aForgot" style="color:#f5ead0">Forgot password?</button></div>
    <p class="sw" id="aSw">New here? <button type="button" class="linkbtn" id="aMode">Create an account</button></p>
  </form>`);
  let mode='in';
  $('#aMode').onclick=()=>{mode=mode==='in'?'up':'in';$('#aGo').textContent=mode==='in'?'Sign in':'Create account';$('#aP').autocomplete=mode==='in'?'current-password':'new-password';
    $('#aSw').firstChild.textContent=mode==='in'?'New here? ':'Already have an account? ';$('#aMode').textContent=mode==='in'?'Create an account':'Sign in'};
  $('#af').onsubmit=async e=>{e.preventDefault();const email=$('#aE').value.trim(),password=$('#aP').value;$('#aGo').disabled=true;authing=true;
    try{if(mode==='in'){const {data,error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;session=data.session}
      else{const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:NATIVE?SITE+location.search:location.href}});if(error)throw error;
        if(!data.session){toast('Check your email to confirm your account, then sign in.');if(mode==='up')$('#aMode').click();return}session=data.session}
      $('#aGo').textContent='Setting up your secret key…';await afterPassword(password);authing=false;route()}
    catch(er){toast(/invalid login/i.test(er.message)?'Wrong email or password.':errText(er))}finally{authing=false;const b=$('#aGo');if(b){b.disabled=false;b.textContent=mode==='in'?'Sign in':'Create account'}}};
  $('#aForgot').onclick=async()=>{const email=$('#aE').value.trim();if(!email){toast('Type your email first.');$('#aE').focus();return}
    const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:SITE});toast(error?errText(error):'If that email has an account, a reset link is on its way.')};
  $('#main').innerHTML=`<div class="grid"><section class="card"><h2>How it works</h2><ul class="wl">
    <li><span class="num">1</span><div class="tx"><b>Someone creates the event</b><div class="nt2">They share an invite link or a 6-letter code. The creator plays too.</div></div></li>
    <li><span class="num">2</span><div class="tx"><b>Everyone joins on their own</b><div class="nt2">Up to 7 people, one for each dwarf.</div></div></li>
    <li><span class="num">3</span><div class="tx"><b>The draw starts</b><div class="nt2">Everyone gets a random dwarf and a folded paper. Open the app and pull yours from the fishbowl.</div></div></li>
    <li><span class="num">4</span><div class="tx"><b>Wishlists and group chat</b><div class="nt2">Fill in your wishlist and chat with the group, all as your dwarf.</div></div></li>
  </ul></section><section class="card"><h2>Secret by design</h2><p class="sub" style="margin:0">Your paper is locked with a key only your password can open. The database stores dwarfs, wishlists and chat with no link to any account, so even someone looking at the database can't tell who is who.</p></section></div>`;
}
function renderUnlock(){
  showPit(false);stage('');
  hero(`<h1>Unlock your secret key</h1><p class="lead">For your privacy, your dwarf is locked with your password. Enter it once on this device.</p>
  <form class="auth form" id="uf"><label>Password<input id="uP" type="password" autocomplete="current-password" required></label><div class="row"><button class="gold" id="uGo">Unlock</button></div></form>`);
  $('#main').innerHTML='';
  $('#uf').onsubmit=async e=>{e.preventDefault();const pw=$('#uP').value;$('#uGo').disabled=true;
    try{const {error}=await sb.auth.signInWithPassword({email:session.user.email,password:pw});if(error)throw error;await afterPassword(pw);route()}
    catch(er){toast(/invalid login/i.test(er.message)?'Wrong password.':errText(er))}finally{const b=$('#uGo');if(b)b.disabled=false}};
}
function renderNewPassword(){
  showPit(false);stage('');
  hero(`<h1>Set a new password</h1><form class="auth form" id="np"><label>New password<input id="npP" type="password" autocomplete="new-password" minlength="8" required></label><div class="row"><button class="gold">Save password</button></div></form>`);
  $('#main').innerHTML='';
  $('#np').onsubmit=async e=>{e.preventDefault();const pw=$('#npP').value;const {error}=await sb.auth.updateUser({password:pw});if(error){toast(errText(error));return}
    recovering=false;const {data}=await sb.auth.getSession();session=data.session;await afterPassword(pw);toast('Password saved.');history.replaceState(null,'',location.pathname);route()};
}

/* ---------- home ---------- */
async function renderHome(){
  showPit(false);stage('');document.title='New Year Draw';
  hero(`<h1>Your gift exchanges</h1><p class="lead">Open an event to draw and chat, or join one with a code.</p>`);
  $('#main').innerHTML=`<div class="grid"><div><section class="card"><h2>My events</h2><ul class="evs" id="evs"><li class="empty">Loading…</li></ul></section>
    ${/android/i.test(navigator.userAgent)&&!NATIVE&&!standalone&&C.apk?`<section class="card"><h2>Get the Android app</h2><p class="sub">Install the app file on your phone. Android may ask you to allow installs from your browser.</p><div class="row start"><a class="btn" href="${esc(C.apk)}">Download APK</a></div></section>`:''}
    ${isIOS&&!standalone?'<section class="card"><h2>Use it like an app</h2><p class="sub" style="margin:0">On iPhone or iPad, tap the Share button in Safari, then "Add to Home Screen".</p></section>':''}</div>
    <div><section class="card"><h2>Join an event</h2><form class="form" id="jf"><label>Invite code<input id="jC" maxlength="6" autocapitalize="characters" placeholder="e.g. K7Q2MD" required style="text-transform:uppercase;letter-spacing:.12em"></label><div class="row start"><button>Join</button></div></form></section>
    <section class="card"><h2>Create an event</h2><p class="sub">You'll play too, as a secret dwarf like everyone else.</p><form class="form" id="cf">
      <label>Event name<input id="cN" maxlength="60" value="New Year Draw ${NY}" required></label>
      <div class="f2"><label>Budget (₱)<input id="cB" maxlength="20" inputmode="numeric" placeholder="500"></label><label>Exchange date<input id="cD" type="date"></label></div>
      <div class="row start"><button class="ghost">Create event</button></div></form></section></div></div>`;
  $('#jf').onsubmit=async e=>{e.preventDefault();try{const id=await rpc('ny_join_event',{p_code:$('#jC').value.trim()});toast("You're in the bowl!");go('e='+id)}catch(er){toast(errText(er))}};
  $('#cf').onsubmit=async e=>{e.preventDefault();const b=e.submitter;if(b)b.disabled=true;
    try{const id=await rpc('ny_create_event',{p_name:$('#cN').value.trim(),p_budget:$('#cB').value.trim(),p_date:$('#cD').value||null});toast('Event created. Share the invite!');go('e='+id)}catch(er){toast(errText(er));if(b)b.disabled=false}};
  try{const list=await rpc('ny_my_events');
    $('#evs').innerHTML=list.length?list.map(x=>`<li><a class="ev" href="?e=${esc(x.id)}" data-nav="e=${esc(x.id)}">${av(null,56)}<span><b>${esc(x.name)}</b><small>${x.status==='drawn'?'Draw started':`${x.members} of 7 joined`}${x.is_creator?' · Creator':''}</small></span></a></li>`).join(''):'<li class="empty">No events yet. Join one with a code or create your own.</li>'}
  catch(er){$('#evs').innerHTML=`<li class="empty">${esc(errText(er))}</li>`}
}

/* ---------- event ---------- */
function showPit(on){$('#pit').hidden=!on}
async function loadPaper(){paper=null;board=null;if(ev.status!=='drawn')return;
  paper=await openSealed(ev.sealed);
  if(paper){try{board=await drpc('ny_board',{p_token:paper.t})}catch{paper=null}}}
async function openEvent(id){
  try{ev=await rpc('ny_event',{p_event:id})}catch(er){toast(errText(er));history.replaceState(null,'',location.pathname);return renderHome()}
  await loadPaper();renderEvent();
  pollT=setInterval(refresh,20000);chatT=setInterval(pollChat,4000);pollChat();
}
async function refresh(){if(!ev||busy||document.hidden)return;
  try{const n=await rpc('ny_event',{p_event:ev.id});const changed=n.status!==ev.status||n.sealed!==ev.sealed;ev=n;
    if(changed){msgs=[];lastMsg=0;await loadPaper();renderEvent();pollChat();return}
    if(paper){board=await drpc('ny_board',{p_token:paper.t})}
    renderHeroText();renderBoard();renderRecip();renderStage()}catch{}}
const recipientRow=()=>board&&paper?board.board.find(b=>b.alias===paper.r):null;
function renderHeroText(){
  document.title=ev.name;
  const c=[];if(ev.budget)c.push('Budget: ₱'+ev.budget);const d=fmtDate(ev.date);if(d)c.push('Exchange: '+d);c.push(ev.members+' of 7 joined');if(ev.status==='drawn')c.push('Draw started');
  hero(`<a class="back" href="./" data-nav="">← My events</a><h1>${esc(ev.name)}</h1><div class="meta">${c.map(x=>`<span class="chip">${esc(x)}</span>`).join('')}</div>`);
}
function renderEvent(){
  showPit(true);renderHeroText();stKey='';
  const open=ev.status==='open',me=paper?paper.a:null,info=me?DW.info[me]:null;
  const broken=!open&&!paper;
  $('#main').innerHTML=`<div class="grid"><div>
    <section class="card recip" id="recCard" hidden><div class="me" id="recHead"></div><p class="sub" style="margin-top:12px">Updates whenever they change their wishlist.</p><ul class="wl" id="recList"></ul></section>
    <section class="card chat"><h2>Group chat</h2>
      ${paper?`<p class="sub">Everyone chats as their dwarf. You're <b>${esc(me)}</b>.</p><div class="chatlog" id="chatlog" aria-live="polite"></div>
        <form class="chatin" id="chatf" autocomplete="off"><input id="chatT" maxlength="1000" placeholder="Message as ${esc(me)}…" aria-label="Message"><button>Send</button></form>`
      :`<div class="lock">${lockIcon}<span>${broken?"Your paper can't be opened on this account anymore (for example, after a password reset). Ask the creator to reset the draw.":'The chat opens when the draw starts, so everyone can talk as their dwarf without giving themselves away.'}</span></div>`}
    </section>
  </div><div>
    <section class="card"><div class="me">${av(me,96)}<div><small class="sub" style="margin:0">Your secret identity</small>
      ${me?`<b>You are ${esc(me)}</b><p>${esc(info.tag)}${/[.!?]$/.test(info.tag)?'':'.'} Only you can see this. Everyone else just sees ${esc(me)}.</p>`
        :`<b>A mystery dwarf</b><p>${broken?'Your paper could not be opened.':'You get your dwarf when the draw starts. Not even the creator will know which one is you.'}</p>`}</div></div></section>
    ${open?`<section class="card"><h2>Invite people</h2><p class="sub">Send this link or code. Each person joins on their own. Up to 7 people.</p><div class="code">${esc(ev.code)}</div>
      <div class="row start"><button id="copyInv">Copy invite link</button>${navigator.share?'<button class="ghost" id="shareInv">Share</button>':''}</div></section>`:''}
    <section class="card"><h2>My wishlist</h2>
      ${paper?`<p class="sub">Your giver sees this under the name ${esc(me)}. Add a link if you want a specific item.</p><ul class="wl" id="myList"></ul>
      <form class="form sep" id="wf" autocomplete="off">
        <label>Item<input id="wT" maxlength="120" placeholder="e.g. 30 oz tumbler" required></label>
        <label>Link (optional)<input id="wU" maxlength="500" inputmode="url" placeholder="https://shopee.ph/…"></label>
        <label>Notes (optional)<input id="wN" maxlength="200" placeholder="color, size, anything"></label>
        <div class="row start"><button id="wSave">Add to wishlist</button><button type="button" class="ghost" id="wCancel" hidden>Cancel</button></div>
      </form>`:`<p class="sub" style="margin:0">Your wishlist opens when the draw starts, so it's saved under your dwarf and never under your name.</p>`}
    </section>
    <section class="card"><h2>The dwarfs</h2><div id="board"></div></section>
    ${ev.is_creator?`<section class="card"><h2>Creator tools</h2><p class="sub">${open?'Start the draw once everyone has joined. No one can join after that.':'The draw has started. Resetting erases every pick, wishlist and chat message.'}</p>
      <form class="form" id="edf"><label>Event name<input id="eN" maxlength="60" value="${esc(ev.name)}" required></label>
      <div class="f2"><label>Budget (₱)<input id="eB" maxlength="20" inputmode="numeric" value="${esc(ev.budget)}"></label><label>Exchange date<input id="eD" type="date" value="${esc(ev.date||'')}"></label></div>
      <div class="row start"><button class="ghost">Save details</button></div></form>
      <div class="row start sep">${open?'<button id="startBtn">Start the draw</button>':'<button class="ghost" id="resetBtn">Reset the draw</button>'}<button class="ghost danger" id="delBtn">Delete event</button></div>
      <div class="lock">${lockIcon}<span>Even as creator, you can't see who is behind each dwarf or who picked whom. The server seals each person's paper with their own key, and nothing in the database links an account to a dwarf.</span></div></section>`
      :(open?'<div class="row start"><button class="ghost danger" id="leaveBtn">Leave this event</button></div>':'')}
  </div></div>`;
  renderMine();renderBoard();renderRecip();renderStage();renderChat(true);bindEvent();
}
function renderBoard(){const el=$('#board');if(!el)return;
  if(!board){el.innerHTML=`<p class="sub">${ev.members} of 7 have joined. Dwarf names appear here once the draw starts.</p>
    <div class="slots">${Array.from({length:7},(_,i)=>`<span class="slot ${i<ev.members?'on':''}">${i<ev.members?'✓':''}</span>`).join('')}</div>`;return}
  const done=board.board.filter(b=>b.revealed).length;
  el.innerHTML=`<p class="sub">${done} of ${board.board.length} have drawn.</p><ul class="ppl">${board.board.map(b=>`<li>${av(b.alias,44)}<span class="nm">${esc(b.alias)}${b.alias===paper.a?' (you)':''}<small>${b.wishlist.length} on wishlist</small></span><span class="badge ${b.revealed?'ok':''}">${b.revealed?'Drawn':'Not yet'}</span></li>`).join('')}</ul>`}
function renderMine(){const el=$('#myList');if(!el||!board)return;const w=board.wishlist||[];
  el.innerHTML=w.length?w.map((it,i)=>wlItem(it,i,true)).join(''):'<li class="empty">Nothing here yet. Add the first thing you want below.</li>'}
function renderRecip(){const card=$('#recCard');if(!card)return;const r=recipientRow(),show=!!r&&board.revealed&&!busy;card.hidden=!show;if(!show)return;
  $('#recHead').innerHTML=`${av(r.alias,72)}<div><small class="sub" style="margin:0">You're giving a gift to</small><b>${esc(r.alias)}'s wishlist</b></div>`;
  $('#recList').innerHTML=r.wishlist.length?r.wishlist.map((it,i)=>wlItem(it,i,false)).join(''):`<li class="empty">${esc(r.alias)} hasn't added anything yet. Check back later.</li>`}

/* ---------- chat ---------- */
function msgHtml(m){const mine=paper&&m.alias===paper.a;
  return`<div class="msg ${mine?'mine':''}">${mine?'':av(m.alias,36)}<div class="bub"><small>${esc(mine?'You':m.alias)} · ${esc(fmtTime(m.at))}</small><span>${esc(m.body)}</span></div>${mine?av(m.alias,36):''}</div>`}
function renderChat(full,added){const log=$('#chatlog');if(!log)return;
  const near=log.scrollHeight-log.scrollTop-log.clientHeight<80;
  if(full)log.innerHTML=msgs.length?msgs.map(msgHtml).join(''):'<p class="empty center">No messages yet. Say hi as your dwarf!</p>';
  else if(added&&added.length){const e=log.querySelector('.empty');if(e)e.remove();log.insertAdjacentHTML('beforeend',added.map(msgHtml).join(''))}
  if(full||near)log.scrollTop=log.scrollHeight}
async function pollChat(){if(!paper||document.hidden)return;
  try{const list=await drpc('ny_messages',{p_token:paper.t,p_after:lastMsg});const fresh=list.filter(m=>m.id>lastMsg);if(!fresh.length)return;
    msgs.push(...fresh);lastMsg=fresh[fresh.length-1].id;renderChat(false,fresh)}catch{}}

/* ---------- stage ---------- */
function setSlip(mode){const s=$('#slip');s.classList.add('nt');s.hidden=mode==='hide';s.classList.toggle('ft',mode==='folded');s.classList.toggle('fb',mode==='folded');void s.offsetWidth;s.classList.remove('nt')}
function setWho(a){$('#who').textContent=a;$('#whoAv').innerHTML=av(a,48)}
function renderStage(){if(busy||!ev)return;
  const st=ev.status==='open'?'open':!paper?'broken':board.revealed?'revealed':'ready',key=st+'|'+ev.members;if(key===stKey)return;stKey=key;
  const bw=$('#bowlWrap');bw.classList.remove('go');bw.onclick=null;
  if(st!=='revealed'){setSlip('hide');bw.classList.remove('dim')}
  if(st==='open')stage(ev.is_creator?`<h2>Waiting for everyone to join</h2><p>${ev.members} of 7 are in the bowl. Start the draw when everyone has joined${ev.members<3?' (you need at least 3)':''}.</p>`
      :`<h2>You're in the bowl!</h2><p>${ev.members} of 7 so far. Waiting for the creator to start the draw.</p>`);
  else if(st==='broken')stage("<h2>Your paper is locked</h2><p>It can't be opened on this account anymore. Ask the creator to reset the draw.</p>");
  else if(st==='ready'){stage(`<h2>Your turn to draw!</h2><p>You are ${esc(paper.a)}. Press the button or tap the bowl to pick a paper.</p><div class="row"><button class="gold" id="drawBtn">Draw a paper</button></div>`);
    $('#drawBtn').onclick=draw;bw.classList.add('go');bw.onclick=draw}
  else{setWho(paper.r);setSlip('open');bw.classList.add('dim');
    stage('<h2>Keep it a secret!</h2><p>Their wishlist is below. Only you can see your pick.</p><div class="row"><button class="ghost" id="replayBtn">Watch the draw again</button></div>');
    $('#replayBtn').onclick=replay}}
async function draw(){if(busy||!paper)return;busy=true;const b=$('#drawBtn');if(b)b.disabled=true;$('#bowlWrap').onclick=null;
  try{await drpc('ny_reveal',{p_token:paper.t});board.revealed=true;setWho(paper.r);stage('<h2>Drawing…</h2>');$('#recCard').hidden=true;await animate()}
  catch(er){toast(errText(er))}finally{busy=false;stKey='';renderStage();renderRecip();refresh()}}
async function replay(){if(busy)return;busy=true;$('#recCard').hidden=true;stage('<h2>Drawing…</h2>');try{await animate()}finally{busy=false;stKey='';renderStage();renderRecip()}}
async function animate(){const bw=$('#bowlWrap'),s=$('#slip');bw.classList.remove('dim','go');setSlip('folded');
  $('#pit').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});
  if(RM){setSlip('open');bw.classList.add('dim');return}
  s.style.opacity=0;bw.classList.add('mix');
  await bw.animate([{transform:'rotate(0)'},{transform:'rotate(-5deg)'},{transform:'rotate(5deg)'},{transform:'rotate(-4deg)'},{transform:'rotate(4deg)'},{transform:'rotate(-2deg)'},{transform:'rotate(0)'}],{duration:1400,easing:'ease-in-out'}).finished;
  bw.classList.remove('mix');s.style.opacity='';
  await s.animate([{transform:'translateY(150px) scale(.28) rotate(-14deg)',opacity:0},{transform:'translateY(110px) scale(.3) rotate(-10deg)',opacity:1,offset:.15},{transform:'translateY(-120px) scale(.45) rotate(9deg)',offset:.55},{transform:'translateY(0) scale(1) rotate(0)'}],{duration:1500,easing:'cubic-bezier(.3,.7,.2,1)'}).finished;
  bw.classList.add('dim');await wait(300);
  s.classList.remove('ft');await wait(750);s.classList.remove('fb');await wait(650);confetti()}
function confetti(){const p=$('#pit'),c=['#f2d48a','#fff6dc','#ff6f91','#8fd3ff','#c9a24a'];
  for(let i=0;i<40;i++){const e=document.createElement('span');e.className='cf';e.style.background=c[i%c.length];p.appendChild(e);
    const x=(Math.random()*2-1)*340,y=-80-Math.random()*160;
    e.animate([{transform:'translate(0,0) rotate(0)',opacity:1},{transform:`translate(${x}px,${y}px) rotate(${Math.random()*540}deg)`,opacity:1,offset:.4},{transform:`translate(${x*1.2}px,${y+380}px) rotate(${Math.random()*900}deg)`,opacity:0}],{duration:1800+Math.random()*700,easing:'cubic-bezier(.2,.6,.4,1)'}).finished.then(()=>e.remove())}}

/* ---------- event actions ---------- */
async function invokeDraw(){const {data,error}=await sb.functions.invoke('start-draw',{body:{event_id:ev.id}});
  if(error){let m=error.message;try{const j=await error.context.json();if(j&&j.error)m=j.error}catch{}throw new Error(m)}
  if(data&&data.error)throw new Error(data.error)}
function bindEvent(){
  const cf=$('#chatf');if(cf)cf.onsubmit=async e=>{e.preventDefault();const inp=$('#chatT'),body=inp.value.trim();if(!body)return;inp.value='';
    try{const m=await drpc('ny_send_message',{p_token:paper.t,p_body:body});if(m.id>lastMsg){msgs.push(m);lastMsg=m.id;renderChat(false,[m]);$('#chatlog').scrollTop=1e9}}
    catch(er){inp.value=body;toast(errText(er))}inp.focus()};
  const wf=$('#wf');if(wf){
    const resetForm=()=>{editIdx=-1;wf.reset();$('#wSave').textContent='Add to wishlist';$('#wCancel').hidden=true};
    const save=async list=>{try{board.wishlist=await drpc('ny_set_wishlist',{p_token:paper.t,p_items:list});renderMine();return true}catch(er){toast(errText(er));return false}};
    wf.onsubmit=async e=>{e.preventDefault();const t=$('#wT').value.trim();if(!t)return;const raw=$('#wU').value.trim(),u=fixUrl(raw);
      if(raw&&!u){toast("That link doesn't look right. Please check it.");return}
      const list=(board.wishlist||[]).map(x=>({...x})),it={t,u,n:$('#wN').value.trim()},wasEdit=editIdx>=0&&editIdx<list.length;
      if(wasEdit)list[editIdx]=it;else{if(list.length>=25){toast('Up to 25 items only.');return}list.push(it)}
      $('#wSave').disabled=true;if(await save(list)){toast(wasEdit?'Item updated.':'Added to your wishlist.');resetForm()}$('#wSave').disabled=false};
    $('#wCancel').onclick=resetForm;
    $('#myList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const list=(board.wishlist||[]).map(x=>({...x}));
      if(b.dataset.e!=null){const i=+b.dataset.e,it=list[i];if(!it)return;editIdx=i;$('#wT').value=it.t||'';$('#wU').value=it.u||'';$('#wN').value=it.n||'';$('#wSave').textContent='Save changes';$('#wCancel').hidden=false;$('#wT').focus()}
      if(b.dataset.d!=null){const i=+b.dataset.d;if(!list[i])return;if(!await ask(`Delete "${list[i].t}" from your wishlist?`,'Delete'))return;list.splice(i,1);if(await save(list)){toast('Deleted.');if(editIdx===i)resetForm();else if(editIdx>i)editIdx--}}};
  }
  const ci=$('#copyInv');if(ci)ci.onclick=async()=>{try{await navigator.clipboard.writeText(inviteUrl(ev.code));toast('Invite link copied.')}catch{toast('Copy failed. The code is '+ev.code)}};
  const si=$('#shareInv');if(si)si.onclick=()=>navigator.share({title:ev.name,text:`Join our gift exchange "${ev.name}". Code: ${ev.code}`,url:inviteUrl(ev.code)}).catch(()=>{});
  const ed=$('#edf');if(ed)ed.onsubmit=async e=>{e.preventDefault();try{await rpc('ny_update_event',{p_event:ev.id,p_name:$('#eN').value.trim(),p_budget:$('#eB').value.trim(),p_date:$('#eD').value||null});
    ev.name=$('#eN').value.trim();ev.budget=$('#eB').value.trim();ev.date=$('#eD').value||null;renderHeroText();toast('Details saved.')}catch(er){toast(errText(er))}};
  const st=$('#startBtn');if(st)st.onclick=async()=>{if(ev.members<3){toast('You need at least 3 people.');return}
    if(!await ask(`Start the draw for ${ev.members} people? Everyone gets a secret dwarf, and no one can join after this.`,'Start'))return;
    st.disabled=true;try{await invokeDraw();toast('The draw has started!');reopen()}catch(er){toast(errText(er));st.disabled=false}};
  const rb=$('#resetBtn');if(rb)rb.onclick=async()=>{if(!await ask("Reset the draw? Every pick, wishlist and chat message will be erased, and everyone gets a new dwarf next time.",'Reset'))return;
    try{await rpc('ny_reset_draw',{p_event:ev.id});toast('Reset. Joining is open again.');reopen()}catch(er){toast(errText(er))}};
  const db_=$('#delBtn');if(db_)db_.onclick=async()=>{if(!await ask(`Delete "${ev.name}" for everyone? This can't be undone.`,'Delete'))return;
    try{await rpc('ny_delete_event',{p_event:ev.id});toast('Event deleted.');go('')}catch(er){toast(errText(er))}};
  const lb=$('#leaveBtn');if(lb)lb.onclick=async()=>{if(!await ask('Leave this event?','Leave'))return;
    try{await rpc('ny_leave_event',{p_event:ev.id});toast('You left the event.');go('')}catch(er){toast(errText(er))}};
}
function reopen(){const id=ev.id;stopTimers();msgs=[];lastMsg=0;openEvent(id)}

route();
})();
