(() => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NY = new Date().getMonth() === 0 ? new Date().getFullYear() : new Date().getFullYear() + 1;
const C = window.NY_CONFIG || {};
const CH = window.Chars;
// the character group of the open event: a group id, 'mix', or none (older draws are the Seven Dwarfs)
const THEME = () => (board && board.theme) || (ev && ev.theme) || 'dwarfs';
const av = (a, s, th) => a ? CH.svg(a, s, th || THEME()) : CH.mystery(s);
// privacy screen: parts marked .secret (your dwarf, your pick) stay blurred until tapped
const PRIV = () => localStorage.getItem('ny-priv') === '1';
function applyPriv(){document.body.classList.toggle('priv',PRIV())}
document.addEventListener('click',e=>{if(!PRIV())return;const el=e.target.closest('.secret');if(!el||el.classList.contains('shown'))return;
  e.preventDefault();e.stopPropagation();el.classList.add('shown');setTimeout(()=>el.classList.remove('shown'),5000)},true);

let sb = null, anon = null, session = null, priv = null;
let ev = null, paper = null, board = null, recip = null, busy = false, pollT = null, chatT = null, editIdx = -1, stKey = '';
let msgs = [], lastMsg = 0, authing = false, recovering = false, tab = 'home';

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
// emails pasted from chats often carry spaces, a trailing dot or capital letters
const cleanEmail=v=>String(v||'').replace(/[\s\u200b\u00a0]+/g,'').replace(/\.+$/,'').toLowerCase();
const EMAIL_OK=/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
const groupName=()=>{const t=THEME();return t==='mix'?'The characters':(CH.group(t)||CH.group('dwarfs')).name};
// the line under "You are …": the dwarfs keep their own, the others say where they come from
function meTag(a){const t=THEME();if(t==='dwarfs'&&CH.INFO[a])return CH.INFO[a].tag;const g=CH.group(t==='mix'?CH.MIX[a]:t);return g?(t==='mix'?`From the ${g.name}, in a mixed draw`:`One of the ${g.name}`):'Your secret character'}
// Start draw: choose a group that fits exactly, or a mix of characters from every group
function pickGroup(n){return new Promise(res=>{
  const opts=[...CH.fits(n).map(g=>({id:g.id,name:g.name,show:g.names.slice(0,6)})),{id:'mix',name:'Mix',show:null}];
  const mixShow=Object.keys(CH.MIX).sort(()=>Math.random()-.5).slice(0,6);
  const ov=document.createElement('div');ov.className='ov';
  ov.innerHTML=`<div class="dlg pick" role="dialog" aria-modal="true" aria-labelledby="pkT"><h2 id="pkT">Pick the characters</h2>
    <p class="sub">${n} people. Everyone gets one secret character from the group, and no one can join after this.</p>
    <div class="pklist" role="radiogroup" aria-labelledby="pkT">${opts.map((o,i)=>`<label class="pkopt"><input type="radio" name="pk" value="${o.id}" ${i?'':'checked'}>
      <span class="pkname"><b>${esc(o.name)}</b><small>${o.id==='mix'?`${n} different characters from all the groups`:esc(CH.group(o.id).names.join(', '))}</small></span>
      <span class="pkav">${(o.show||mixShow).map(a=>av(a,30,o.show?o.id:'mix')).join('')}</span></label>`).join('')}</div>
    ${opts.length===1?`<p class="tiny">No group has exactly ${n} characters, so this draw is a mix.</p>`:''}
    <div class="row end"><button class="ghost" id="pkNo">Never mind</button><button id="pkYes">Start the draw</button></div></div>`;
  document.body.appendChild(ov);ov.querySelector('#pkYes').focus();
  const done=v=>{ov.remove();document.removeEventListener('keydown',key);res(v)};
  const key=e=>{if(e.key==='Escape')done(null)};document.addEventListener('keydown',key);
  ov.querySelector('#pkNo').onclick=()=>done(null);
  ov.querySelector('#pkYes').onclick=()=>done(ov.querySelector('input[name=pk]:checked').value)})}
async function rpc(fn,args){const {data,error}=await sb.rpc(fn,args||{});if(error)throw error;return data}
// Dwarf actions go out without your sign-in, so the server only ever sees the dwarf's secret token.
async function drpc(fn,args){const {data,error}=await anon.rpc(fn,args||{});if(error)throw error;return data}
const fixUrl=u=>{u=(u||'').trim();if(!u)return'';if(/^http:\/\//i.test(u))u='https://'+u.slice(7);if(!/^https:\/\//i.test(u))u='https://'+u.replace(/^\/+/,'');try{return new URL(u).href}catch{return''}};
// shop share links can carry who shared them: drop tracking and share parameters, and refuse short share links
const SHORT_LINK=/^(s\.shopee\.[a-z.]+|shp\.ee|s\.lazada\.[a-z.]+|c\.lazada\.[a-z.]+|vt\.tiktok\.com|vm\.tiktok\.com|tiktok\.com\/t|a\.co|amzn\.to|bit\.ly|tinyurl\.com|fb\.me|l\.facebook\.com|lm\.facebook\.com)$/i;
const SHOP_HOST=/(^|\.)(shopee\.[a-z.]+|lazada\.[a-z.]+|tiktok\.com|zalora\.[a-z.]+|temu\.com|shein\.com)$/i;
const TRACK_PARAM=/^(utm_.*|fbclid|gclid|igsh|igshid|si|ref|ref_.*|share.*|sharer.*|uid|user.*|sp_atk|xptdk|smtt|spm|scm|from|clickTrackInfo|laz_.*|af_.*|mmp_pid|_branch.*|is_from_webapp|sender_device|sec_user_id|u_code|tt_from|mibextid|trk.*)$/i;
function cleanLink(u){if(!u)return{u:''};let x;try{x=new URL(u)}catch{return{u:''}}
  const h=x.hostname.replace(/^www\./,''),dir=x.pathname.replace(/\/+$/,'').replace(/\/[^/]*$/,'');
  if(SHORT_LINK.test(h)||SHORT_LINK.test(h+dir))return{u:'',short:true};
  if(SHOP_HOST.test(x.hostname))x.search='';else for(const k of [...x.searchParams.keys()])if(TRACK_PARAM.test(k))x.searchParams.delete(k);
  x.hash='';return{u:x.href}}
// share buttons give short links tied to whoever shared them; the open-link function follows one on the server
// (so the shop never sees this phone) and the app keeps only the product page
async function openShort(u){const btn=$('#wSave');if(btn){btn.disabled=true;btn.textContent='Opening the link…'}
  try{const {data,error}=await anon.functions.invoke('open-link',{body:{u}});if(error||!data||!data.u)return{u:'',short:true};
    const c=cleanLink(fixUrl(data.u));return c.u?c:{u:'',short:true}}
  catch{return{u:'',short:true}}
  finally{if(btn){btn.disabled=false;btn.textContent=editIdx>=0?'Save changes':'Add to wishlist'}}}
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return'link'}};
const fmtDate=d=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(d||'');if(!m)return'';return new Date(+m[1],m[2]-1,+m[3]).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})};
const fmtTime=t=>{const d=new Date(t),now=new Date();const tm=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});return d.toDateString()===now.toDateString()?tm:d.toLocaleDateString('en-US',{month:'short',day:'numeric'})+', '+tm};
// In the Android app the page runs from https://localhost, so links that leave the app use the public site.
const NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())||(location.protocol==='https:'&&location.hostname==='localhost');
const SITE=NATIVE&&C.site?C.site:location.origin+location.pathname;
const inviteUrl=code=>SITE+'?join='+encodeURIComponent(code);
const hero=html=>{$('#heroBody').innerHTML=html};
const stage=html=>{$('#st').innerHTML=html};
// gift marks: the giver marks an item ordered, bought, or "can't get" (with one of these reasons)
const CANT={stock:'Out of stock',budget:'Over the budget',area:'Not available where I am',link:"The link doesn't work",details:'Needs more details (size, color, model)'};
const GIFT={ordered:'ordered',bought:'bought'};
// mode: 'mine' (your own list: edit, delete), 'giver' (your pick's list: gift marks), or nothing (read only)
function wlItem(it,i,mode){const u=/^https:\/\//i.test(it.u||'')?cleanLink(it.u).u:'';
 const g=mode==='giver'&&recip&&recip.gift&&recip.gift.f===it.f?recip.gift.s:'',x=it.x&&CANT[it.x]?it.x:'';
 const mine=mode==='mine'&&board&&GIFT[board.gift]&&board.gift_f&&board.gift_f===it.f?board.gift:'';
 const mark=mode==='mine'?(mine?`<div class="mark ok">🎁 Your giver ${GIFT[mine]} this.</div>`:x?`<div class="mark cant">Your giver can't get this: ${esc(CANT[x])}.</div>`:'')
   :mode==='giver'?(g?`<div class="mark ok">You ${GIFT[g]} this.</div>`:x?`<div class="mark cant">You can't get this: ${esc(CANT[x])}.</div>`:''):'';
 // one row: the chosen mark is highlighted, and tapping it again takes it back
 const gb=(st,label,on)=>`<button type="button" aria-pressed="${on}" data-g="${on?'clear':st}" data-f="${esc(it.f||'')}">${label}</button>`;
 const gacts=mode==='giver'&&it.f?`<div class="seg" role="group" aria-label="Mark this item">${gb('ordered','Ordered',g==='ordered')}${gb('bought','Bought',g==='bought')}${gb('cant',"Can't get",!!x)}</div>`:'';
 return`<li><span class="num">${i+1}</span><div class="tx"><b>${esc(it.t)}</b>${it.n?`<div class="nt2">${esc(it.n)}</div>`:''}${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(host(u))} ↗</a>`:''}${mark}${gacts}</div>${mode==='mine'?`<div class="acts"><button class="ghost sm" data-e="${i}">Edit</button><button class="ghost sm" data-d="${i}">Delete</button></div>`:''}</li>`}
// a small list dialog: resolves to the chosen value, or null
function choose(title,sub,opts,yes){return new Promise(res=>{const ov=document.createElement('div');ov.className='ov';
  ov.innerHTML=`<div class="dlg pick" role="dialog" aria-modal="true" aria-labelledby="chT"><h2 id="chT">${esc(title)}</h2><p class="sub">${esc(sub)}</p>
    <div class="pklist" role="radiogroup" aria-labelledby="chT">${opts.map(([v,l],i)=>`<label class="pkopt"><input type="radio" name="ch" value="${esc(v)}" ${i?'':'checked'}><span class="pkname"><b>${esc(l)}</b></span></label>`).join('')}</div>
    <div class="row end"><button class="ghost" id="chNo">Never mind</button><button id="chYes">${esc(yes)}</button></div></div>`;
  document.body.appendChild(ov);ov.querySelector('#chYes').focus();
  const done=v=>{ov.remove();document.removeEventListener('keydown',key);res(v)};const key=e=>{if(e.key==='Escape')done(null)};document.addEventListener('keydown',key);
  ov.querySelector('#chNo').onclick=()=>done(null);ov.querySelector('#chYes').onclick=()=>done(ov.querySelector('input[name=ch]:checked').value)})}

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

/* ---------- sound effects (made on the fly, no audio files) ---------- */
const LS={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
applyPriv();
const SFX=(()=>{let ac=null,out=null,nb=null;
  const on=()=>LS.get('ny-sound')!=='off';
  const ctx=()=>{if(!on())return null;if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;ac=new A();out=ac.createGain();out.gain.value=.6;out.connect(ac.destination)}
    if(ac.state==='suspended')ac.resume();return ac};
  const noise=()=>{if(nb)return nb;const n=ac.sampleRate*2;nb=ac.createBuffer(1,n,ac.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;return nb};
  const tone=(f,t,dur,vol,type='sine')=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g).connect(out);o.start(t);o.stop(t+dur+.05)};
  // soft snare roll that builds while the bowl shakes
  function roll(dur){const a=ctx();if(!a)return;const t=a.currentTime,s=a.createBufferSource();s.buffer=noise();s.loop=true;
    const bp=a.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1900;bp.Q.value=.8;
    const trem=a.createGain();trem.gain.value=.5;const lfo=a.createOscillator(),lg=a.createGain();lg.gain.value=.5;lfo.frequency.setValueAtTime(13,t);lfo.frequency.linearRampToValueAtTime(24,t+dur);lfo.connect(lg).connect(trem.gain);
    const g=a.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.06,t+.15);g.gain.linearRampToValueAtTime(.2,t+dur);g.gain.linearRampToValueAtTime(0,t+dur+.1);
    s.connect(bp).connect(trem).connect(g).connect(out);s.start(t);lfo.start(t);s.stop(t+dur+.15);lfo.stop(t+dur+.15)}
  // papers rustling against the glass
  function rustle(dur,loud=1){const a=ctx();if(!a)return;const t0=a.currentTime,hp=a.createBiquadFilter();hp.type='highpass';hp.frequency.value=2600;hp.connect(out);
    for(let x=0;x<dur;x+=.05+Math.random()*.08){const t=t0+x,s=a.createBufferSource(),g=a.createGain(),v=(.05+Math.random()*.1)*loud;s.buffer=noise();
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+.07);s.connect(g).connect(hp);s.start(t,Math.random()*1.5,.09)}}
  function whoosh(dur){const a=ctx();if(!a)return;const t=a.currentTime,s=a.createBufferSource(),bp=a.createBiquadFilter(),g=a.createGain();s.buffer=noise();s.loop=true;
    bp.type='bandpass';bp.Q.value=1.2;bp.frequency.setValueAtTime(300,t);bp.frequency.exponentialRampToValueAtTime(2600,t+dur*.8);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+dur*.55);g.gain.linearRampToValueAtTime(0,t+dur);s.connect(bp).connect(g).connect(out);s.start(t);s.stop(t+dur+.05)}
  // a little music-box tune under the whole draw
  function music(dur){const a=ctx();if(!a)return;const t0=a.currentTime+.05,N=[784,659,784,880,1047,880,784,659,587,659,784,1047,1175,1047,880,784];
    for(let i=0,t=t0;t<t0+dur-.2;i++,t+=.26)tone(N[i%N.length],t,.55,.045,'triangle')}
  function chime(){const a=ctx();if(!a)return;const t=a.currentTime;[1047,1319,1568,2093].forEach((f,i)=>{tone(f,t+i*.09,1.4,.09);tone(f*2,t+i*.09,.6,.02)})}
  function pops(n=5){const a=ctx();if(!a)return;const t0=a.currentTime;for(let i=0;i<n;i++){const t=t0+.1+Math.random()*.9,o=a.createOscillator(),g=a.createGain();
    o.frequency.setValueAtTime(700+Math.random()*500,t);o.frequency.exponentialRampToValueAtTime(140,t+.09);g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.1);o.connect(g).connect(out);o.start(t);o.stop(t+.12)}}
  return{on,set:v=>LS.set('ny-sound',v?null:'off'),unlock:()=>ctx(),roll,rustle,whoosh,music,chime,pops};
})();
const sndIcon=on=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>${on?'<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>':'<path d="m16 9.5 5 5m0-5-5 5"/>'}</svg>`;
function paintSound(){const on=SFX.on();const b=$('#sndBtn');b.innerHTML=sndIcon(on);b.setAttribute('aria-pressed',on);b.title=on?'Sound on':'Sound off';
  const sw=$('#sndSw');if(sw)sw.setAttribute('aria-checked',on)}
function toggleSound(){SFX.set(!SFX.on());paintSound();if(SFX.on()){SFX.chime()}toast(SFX.on()?'Sound effects on.':'Sound effects off.')}

/* ---------- updates ---------- */
const VERSION=window.NY_VERSION||'web';
const newer=(a,b)=>{const pa=String(a).replace(/^\D+/,'').split('.').map(Number),pb=String(b).replace(/^\D+/,'').split('.').map(Number);
  for(let i=0;i<Math.max(pa.length,pb.length);i++){const x=pa[i]||0,y=pb[i]||0;if(x!==y)return x>y}return false};
let upd=null; // {version,url} when a newer Android build exists
async function checkUpdates(manual){
  if(NATIVE){
    if(!C.repo){if(manual)toast("Updates aren't set up for this build.");return}
    try{const r=await fetch(`https://api.github.com/repos/${C.repo}/releases/latest`,{headers:{Accept:'application/vnd.github+json'},cache:'no-store'});if(!r.ok)throw new Error();
      const j=await r.json(),v=(j.tag_name||'').replace(/^app-/,''),apk=(j.assets||[]).find(x=>/\.apk$/i.test(x.name));
      LS.set('ny-upd-at',String(Date.now()));
      if(apk&&VERSION!=='web'&&newer(v,VERSION)){upd={version:v,url:apk.browser_download_url,notes:j.body||''};showUpd()}
      else{upd=null;$('#updBar').hidden=true;updH();if(manual)toast(`You're up to date (version ${VERSION}).`)}
    }catch{if(manual)toast("Couldn't check for updates. Check your connection.")}
    if(tab==='me')paintUpd();return}
  // website: ask the browser for a fresh copy of the app files
  try{const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();
    if(reg){await reg.update();const w=reg.installing||reg.waiting;if(w){toast('Updating…');w.addEventListener('statechange',()=>{if(w.state==='activated')location.reload()});setTimeout(()=>location.reload(),2500);return}}
    if(manual)toast("You're on the latest version.")}catch{if(manual)toast("Couldn't check for updates. Check your connection.")}}
function showUpd(){if(!upd)return;if(LS.get('ny-upd-skip')===upd.version)return;$('#updText').textContent=`Version ${upd.version} is available.`;$('#updGo').href=upd.url;$('#updBar').hidden=false;updH()}
// the chat page fills the screen, so it must leave room for the update banner
function updH(){const b=$('#updBar');document.documentElement.style.setProperty('--updh',b.hidden?'0px':b.offsetHeight+'px')}
addEventListener('resize',updH);
$('#updX').onclick=()=>{if(upd)LS.set('ny-upd-skip',upd.version);$('#updBar').hidden=true;updH()};
function paintUpd(){const el=$('#updInfo');if(!el)return;
  el.innerHTML=upd?`<b>Version ${esc(upd.version)} is ready</b><span class="sub" style="margin:0">You have ${esc(VERSION)}. Download it, then open the file to install. Your events stay.</span><div class="row start"><a class="btn" href="${esc(upd.url)}">Download update</a></div>`
    :`<span class="sub" style="margin:0">${NATIVE?`Version ${esc(VERSION)}`:'Website version'} · ${LS.get('ny-upd-at')?'checked '+esc(fmtTime(+LS.get('ny-upd-at'))):'not checked yet'}</span>`}

/* ---------- push notifications (website: Web Push, Android app: FCM) ---------- */
const PUSH_OK=!NATIVE&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));
let pushSynced=false;
async function pushSub(){if(!PUSH_OK)return null;try{const r=await navigator.serviceWorker.ready;return await r.pushManager.getSubscription()}catch{return null}}
async function savePush(s){const j=s.toJSON();await rpc('ny_push_subscribe',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth})}
async function webPushOn(){
  const perm=await Notification.requestPermission();
  if(perm!=='granted'){toast(perm==='denied'?'Notifications are blocked. Allow them for this site in your browser settings.':'Notifications were not turned on.');return false}
  const {data,error}=await anon.functions.invoke('notify',{body:{kind:'key'}});if(error||!data||!data.pub)throw new Error("Couldn't set up notifications. Please try again.");
  const r=await navigator.serviceWorker.ready;let sub=await r.pushManager.getSubscription();
  if(!sub)try{sub=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:unb64u(data.pub)})}catch{throw new Error("This browser couldn't turn on notifications. Try Chrome, or open the app from your Home Screen.")}
  await savePush(sub);toast("Notifications on. We'll tell you when the draw starts and when the group chats.");return true}
// Android app: Firebase Cloud Messaging through the Capacitor plugin (only in builds that have google-services.json)
const NPUSH=NATIVE&&C.fcm&&window.capacitorPushNotifications?window.capacitorPushNotifications.PushNotifications:null;
let npTok=null,npWait=null;
if(NPUSH){
  NPUSH.addListener('registration',t=>{npTok=t.value;LS.set('ny-fcm',t.value);if(npWait){npWait.ok(t.value);npWait=null}else if(session&&LS.get('ny-fcm-on')==='1')rpc('ny_push_fcm_subscribe',{p_token:t.value}).catch(()=>{})});
  NPUSH.addListener('registrationError',e=>{if(npWait){npWait.no(new Error("Couldn't turn on notifications. Check that Google Play services is up to date."));npWait=null}});
  NPUSH.addListener('pushNotificationActionPerformed',a=>{const u=a&&a.notification&&a.notification.data&&a.notification.data.url;if(u){const q=String(u).split('?')[1]||'';if(/(^|&)upd=1/.test(q)){checkUpdates(false);go('t=me')}else go(q)}});
  NPUSH.createChannel&&NPUSH.createChannel({id:'ny',name:'Draw and chat',importance:4,vibration:true}).catch(()=>{})}
const PUSH_ANY=PUSH_OK||!!NPUSH;
async function npRegister(){return new Promise((ok,no)=>{npWait={ok,no};NPUSH.register().catch(no);setTimeout(()=>{if(npWait){npWait=null;no(new Error("Couldn't reach the notification service. Please try again."))}},20000)})}
async function npPerm(){try{return (await NPUSH.checkPermissions()).receive}catch{return'prompt'}}
async function pushIsOn(){if(NPUSH)return LS.get('ny-fcm-on')==='1'&&await npPerm()==='granted';const sub=await pushSub();return!!sub&&Notification.permission==='granted'}
async function pushCanAsk(){if(NPUSH)return LS.get('ny-fcm-on')!=='1'&&await npPerm()!=='denied';return PUSH_OK&&Notification.permission==='default'&&!await pushSub()}
async function pushOn(){
  if(NPUSH){let p=await npPerm();if(p!=='granted')p=(await NPUSH.requestPermissions()).receive;
    if(p!=='granted'){toast('Notifications are blocked. Allow them for New Year Draw in your phone settings.');return false}
    const tok=await npRegister();await rpc('ny_push_fcm_subscribe',{p_token:tok});LS.set('ny-fcm-on','1');
    toast("Notifications on. We'll tell you when the draw starts and when the group chats.");return true}
  return webPushOn()}
async function pushOff(){
  if(NPUSH){const t=npTok||LS.get('ny-fcm');LS.set('ny-fcm-on',null);if(t)try{await rpc('ny_push_fcm_unsubscribe',{p_token:t})}catch{}await NPUSH.unregister().catch(()=>{});LS.set('ny-fcm',null);npTok=null;return}
  const sub=await pushSub();if(!sub)return;try{await rpc('ny_push_unsubscribe',{p_endpoint:sub.endpoint})}catch{}await sub.unsubscribe().catch(()=>{})}
// a device that already has notifications on follows whoever is signed in
async function syncPush(){if(pushSynced)return;
  if(NPUSH){if(LS.get('ny-fcm-on')!=='1'||await npPerm()!=='granted')return;pushSynced=true;NPUSH.register().catch(()=>{pushSynced=false});return}
  if(!PUSH_OK||Notification.permission!=='granted')return;pushSynced=true;const sub=await pushSub();if(sub)savePush(sub).catch(()=>{pushSynced=false})}
function pushRow(){
  if(isIOS&&!standalone)return'<div class="setrow"><span><b>Notifications</b><small>On iPhone or iPad, add this site to your Home Screen first (Share, then "Add to Home Screen") and open it from there.</small></span></div>';
  if(NATIVE&&!NPUSH)return'<div class="setrow"><span><b>Notifications</b><small>Coming to the Android app soon. For now, turn them on in the website.</small></span></div>';
  if(!PUSH_ANY)return'';
  return'<div class="setrow"><span><b>Notifications</b><small>When the draw starts and when someone chats</small></span><button type="button" class="switch" role="switch" id="pushSw" aria-checked="false" aria-label="Notifications"><i></i></button></div>'}
async function bindPushSwitch(){const sw=$('#pushSw');if(!sw)return;
  const paint=async()=>{sw.setAttribute('aria-checked',await pushIsOn())};await paint();
  sw.onclick=async()=>{sw.disabled=true;try{if(sw.getAttribute('aria-checked')==='true'){await pushOff();toast('Notifications off.')}else await pushOn()}catch(er){toast(errText(er))}await paint();sw.disabled=false}}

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
  if(evt==='SIGNED_OUT'){priv=null;closeEvent();route()}
},0)});
window.addEventListener('popstate',route);
document.addEventListener('click',e=>{const a=e.target.closest('a[data-nav]');if(!a)return;e.preventDefault();go(a.dataset.nav)});
document.addEventListener('click',e=>{const b=e.target.closest('.pmgo');if(!b||!ev)return;chatView=b.dataset.pm;go('t=chat&e='+ev.id)});
function go(qs){history.pushState(null,'',qs?'?'+qs:location.pathname);route()}
const tabQs=t=>t==='home'?'':'t='+t+(ev?'&e='+ev.id:'');
document.querySelectorAll('#tabbar [data-tab]').forEach(b=>b.onclick=()=>{if(b.dataset.tab===tab){window.scrollTo({top:0,behavior:'smooth'});return}go(tabQs(b.dataset.tab))});
$('#abTitle').onclick=()=>go('');
$('#sndBtn').onclick=toggleSound;
// back from the background: Android's WebView sometimes returns without painting the page, so force a repaint,
// and rebuild the screen if it came back empty
function wake(){const r=document.documentElement;r.style.opacity='.999';requestAnimationFrame(()=>requestAnimationFrame(()=>{r.style.opacity=''}));
  window.dispatchEvent(new Event('resize'));
  if(!$('#main').children.length&&!$('#hero').textContent.trim())route()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;wake();if(ev){refresh();pollChat()}});
window.addEventListener('pageshow',e=>{if(e.persisted)wake()});
if(NATIVE)document.documentElement.classList.add('native');

let deferred=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;if(tab==='me'&&session)renderMe()});
window.addEventListener('appinstalled',()=>{deferred=null;toast('Installed! Open it from your home screen.')});
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
// keep the sign-in and the secret key when the browser clears space (website only; the app keeps them anyway)
if(!NATIVE&&navigator.storage&&navigator.storage.persist)navigator.storage.persisted().then(p=>p||navigator.storage.persist()).catch(()=>{});
if(!NATIVE&&'serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
if(NATIVE&&Date.now()-(+LS.get('ny-upd-at')||0)>6*3600e3)setTimeout(()=>checkUpdates(false),3000);

function stopTimers(){clearInterval(pollT);clearInterval(chatT);clearInterval(shT);pollT=chatT=shT=null}
function closeEvent(){stopTimers();SH=null;if(SW&&SW.t)clearInterval(SW.t);SW=null;ev=null;paper=null;board=null;recip=null;stKey='';editIdx=-1;msgs=[];lastMsg=0;pm={giver:[],pick:[]};pmLast={giver:0,pick:0};chatView='group'}
function appMode(on){document.body.classList.toggle('app',on);$('#tabbar').hidden=!on;$('#appbar').hidden=!on;if(!on)$('#hero').hidden=false}
async function route(){
  if(recovering)return;
  const {data}=await sb.auth.getSession();session=data.session;
  let p=new URLSearchParams(location.search);
  if(!session){closeEvent();appMode(false);return renderAuth(p.get('join'))}
  if(!priv)priv=await idbGet(session.user.id);
  if(!priv){closeEvent();appMode(false);return renderUnlock()}
  syncPush();
  if(p.get('join')){const code=p.get('join');
    try{const id=await rpc('ny_join_event',{p_code:code});toast("You're in the bowl!");history.replaceState(null,'','?t=draw&e='+id)}
    catch(e){toast(errText(e));history.replaceState(null,'',location.pathname)}
    p=new URLSearchParams(location.search)}
  tab=['home','draw','chat','wish','me','show'].includes(p.get('t'))?p.get('t'):(p.get('e')?'draw':'home');
  const want=p.get('e')||LS.get('ny-ev');
  if(want&&(!ev||ev.id!==want))await loadEvent(want,!!p.get('e'));
  renderTab();
}
async function loadEvent(id,loud){closeEvent();
  try{ev=await rpc('ny_event',{p_event:id})}catch(er){if(loud)toast(errText(er));LS.set('ny-ev',null);ev=null;return}
  LS.set('ny-ev',id);await loadPaper();
  pollT=setInterval(refresh,20000);chatT=setInterval(pollChat,4000);shT=setInterval(()=>{if(!document.hidden&&(tab==='draw'||(!(SH&&SH.ready)&&(getPrep()||{}).go)))pollShow()},5000);pollChat();
}
const lockIcon='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
async function afterPassword(pw){const r=await setupKeys(pw);if(r==='replaced')toast('Your password changed, so your secret key was renewed. If a draw already started, ask its creator to reset it.')}

/* ---------- sign in ---------- */
const brandLine='<div class="brand">New Year Draw</div>';
function renderAuth(code){
  showPit(false);stage('');document.title='New Year Draw';
  hero(`${brandLine}<h1>A gift exchange where everyone is a secret character</h1>
  <p class="lead">${code?`You've been invited to a draw (code <b>${esc(code)}</b>). `:''}When the draw starts everyone becomes a character from one group, like the Seven Dwarfs or the Powerpuff Girls. Nobody can tell which one is you: not the other players, not the creator, and not the database.</p>
  <div class="dwarfrow">${[['Happy','dwarfs'],['Bubbles','powerpuff'],['Leonardo','turtles'],['Goku','dragonball'],['Chase','pups'],['Fire','elements'],['Saturn','planets'],['Watermelon','fruits'],['Tiger','zodiac']].map(([n,g])=>av(n,46,g)).join('')}</div>
  <form class="auth form" id="af" autocomplete="on">
    <label>Email<input id="aE" type="email" autocomplete="email" autocapitalize="off" spellcheck="false" required></label>
    <label>Password<input id="aP" type="password" autocomplete="current-password" minlength="8" required></label>
    <div class="row"><button class="gold" id="aGo">Sign in</button><button type="button" class="linkbtn" id="aForgot" style="color:#f5ead0">Forgot password?</button></div>
    <p class="sw" id="aSw">New here? <button type="button" class="linkbtn" id="aMode">Create an account</button></p>
  </form>`);
  let mode='in';
  $('#aMode').onclick=()=>{mode=mode==='in'?'up':'in';$('#aGo').textContent=mode==='in'?'Sign in':'Create account';$('#aP').autocomplete=mode==='in'?'current-password':'new-password';
    $('#aSw').firstChild.textContent=mode==='in'?'New here? ':'Already have an account? ';$('#aMode').textContent=mode==='in'?'Create an account':'Sign in'};
  $('#af').onsubmit=async e=>{e.preventDefault();const email=cleanEmail($('#aE').value),password=$('#aP').value;$('#aE').value=email;if(!EMAIL_OK.test(email)){toast('That email looks incomplete. It should look like name@gmail.com.');$('#aE').focus();return}$('#aGo').disabled=true;authing=true;
    try{if(mode==='in'){const {data,error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;session=data.session}
      else{const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:NATIVE?SITE+location.search:location.href}});if(error)throw error;
        if(!data.session){toast('Check your email to confirm your account, then sign in.');if(mode==='up')$('#aMode').click();return}session=data.session}
      $('#aGo').textContent='Setting up your secret key…';await afterPassword(password);authing=false;route()}
    catch(er){toast(/invalid login/i.test(er.message)?'Wrong email or password.':/invalid.*email|email.*invalid|format/i.test(er.message)?'That email address doesn\'t look right. Check it for typos.':errText(er))}finally{authing=false;const b=$('#aGo');if(b){b.disabled=false;b.textContent=mode==='in'?'Sign in':'Create account'}}};
  $('#aForgot').onclick=async()=>{const email=cleanEmail($('#aE').value);if(!EMAIL_OK.test(email)){toast('Type your email first.');$('#aE').focus();return}
    const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:SITE});toast(error?errText(error):'If that email has an account, a reset link is on its way.')};
  $('#main').className='band';
  $('#main').innerHTML=`<div class="stack"><section class="card"><h2>How it works</h2><ul class="wl">
    <li><span class="num">1</span><div class="tx"><b>Someone creates the event</b><div class="nt2">They share an invite link or a 6-letter code. The creator plays too.</div></div></li>
    <li><span class="num">2</span><div class="tx"><b>Everyone joins on their own</b><div class="nt2">Up to 30 people. Groups like the Seven Dwarfs fit their exact size, or mix characters from every group.</div></div></li>
    <li><span class="num">3</span><div class="tx"><b>The draw starts</b><div class="nt2">Everyone gets a random character and a folded paper. Open the app and pull yours from the fishbowl.</div></div></li>
    <li><span class="num">4</span><div class="tx"><b>Wishlists and group chat</b><div class="nt2">Fill in your wishlist and chat with the group, all as your character.</div></div></li>
  </ul></section><section class="card"><h2>Secret by design</h2><p class="sub" style="margin:0">Your paper is locked with a key only your password can open. The database stores characters, wishlists and chat with no link to any account, so even someone looking at the database can't tell who is who.</p></section></div>`;
}
function renderUnlock(){
  showPit(false);stage('');$('#main').className='band';
  hero(`${brandLine}<h1>Unlock your secret key</h1><p class="lead">For your privacy, your character is locked with your password. Enter it once on this device.</p>
  <form class="auth form" id="uf"><label>Password<input id="uP" type="password" autocomplete="current-password" required></label><div class="row"><button class="gold" id="uGo">Unlock</button><button type="button" class="linkbtn" id="uOut" style="color:#f5ead0">Use another account</button></div></form>`);
  $('#main').innerHTML='';
  $('#uOut').onclick=()=>sb.auth.signOut();
  $('#uf').onsubmit=async e=>{e.preventDefault();const pw=$('#uP').value;$('#uGo').disabled=true;
    try{const {error}=await sb.auth.signInWithPassword({email:session.user.email,password:pw});if(error)throw error;await afterPassword(pw);route()}
    catch(er){toast(/invalid login/i.test(er.message)?'Wrong password.':errText(er))}finally{const b=$('#uGo');if(b)b.disabled=false}};
}
function renderNewPassword(){
  appMode(false);showPit(false);stage('');$('#main').className='band';
  hero(`${brandLine}<h1>Set a new password</h1><form class="auth form" id="np"><label>New password<input id="npP" type="password" autocomplete="new-password" minlength="8" required></label><div class="row"><button class="gold">Save password</button></div></form>`);
  $('#main').innerHTML='';
  $('#np').onsubmit=async e=>{e.preventDefault();const pw=$('#npP').value;const {error}=await sb.auth.updateUser({password:pw});if(error){toast(errText(error));return}
    recovering=false;const {data}=await sb.auth.getSession();session=data.session;await afterPassword(pw);toast('Password saved.');history.replaceState(null,'',location.pathname);route()};
}

/* ---------- tabs ---------- */
function renderTab(){
  document.body.classList.remove('showmode');
  if(tab==='show'){window.scrollTo(0,0);document.title='Reveal show · New Year Draw';return renderShow()}
  appMode(true);paintSound();
  document.querySelectorAll('#tabbar [data-tab]').forEach(b=>b.toggleAttribute('aria-current',b.dataset.tab===tab));
  document.querySelectorAll('#tabbar [aria-current]').forEach(b=>b.setAttribute('aria-current','page'));
  const onEv=!!ev&&tab!=='home';
  $('#abText').textContent=onEv?ev.name:'New Year Draw';$('#abCaret').style.display=onEv?'':'none';$('#abTitle').classList.toggle('brandy',!onEv);
  $('#hero').hidden=!(tab==='draw'&&ev);showPit(tab==='draw'&&!!ev);
  $('#main').className='band tab-'+tab;stKey='';
  if(tab==='home')renderHome();else if(tab==='me')renderMe();else if(!ev)renderNoEvent();else({draw:renderDraw,chat:renderChatTab,wish:renderWish})[tab]();
  document.title=onEv?ev.name+' · New Year Draw':'New Year Draw';
  updateBadge();if(tab!=='chat')window.scrollTo(0,0);
}
function renderNoEvent(){
  $('#main').innerHTML=`<div class="stack"><section class="card center-card">${av(null,72)}<h2>Pick an event first</h2><p class="sub">Open one of your gift exchanges on the Home tab, or join one with a code.</p><div class="row"><a class="btn" href="./" data-nav="">Go to Home</a></div></section></div>`}

/* ---------- home ---------- */
async function renderHome(){
  $('#main').innerHTML=`<div class="stack">
    <div class="pagehead"><h1>Your gift exchanges</h1><p class="sub">Open an event to draw, chat and fill in your wishlist.</p></div>
    <section><ul class="evs" id="evs"><li class="empty">Loading…</li></ul></section>
    <section class="card nudge" id="pushNudge" hidden><div><b>Get notified</b><small>Know right away when the draw starts and when the group chats.</small></div><button id="nudgeOn">Turn on</button><button type="button" class="icobtn" id="nudgeX" aria-label="Not now">✕</button></section>
    <section class="card"><h2>Join an event</h2><form class="form" id="jf"><label>Invite code<input id="jC" maxlength="6" autocapitalize="characters" placeholder="e.g. K7Q2MD" required style="text-transform:uppercase;letter-spacing:.12em"></label><div class="row start"><button>Join</button></div></form></section>
    <section class="card"><h2>Create an event</h2><p class="sub">You'll play too, as a secret character like everyone else.</p><form class="form" id="cf">
      <label>Event name<input id="cN" maxlength="60" value="New Year Draw ${NY}" required></label>
      <div class="f2"><label>Budget (₱)<input id="cB" maxlength="20" inputmode="numeric" placeholder="500"></label><label>Exchange date<input id="cD" type="date"></label></div>
      <div class="row start"><button class="ghost">Create event</button></div></form></section></div>`;
  $('#jf').onsubmit=async e=>{e.preventDefault();try{const id=await rpc('ny_join_event',{p_code:$('#jC').value.trim()});toast("You're in the bowl!");go('t=draw&e='+id)}catch(er){toast(errText(er))}};
  $('#cf').onsubmit=async e=>{e.preventDefault();const b=e.submitter;if(b)b.disabled=true;
    try{const id=await rpc('ny_create_event',{p_name:$('#cN').value.trim(),p_budget:$('#cB').value.trim(),p_date:$('#cD').value||null});toast('Event created. Share the invite!');go('t=draw&e='+id)}catch(er){toast(errText(er));if(b)b.disabled=false}};
  if(PUSH_ANY&&!LS.get('ny-nudge-x'))pushCanAsk().then(can=>{const n=$('#pushNudge');if(!n||!can)return;n.hidden=false;
    $('#nudgeOn').onclick=async()=>{try{if(await pushOn())n.hidden=true}catch(er){toast(errText(er))}};$('#nudgeX').onclick=()=>{LS.set('ny-nudge-x','1');n.hidden=true}});
  try{const list=await rpc('ny_my_events');if(tab!=='home')return;
    $('#evs').innerHTML=list.length?list.map(x=>{const cur=ev&&ev.id===x.id,a=cur&&paper?paper.a:null;
      return`<li><a class="ev ${cur?'cur':''}" href="?t=draw&e=${esc(x.id)}" data-nav="t=draw&e=${esc(x.id)}"><span class="${a?'secret':''}">${av(a,56,x.theme||'dwarfs')}</span><span><b>${esc(x.name)}</b><small>${x.status==='drawn'?'Draw started':`${x.members} joined`}${x.is_creator?' · Creator':''}${x.exchange_date?' · '+esc(fmtDate(x.exchange_date)):''}</small></span><svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg></a></li>`}).join('')
      :'<li class="empty card">No events yet. Join one with a code or create your own below.</li>'}
  catch(er){$('#evs').innerHTML=`<li class="empty">${esc(errText(er))}</li>`}
}

/* ---------- draw tab ---------- */
function showPit(on){$('#pit').hidden=!on}
async function loadPaper(){paper=null;board=null;recip=null;if(ev.status!=='drawn')return;
  paper=await openSealed(ev.sealed);
  if(paper){try{board=await drpc('ny_board',{p_token:paper.t});await loadRecip()}catch{paper=null}}}
// the wishlist of the dwarf you give to; newer papers carry a key that opens only that one
async function loadRecip(){if(!paper||!board)return;
  if(paper.k){recip=await drpc('ny_recipient',{p_token:paper.t,p_key:paper.k});return}
  recip=(board.board||[]).find(b=>b.alias===paper.r&&b.wishlist)||null}
async function refresh(){if(!ev||busy||document.hidden)return;
  try{const n=await rpc('ny_event',{p_event:ev.id});const changed=n.status!==ev.status||n.sealed!==ev.sealed;ev=n;
    if(changed){msgs=[];lastMsg=0;await loadPaper();renderTab();pollChat();return}
    if(paper){board=await drpc('ny_board',{p_token:paper.t});await loadRecip()}
    if(tab==='draw'){renderHeroText();renderX();renderShowCard();renderBoard();renderRecip();renderStage()}else if(tab==='wish'){renderRecipList();renderMine()}}catch{}}
const recipientRow=()=>paper?recip:null;
function renderHeroText(){
  const c=[];if(ev.budget)c.push('₱'+ev.budget);const d=fmtDate(ev.date);if(d)c.push(d);c.push(ev.members+' joined');
  hero(`<div class="meta">${c.map(x=>`<span class="chip">${esc(x)}</span>`).join('')}</div>`);
}
function renderDraw(){
  renderHeroText();
  const open=ev.status==='open';
  $('#main').innerHTML=`<div class="stack">
    <section class="card xday" id="xCard" hidden></section>
    <section class="card shcard" id="shCard" hidden></section>
    <section class="card recip secret" id="recCard" hidden></section>
    ${open?`<section class="card"><h2>Invite people</h2><p class="sub">Send this link or code. Each person joins on their own. Up to 30 people.</p><div class="code">${esc(ev.code)}</div>
      <div class="row start"><button id="copyInv">Copy invite link</button>${navigator.share?'<button class="ghost" id="shareInv">Share</button>':''}</div></section>`:''}
    <section class="card"><h2>${ev.status==='drawn'?esc(groupName()):'The characters'}</h2><div id="board"></div></section>
    ${ev.is_creator?`<section class="card"><h2>Creator tools</h2><p class="sub">${open?'Start the draw once everyone has joined. No one can join after that.':'The draw has started. Resetting erases every pick, wishlist and chat message.'}</p>
      <form class="form" id="edf"><label>Event name<input id="eN" maxlength="60" value="${esc(ev.name)}" required></label>
      <div class="f2"><label>Budget (₱)<input id="eB" maxlength="20" inputmode="numeric" value="${esc(ev.budget)}"></label><label>Exchange date<input id="eD" type="date" value="${esc(ev.date||'')}"></label></div>
      <div class="row start"><button class="ghost">Save details</button></div></form>
      <div class="row start sep">${open?'<button id="startBtn">Start the draw</button>':'<button class="ghost" id="resetBtn">Reset the draw</button>'}<button class="ghost danger" id="delBtn">Delete event</button></div>
      <div class="lock">${lockIcon}<span>Even as creator, you can't see who is behind each character or who picked whom. The server seals each person's paper with their own key, and nothing saved in the database links an account to a character.</span></div></section>`
      :(open?'<div class="row start"><button class="ghost danger" id="leaveBtn">Leave this event</button></div>':'')}
  </div>`;
  renderX();renderShowCard();pollShow();renderBoard();renderRecip();renderStage();bindEvent();
}
function renderBoard(){const el=$('#board');if(!el)return;
  if(!board){const fit=ev.members>=3?CH.fits(ev.members).map(g=>g.name):[];
    el.innerHTML=`<p class="sub">${ev.members} ${ev.members===1?'person has':'people have'} joined. Character names appear here once the draw starts.${ev.status==='drawn'?'':fit.length?` With ${ev.members} people the creator can pick ${esc(fit.join(', '))}, or a mix.`:ev.members>=3?' The creator can pick a mix of characters, or wait for more people to fit a group.':''}</p>
    <div class="slots">${Array.from({length:ev.members},()=>'<span class="slot on">✓</span>').join('')}</div>`;return}
  // only aliases and a total: showing who has drawn or how many wishes each has would let people match a dwarf to a phone
  const done=board.drawn??0,total=board.total??board.board.length,pct=total?Math.round(done*100/total):0;
  el.innerHTML=`<div class="drawprog"><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}" aria-label="Papers drawn"><i style="width:${pct}%"></i></div>
    <p><b>${done} of ${total}</b> ${done===total?'have drawn. Everyone has their pick! 🎉':'have drawn their paper.'}</p></div>
    <ul class="dgrid">${board.board.map(b=>`<li class="${b.alias===paper.a&&!PRIV()?'mine':''}">${av(b.alias,56)}<span>${esc(b.alias)}</span>${b.alias===paper.a&&!PRIV()?'<small>You</small>':''}</li>`).join('')}</ul>
    <p class="tiny">${lockIcon}<span>To keep everyone hidden, the app doesn't show who has drawn or how many wishes each character has.</span></p>`}
function renderRecip(){const card=$('#recCard');if(!card)return;const r=recipientRow(),show=!!r&&board.revealed&&!busy;card.hidden=!show;if(!show)return;
  card.innerHTML=`<div class="me">${av(r.alias,64)}<div><small class="sub" style="margin:0">You're giving a gift to</small><b>${esc(r.alias)}</b><p>${r.wishlist.length?`${r.wishlist.length} item${r.wishlist.length>1?'s':''} on their wishlist`:"Their wishlist is still empty"}</p></div></div>
    <div class="row start"><a class="btn" href="?t=wish&e=${esc(ev.id)}" data-nav="t=wish&e=${esc(ev.id)}">See ${esc(r.alias)}'s wishlist</a></div>`}

/* ---------- exchange day: the app picks who gives first ---------- */
let xBusy=false;
const daysTo=(a,b)=>Math.round((Date.UTC(...b.split('-').map((x,i)=>i===1?x-1:+x))-Date.UTC(...a.split('-').map((x,i)=>i===1?x-1:+x)))/864e5);
function renderX(){const card=$('#xCard');if(!card||xBusy)return;if(!board||!paper){card.hidden=true;return}card.hidden=false;
  const f=board.first,seenK='ny-first-'+ev.id;
  if(f){const you=f===paper.a;
    card.innerHTML=`<h2>Gift exchange</h2><div class="xpick">${av(f,88)}<div><small>First to give</small><b>${esc(f)}${you&&!PRIV()?' (you!)':''}</b></div></div>
      <ol class="xsteps"><li><b>${esc(f)}</b> gives a gift to their pick.${you&&!PRIV()?' That means you start! 🎁':''}</li><li>Whoever just got a gift gives next.</li><li>Keep going until everyone has given.</li></ol>
      <div class="row start"><button class="ghost" id="xAgain">Watch the pick again</button></div>`;
    $('#xAgain').onclick=()=>spinFirst(f);
    if(LS.get(seenK)!==f&&tab==='draw'&&!document.hidden){LS.set(seenK,f);spinFirst(f)}return}
  const left=board.date?daysTo(board.today,board.date):0;
  if(left>0){card.innerHTML=`<h2>Gift exchange</h2><p class="sub">On ${esc(fmtDate(board.date))}, the app will pick who gives first. ${left===1?'That\'s tomorrow!':`${left} days to go.`}</p>`;return}
  card.innerHTML=`<h2>${board.date?"It's gift exchange day! 🎉":'Gift exchange'}</h2><p class="sub">When everyone is together, let the app pick who gives first. Anyone can press it, and it picks only once for the whole group.</p>
    <div class="row start"><button class="gold" id="xGo">Pick who gives first</button></div>`;
  $('#xGo').onclick=pickFirst}
async function pickFirst(){if(xBusy||!paper)return;SFX.unlock();const b=$('#xGo');if(b)b.disabled=true;
  try{const r=await drpc('ny_exchange_start',{p_token:paper.t});board.first=r.first;board.first_at=r.first_at;LS.set('ny-first-'+ev.id,r.first);
    try{anon.functions.invoke('notify',{body:{kind:'exchange',token:paper.t}}).catch(()=>{})}catch{}pollChat();await spinFirst(r.first)}
  catch(er){toast(errText(er));if(b)b.disabled=false}}
async function spinFirst(f){const card=$('#xCard');if(!card||xBusy||!board)return;xBusy=true;SFX.unlock();
  const names=board.board.map(b=>b.alias);
  card.innerHTML=`<h2>Who gives first?</h2><div class="xspin"><span id="xFace">${av(names[0],120)}</span><b id="xName">${esc(names[0])}</b></div>`;
  card.scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});
  try{if(!RM){SFX.music(3.6);SFX.roll(2.6);let i=0,d=60;const t0=performance.now();
      while(performance.now()-t0<2600){if(!$('#xFace'))return;i=(i+1)%names.length;$('#xFace').innerHTML=av(names[i],120);$('#xName').textContent=names[i];await wait(d);d*=1.12}}
    if(!$('#xFace'))return;$('#xFace').innerHTML=av(f,120);$('#xName').textContent=f;$('.xspin').classList.add('win');SFX.chime();SFX.pops(6);confetti();await wait(1600)}
  finally{xBusy=false;renderX()}}

/* ---------- chat tab ---------- */
const EMOJI='😀 😂 🥹 😍 😘 😎 🤩 🥳 😅 😭 🤔 🙈 🙏 👍 👏 🙌 💪 ❤️ 💛 ✨ 🎉 🎊 🎆 🎇 🎁 🎄 🍾 🥂 🍰 🍜 🛍️ 💸 🤫 👀 🔥 ⭐'.split(' ');
function renderChatTab(){
  const me=paper?paper.a:null,broken=ev.status==='drawn'&&!paper;
  if(!paper){$('#main').innerHTML=`<div class="stack"><section class="card center-card">${av(null,72)}<h2>Group chat</h2><div class="lock">${lockIcon}<span>${broken?"Your paper can't be opened on this account anymore (for example, after a password reset). Ask the creator to reset the draw.":'The chat opens when the draw starts, so everyone can talk as their character without giving themselves away.'}</span></div></section></div>`;return}
  if(chatView==='pick'&&!hasPick())chatView='group';
  $('#main').innerHTML=`<div class="chatpage">
    <div class="seg chattabs" id="chatTabs" role="tablist" aria-label="Chats">
      <button type="button" role="tab" data-v="group">Group <i hidden></i></button>
      ${hasPick()?`<button type="button" role="tab" data-v="pick">My pick <i hidden></i></button>`:''}
      <button type="button" role="tab" data-v="giver">My giver <i hidden></i></button></div>
    <div class="chathead secret"><span class="chav"></span><span class="chtx"></span></div>
    <div class="chatlog" id="chatlog" aria-live="polite"></div>
    <div class="emo" id="emo" hidden>${EMOJI.map(e=>`<button type="button" aria-label="${e}">${e}</button>`).join('')}</div>
    <div class="mnt" id="mnt" hidden></div>
    <form class="chatin" id="chatf" autocomplete="off"><button type="button" class="icobtn emobtn" id="emoBtn" aria-label="Emoji" aria-expanded="false">😊</button><button type="button" class="icobtn anonbtn" id="anonBtn" aria-pressed="${anonOn}" aria-label="Send as Anonymous" title="Send as Anonymous">🕶️</button><input id="chatT" maxlength="1000" placeholder="" aria-label="Message" enterkeyhint="send"><button class="sendbtn" aria-label="Send"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12 20 4l-6 16-3-7z"/></svg></button></form>
  </div>`;
  const paintAnon=()=>{const v=chatView,pk=paper.r;$('#anonBtn').setAttribute('aria-pressed',anonOn);$('#anonBtn').hidden=v!=='group';
    document.querySelectorAll('#chatTabs [data-v]').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===v));
    $('.chathead .chav').innerHTML=v==='pick'?av(pk,30):v==='giver'?'<span class="giverav" aria-hidden="true">🎁</span>':anonOn?'<span class="anonav sm" aria-hidden="true">🕶️</span>':av(me,30);
    $('.chathead .chtx').innerHTML=v==='pick'?`Private with <b>${esc(pk)}</b>, your pick. They see you only as <b>Your giver</b>, never as ${esc(me)}.`
      :v==='giver'?`Private with <b>your giver</b>. You don't know who they are, and they know you as <b>${esc(me)}</b>. Only the two of you see this.`
      :anonOn?'Sending as <b>Anonymous</b>. Nobody, not even the app, keeps who sent it.':`You're chatting as <b>${esc(me)}</b>. Nobody can see who you are.`;
    $('#chatT').placeholder=v==='pick'?`Message ${pk}…`:v==='giver'?'Message your giver…':anonOn?'Message as Anonymous…':PRIV()?'Message…':`Message as ${me}…`};
  $('#chatTabs').onclick=e=>{const b=e.target.closest('[data-v]');if(!b||b.dataset.v===chatView)return;chatView=b.dataset.v;$('#mnt').hidden=true;paintAnon();renderChat(true);updateBadge();$('#chatT').focus()};
  paintAnon();updateBadge();$('#anonBtn').onclick=()=>{anonOn=!anonOn;paintAnon();toast(anonOn?'Anonymous on: your next messages show no character.':`Anonymous off: you're ${me} again.`);$('#chatT').focus()};
  renderChat(true);
  $('#emoBtn').onclick=()=>{const p=$('#emo'),o=p.hidden;p.hidden=!o;$('#emoBtn').setAttribute('aria-expanded',o);if(o)$('#chatlog').scrollTop=1e9};
  $('#emo').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=$('#chatT'),s=i.selectionStart??i.value.length,t=i.selectionEnd??s;
    i.value=i.value.slice(0,s)+b.textContent+i.value.slice(t);const c=s+b.textContent.length;i.focus();i.setSelectionRange(c,c)};
  bindMention();
  $('#chatf').onsubmit=async e=>{e.preventDefault();const inp=$('#chatT'),body=inp.value.trim();if(!body)return;inp.value='';$('#emo').hidden=true;$('#mnt').hidden=true;
    if(chatView!=='group'){const v=chatView;try{await drpc('ny_pm_send',{p_token:paper.t,p_key:paper.k||null,p_to:v,p_body:body});await pollPm();$('#chatlog').scrollTop=1e9}
      catch(er){inp.value=body;toast(errText(er))}inp.focus();return}
    try{const m=await drpc('ny_send_message',anonOn?{p_token:paper.t,p_body:body,p_anon:true}:{p_token:paper.t,p_body:body});if(m.alias==='?')addAnon(m.id);await pollChat();if(m.id>lastMsg){msgs.push(m);lastMsg=m.id;if(chatView==='group')renderChat(false,[m])}$('#chatlog').scrollTop=1e9;updateBadge();
      anon.functions.invoke('notify',{body:{kind:'chat',token:paper.t,id:m.id}}).catch(()=>{})}
    catch(er){inp.value=body;toast(errText(er))}inp.focus()};
}
// a short hash of the paper's secret token: keys things this phone keeps for one paper (several accounts can share a phone)
const fnv=(s,h)=>{for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return h.toString(16).padStart(8,'0')};
const tokHash=()=>fnv(paper.t,2166136261)+fnv(paper.t,0x9747b28c);
// anonymous chat messages: the server keeps no sender, so only this phone knows which ones are yours
const anonKey=()=>'ny-anon-'+ev.id+'-'+tokHash();
const myAnon=()=>{try{return JSON.parse(LS.get(anonKey())||'[]')}catch{return[]}};
const addAnon=id=>LS.set(anonKey(),JSON.stringify([...myAnon(),id].slice(-300)));
let anonOn=false;
// @mentions: the names in this draw (some have spaces, like "Iron Man"), longest first so "Sailor Moon" beats "Sailor"
let mreKey='',mreRx=null;
const names=()=>board?board.board.map(b=>b.alias):CH.group('dwarfs').names;
function MRE(){const n=names(),k=n.join('|');if(k!==mreKey){mreKey=k;mreRx=new RegExp('@('+[...n].sort((a,b)=>b.length-a.length).map(x=>esc(x).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![\\w-])','gi')}mreRx.lastIndex=0;return mreRx}
const mentions=(body,a)=>!!a&&(esc(body).match(MRE())||[]).some(x=>x.slice(1).toLowerCase()===esc(a).toLowerCase());
const withMentions=html=>html.replace(MRE(),(x,n)=>{const a=names().find(d=>esc(d).toLowerCase()===n.toLowerCase())||n;return`<b class="mention ${paper&&a===paper.a&&!PRIV()?'me':''}">@${esc(a)}</b>`});
// @ in the chat box: suggest every character in this draw, yours too (a missing name would point at you)
function bindMention(){const inp=$('#chatT'),box=$('#mnt');
  const tok=()=>{const c=inp.selectionStart??inp.value.length,m=/(^|\s)@([\w-]*)$/.exec(inp.value.slice(0,c));return m?{q:m[2].toLowerCase(),start:c-m[2].length-1,end:c}:null};
  const show=()=>{const t=chatView==='group'?tok():null;const list=t&&board?board.board.map(b=>b.alias).filter(a=>a.toLowerCase().startsWith(t.q)):[];
    box.hidden=!list.length;if(!list.length)return;
    box.innerHTML=list.map(a=>`<button type="button" data-a="${esc(a)}">${av(a,26)}<span>${esc(a)}</span></button>`).join('')};
  inp.addEventListener('input',show);inp.addEventListener('click',show);inp.addEventListener('keyup',e=>{if(e.key.startsWith('Arrow'))show()});
  box.onmousedown=e=>e.preventDefault();
  box.onclick=e=>{const b=e.target.closest('button');const t=tok();if(!b||!t)return;const ins='@'+b.dataset.a+' ';
    inp.value=inp.value.slice(0,t.start)+ins+inp.value.slice(t.end);const c=t.start+ins.length;inp.focus();inp.setSelectionRange(c,c);box.hidden=true}}
function msgHtml(m,prev){const priv=PRIV();if(m.alias==='*')return`<div class="sysmsg"><span>${esc(m.body)}</span><small>${esc(fmtTime(m.at))}</small></div>`;const an=m.alias==='?',mineAnon=an&&paper&&myAnon().includes(m.id),mine=paper&&(m.alias===paper.a||mineAnon)&&!priv;
  // anonymous messages never run together: two in a row may be from different people
  const same=!an&&prev&&prev.alias===m.alias&&new Date(m.at)-new Date(prev.at)<5*60e3;
  const tagged=!mine&&!priv&&paper&&mentions(m.body,paper.a);
  return`<div class="msg ${mine?'mine':''} ${same?'cont':''} ${tagged?'tagged':''}">${mine?'':`<span class="avs">${same?'':an?'<span class="anonav" aria-hidden="true">🕶️</span>':av(m.alias,34)}</span>`}<div class="bub ${an?'anon':''}">${same?'':`<small>${esc(mine?(an?'You, as Anonymous':'You'):an?'Anonymous':m.alias)} · ${esc(fmtTime(m.at))}</small>`}<span>${withMentions(esc(m.body))}</span></div></div>`}
function pmHtml(v,m,prev){const mine=pmMine(v,m),same=prev&&pmMine(v,prev)===mine&&new Date(m.at)-new Date(prev.at)<5*60e3;
  const who=v==='pick'?paper.r:'Your giver',avt=v==='pick'?av(paper.r,34):'<span class="giverav" aria-hidden="true">🎁</span>';
  return`<div class="msg ${mine?'mine':''} ${same?'cont':''}">${mine?'':`<span class="avs">${same?'':avt}</span>`}<div class="bub">${same?'':`<small>${esc(mine?(v==='pick'?'You, as Your giver':'You'):who)} · ${esc(fmtTime(m.at))}</small>`}<span>${esc(m.body)}</span></div></div>`}
function renderChat(full,added){const log=$('#chatlog');if(!log)return;
  const v=chatView,list=v==='group'?msgs:pm[v],one=(m,p)=>v==='group'?msgHtml(m,p):pmHtml(v,m,p);
  const empty=v==='pick'?`Ask ${esc(paper.r)} anything: size, color, what they'd love. They won't know it's you. 🤫`:v==='giver'?"Nothing yet. Your giver may ask you something here, and you can tell them anything that helps. 🎁":'No messages yet. Say hi as your character! 👋';
  const near=log.scrollHeight-log.scrollTop-log.clientHeight<80;
  if(full)log.innerHTML=list.length?list.map((m,i)=>one(m,list[i-1])).join(''):`<p class="empty center">${empty}</p>`;
  else if(added&&added.length){const e=log.querySelector('.empty');if(e)e.remove();const start=list.length-added.length;log.insertAdjacentHTML('beforeend',added.map((m,i)=>one(m,list[start+i-1])).join(''))}
  if(full||near)log.scrollTop=log.scrollHeight}
// private line between a giver and their pick: 'pick' = you and the one you give to (they see you as "Your giver"),
// 'giver' = you and the one who gives to you (you never learn who). The server keeps each thread under the pick's name only.
let chatView='group',pm={giver:[],pick:[]},pmLast={giver:0,pick:0},pmBusy=false;
const hasPick=()=>!!(paper&&paper.k&&paper.r);
const pmSeenKey=v=>'ny-seen-pm-'+v+'-'+ev.id+'-'+tokHash();
const pmMine=(v,m)=>v==='pick'?m.g:!m.g;
async function pollPm(){if(!paper||!ev||pmBusy||document.hidden)return;pmBusy=true;
  try{const r=await drpc('ny_pm',{p_token:paper.t,p_key:paper.k||null,p_after_giver:pmLast.giver,p_after_pick:pmLast.pick});
    for(const v of ['giver','pick']){const fresh=(r[v]||[]).filter(m=>m.id>pmLast[v]);if(!fresh.length)continue;
      pm[v].push(...fresh);pmLast[v]=fresh[fresh.length-1].id;if(tab==='chat'&&chatView===v)renderChat(false,fresh)}
    updateBadge()}catch{}finally{pmBusy=false}}
async function pollChat(){pollPm();if(!paper||document.hidden)return;
  try{const list=await drpc('ny_messages',{p_token:paper.t,p_after:lastMsg});const fresh=list.filter(m=>m.id>lastMsg);if(!fresh.length)return;
    msgs.push(...fresh);lastMsg=fresh[fresh.length-1].id;if(tab==='chat'&&chatView==='group')renderChat(false,fresh);updateBadge()}catch{}}
const pmUnread=v=>{const seen=+(LS.get(pmSeenKey(v))||0);return pm[v].filter(m=>m.id>seen&&!pmMine(v,m)).length};
function updateBadge(){const b=$('#chatBadge');let n=0;
  if(paper&&ev){const k='ny-seen-'+ev.id;if(tab==='chat'&&chatView==='group'&&!document.hidden&&lastMsg)LS.set(k,String(lastMsg));
    const seen=+(LS.get(k)||0);const mine=myAnon();n=msgs.filter(m=>m.id>seen&&m.alias!==paper.a&&!mine.includes(m.id)).length;
    for(const v of ['giver','pick']){if(tab==='chat'&&chatView===v&&!document.hidden&&pmLast[v])LS.set(pmSeenKey(v),String(pmLast[v]));
      const u=pmUnread(v);n+=u;const t=document.querySelector(`#chatTabs [data-v="${v}"] i`);if(t){t.textContent=u;t.hidden=!u}}
    const g=document.querySelector('#chatTabs [data-v="group"] i');if(g){const u=msgs.filter(m=>m.id>seen&&m.alias!==paper.a&&!mine.includes(m.id)).length;g.textContent=u;g.hidden=!u}}
  b.textContent=n>9?'9+':String(n);b.hidden=!n}

/* ---------- wishlist tab ---------- */
function renderWish(){
  const me=paper?paper.a:null,r=recipientRow();
  $('#main').innerHTML=`<div class="stack">
    ${paper?(board.revealed&&r?`<section class="card recip secret"><div class="me">${av(r.alias,56)}<div><small class="sub" style="margin:0">Your pick</small><b>${esc(r.alias)}'s wishlist</b></div>${hasPick()?`<button type="button" class="ghost sm pmgo" data-pm="pick">💬 Message</button>`:''}</div><p class="sub" style="margin-top:12px">Updates whenever they change it.${paper.k?' Mark an item when you order or buy it, or tell them if you can\'t get it. They only see that it came from their giver.':''}</p><ul class="wl" id="recList"></ul></section>`
      :`<section class="card"><h2>Who are you shopping for?</h2><p class="sub">Draw your paper first. Then their wishlist shows up here.</p><div class="row start"><a class="btn gold" href="?t=draw&e=${esc(ev.id)}" data-nav="t=draw&e=${esc(ev.id)}">Go draw</a></div></section>`):''}
    <section class="card"><h2>My wishlist</h2>
      ${paper?`<p class="sub">Your giver sees this under the name <b class="secret">${esc(me)}</b>. Add a link if you want a specific item.</p><div class="row start"><button type="button" class="ghost sm pmgo" data-pm="giver">💬 Message my giver</button></div><ul class="wl" id="myList"></ul>
      <form class="form sep" id="wf" autocomplete="off">
        <label>Item<input id="wT" maxlength="120" placeholder="e.g. 30 oz tumbler" required></label>
        <label>Link (optional)<input id="wU" maxlength="500" inputmode="url" placeholder="https://shopee.ph/…"></label>
        <label>Notes (optional)<input id="wN" maxlength="200" placeholder="color, size, anything"></label>
        <div class="row start"><button id="wSave">Add to wishlist</button><button type="button" class="ghost" id="wCancel" hidden>Cancel</button></div>
      </form>`:`<div class="lock">${lockIcon}<span>${ev.status==='drawn'?"Your paper can't be opened on this account anymore. Ask the creator to reset the draw.":"Your wishlist opens when the draw starts, so it's saved under your character and never under your name."}</span></div>`}
    </section></div>`;
  renderRecipList();renderMine();bindWish();bindGift();
}
function bindGift(){const el=$('#recList');if(!el)return;
  el.onclick=async e=>{const b=e.target.closest('button[data-g]');if(!b||!paper||!paper.k)return;const st=b.dataset.g,fp=b.dataset.f;let reason=null;
    if(st==='cant'){reason=await choose("Why can't you get it?",'Your pick sees this reason on the item so they can change it. They only see that it came from their giver.',Object.entries(CANT),'Tell them');if(!reason)return}
    b.disabled=true;
    try{recip=await drpc('ny_gift_mark',{p_token:paper.t,p_key:paper.k,p_fp:fp,p_state:st,p_reason:reason});renderRecipList();
      // tell the pick on the private line too, as "Your giver"
      if(st==='ordered'||st==='bought'){const it=(recip.wishlist||[]).find(x=>x.f===fp);
        drpc('ny_pm_send',{p_token:paper.t,p_key:paper.k,p_to:'pick',p_body:`🎁 I ${st} your gift${it?`: "${it.t}"`:''}! Please don't change or remove it from your wishlist.`}).then(()=>pollPm()).catch(()=>{})}
      toast(st==='ordered'?'Marked as ordered. Your pick sees it on that item and gets a message from "Your giver".':st==='bought'?'Marked as bought. Your pick sees it on that item and gets a message from "Your giver".':st==='cant'?'Your pick will see the reason on that item.':'Mark removed.')}
    catch(er){toast(errText(er));try{await loadRecip();renderRecipList()}catch{}}}}
function renderRecipList(){const el=$('#recList'),r=recipientRow();if(!el||!r)return;const mode=paper.k?'giver':'';
  // a mark whose item was later changed or removed still counts: say so, and let the giver undo it
  const g=mode&&r.gift&&GIFT[r.gift.s]&&!r.wishlist.some(it=>it.f===r.gift.f)?r.gift:null;
  el.innerHTML=(g?`<li class="gnote"><span>You marked your gift as ${GIFT[g.s]}. That item was changed or removed since.</span><button type="button" class="ghost sm" data-g="clear" data-f="${esc(g.f)}">Undo</button></li>`:'')+
    (r.wishlist.length?r.wishlist.map((it,i)=>wlItem(it,i,mode)).join(''):`<li class="empty">${esc(r.alias)} hasn't added anything yet. Check back later.</li>`)}
function renderMine(){const el=$('#myList');if(!el||!board)return;const w=board.wishlist||[];
  const gi=giftIdx();
  el.innerHTML=(GIFT[board.gift]?`<li class="gnote"><span>🎁 Your giver has ${GIFT[board.gift]} ${gi>=0?` "${esc(w[gi].t)}". Please don't change or remove that item.`:" your gift. Please don't change or remove your wishlist items."}</span></li>`:'')+
    (w.length?w.map((it,i)=>wlItem(it,i,'mine')).join(''):'<li class="empty">Nothing here yet. Add the first thing you want below.</li>')}
// after the giver ordered or bought, changing the list could make their gift miss
// (older servers don't say which item: then every item counts)
const giftIdx=()=>GIFT[board.gift]&&board.gift_f?(board.wishlist||[]).findIndex(it=>it.f===board.gift_f):-1;
const giftOk=async(what,i)=>{if(!GIFT[board.gift])return true;const gi=giftIdx();if(board.gift_f&&gi!==i)return true;
  return ask(`Your giver has already ${GIFT[board.gift]} ${gi===i?'this item':'your gift'}. ${what} anyway?`,what)};
function bindWish(){const wf=$('#wf');if(!wf)return;editIdx=-1;
  const resetForm=()=>{editIdx=-1;wf.reset();$('#wSave').textContent='Add to wishlist';$('#wCancel').hidden=true};
  const save=async list=>{try{board.wishlist=await drpc('ny_set_wishlist',{p_token:paper.t,p_items:list});renderMine();return true}catch(er){toast(errText(er));return false}};
  wf.onsubmit=async e=>{e.preventDefault();const t=$('#wT').value.trim();if(!t)return;const raw=$('#wU').value.trim();let c=cleanLink(fixUrl(raw));
    if(c.short)c=await openShort(fixUrl(raw));
    if(c.short){toast("Couldn't open that share link. Open it in your browser, then copy the full address from the address bar instead.");return}
    const u=c.u;
    if(raw&&!u){toast("That link doesn't look right. Please check it.");return}
    if(u!==fixUrl(raw))$('#wU').value=u;
    const list=(board.wishlist||[]).map(x=>({...x})),it={t,u,n:$('#wN').value.trim()},wasEdit=editIdx>=0&&editIdx<list.length;
    if(wasEdit&&!await giftOk('Change it',editIdx))return;
    if(wasEdit)list[editIdx]=it;else{if(list.length>=25){toast('Up to 25 items only.');return}list.push(it)}
    $('#wSave').disabled=true;if(await save(list)){toast(wasEdit?'Item updated.':'Added to your wishlist.');resetForm()}$('#wSave').disabled=false};
  $('#wCancel').onclick=resetForm;
  $('#myList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const list=(board.wishlist||[]).map(x=>({...x}));
    if(b.dataset.e!=null){const i=+b.dataset.e,it=list[i];if(!it)return;editIdx=i;$('#wT').value=it.t||'';$('#wU').value=it.u||'';$('#wN').value=it.n||'';$('#wSave').textContent='Save changes';$('#wCancel').hidden=false;$('#wT').focus()}
    if(b.dataset.d!=null){const i=+b.dataset.d;if(!list[i])return;if(GIFT[board.gift]&&(!board.gift_f||giftIdx()===i)?!await giftOk('Delete it',i):!await ask(`Delete "${list[i].t}" from your wishlist?`,'Delete'))return;list.splice(i,1);if(await save(list)){toast('Deleted.');if(editIdx===i)resetForm();else if(editIdx>i)editIdx--}}};
}

/* ---------- profile tab ---------- */
function renderMe(){
  const me=paper?paper.a:null,tag=me?meTag(me):'';
  const app=NATIVE?'':deferred?'<button id="instBtn">Install the app</button>'
    :/android/i.test(navigator.userAgent)&&!standalone&&C.apk?`<a class="btn" href="${esc(C.apk)}">Download the Android app</a>`
    :isIOS&&!standalone?'<p class="sub" style="margin:0">On iPhone or iPad, tap Share in Safari, then "Add to Home Screen".</p>':'';
  $('#main').innerHTML=`<div class="stack">
    <section class="card profile secret">${av(me,112)}
      <div><small class="sub" style="margin:0">${ev?esc(ev.name):'No event open'}</small>
      ${me?`<h1>You are ${esc(me)}</h1><p>${esc(tag)}${/[.!?]$/.test(tag)?'':'.'}</p><p class="tiny">${lockIcon}<span>Only you can see this. Everyone else just sees ${esc(me)}.</span></p>`
        :`<h1>Mystery character</h1><p>${ev?(ev.status==='drawn'?'Your paper could not be opened on this account.':'You get your character when the draw starts. Not even the creator will know which one is you.'):'Open or join an event to get your character.'}</p>`}</div></section>
    <section class="card"><h2>Settings</h2>
      <div class="setrow"><span><b>Sound effects</b><small>Drum roll, music and chimes when you draw</small></span><button type="button" class="switch" role="switch" id="sndSw" aria-checked="${SFX.on()}" aria-label="Sound effects"><i></i></button></div>
      <div class="setrow"><span><b>Privacy screen</b><small>Blur your character and your pick so people near you can't peek. Tap a blurred part to see it for 5 seconds.</small></span><button type="button" class="switch" role="switch" id="privSw" aria-checked="${PRIV()}" aria-label="Privacy screen"><i></i></button></div>
      ${pushRow()}
      <div class="setrow col"><span><b>App updates</b></span><div id="updInfo"></div><div class="row start" style="margin-top:6px"><button class="ghost" id="updChk">Check for updates</button></div></div>
      ${app?`<div class="setrow col"><span><b>Get the app</b></span><div class="row start" style="margin-top:6px">${app}</div></div>`:''}
    </section>
    <section class="card"><h2>Account</h2><p class="sub">Signed in as <b>${esc(session.user.email)}</b></p><button class="ghost danger" id="outBtn">Sign out</button></section>
    <section class="card"><h2>Secret by design</h2><p class="sub" style="margin:0">Your paper is locked with a key only your password can open. Characters, wishlists and chat are saved with no link to any account, so not even the event creator can tell who is who. Only your giver can open your wishlist, and the app never shows who has drawn. One limit: like any website, the server keeps short-lived request logs (times and network addresses) that only the app's admin can open.</p></section>
  </div>`;
  paintUpd();bindPushSwitch();
  $('#privSw').onclick=()=>{const on=!PRIV();LS.set('ny-priv',on?'1':null);applyPriv();renderMe();toast(on?'Privacy screen on.':'Privacy screen off.')};
  $('#sndSw').onclick=toggleSound;
  $('#updChk').onclick=async e=>{e.target.disabled=true;e.target.textContent='Checking…';await checkUpdates(true);const b=$('#updChk');if(b){b.disabled=false;b.textContent='Check for updates'}};
  const ib=$('#instBtn');if(ib)ib.onclick=async()=>{if(!deferred)return;deferred.prompt();await deferred.userChoice;deferred=null;renderMe()};
  $('#outBtn').onclick=async()=>{if(!await ask('Sign out on this device?','Sign out'))return;await pushOff();pushSynced=false;if(session)await idbSet(session.user.id,null);priv=null;LS.set('ny-ev',null);await sb.auth.signOut();toast('Signed out.')};
}

/* ---------- stage ---------- */
function setSlip(mode){const s=$('#slip');s.classList.add('nt');s.hidden=mode==='hide';s.classList.toggle('ft',mode==='folded');s.classList.toggle('fb',mode==='folded');void s.offsetWidth;s.classList.remove('nt')}
function setWho(a){$('#who').textContent=a;$('#whoAv').innerHTML=av(a,48)}
function renderStage(){if(busy||!ev||tab!=='draw')return;
  const st=ev.status==='open'?'open':!paper?'broken':board.revealed?'revealed':'ready',key=st+'|'+ev.members;if(key===stKey)return;stKey=key;
  const bw=$('#bowlWrap');bw.classList.remove('go');bw.onclick=null;
  if(st!=='revealed'){setSlip('hide');bw.classList.remove('dim')}
  if(st==='open')stage(ev.is_creator?`<h2>Waiting for everyone to join</h2><p>${ev.members} ${ev.members===1?'is':'are'} in the bowl. Start the draw when everyone has joined${ev.members<3?' (you need at least 3)':''}.</p>`
      :`<h2>You're in the bowl!</h2><p>${ev.members} so far. Waiting for the creator to start the draw.</p>`);
  else if(st==='broken')stage("<h2>Your paper is locked</h2><p>It can't be opened on this account anymore. Ask the creator to reset the draw.</p>");
  else if(st==='ready'){stage(`<h2>Your turn to draw!</h2><p>You are <b class="secret">${esc(paper.a)}</b>. Press the button or tap the bowl to pick a paper.</p><div class="row"><button class="gold" id="drawBtn">Draw a paper</button></div>`);
    $('#drawBtn').onclick=draw;bw.classList.add('go');bw.onclick=draw}
  else{setWho(paper.r);setSlip('open');bw.classList.add('dim');
    stage('<h2>Keep it a secret!</h2><p>Only you can see your pick.</p><div class="row"><button class="ghost" id="replayBtn">Watch the draw again</button></div>');
    $('#replayBtn').onclick=replay}}
async function draw(){if(busy||!paper)return;SFX.unlock();busy=true;const b=$('#drawBtn');if(b)b.disabled=true;$('#bowlWrap').onclick=null;
  try{await drpc('ny_reveal',{p_token:paper.t});board.revealed=true;setWho(paper.r);stage('<h2>Drawing…</h2>');const rc=$('#recCard');if(rc)rc.hidden=true;await animate()}
  catch(er){toast(errText(er))}finally{busy=false;stKey='';renderStage();renderRecip();refresh()}}
async function replay(){if(busy)return;SFX.unlock();busy=true;const rc=$('#recCard');if(rc)rc.hidden=true;stage('<h2>Drawing…</h2>');try{await animate()}finally{busy=false;stKey='';renderStage();renderRecip()}}
async function animate(){const bw=$('#bowlWrap'),s=$('#slip');bw.classList.remove('dim','go');setSlip('folded');
  $('#pit').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});
  if(RM){setSlip('open');bw.classList.add('dim');SFX.chime();return}
  SFX.music(4.9);SFX.roll(1.4);SFX.rustle(1.4);
  s.style.opacity=0;bw.classList.add('mix');
  await bw.animate([{transform:'rotate(0)'},{transform:'rotate(-5deg)'},{transform:'rotate(5deg)'},{transform:'rotate(-4deg)'},{transform:'rotate(4deg)'},{transform:'rotate(-2deg)'},{transform:'rotate(0)'}],{duration:1400,easing:'ease-in-out'}).finished;
  bw.classList.remove('mix');s.style.opacity='';SFX.whoosh(1.2);
  await s.animate([{transform:'translateY(150px) scale(.28) rotate(-14deg)',opacity:0},{transform:'translateY(110px) scale(.3) rotate(-10deg)',opacity:1,offset:.15},{transform:'translateY(-120px) scale(.45) rotate(9deg)',offset:.55},{transform:'translateY(0) scale(1) rotate(0)'}],{duration:1500,easing:'cubic-bezier(.3,.7,.2,1)'}).finished;
  bw.classList.add('dim');await wait(300);
  SFX.rustle(.22,1.6);s.classList.remove('ft');await wait(750);SFX.rustle(.22,1.6);s.classList.remove('fb');await wait(650);SFX.chime();SFX.pops(6);confetti()}
function confetti(){const p=$('#pit'),c=['#f2d48a','#fff6dc','#ff6f91','#8fd3ff','#c9a24a'];
  for(let i=0;i<40;i++){const e=document.createElement('span');e.className='cf';e.style.background=c[i%c.length];p.appendChild(e);
    const x=(Math.random()*2-1)*340,y=-80-Math.random()*160;
    e.animate([{transform:'translate(0,0) rotate(0)',opacity:1},{transform:`translate(${x}px,${y}px) rotate(${Math.random()*540}deg)`,opacity:1,offset:.4},{transform:`translate(${x*1.2}px,${y+380}px) rotate(${Math.random()*900}deg)`,opacity:0}],{duration:1800+Math.random()*700,easing:'cubic-bezier(.2,.6,.4,1)'}).finished.then(()=>e.remove())}}

/* ---------- event actions ---------- */
async function invokeDraw(theme){const {data,error}=await sb.functions.invoke('start-draw',{body:{event_id:ev.id,theme}});
  if(error){let m=error.message;try{const j=await error.context.json();if(j&&j.error)m=j.error}catch{}throw new Error(m)}
  if(data&&data.error)throw new Error(data.error)}
function bindEvent(){
  const ci=$('#copyInv');if(ci)ci.onclick=async()=>{try{await navigator.clipboard.writeText(inviteUrl(ev.code));toast('Invite link copied.')}catch{toast('Copy failed. The code is '+ev.code)}};
  const si=$('#shareInv');if(si)si.onclick=()=>navigator.share({title:ev.name,text:`Join our gift exchange "${ev.name}". Code: ${ev.code}`,url:inviteUrl(ev.code)}).catch(()=>{});
  const ed=$('#edf');if(ed)ed.onsubmit=async e=>{e.preventDefault();try{await rpc('ny_update_event',{p_event:ev.id,p_name:$('#eN').value.trim(),p_budget:$('#eB').value.trim(),p_date:$('#eD').value||null});
    ev.name=$('#eN').value.trim();ev.budget=$('#eB').value.trim();ev.date=$('#eD').value||null;renderHeroText();$('#abText').textContent=ev.name;toast('Details saved.')}catch(er){toast(errText(er))}};
  const st=$('#startBtn');if(st)st.onclick=async()=>{if(ev.members<3){toast('You need at least 3 people.');return}
    if(ev.members>CH.MAX){toast(`A draw can have up to ${CH.MAX} people.`);return}
    const theme=await pickGroup(ev.members);if(!theme)return;
    st.disabled=true;try{await invokeDraw(theme);toast('The draw has started!');reopen()}catch(er){toast(errText(er));st.disabled=false}};
  const rb=$('#resetBtn');if(rb)rb.onclick=async()=>{if(!await ask("Reset the draw? Every pick, wishlist and chat message will be erased, and everyone gets a new character next time.",'Reset'))return;
    try{await rpc('ny_reset_draw',{p_event:ev.id});toast('Reset. Joining is open again.');reopen()}catch(er){toast(errText(er))}};
  const db_=$('#delBtn');if(db_)db_.onclick=async()=>{if(!await ask(`Delete "${ev.name}" for everyone? This can't be undone.`,'Delete'))return;
    try{await rpc('ny_delete_event',{p_event:ev.id});toast('Event deleted.');LS.set('ny-ev',null);closeEvent();go('')}catch(er){toast(errText(er))}};
  const lb=$('#leaveBtn');if(lb)lb.onclick=async()=>{if(!await ask('Leave this event?','Leave'))return;
    try{await rpc('ny_leave_event',{p_event:ev.id});toast('You left the event.');LS.set('ny-ev',null);closeEvent();go('')}catch(er){toast(errText(er))}};
}
async function reopen(){const id=ev.id;await loadEvent(id,true);renderTab()}

/* ---------- reveal show (exchange day) ----------
   The creator's big screen makes a key pair and keeps the private half on that device. Each phone seals
   {name, photo, pick} to the screen's public key, so the database only holds sealed packets until the screen
   reveals someone; then (and only then) that person's name and photo are published for the phones. */
const SH_ALG={name:'RSA-OAEP',hash:'SHA-256'};
const POSE={Doc:'glasses on your nose, a wise little nod',Grumpy:'frown, eyebrows down, arms crossed',Happy:'the biggest smile you have',
  Sleepy:'a big yawn, eyes half closed',Bashful:'a shy smile, hand on your cheek',Sneezy:'about to sneeze: scrunch your nose',Dopey:'a goofy grin, ears out'};
const poseTip=a=>POSE[a]&&THEME()==='dwarfs'?POSE[a]:`copy ${a}'s look and make the face they would make`;
// the photo belongs to one paper (one person), not to the phone: several accounts can share a phone, so the key is a
// hash of the paper's secret token (not the character's name, so the key shows nothing about who is who)
const prepKey=()=>'ny-prep-'+ev.id+'-'+tokHash();
function getPrep(){if(!ev||!paper)return null;const k=prepKey(),old='ny-prep-'+ev.id;
  // 2.1.0-2.1.2 kept one photo per event: hand it to the first account that opens it here, then drop the old copy
  if(!LS.get(k)&&LS.get(old)){LS.set(k,LS.get(old));LS.set(old,null)}
  try{return JSON.parse(LS.get(k)||'null')}catch{return null}}
const isDay=()=>!!(board&&board.date&&board.today>=board.date);
async function sealPacket(pub,obj){const key=await crypto.subtle.importKey('jwk',pub,SH_ALG,false,['encrypt']);
  const k=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
  const ak=await crypto.subtle.importKey('raw',k,'AES-GCM',false,['encrypt']);
  const c=await crypto.subtle.encrypt({name:'AES-GCM',iv},ak,new TextEncoder().encode(JSON.stringify(obj)));
  return JSON.stringify({k:b64e(await crypto.subtle.encrypt(SH_ALG,key,k)),iv:b64e(iv),c:b64e(c)})}
async function openPacket(priv,enc){const j=JSON.parse(enc);const k=await crypto.subtle.decrypt(SH_ALG,priv,b64d(j.k));
  const ak=await crypto.subtle.importKey('raw',k,'AES-GCM',false,['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(j.iv)},ak,b64d(j.c))))}

// camera with the character as a see-through guide; resolves to {n, p} (name, 320px JPEG data URL) or null
function poseDialog(alias,prev){return new Promise(res=>{const D=260;
  const ov=document.createElement('div');ov.className='ov';
  ov.innerHTML=`<div class="dlg pose" role="dialog" aria-modal="true" aria-labelledby="poT"><h2 id="poT">Strike a ${esc(alias)} pose</h2>
    <p class="sub">Line up your face with the dashed oval, then copy the look.</p>
    <div class="cam" id="poCam"><video playsinline muted autoplay></video><img alt="" hidden><div class="ghost">${av(alias,D)}</div><div class="oval"></div></div>
    <p class="tip">💡 <b>${esc(alias)}:</b> ${esc(poseTip(alias))}</p>
    <label class="zoom" hidden>Zoom<input type="range" id="poZ" min="1" max="3" step="0.01" value="1"></label>
    <p class="tiny" id="poMsg" hidden></p>
    <label>Your name, as everyone knows you<input id="poN" maxlength="40" value="${esc(prev&&prev.n||'')}" autocomplete="nickname"></label>
    <input type="file" id="poF" accept="image/*" hidden>
    <div class="row end wrap"><button type="button" class="ghost" id="poNo">Never mind</button><button type="button" class="ghost" id="poG">Gallery</button>
      <button type="button" class="ghost" id="poR" hidden>Retake</button><button type="button" class="gold" id="poT2">📸 Take photo</button><button type="button" class="gold" id="poOk" hidden>Use this photo</button></div></div>`;
  document.body.appendChild(ov);
  const q=s=>ov.querySelector(s),vid=q('video'),img=q('img');let stream=null,st={x:0,y:0,s:1},drag=null;
  const stop=()=>{if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}};
  const done=v=>{stop();ov.remove();document.removeEventListener('keydown',key);res(v)};const key=e=>{if(e.key==='Escape')done(null)};document.addEventListener('keydown',key);
  const mode=m=>{const live=m==='live';vid.hidden=!live;img.hidden=live;q('#poT2').hidden=!live||!stream;q('#poR').hidden=live||!navigator.mediaDevices;q('#poOk').hidden=live;q('.zoom').hidden=live};
  const place=()=>{const w=img.naturalWidth,h=img.naturalHeight;if(!w)return;const c=Math.max(D/w,D/h)*st.s;
    img.style.width=w*c+'px';img.style.height=h*c+'px';img.style.left=(D-w*c)/2+st.x+'px';img.style.top=(D-h*c)/2+st.y+'px'};
  const show=src=>{st={x:0,y:0,s:1};q('#poZ').value=1;img.onload=place;img.src=src;mode('img')};
  const startCam=async()=>{try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:720},height:{ideal:720}},audio:false});vid.srcObject=stream;mode('live')}
    catch{q('#poMsg').hidden=false;q('#poMsg').textContent="The camera didn't open. Allow camera access, or pick a photo from your gallery.";q('#poT2').hidden=true;if(prev&&prev.p)show(prev.p)}};
  if(prev&&prev.p)show(prev.p);else if(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)startCam();else{q('#poT2').hidden=true}
  q('#poT2').onclick=()=>{const s=Math.min(vid.videoWidth,vid.videoHeight);if(!s)return;const cv=document.createElement('canvas');cv.width=cv.height=s;const x=cv.getContext('2d');
    x.translate(s,0);x.scale(-1,1);x.drawImage(vid,(vid.videoWidth-s)/2,(vid.videoHeight-s)/2,s,s,0,0,s,s);stop();show(cv.toDataURL('image/jpeg',.92))};
  q('#poR').onclick=startCam;
  q('#poG').onclick=()=>q('#poF').click();
  q('#poF').onchange=()=>{const f=q('#poF').files[0];if(!f)return;stop();show(URL.createObjectURL(f))};
  q('#poZ').oninput=()=>{st.s=+q('#poZ').value;place()};
  const cam=q('#poCam');
  cam.onpointerdown=e=>{if(img.hidden)return;drag={x:e.clientX-st.x,y:e.clientY-st.y};cam.setPointerCapture(e.pointerId)};
  cam.onpointermove=e=>{if(!drag)return;st.x=e.clientX-drag.x;st.y=e.clientY-drag.y;place()};
  cam.onpointerup=cam.onpointercancel=()=>{drag=null};
  q('#poNo').onclick=()=>done(null);
  q('#poOk').onclick=()=>{const n=q('#poN').value.trim();if(!n){toast('Type your name first.');q('#poN').focus();return}
    const O=320,f=O/D,cv=document.createElement('canvas');cv.width=cv.height=O;const x=cv.getContext('2d');x.fillStyle='#222';x.fillRect(0,0,O,O);
    x.drawImage(img,parseFloat(img.style.left)*f,parseFloat(img.style.top)*f,parseFloat(img.style.width)*f,parseFloat(img.style.height)*f);
    done({n,p:cv.toDataURL('image/jpeg',.82)})};
})}

// phones: follow the show, and hand in the sealed packet once the screen is open
let SH=null,shT=null,shSending=false;
async function pollShow(){if(!ev||!paper||!board||!isDay())return;
  try{const have=SH?SH.reveals.length:0,r=await drpc('ny_show_state',{p_token:paper.t,p_have:have});
    const reveals=(SH&&SH.pub&&r.pub&&JSON.stringify(SH.pub)===JSON.stringify(r.pub)?SH.reveals:[]).concat(r.reveals).filter((x,i,a)=>a.findIndex(y=>y.a===x.a)===i);
    SH={...r,reveals};
    const p=getPrep();if(SH.open&&!SH.ready&&p&&p.go&&!shSending)await sendPacket(p);
    if(tab==='draw')renderShowCard()}catch{}}
async function sendPacket(p){shSending=true;try{await drpc('ny_show_ready',{p_token:paper.t,p_enc:await sealPacket(SH.pub,{n:p.n,p:p.p,r:paper.r})});SH.ready=true}
  catch(er){toast(errText(er))}finally{shSending=false}}
async function getReady(){const prev=getPrep(),r=await poseDialog(paper.a,prev);if(!r)return;LS.set(prepKey(),JSON.stringify({...r,go:1}));
  if(SH&&SH.open){await sendPacket({...r});toast("You're ready! The big screen will show you when it's your turn.")}
  else toast(isDay()?"You're ready! It goes to the big screen as soon as the creator opens it.":"You're ready! Open the app on the exchange day so it can go to the big screen.");
  renderShowCard()}
const revealOf=a=>SH&&SH.reveals.find(x=>x.a===a);
const facePair=(a,size)=>{const r=revealOf(a);return`<span class="fp">${av(a,size)}<span class="arr">→</span>${r?(r.p?`<img src="${esc(r.p)}" alt="" width="${size}" height="${size}">`:`<span class="nop" style="width:${size}px;height:${size}px">🙂</span>`):`<span class="q" style="width:${size}px;height:${size}px">?</span>`}</span>`};
function showLine(n){const nm=a=>{const r=revealOf(a);return r?`${esc(a)} (${esc(r.n)})`:esc(a)};
  if(!n||!n.k||n.k==='intro')return'The show is about to start.';
  if(n.k==='giver')return`First to give: ${nm(n.g)}!`;
  if(n.k==='pick')return`${nm(n.g)}'s pick is… <b>${esc(n.r)}</b>! 🎁`;
  if(n.k==='recv')return`${nm(n.r)} got a gift from ${nm(n.g)}.`;
  if(n.k==='wait')return`Waiting for ${esc(n.g)} to get ready…`;
  if(n.k==='done')return'Everyone has been revealed! 🎉';return''}
function renderShowCard(){const card=$('#shCard');if(!card)return;if(!paper||!board){card.hidden=true;return}card.hidden=false;const day=isDay(),when=board.date?fmtDate(board.date):'the exchange day';
  const p=getPrep(),ready=SH&&SH.ready,live=SH&&SH.now&&SH.now.k&&SH.now.k!=='intro';
  const me=p&&p.p?`<img class="mine" src="${esc(p.p)}" alt="" width="56" height="56">`:'';
  card.innerHTML=`<h2>🎬 Reveal show</h2>
    ${live?`<p class="showline">${showLine(SH.now)}</p>${SH.reveals.length?`<ul class="shgrid">${SH.reveals.map(r=>`<li>${facePair(r.a,44)}<b>${esc(r.n)}</b><small>${esc(r.a)}</small></li>`).join('')}</ul>`:''}`
      :!day?`<p class="sub">On ${esc(when)}, the creator shows everyone who was behind each character on a big screen. Get ready now: take a photo and type your name. It stays locked on this phone until then.</p>`
      :`<p class="sub">${ev.is_creator?'Open the big screen on a TV or laptop, then everyone gets ready on their phone. You press Next to reveal people one by one.':'The creator runs the big screen. Get ready now: take a photo and type your name. It stays locked until the big screen reveals you.'}</p>`}
    <div class="row start shrow">${me}${ready?'<span class="ok">✓ You\'re ready</span>':p&&p.go?`<span class="sub">${day?'Ready, waiting for the big screen':'✓ Ready for '+esc(when)}</span>`:''}
      <button class="${ready||p?'ghost':'gold'}" id="shGo">${p?'Change my photo':'Get ready'}</button>${ev.is_creator&&day?`<a class="btn" href="?t=show&e=${esc(ev.id)}" data-nav="t=show&e=${esc(ev.id)}">Open the big screen</a>`:''}</div>
    <p class="tiny">${lockIcon}<span>Your photo and name are locked so only the big screen can open them, and nobody sees them until it's your turn.</span></p>`;
  $('#shGo').onclick=getReady}

// the big screen (creator only)
let SW=null;
function renderShow(){document.body.classList.add('showmode');$('#hero').hidden=true;showPit(false);$('#tabbar').hidden=true;$('#appbar').hidden=true;
  $('#main').className='showpage';
  if(!ev||!ev.is_creator||!paper||!board){$('#main').innerHTML=`<div class="shmsg"><h1>Only the creator can run the big screen</h1><a class="btn" href="?t=draw${ev?'&e='+esc(ev.id):''}" data-nav="t=draw${ev?'&e='+esc(ev.id):''}">Back</a></div>`;return}
  if(!isDay()){$('#main').innerHTML=`<div class="shmsg"><h1>The reveal show opens on the exchange day</h1><p>${board.date?esc(fmtDate(board.date)):'Set the exchange date first.'}</p><a class="btn" href="?t=draw&e=${esc(ev.id)}" data-nav="t=draw&e=${esc(ev.id)}">Back</a></div>`;return}
  $('#main').innerHTML=`<div class="shmsg"><h1>Opening the show…</h1></div>`;startShow().catch(er=>{$('#main').innerHTML=`<div class="shmsg"><h1>The show couldn't open</h1><p>${esc(errText(er))}</p><a class="btn" href="?t=draw&e=${esc(ev.id)}" data-nav="t=draw&e=${esc(ev.id)}">Back</a></div>`})}
async function startShow(){const kk='ny-show-key-'+ev.id;let k=null;try{k=JSON.parse(LS.get(kk)||'null')}catch{}
  if(!k){const kp=await crypto.subtle.generateKey({...SH_ALG,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['encrypt','decrypt']);
    k={pub:await crypto.subtle.exportKey('jwk',kp.publicKey),priv:await crypto.subtle.exportKey('jwk',kp.privateKey)};LS.set(kk,JSON.stringify(k))}
  const pub={kty:k.pub.kty,n:k.pub.n,e:k.pub.e,alg:k.pub.alg};
  await rpc('ny_show_open',{p_event:ev.id,p_pub:pub});
  if(!board.first){const r=await drpc('ny_exchange_start',{p_token:paper.t});board.first=r.first}
  SW={pub,priv:await crypto.subtle.importKey('jwk',k.priv,SH_ALG,false,['decrypt']),pk:{},total:0,ready:[],i:+(LS.get('ny-show-i-'+ev.id)||0),shown:-1,t:null};
  await fetchPackets();paintShow();SW.t=setInterval(async()=>{if(tab!=='show'){clearInterval(SW.t);return}const before=Object.keys(SW.pk).length+'/'+SW.ready.length;await fetchPackets();
    if(Object.keys(SW.pk).length+'/'+SW.ready.length!==before)paintShow()},4000);
  document.onkeydown=e=>{if(tab!=='show')return;if(['ArrowRight',' ','Enter','PageDown'].includes(e.key)){e.preventDefault();showStep(1)}else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();showStep(-1)}}}
async function fetchPackets(){try{let r=await rpc('ny_show_packets',{p_event:ev.id,p_have:Object.keys(SW.pk)});
  // the creator's own photo, when this screen is also their phone
  const mine=getPrep();if(mine&&mine.go&&!r.ready.includes(paper.a)){await drpc('ny_show_ready',{p_token:paper.t,p_enc:await sealPacket(SW.pub,{n:mine.n,p:mine.p,r:paper.r})});r=await rpc('ny_show_packets',{p_event:ev.id,p_have:Object.keys(SW.pk)})}
  SW.total=r.total;SW.ready=r.ready;
  for(const x of r.packets){try{SW.pk[x.alias]=await openPacket(SW.priv,x.enc)}catch{}}}catch{}}
function showSteps(){const S=[{k:'intro'}],P=SW.pk,f=board.first;let a=f;const seen=new Set();
  if(!P[a]){S.push({k:'wait',g:a});return S}
  S.push({k:'giver',g:a});
  for(;;){const r=P[a].r;S.push({k:'pick',g:a,r});
    if(r===f||seen.has(r)){S.push({k:'done'});break}
    if(!P[r]){S.push({k:'wait',g:r});break}
    S.push({k:'recv',g:a,r});seen.add(a);a=r}
  return S}
async function showStep(d){const S=showSteps(),i=Math.max(0,Math.min(S.length-1,SW.i+d));if(i===SW.i)return;
  if(d>0&&S[SW.i]&&S[SW.i].k==='wait')return;SW.i=i;LS.set('ny-show-i-'+ev.id,String(i));paintShow()}
function shFace(a,size,fade){const p=SW.pk[a];return`<div class="shface${fade?' fade':''}" style="width:${size}px;height:${size}px">${p&&p.p?`<img src="${esc(p.p)}" alt="">`:'<span class="nop">🙂</span>'}<div class="dwl">${av(a,size)}</div></div>`}
function paintShow(){const S=showSteps();if(SW.i>=S.length)SW.i=S.length-1;const s=S[SW.i],P=SW.pk,N=a=>esc(P[a]?P[a].n:a);
  const revealed=[];for(let j=0;j<=SW.i;j++){const x=S[j];if(x.k==='giver')revealed.push(x.g);if(x.k==='recv')revealed.push(x.r)}
  let body='';
  if(s.k==='intro')body=`<div class="shmid"><h1>${esc(ev.name)}</h1><p class="big">Gift exchange reveal 🎁</p><p>${SW.ready.length} of ${SW.total} ready</p>
    <div class="shready">${board.board.map(b=>`<span class="${SW.ready.includes(b.alias)?'on':''}">${av(b.alias,56)}</span>`).join('')}</div><p class="hint">Press Next to start</p></div>`;
  else if(s.k==='wait')body=`<div class="shmid">${av(s.g,200)}<h1>Waiting for ${esc(s.g)}…</h1><p>${esc(s.g)}, open the app and tap Get ready.</p></div>`;
  else if(s.k==='giver'||s.k==='recv'){const a=s.k==='giver'?s.g:s.r;
    body=`<div class="shmid"><p class="lbl">${s.k==='giver'?'First to give':`Got a gift from ${N(s.g)}`}</p>${shFace(a,300,true)}<p class="lbl">${esc(a)} is really</p><h1 class="nm">${N(a)}</h1></div>`}
  else if(s.k==='pick'){const back=s.r===board.first;
    body=`<div class="shpair"><div>${shFace(s.g,220,false)}<h2>${N(s.g)}</h2></div><div class="gift">🎁</div><div>${back?shFace(s.r,220,false):`<div class="shface" style="width:220px;height:220px"><div class="dwl">${av(s.r,220)}</div></div>`}<h2>${esc(s.r)}${back?` · ${N(s.r)}`:''}</h2></div></div>
      <p class="big center">${N(s.g)}'s pick is… <b>${esc(s.r)}</b>!${back?' That closes the circle 🎉':''}</p>`}
  else body=`<div class="shmid"><h1>Everyone is revealed! 🎉</h1><ul class="shall">${revealed.map(a=>`<li>${av(a,64)}<span class="arr">→</span>${shFace(a,64,false)}<b>${N(a)}</b></li>`).join('')}</ul></div>`;
  $('#main').innerHTML=`<div class="shtop"><b>${esc(ev.name)}</b><span>${s.k==='intro'?'':`${revealed.length} of ${SW.total} revealed`}</span>
      <button class="ghost sm" id="shFs">Full screen</button><a class="btn ghost sm" href="?t=draw&e=${esc(ev.id)}" data-nav="t=draw&e=${esc(ev.id)}">Exit</a></div>
    <div class="shbody">${body}</div>
    <div class="shbot"><div class="chain">${revealed.map(a=>`<span class="c">${P[a]&&P[a].p?`<img src="${esc(P[a].p)}" alt="">`:av(a,52)}</span>`).join('<i>→</i>')}${SW.total>revealed.length?'<i>→</i>'+Array.from({length:Math.min(SW.total-revealed.length,12)},()=>'<span class="q">?</span>').join('<i>→</i>'):''}</div>
      <div class="ctl"><button class="ghost" id="shBack" ${SW.i?'':'disabled'}>Back</button><button class="gold" id="shNext" ${s.k==='wait'||s.k==='done'?'disabled':''}>Next</button></div></div>`;
  $('#shNext').onclick=()=>showStep(1);$('#shBack').onclick=()=>showStep(-1);
  $('#shFs').onclick=()=>{const d=document.documentElement;(document.fullscreenElement?document.exitFullscreen():d.requestFullscreen&&d.requestFullscreen()).catch?.(()=>{})};
  if(SW.shown!==SW.i){SW.shown=SW.i;
    if(s.k==='giver'||s.k==='recv'){SFX.unlock();if(!RM)SFX.roll(1.6);setTimeout(()=>{SFX.chime();if(!RM)confetti()},1900)}
    if(s.k==='pick'){SFX.unlock();SFX.pops(4)}
    if(s.k==='done'){SFX.chime();confetti()}
    const a=s.k==='giver'?s.g:s.k==='recv'?s.r:null,p=a&&P[a];
    rpc('ny_show_publish',{p_event:ev.id,p_now:{k:s.k,g:s.g||null,r:s.r||null},p_reveal:p?{a,n:p.n,p:p.p||''}:null}).catch(()=>{})}}


route();
})();
