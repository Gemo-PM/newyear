/* Character groups for the draw, and their avatars. Original SVG drawings, no external art.
   Characters from films, cartoons and anime are only hinted at (colours, hair, a prop): no logos, no copied costumes.
   The group lists must match supabase/functions/start-draw/groups.js (made by tools/gen-groups.mjs; run it with --check). */
(function () {
  const G = [
    ['dwarfs', 'Seven Dwarfs', ['Doc', 'Grumpy', 'Happy', 'Sleepy', 'Bashful', 'Sneezy', 'Dopey']],
    ['powerpuff', 'Powerpuff Girls', ['Blossom', 'Bubbles', 'Buttercup']],
    ['team7', 'Team 7', ['Naruto', 'Sasuke', 'Sakura']],
    ['elements', 'Elements', ['Fire', 'Water', 'Earth', 'Air']],
    ['seasons', 'Seasons', ['Spring', 'Summer', 'Autumn', 'Winter']],
    ['turtles', 'Ninja Turtles', ['Leonardo', 'Donatello', 'Raphael', 'Michelangelo']],
    ['slayers', 'Demon Slayer', ['Tanjiro', 'Nezuko', 'Zenitsu', 'Inosuke']],
    ['fiveelements', 'Five Elements', ['Wood', 'Fire', 'Earth', 'Metal', 'Water']],
    ['scooby', 'Scooby Gang', ['Scooby-Doo', 'Shaggy', 'Fred', 'Daphne', 'Velma']],
    ['sailor', 'Sailor Scouts', ['Sailor Moon', 'Sailor Mercury', 'Sailor Mars', 'Sailor Jupiter', 'Sailor Venus']],
    ['weather', 'Weather', ['Sunny', 'Cloudy', 'Rainy', 'Stormy', 'Snowy', 'Windy']],
    ['heroes', 'Hero Squad', ['Bolt', 'Blaze', 'Frost', 'Shadow', 'Titan', 'Nova']],
    ['marvel', 'Marvel', ['Iron Man', 'Captain America', 'Thor', 'Hulk', 'Black Widow', 'Hawkeye']],
    ['pups', 'Paw Patrol', ['Chase', 'Marshall', 'Skye', 'Rocky', 'Rubble', 'Zuma']],
    ['dragonball', 'Dragon Ball', ['Goku', 'Vegeta', 'Gohan', 'Piccolo', 'Krillin', 'Trunks']],
    ['rainbow', 'Rainbow', ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Indigo', 'Violet']],
    ['dc', 'DC', ['Superman', 'Batman', 'Wonder Woman', 'The Flash', 'Aquaman', 'Green Lantern', 'Cyborg']],
    ['reindeer', "Santa's Reindeer", ['Dasher', 'Dancer', 'Prancer', 'Vixen', 'Comet', 'Cupid', 'Donner', 'Blitzen']],
    ['planets', 'Planets', ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']],
    ['strawhats', 'Straw Hats', ['Luffy', 'Zoro', 'Nami', 'Usopp', 'Sanji', 'Chopper', 'Robin', 'Franky', 'Brook', 'Jinbe']],
    ['fruits', 'Lucky Fruits', ['Grapes', 'Apple', 'Orange', 'Watermelon', 'Melon', 'Pear', 'Peach', 'Lemon', 'Kiwi', 'Plum', 'Cherry', 'Pomelo']],
    ['zodiac', 'Zodiac Animals', ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig']]
  ];
  const GROUPS = G.map(([id, name, names]) => ({ id, name, names }));
  const byId = Object.fromEntries(GROUPS.map(g => [g.id, g]));
  // in a mix every name is used once; a name in several groups looks like its first group
  const MIX = {};
  for (const g of GROUPS) for (const n of g.names) if (!MIX[n]) MIX[n] = g.id;
  const MAX = 30;

  const INK = '#3a2618', SKIN = ['#f2c6a0', '#e0a77d', '#c98b62', '#8d5a3b', '#f6d7bf', '#d9a27a'];
  const wrap = (bg, body, label, size) => `<svg class="dw" viewBox="0 0 120 120" width="${size || 64}" height="${size || 64}" role="img" aria-label="${label}">` +
    `<defs><clipPath id="chc"><circle cx="60" cy="60" r="60"/></clipPath></defs><circle cx="60" cy="60" r="60" fill="${bg}"/><g clip-path="url(#chc)">${body}</g></svg>`;
  const blushAt = (x, y, s = 1, o = .45) => `<ellipse cx="${x - 15 * s}" cy="${y + 5 * s}" rx="${4.5 * s}" ry="${2.8 * s}" fill="#ef6f8a" opacity="${o}"/><ellipse cx="${x + 15 * s}" cy="${y + 5 * s}" rx="${4.5 * s}" ry="${2.8 * s}" fill="#ef6f8a" opacity="${o}"/>`;

  // ---------- faces ----------
  function eyes(x, y, e = 'dot', s = 1, col = INK, iris = '#3b5bb5') {
    const dx = 9 * s, L = x - dx, R = x + dx, arc = (cx, up) => `<path d="M${cx - 4 * s} ${y + (up ? 1 : 0)}q${4 * s} ${(up ? -6 : 4) * s} ${8 * s} 0" fill="none" stroke="${col}" stroke-width="${2.4 * s}" stroke-linecap="round"/>`;
    switch (e) {
      case 'happy': return arc(L, 1) + arc(R, 1);
      case 'closed': case 'sleepy': return arc(L, 0) + arc(R, 0);
      case 'wink': return `<circle cx="${L}" cy="${y}" r="${2.8 * s}" fill="${col}"/>` + arc(R, 1);
      case 'angry': return `<circle cx="${L}" cy="${y + 1}" r="${2.8 * s}" fill="${col}"/><circle cx="${R}" cy="${y + 1}" r="${2.8 * s}" fill="${col}"/>` +
        `<path d="M${L - 6 * s} ${y - 8 * s}l${11 * s} ${4 * s}M${R + 6 * s} ${y - 8 * s}l${-11 * s} ${4 * s}" stroke="${col}" stroke-width="${2.8 * s}" stroke-linecap="round"/>`;
      case 'star': return [L, R].map(cx => `<path d="M${cx} ${y - 4.5 * s}l${1.4 * s} ${3 * s} ${3.2 * s} .4-${2.3 * s} ${2.2 * s} .6 ${3.2 * s}-${2.9 * s}-${1.6 * s}-${2.9 * s} ${1.6 * s} .6-${3.2 * s}-${2.3 * s}-${2.2 * s} ${3.2 * s}-.4z" fill="${col}"/>`).join('');
      case 'big': return [L, R].map(cx => `<ellipse cx="${cx}" cy="${y}" rx="${4.6 * s}" ry="${5.8 * s}" fill="${col}"/><ellipse cx="${cx}" cy="${y + 1 * s}" rx="${3.3 * s}" ry="${4.2 * s}" fill="${iris}"/><circle cx="${cx + 1.4 * s}" cy="${y - 2 * s}" r="${1.6 * s}" fill="#fff"/>`).join('');
      case 'huge': return [L - 2 * s, R + 2 * s].map(cx => `<ellipse cx="${cx}" cy="${y}" rx="${8 * s}" ry="${9 * s}" fill="#fff" stroke="${col}" stroke-width="${1.4 * s}"/><ellipse cx="${cx + (cx < x ? 2 : -2) * s}" cy="${y + 1.5 * s}" rx="${5.2 * s}" ry="${6.4 * s}" fill="${iris}"/><circle cx="${cx + (cx < x ? 2 : -2) * s}" cy="${y + 2 * s}" r="${2.6 * s}" fill="${col}"/><circle cx="${cx + (cx < x ? 4 : 0) * s}" cy="${y - 2 * s}" r="${1.8 * s}" fill="#fff"/>`).join('');
      case 'none': return '';
      case 'white': return `<circle cx="${L}" cy="${y}" r="${3 * s}" fill="#fff"/><circle cx="${R}" cy="${y}" r="${3 * s}" fill="#fff"/>`;
      default: return `<circle cx="${L}" cy="${y}" r="${2.8 * s}" fill="${col}"/><circle cx="${R}" cy="${y}" r="${2.8 * s}" fill="${col}"/><circle cx="${L + 1 * s}" cy="${y - 1 * s}" r="${.9 * s}" fill="#fff"/><circle cx="${R + 1 * s}" cy="${y - 1 * s}" r="${.9 * s}" fill="#fff"/>`;
    }
  }
  function mouth(x, y, m = 'smile', s = 1, col = INK) {
    switch (m) {
      case 'open': return `<path d="M${x - 5 * s} ${y - 1}q${5 * s} ${9 * s} ${10 * s} 0z" fill="#b8433f" stroke="${col}" stroke-width="${1.6 * s}" stroke-linejoin="round"/>`;
      case 'grin': return `<path d="M${x - 8 * s} ${y - 2}q${8 * s} ${12 * s} ${16 * s} 0z" fill="#fff" stroke="${col}" stroke-width="${1.8 * s}" stroke-linejoin="round"/>`;
      case 'o': return `<ellipse cx="${x}" cy="${y + 1}" rx="${2.6 * s}" ry="${3.2 * s}" fill="#7a3b2e"/>`;
      case 'flat': return `<path d="M${x - 4 * s} ${y + 1}h${8 * s}" stroke="${col}" stroke-width="${2.2 * s}" stroke-linecap="round"/>`;
      case 'frown': return `<path d="M${x - 5 * s} ${y + 3 * s}q${5 * s} ${-5 * s} ${10 * s} 0" fill="none" stroke="${col}" stroke-width="${2.4 * s}" stroke-linecap="round"/>`;
      case 'smirk': return `<path d="M${x - 4 * s} ${y + 1}q${6 * s} ${3 * s} ${9 * s} ${-2 * s}" fill="none" stroke="${col}" stroke-width="${2.2 * s}" stroke-linecap="round"/>`;
      case 'cat': return `<path d="M${x - 5 * s} ${y}q${2.5 * s} ${3 * s} ${5 * s} 0q${2.5 * s} ${3 * s} ${5 * s} 0" fill="none" stroke="${col}" stroke-width="${2 * s}" stroke-linecap="round"/>`;
      case 'tongue': return `<path d="M${x - 5 * s} ${y - 1}q${5 * s} ${7 * s} ${10 * s} 0z" fill="#b8433f"/><ellipse cx="${x + 1.5 * s}" cy="${y + 3 * s}" rx="${2.4 * s}" ry="${2 * s}" fill="#ef8a8a"/>`;
      case 'none': return '';
      default: return `<path d="M${x - 4 * s} ${y}q${4 * s} ${4 * s} ${8 * s} 0" fill="none" stroke="${col}" stroke-width="${2.2 * s}" stroke-linecap="round"/>`;
    }
  }
  const face = (x, y, o = {}) => eyes(x, y, o.e, o.s || 1, o.col || INK, o.iris) + mouth(x, y + 9 * (o.s || 1), o.m, o.s || 1, o.col || INK) + (o.blush === false ? '' : blushAt(x, y, o.s || 1));

  // ---------- people ----------
  function spikes(cx, cy, r1, r2, n, a0, a1, col, lift = 0) {
    let d = '';
    for (let i = 0; i <= n * 2; i++) {
      const a = a0 + (a1 - a0) * i / (n * 2), r = i % 2 ? r2 + lift * Math.max(0, -Math.sin(a)) : r1;
      d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
    }
    return `<path d="${d}Z" fill="${col}"/>`;
  }
  const HAIR = {
    short: (c) => `<path d="M33 58c-3-21 10-33 27-33s30 12 27 33c-5-8-11-13-19-14 2 3 1 7-2 9-2-6-8-10-14-9-8 1-14 6-19 14z" fill="${c}"/>`,
    side: (c) => `<path d="M33 58c-3-21 10-33 27-33s30 12 27 33c-3-10-9-15-18-17-10 0-22 4-36 17z" fill="${c}"/>`,
    spiky: (c) => spikes(60, 54, 24, 36, 7, Math.PI * 1.02, Math.PI * 1.98, c) + `<path d="M34 58c0-18 12-28 26-28s26 10 26 28c-6-8-14-11-26-11s-20 3-26 11z" fill="${c}"/>`,
    goku: (c) => spikes(60, 52, 24, 44, 6, Math.PI * .9, Math.PI * 2.1, c, 6) + `<path d="M33 60c0-20 12-30 27-30s27 10 27 30l-6-6-4 8-5-10-6 9-6-11-6 11-6-9-5 10-4-8z" fill="${c}"/>`,
    flame: (c) => spikes(60, 44, 20, 46, 5, Math.PI * 1.1, Math.PI * 1.9, c, 4) + `<path d="M34 58c0-18 12-28 26-28s26 10 26 28c-4-10-10-16-26-18-14 2-22 8-26 18z" fill="${c}"/><path d="M48 32l12 14 12-14" fill="${c}"/>`,
    long: (c) => `<path d="M33 54c0-18 12-28 27-28s27 10 27 28c-8-7-18-10-27-10s-19 3-27 10z" fill="${c}"/>`,
    bob: (c) => `<path d="M33 56c0-19 12-29 27-29s27 10 27 29c-6-4-12-6-12-6l-2 8-8-9-6 7-6-7-8 9-2-8s-6 2-10 6z" fill="${c}"/>`,
    pony: (c) => HAIR.short(c),
    twin: (c) => HAIR.long(c),
    buns: (c) => HAIR.bob(c),
    curly: (c) => [[38, 40], [48, 32], [60, 29], [72, 32], [82, 40], [36, 52], [84, 52]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="${c}"/>`).join(''),
    afro: (c) => `<path d="M36 52c4-10 14-14 24-14s20 4 24 14" fill="${c}"/>`,
    pomp: (c) => `<path d="M34 54c-2-16 8-28 26-28 12 0 24 4 30-6 2 12-6 22-14 22-6 6-14 4-22 6-8 2-16 2-20 6z" fill="${c}"/>`,
    bald: () => '',
    swept: (c) => `<path d="M33 60c-3-22 10-34 28-34 16 0 28 10 26 30-8-10-20-10-26-8-6-8-18-4-28 12z" fill="${c}"/><path d="M60 26c-4 10-10 18-26 28" fill="none" stroke="${c}" stroke-width="2"/>`
  };
  const HAIRBACK = {
    long: (c) => `<path d="M30 52c-5 26 0 50 6 62h48c6-12 11-36 6-62z" fill="${c}"/>`,
    bob: (c) => `<path d="M31 50c-4 20-2 32 2 38h54c4-6 6-18 2-38z" fill="${c}"/>`,
    pony: (c) => `<path d="M80 40c18 4 22 26 12 44-1-14-6-24-14-30z" fill="${c}"/>`,
    twin: (c) => `<path d="M32 44c-16 10-18 40-8 66 4-22 8-36 14-48zM88 44c16 10 18 40 8 66-4-22-8-36-14-48z" fill="${c}"/>`,
    buns: (c) => `<circle cx="34" cy="30" r="10" fill="${c}"/><circle cx="86" cy="30" r="10" fill="${c}"/><path d="M28 36c-14 14-14 46-6 78 4-26 6-44 12-60zM92 36c14 14 14 46 6 78-4-26-6-44-12-60z" fill="${c}"/>`,
    afro: (c) => `<circle cx="60" cy="38" r="34" fill="${c}"/>`,
    curly: () => '',
    pigtails: (c) => `<circle cx="28" cy="50" r="11" fill="${c}"/><circle cx="92" cy="50" r="11" fill="${c}"/>`,
    flip: (c) => `<path d="M32 50c-4 14-4 22-10 30 10 2 16-4 18-12zM88 50c4 14 4 22 10 30-10 2-16-4-18-12z" fill="${c}"/>`
  };
  // props and extras drawn over the person; o is the person's spec
  const EXTRA = {
    cape: (o) => `<path d="M24 92q-6 18-8 30h88q-2-12-8-30z" fill="${o.cape}"/>`,
    mask: (o) => `<path d="M33 56c8-5 17-5 27-1 10-4 19-4 27 1 0 7-3 12-9 13-7 1-12-3-18-3s-11 4-18 3c-6-1-9-6-9-13z" fill="${o.mask}"/>`,
    cowl: (o) => `<path d="M32 62c-2-24 10-38 28-38s30 14 28 38c-6-6-12-8-28-8s-22 2-28 8z" fill="${o.mask}"/><path d="M34 54q26-6 52 0v10q-26 8-52 0z" fill="${o.mask}"/>`,
    tiara: (o) => `<path d="M36 44q24-10 48 0l-2 5q-22-8-44 0z" fill="${o.tiaraC || '#e8b33a'}"/><circle cx="60" cy="40" r="3.5" fill="${o.gem || '#d23b3b'}"/>`,
    band: (o) => `<rect x="33" y="40" width="54" height="8" rx="3" fill="${o.band}"/>` + (o.plate ? `<rect x="50" y="40" width="20" height="8" rx="2" fill="#c9d1db"/>` : ''),
    bandana: (o) => `<path d="M31 56c10-4 19-4 29 0 10-4 19-4 29 0v10c-10-2-19-2-29 2-10-4-19-4-29-2z" fill="${o.bandana}"/><path d="M89 58l12-6-4 10 8 4-14-2" fill="${o.bandana}"/>`,
    strawhat: () => `<ellipse cx="60" cy="40" rx="40" ry="9" fill="#e8c25a"/><path d="M38 40c0-14 10-20 22-20s22 6 22 20z" fill="#e8c25a"/><path d="M38 36q22 6 44 0v5q-22 6-44 0z" fill="#d23b3b"/>`,
    tophat: (o) => `<ellipse cx="60" cy="38" rx="30" ry="6" fill="${o.hat}"/><rect x="42" y="12" width="36" height="27" rx="3" fill="${o.hat}"/><rect x="42" y="30" width="36" height="5" fill="${o.hatBand || '#fff'}" opacity=".6"/>`,
    cap: (o) => `<path d="M34 46c0-14 12-22 26-22s26 8 26 22z" fill="${o.hat}"/><path d="M60 44h34q-2 6-8 6H60z" fill="${o.hat}"/>`,
    glasses: (o) => `<g fill="none" stroke="${o.glassC || INK}" stroke-width="2.4"><rect x="40" y="56" width="15" height="12" rx="4"/><rect x="65" y="56" width="15" height="12" rx="4"/><path d="M55 61h10"/></g>`,
    shades: () => `<path d="M38 56h44v6c0 5-4 8-9 8s-8-4-9-7h-8c-1 3-4 7-9 7s-9-3-9-8z" fill="#20242c"/>`,
    scar: () => `<path d="M44 70l4 4M46 69l-1 6" stroke="#8a4a3a" stroke-width="1.6" stroke-linecap="round"/>`,
    whiskers: () => `<path d="M36 68h9M36 72h9M84 68h-9M84 72h-9" stroke="#7a5236" stroke-width="1.6" stroke-linecap="round"/>`,
    goatee: (o) => `<path d="M55 82q5 8 10 0" fill="${o.hair}"/>`,
    beard: (o) => `<path d="M36 66q2 22 24 24t24-24q-6 10-24 10t-24-10z" fill="${o.beard}"/>`,
    ascot: () => `<path d="M52 90l8 6 8-6-4 12h-8z" fill="#e08a2c"/>`,
    bow: (o) => `<path d="M60 26l-16-8v16zM60 26l16-8v16z" fill="${o.bowC}"/><circle cx="60" cy="26" r="4" fill="${o.bowC}"/>`,
    hairband: (o) => `<path d="M36 42q24-14 48 0" fill="none" stroke="${o.hb}" stroke-width="5" stroke-linecap="round"/>`,
    antenna: () => `<path d="M52 34q-4-14-10-18M68 34q4-14 10-18" fill="none" stroke="#5d9c3a" stroke-width="3" stroke-linecap="round"/><circle cx="42" cy="16" r="2.5" fill="#5d9c3a"/><circle cx="78" cy="16" r="2.5" fill="#5d9c3a"/>`,
    pointears: (o) => `<path d="M34 58l-10-6 10 14zM86 58l10-6-10 14z" fill="${o.skin}"/>`,
    dots: () => [[54, 38], [60, 36], [66, 38]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#8a5a3a"/>`).join(''),
    forehead: () => `<path d="M42 46q6-6 10 0" fill="none" stroke="#a8433a" stroke-width="3" stroke-linecap="round" opacity=".8"/>`,
    earrings: () => `<rect x="31" y="70" width="5" height="9" rx="1" fill="#f4efe6" stroke="#c0302c" stroke-width="1"/><rect x="84" y="70" width="5" height="9" rx="1" fill="#f4efe6" stroke="#c0302c" stroke-width="1"/>`,
    bamboo: () => `<rect x="40" y="76" width="40" height="7" rx="3.5" fill="#7fae4e"/><path d="M52 76v7M68 76v7" stroke="#4e7a2a" stroke-width="1.5"/>`,
    boar: () => `<path d="M30 60c-2-26 12-38 30-38s32 12 30 38c-6-4-10-4-12-2-6-4-30-4-36 0-2-2-6-2-12 2z" fill="#9a8466"/><path d="M34 34l-6-12 12 6zM86 34l6-12-12 6z" fill="#7a6648"/><ellipse cx="60" cy="50" rx="10" ry="7" fill="#c9b08a"/><circle cx="56" cy="50" r="1.8" fill="#5a4630"/><circle cx="64" cy="50" r="1.8" fill="#5a4630"/>`,
    swords: () => `<g stroke-linecap="round"><path d="M94 122l14-46" stroke="#2c2c34" stroke-width="5"/><path d="M100 122l14-40" stroke="#d6d9e0" stroke-width="5"/><path d="M106 122l12-34" stroke="#c0302c" stroke-width="5"/></g>`,
    haramaki: () => `<path d="M24 112h72v10H24z" fill="#3f9a52"/>`,
    curlbrow: () => `<path d="M42 52q6-4 12 0q2 2-1 3" fill="none" stroke="#d9b04a" stroke-width="2.4" stroke-linecap="round"/>`,
    eyecover: (o) => `<path d="M58 30c10 2 28 8 28 32-6-6-14-10-28-6z" fill="${o.hair}"/>`,
    longnose: (o) => `<path d="M58 66h24q4 3 0 6H58z" fill="${o.skin}" stroke="#b07a52" stroke-width="1"/>`,
    skull: () => `<ellipse cx="60" cy="60" rx="25" ry="26" fill="#f4f1ea"/><ellipse cx="50" cy="60" rx="6" ry="7" fill="#20242c"/><ellipse cx="70" cy="60" rx="6" ry="7" fill="#20242c"/><path d="M57 70l3 4 3-4z" fill="#20242c"/><path d="M50 80h20M54 78v4M60 78v4M66 78v4" stroke="#20242c" stroke-width="1.6"/>`,
    fishman: () => `<path d="M33 74q-6-2-8 4M87 74q6-2 8 4" stroke="#2d5c8f" stroke-width="2" fill="none"/>`,
    tusks: () => `<path d="M52 82l-2 6 4-3zM68 82l2 6-4-3z" fill="#fff"/>`,
    faceplate: (o) => `<path d="M36 46q24-12 48 0v22q-24 12-48 0z" fill="${o.trim}"/><path d="M42 58h12M66 58h12" stroke="#bff3ff" stroke-width="4" stroke-linecap="round"/><path d="M52 74h16" stroke="#7a1d14" stroke-width="2"/>`,
    half: () => `<path d="M60 33a26 27 0 0 1 0 54z" fill="#a7b2c0"/><circle cx="71" cy="62" r="4" fill="#e23b3b"/><path d="M60 34v52" stroke="#6b7685" stroke-width="1.5"/>`,
    curl: (o) => `<path d="M58 36q-6 4 0 8q4 3 0 7" stroke="${o.hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    sailor: (o) => `<path d="M38 88l22 14 22-14 6 8-28 14-28-14z" fill="#fff"/><path d="M52 98l8 8 8-8-8 4z" fill="${o.bowC || '#d23b3b'}"/>`,
    gem: (o) => `<path d="M60 38l4 5-4 5-4-5z" fill="${o.gem}"/>`,
    tie: (o) => `<path d="M56 90h8l-2 6 3 14-5 5-5-5 3-14z" fill="${o.tieC}"/>`,
    headphones: () => `<path d="M32 62q0-34 28-34t28 34" fill="none" stroke="#2a2a2a" stroke-width="4"/><rect x="26" y="58" width="10" height="16" rx="4" fill="#f2c230"/><rect x="84" y="58" width="10" height="16" rx="4" fill="#f2c230"/>`
  };
  const PROP = {
    glow: () => `<circle cx="60" cy="104" r="7" fill="#bff3ff"/><circle cx="60" cy="104" r="11" fill="#bff3ff" opacity=".35"/>`,
    star: (o) => `<path d="M60 94l3 6.5 7 .8-5.2 4.8 1.4 7-6.2-3.5-6.2 3.5 1.4-7-5.2-4.8 7-.8z" fill="${o.starC || '#fff'}"/>`,
    hammer: () => `<g transform="rotate(-25 98 96)"><rect x="95" y="88" width="7" height="30" rx="2" fill="#7a5a3a"/><rect x="82" y="74" width="32" height="17" rx="3" fill="#9aa3b0"/></g>`,
    bowarrow: () => `<path d="M96 66q22 26 0 54" fill="none" stroke="#5a3a1e" stroke-width="4"/><path d="M96 66v54" stroke="#ddd" stroke-width="1.2"/><path d="M80 94h26" stroke="#5a3a1e" stroke-width="2.4"/><path d="M108 94l-6-4v8z" fill="#888"/>`,
    lasso: () => `<circle cx="98" cy="102" r="11" fill="none" stroke="#e8b33a" stroke-width="4"/><circle cx="98" cy="102" r="5" fill="none" stroke="#e8b33a" stroke-width="2"/>`,
    bolt: (o) => `<path d="M64 92l-11 14h8l-4 12 12-15h-8z" fill="${o.trim || '#f2c230'}"/>`,
    trident: () => `<g stroke="#e8b33a" stroke-width="3.4" stroke-linecap="round" fill="none"><path d="M100 122V74M91 84V72M109 84V72M91 84q9 7 18 0"/></g>`,
    ring: () => `<circle cx="98" cy="102" r="10" fill="#7ff08a" opacity=".35"/><circle cx="98" cy="102" r="6" fill="none" stroke="#3fd35a" stroke-width="3.2"/>`,
    flame: (o) => `<path d="M60 92c6 6 7 9 3 15 4-1 5-4 5-6 3 4 1 10-8 11-9-1-11-7-8-12 1 3 3 4 4 4-2-4 1-8 4-12z" fill="${o.starC || '#fff'}"/>`,
    flake: (o) => `<g stroke="${o.starC || '#fff'}" stroke-width="2.6" stroke-linecap="round"><path d="M60 95v18M52 99.5l16 9M52 108.5l16-9"/></g>`,
    moon: (o) => `<path d="M64 95a10 10 0 1 0 5 15 8 8 0 1 1-5-15z" fill="${o.starC || '#fff'}"/>`,
    fist: (o) => `<rect x="52" y="98" width="16" height="13" rx="4" fill="${o.starC || '#fff'}"/>`,
    sword: () => `<path d="M96 122l16-50" stroke="#2c2c34" stroke-width="5" stroke-linecap="round"/><path d="M92 92l12 4" stroke="#c9a24a" stroke-width="4" stroke-linecap="round"/>`,
    staff: () => `<path d="M100 122V70" stroke="#3a6fd1" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="68" r="4" fill="#f2c230"/>`,
    wand: (o) => `<path d="M100 122l6-40" stroke="${o.wandC || '#f29ac2'}" stroke-width="4" stroke-linecap="round"/><path d="M106 72l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6-4.5-4 6-1z" fill="#f2d048"/>`
  };
  function person(o) {
    const sk = o.skin || SKIN[0];
    let s = '';
    if (o.x && o.x.includes('cape')) s += EXTRA.cape(o);
    if (HAIRBACK[o.hs]) s += HAIRBACK[o.hs](o.hair);
    if (o.hs2 && HAIRBACK[o.hs2]) s += HAIRBACK[o.hs2](o.hair);
    s += `<path d="M${o.big ? 14 : 22} 124c2-26 17-36 38-36s${o.big ? 44 : 36} 10 ${o.big ? 46 : 38} 36z" fill="${o.suit}"/>`;
    if (o.trim && !(o.x || []).includes('faceplate')) s += `<path d="M44 90q16 8 32 0" stroke="${o.trim}" stroke-width="4" fill="none"/>`;
    for (const x of o.x || []) if (x !== 'cape' && EXTRA[x] && ['sailor', 'tie', 'ascot', 'haramaki', 'swords'].includes(x)) s += EXTRA[x](o);
    if (o.prop) s += PROP[o.prop](o);
    s += `<rect x="53" y="80" width="14" height="10" fill="${sk}"/>`;
    if ((o.x || []).includes('pointears')) s += EXTRA.pointears({ ...o, skin: sk });
    s += `<ellipse cx="60" cy="60" rx="26" ry="27" fill="${sk}"/>`;
    const X = o.x || [];
    if (X.includes('skull')) s += EXTRA.skull(o);
    else if (X.includes('faceplate')) s += EXTRA.faceplate(o);
    else {
      if (X.includes('half')) s += EXTRA.half(o);
      s += eyes(60, 63, o.e || 'dot', o.es || 1, INK, o.iris) + (X.includes('half') ? '' : '');
      s += mouth(60, 75, o.m || 'smile', 1, INK);
      if (!X.includes('half') && o.blush !== false) s += `<ellipse cx="42" cy="71" rx="4.5" ry="2.8" fill="#ef6f8a" opacity=".35"/><ellipse cx="78" cy="71" rx="4.5" ry="2.8" fill="#ef6f8a" opacity=".35"/>`;
    }
    if (HAIR[o.hs]) s += HAIR[o.hs](o.hair);
    const late = ['mask', 'cowl', 'tiara', 'band', 'bandana', 'strawhat', 'tophat', 'cap', 'glasses', 'shades', 'scar', 'whiskers', 'goatee', 'beard', 'bow', 'hairband', 'antenna', 'dots', 'forehead', 'earrings', 'bamboo', 'boar', 'curlbrow', 'eyecover', 'longnose', 'fishman', 'tusks', 'curl', 'gem', 'headphones'];
    for (const x of X) if (late.includes(x)) s += EXTRA[x]({ ...o, skin: sk });
    if (X.includes('cowl') || X.includes('mask')) s += eyes(60, 63, 'white');
    return s;
  }

  // ---------- animals ----------
  function animal(o) {
    const c = o.c, c2 = o.c2 || '#fff', y = o.y || 64;
    let s = '', ears = '';
    switch (o.ears) {
      case 'round': ears = `<circle cx="34" cy="${y - 24}" r="11" fill="${c}"/><circle cx="86" cy="${y - 24}" r="11" fill="${c}"/><circle cx="34" cy="${y - 24}" r="6" fill="${o.inner || '#f4b0b8'}"/><circle cx="86" cy="${y - 24}" r="6" fill="${o.inner || '#f4b0b8'}"/>`; break;
      case 'side': ears = `<circle cx="30" cy="${y}" r="10" fill="${c}"/><circle cx="90" cy="${y}" r="10" fill="${c}"/><circle cx="30" cy="${y}" r="5.5" fill="${o.inner || '#f0c9a0'}"/><circle cx="90" cy="${y}" r="5.5" fill="${o.inner || '#f0c9a0'}"/>`; break;
      case 'pointy': ears = `<path d="M30 ${y - 14}l4-26 18 14zM90 ${y - 14}l-4-26-18 14z" fill="${c}"/><path d="M34 ${y - 18}l2-14 9 8zM86 ${y - 18}l-2-14-9 8z" fill="${o.inner || '#f4b0b8'}"/>`; break;
      case 'long': ears = `<ellipse cx="46" cy="${y - 36}" rx="8" ry="22" fill="${c}"/><ellipse cx="74" cy="${y - 36}" rx="8" ry="22" fill="${c}"/><ellipse cx="46" cy="${y - 36}" rx="4" ry="16" fill="${o.inner || '#f4b0b8'}"/><ellipse cx="74" cy="${y - 36}" rx="4" ry="16" fill="${o.inner || '#f4b0b8'}"/>`; break;
      case 'floppy': ears = `<path d="M34 ${y - 22}c-14 2-14 26-6 34 6-6 10-18 12-30zM86 ${y - 22}c14 2 14 26 6 34-6-6-10-18-12-30z" fill="${o.earC || c}"/>`; break;
      case 'folded': ears = `<path d="M34 ${y - 18}l2-18 16 10zM86 ${y - 18}l-2-18-16 10z" fill="${c}"/>`; break;
      case 'horns': ears = `<path d="M36 ${y - 20}q-16-4-14-20 6 10 18 12zM84 ${y - 20}q16-4 14-20-6 10-18 12z" fill="#f4ead2"/><ellipse cx="30" cy="${y - 8}" rx="9" ry="5" fill="${c}"/><ellipse cx="90" cy="${y - 8}" rx="9" ry="5" fill="${c}"/>`; break;
      case 'goat': ears = `<path d="M44 ${y - 22}q-6-20-22-16 12 4 14 20zM76 ${y - 22}q6-20 22-16-12 4-14 20z" fill="#cdb48a"/><ellipse cx="28" cy="${y - 6}" rx="10" ry="5" fill="${c}"/><ellipse cx="92" cy="${y - 6}" rx="10" ry="5" fill="${c}"/>`; break;
      case 'antlers': ears = `<g stroke="#8a5a2b" stroke-width="4.5" stroke-linecap="round" fill="none"><path d="M44 ${y - 22}q-6-16-18-24M36 ${y - 36}l-12 2M38 ${y - 30}l-6-12"/><path d="M76 ${y - 22}q6-16 18-24M84 ${y - 36}l12 2M82 ${y - 30}l6-12"/></g><ellipse cx="32" cy="${y - 12}" rx="9" ry="5" fill="${c}" transform="rotate(-20 32 ${y - 12})"/><ellipse cx="88" cy="${y - 12}" rx="9" ry="5" fill="${c}" transform="rotate(20 88 ${y - 12})"/>`; break;
      case 'dragon': ears = `<path d="M44 ${y - 22}q-4-18-16-24 4 12 8 26zM76 ${y - 22}q4-18 16-24-4 12-8 26z" fill="#f2d048"/><path d="M30 ${y + 6}q-16 4-22-6M90 ${y + 6}q16 4 22-6" stroke="${o.c2}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`; break;
      case 'mane': ears = `<path d="M38 ${y - 22}l4-16 10 10zM82 ${y - 22}l-4-16-10 10z" fill="${c}"/><path d="M50 ${y - 30}q10-8 22 0q-4 10-10 14q-6-4-12-14z" fill="${o.maneC}"/>`; break;
      default: ears = '';
    }
    s += ears;
    if (o.shape === 'snake') s += `<ellipse cx="60" cy="${y + 2}" rx="28" ry="25" fill="${c}"/><path d="M42 ${y - 12}q18-8 36 0" stroke="${o.c2}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>`;
    else s += `<ellipse cx="60" cy="${y}" rx="${o.rx || 28}" ry="${o.ry || 27}" fill="${c}"/>`;
    if (o.mane) s += spikes(60, y, 28, 36, 9, 0, Math.PI * 2, o.mane) + `<ellipse cx="60" cy="${y}" rx="28" ry="27" fill="${c}"/>`;
    if (o.stripes) s += `<path d="M60 ${y - 27}v10M50 ${y - 25}l2 8M70 ${y - 25}l-2 8M33 ${y - 4}h9M33 ${y + 4}h8M87 ${y - 4}h-9M87 ${y + 4}h-8" stroke="${o.stripes}" stroke-width="3.5" stroke-linecap="round"/>`;
    if (o.spots) s += `<ellipse cx="42" cy="${y - 12}" rx="6" ry="4" fill="${o.spots}"/><ellipse cx="78" cy="${y - 16}" rx="4" ry="3" fill="${o.spots}"/><ellipse cx="82" cy="${y + 8}" rx="3" ry="2.5" fill="${o.spots}"/>`;
    if (o.patch) s += `<ellipse cx="72" cy="${y - 4}" rx="11" ry="10" fill="${o.patch}"/>`;
    if (o.comb) s += `<path d="M48 ${y - 24}q2-12 8-8q2-10 8-4q6-6 8 6z" fill="#d6302c"/>`;
    // muzzle and nose
    const my = y + (o.muz === 'long' ? 10 : 8);
    if (o.muz === 'beak') s += `<path d="M52 ${y + 6}l8 8 8-8z" fill="#f2a830"/><path d="M56 ${y + 14}q4 8 8 0z" fill="#d6302c"/>`;
    else if (o.muz === 'snout') s += `<ellipse cx="60" cy="${my}" rx="11" ry="8" fill="${o.noseC || '#f4a3b0'}"/><circle cx="56" cy="${my}" r="2" fill="#a0505e"/><circle cx="64" cy="${my}" r="2" fill="#a0505e"/>`;
    else if (o.muz !== 'none') s += `<ellipse cx="60" cy="${my + 2}" rx="${o.muz === 'long' ? 14 : 11}" ry="${o.muz === 'long' ? 11 : 8}" fill="${c2}"/><ellipse cx="60" cy="${my - 2}" rx="${o.noseR || 4.5}" ry="${(o.noseR || 4.5) * .75}" fill="${o.noseC || '#3a2618'}"/><path d="M60 ${my + 1}v3M55 ${my + 5}q5 4 10 0" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    s += eyes(60, y - 6, o.e || 'dot', 1, o.eyeC || INK) + `<ellipse cx="40" cy="${y + 4}" rx="4.5" ry="2.8" fill="#ef6f8a" opacity=".45"/><ellipse cx="80" cy="${y + 4}" rx="4.5" ry="2.8" fill="#ef6f8a" opacity=".45"/>`;
    if (o.shape === 'snake') s += `<path d="M60 ${y + 16}v6l-3 3M60 ${y + 22}l3 3" stroke="#d6302c" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    if (o.goatee) s += `<path d="M55 ${y + 22}q5 12 10 0z" fill="#e9e2d2"/>`;
    if (o.bandana) s += `<path d="M31 ${y - 10}c10-4 19-4 29 0 10-4 19-4 29 0v10c-10-2-19-2-29 2-10-4-19-4-29-2z" fill="${o.bandana}"/><path d="M89 ${y - 8}l12-6-4 10 8 4-14-2" fill="${o.bandana}"/>` + eyes(60, y - 5, 'white', 1);
    if (o.hat) s += o.hat;
    if (o.collar) s += `<path d="M36 ${y + 24}q24 12 48 0v6q-24 12-48 0z" fill="${o.collar}"/>` + (o.tag ? `<circle cx="60" cy="${y + 34}" r="5" fill="${o.tag}"/>` : '');
    if (o.acc) s += o.acc;
    return s;
  }
  const dogHat = (fill, extra = '') => `<path d="M36 34c0-14 12-20 24-20s24 6 24 20z" fill="${fill}"/><path d="M34 34h52v5H34z" fill="${fill}"/>${extra}`;

  // ---------- things with faces ----------
  const THING = {
    Fire: ['#fde0c8', `<path d="M60 16c14 18 30 30 30 54 0 22-14 36-30 36S30 92 30 70c0-14 8-22 12-30 2 10 6 14 10 14-4-16 0-28 8-38z" fill="#f2702a"/><path d="M60 52c8 10 16 16 16 30 0 12-8 18-16 18s-16-6-16-18c0-8 4-12 6-16 2 6 4 8 6 8-2-8 0-14 4-22z" fill="#f7c03a"/>`, 60, 80, { e: 'happy', m: 'open' }],
    Water: ['#d3ecfb', `<path d="M60 14c16 26 34 44 34 64 0 20-16 32-34 32S26 98 26 78c0-20 18-38 34-64z" fill="#3a9ad9"/><ellipse cx="44" cy="74" rx="5" ry="10" fill="#fff" opacity=".35" transform="rotate(20 44 74)"/>`, 60, 78, { e: 'dot', m: 'smile' }],
    Earth: ['#efe2cc', `<path d="M18 96c2-30 18-54 42-54s40 24 42 54z" fill="#9a6b3f"/><path d="M30 60q6-12 12 0M52 46q4-10 8 0M76 54q6-12 12 0" stroke="#5aa155" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="40" cy="88" r="4" fill="#7a5230"/><circle cx="84" cy="84" r="3" fill="#7a5230"/>`, 60, 72, { e: 'closed', m: 'smile' }],
    Air: ['#e3eef8', `<path d="M24 76c-12 0-12-20 2-20 0-16 22-22 30-10 6-12 28-10 30 6 14-2 18 22 4 24z" fill="#fff"/><path d="M14 92h40q10 0 10-8M30 102h50q10 0 10 8" stroke="#a9c8e6" stroke-width="4" fill="none" stroke-linecap="round"/>`, 58, 66, { e: 'happy', m: 'o' }],
    Wood: ['#e0f0d4', `<rect x="54" y="84" width="12" height="30" rx="3" fill="#8a5a2b"/><circle cx="60" cy="60" r="34" fill="#4f9e45"/><circle cx="40" cy="48" r="14" fill="#5fb153"/><circle cx="80" cy="50" r="12" fill="#5fb153"/>`, 60, 62, { e: 'dot', m: 'smile' }],
    Metal: ['#e4e8ee', `<path d="M28 48l12-16h40l12 16v40l-12 14H40L28 88z" fill="#aab4c2"/><path d="M40 32h40l12 16H28z" fill="#cbd3de"/><path d="M36 54l10-10" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>`, 60, 70, { e: 'dot', m: 'flat' }],
    Sunny: ['#fdf0c2', `${[...Array(12)].map((_, i) => { const a = i * Math.PI / 6; return `<path d="M${60 + 34 * Math.cos(a)} ${60 + 34 * Math.sin(a)}L${60 + 50 * Math.cos(a)} ${60 + 50 * Math.sin(a)}" stroke="#f2b705" stroke-width="7" stroke-linecap="round"/>`; }).join('')}<circle cx="60" cy="60" r="30" fill="#f7c93a"/>`, 60, 58, { e: 'happy', m: 'open' }],
    Cloudy: ['#e4ebf4', `<path d="M26 86c-16 0-16-26 2-26 0-20 26-28 36-12 8-14 32-10 32 10 16 0 18 28 0 28z" fill="#fff"/><path d="M26 86c-16 0-16-26 2-26 0-20 26-28 36-12 8-14 32-10 32 10 16 0 18 28 0 28z" fill="none" stroke="#c4d2e3" stroke-width="3"/>`, 60, 70, { e: 'sleepy', m: 'smile' }],
    Rainy: ['#dbe5f2', `<path d="M26 72c-16 0-16-26 2-26 0-20 26-28 36-12 8-14 32-10 32 10 16 0 18 28 0 28z" fill="#9db3cf"/><path d="M38 84l-4 10M58 86l-4 10M78 84l-4 10M48 98l-4 10M68 98l-4 10" stroke="#3a9ad9" stroke-width="4" stroke-linecap="round"/>`, 60, 56, { e: 'closed', m: 'frown' }],
    Stormy: ['#d9d9e6', `<path d="M26 72c-16 0-16-26 2-26 0-20 26-28 36-12 8-14 32-10 32 10 16 0 18 28 0 28z" fill="#5f6b80"/><path d="M62 74l-12 20h10l-6 18 18-24H62l6-14z" fill="#f2c230"/>`, 60, 56, { e: 'angry', m: 'frown', col: '#fff' }],
    Snowy: ['#e6f0fa', `<circle cx="60" cy="84" r="26" fill="#fff"/><circle cx="60" cy="50" r="22" fill="#fff"/><path d="M40 34q20-18 40 0z" fill="#d6302c"/><circle cx="60" cy="18" r="5" fill="#fff"/><path d="M38 34h44v6H38z" fill="#b8242a"/><path d="M60 54l10 3-10 3z" fill="#f2902a"/><circle cx="60" cy="80" r="2.5" fill="#3a2618"/><circle cx="60" cy="92" r="2.5" fill="#3a2618"/>`, 60, 48, { e: 'dot', m: 'none', s: .8 }],
    Windy: ['#e2f3ef', `<path d="M14 50h58q16 0 14-14-2-10-12-8M14 70h76q16 0 14 14-2 10-12 8M14 90h46" stroke="#6cc4b0" stroke-width="7" fill="none" stroke-linecap="round"/>`, 44, 58, { e: 'wink', m: 'o', s: .8 }],
    Spring: ['#fde3ef', `${[0, 1, 2, 3, 4].map(i => { const a = i * Math.PI * 2 / 5 - Math.PI / 2; return `<circle cx="${60 + 26 * Math.cos(a)}" cy="${58 + 26 * Math.sin(a)}" r="17" fill="#f48fb8"/>`; }).join('')}<circle cx="60" cy="58" r="20" fill="#f7d34a"/><path d="M60 96v24" stroke="#5aa155" stroke-width="6"/>`, 60, 56, { e: 'happy', m: 'smile', s: .8 }],
    Summer: ['#fde8c2', `${[...Array(10)].map((_, i) => { const a = i * Math.PI / 5; return `<path d="M${60 + 34 * Math.cos(a)} ${60 + 34 * Math.sin(a)}L${60 + 48 * Math.cos(a)} ${60 + 48 * Math.sin(a)}" stroke="#f2902a" stroke-width="7" stroke-linecap="round"/>`; }).join('')}<circle cx="60" cy="60" r="30" fill="#f7b43a"/><path d="M38 54h44v6c0 5-4 8-9 8s-8-4-9-7h-8c-1 3-4 7-9 7s-9-3-9-8z" fill="#20242c"/>`, 60, 58, { e: 'none', m: 'grin' }],
    Autumn: ['#fbe0cc', `<path d="M60 12c6 10 8 16 6 22 6-6 14-8 22-6-4 8-8 12-12 14 8 0 16 4 20 10-8 4-16 4-22 2 4 6 6 12 4 20-8-2-12-6-16-12v32h-4V62c-4 6-8 10-16 12-2-8 0-14 4-20-6 2-14 2-22-2 4-6 12-10 20-10-4-2-8-6-12-14 8-2 16 0 22 6-2-6 0-12 6-22z" fill="#e0612c"/>`, 60, 50, { e: 'dot', m: 'smile', s: .8 }],
    Winter: ['#e3eefa', `<circle cx="60" cy="66" r="32" fill="#fff"/><path d="M30 52q30-34 60 0z" fill="#3a6fd1"/><path d="M28 50h64v9H28z" fill="#2d58a8"/><circle cx="60" cy="22" r="7" fill="#fff"/><path d="M60 72l14 4-14 4z" fill="#f2902a"/><path d="M30 92q30 14 60 0v10q-30 14-60 0z" fill="#d6302c"/>`, 60, 66, { e: 'dot', m: 'none' }]
  };
  const RAINBOW = { Red: '#e2463f', Orange: '#f28b1e', Yellow: '#f5d33b', Green: '#4caf50', Blue: '#3a8fd9', Indigo: '#4b4fb5', Violet: '#9a5bc7' };
  const RBBG = { Red: '#fbd6d4', Orange: '#fde3c4', Yellow: '#fbf4c4', Green: '#d8f0d6', Blue: '#d6e6fa', Indigo: '#dcdcf4', Violet: '#ead8f6' };
  const RBFACE = { Red: ['happy', 'open'], Orange: ['dot', 'cat'], Yellow: ['star', 'grin'], Green: ['wink', 'smile'], Blue: ['closed', 'smile'], Indigo: ['dot', 'o'], Violet: ['happy', 'tongue'] };
  const PLANET = {
    Mercury: ['#e6e3df', '#a7a39c', `<circle cx="44" cy="46" r="5" fill="#8d8a84"/><circle cx="76" cy="80" r="6" fill="#8d8a84"/><circle cx="80" cy="44" r="3" fill="#8d8a84"/>`, 32],
    Venus: ['#fbefd0', '#e8c46a', `<path d="M34 50q26-8 52 0M30 76q30 8 60 0" stroke="#d9a94a" stroke-width="5" fill="none" stroke-linecap="round"/>`, 34],
    Earth: ['#d8ecfb', '#3a8fd9', `<path d="M40 40q10-6 16 4t-4 16q-12 0-14-8zM70 70q12-4 16 6-4 10-14 8-6-6-2-14zM74 34q8 0 10 8-6 2-10-2z" fill="#5aa155"/>`, 36],
    Mars: ['#fbd9cc', '#d0583a', `<circle cx="44" cy="80" r="5" fill="#a63e26"/><circle cx="78" cy="44" r="6" fill="#a63e26"/><path d="M48 30q12-4 24 0" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`, 33],
    Jupiter: ['#f6e6d2', '#d9a06a', `<path d="M20 44h80M18 60h84M20 78h80" stroke="#b9764a" stroke-width="6"/><ellipse cx="80" cy="86" rx="9" ry="5" fill="#c0502c"/>`, 42],
    Saturn: ['#f8eed2', '#e8c46a', `<path d="M24 58h72" stroke="#d9a94a" stroke-width="4"/>`, 30, `<ellipse cx="60" cy="66" rx="54" ry="12" fill="none" stroke="#c9a24a" stroke-width="6" transform="rotate(-12 60 66)"/>`],
    Uranus: ['#dcf3f4', '#7fd1d8', `<path d="M60 24v84" stroke="#bfeff2" stroke-width="3" opacity=".7"/>`, 32, `<ellipse cx="60" cy="62" rx="10" ry="50" fill="none" stroke="#a7dfe4" stroke-width="3"/>`],
    Neptune: ['#d6e0fa', '#3a5fd1', `<path d="M28 50q32-8 64 0M30 76q30 6 60 0" stroke="#5f84e8" stroke-width="5" fill="none" stroke-linecap="round"/>`, 34],
    Pluto: ['#f1e6e0', '#d9c2b4', `<path d="M60 86c-10-8-16-12-12-18 3-4 9-2 12 2 3-4 9-6 12-2 4 6-2 10-12 18z" fill="#f4efe6"/>`, 26]
  };
  const FRUIT_BG = { Grapes: '#e8dcf7', Apple: '#fbd9d6', Orange: '#fde3c4', Watermelon: '#d6f0d7', Melon: '#f3ecd2', Pear: '#e5f2cc', Peach: '#fde0d6', Lemon: '#fbf4c4', Kiwi: '#e3eed0', Plum: '#ead8ee', Cherry: '#fbd6dd', Pomelo: '#eef3d2' };
  const leaf = (x, y, r = 0, c = '#5aa155') => `<path d="M${x} ${y}q10-12 22-6q-8 12-22 6z" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`;
  const stem = (x, y, h = 10) => `<path d="M${x} ${y}q2-${h / 2} -1-${h}" stroke="#6b4a2b" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
  const shine = (x, y, rx = 6, ry = 9, r = -30) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".35" transform="rotate(${r} ${x} ${y})"/>`;
  const FRUIT = {
    Grapes: () => stem(60, 40, 12) + leaf(62, 34, -10) + [[60, 48], [46, 50], [74, 50], [38, 64], [53, 64], [67, 64], [82, 64], [46, 78], [60, 78], [74, 78], [53, 92], [67, 92], [60, 104]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="#8a5bc7"/><circle cx="${x - 3}" cy="${y - 3}" r="3" fill="#fff" opacity=".3"/>`).join('') + face(60, 66, { e: 'happy', col: '#2b1a3d' }),
    Apple: () => `<path d="M60 40c-16-10-40-2-40 26 0 26 18 44 30 44 5 0 7-2 10-2s5 2 10 2c12 0 30-18 30-44 0-28-24-36-40-26z" fill="#e2463f"/>` + shine(36, 60) + stem(60, 40, 14) + leaf(62, 32, -15) + face(60, 70, { m: 'open' }),
    Orange: () => `<circle cx="60" cy="68" r="38" fill="#f28b1e"/>` + [...Array(14)].map((_, i) => `<circle cx="${40 + ((i * 37) % 44)}" cy="${42 + ((i * 23) % 50)}" r="1.3" fill="#d46f0c"/>`).join('') + shine(40, 52) + stem(60, 31, 8) + leaf(61, 27, -20) + face(60, 68, { m: 'cat' }),
    Watermelon: () => `<circle cx="60" cy="66" r="40" fill="#3f9a47"/>` + [-28, -14, 0, 14, 28].map(o => `<path d="M${60 + o} 27q${o * .4} 39 0 78" stroke="#2c7334" stroke-width="5" fill="none"/>`).join('') + shine(38, 50) + stem(60, 27, 7) + face(60, 68, { e: 'happy', m: 'tongue', col: '#1d3a20' }),
    Melon: () => `<circle cx="60" cy="67" r="38" fill="#d9c27a"/><g stroke="#b79e55" stroke-width="1.6" opacity=".8">${[...Array(7)].map((_, i) => `<path d="M${30 + i * 10} 34q-10 33 0 66" fill="none"/><path d="M24 ${40 + i * 9}q36 -6 72 0" fill="none"/>`).join('')}</g>` + shine(40, 52) + stem(60, 29, 7) + face(60, 68, { e: 'sleepy' }),
    Pear: () => `<path d="M60 26c-10 0-13 12-13 22 0 8-17 14-17 36 0 18 14 28 30 28s30-10 30-28c0-22-17-28-17-36 0-10-3-22-13-22z" fill="#a9c94a"/>` + shine(44, 80) + stem(60, 27, 10) + leaf(61, 20, -20) + face(60, 78, { m: 'o' }),
    Peach: () => `<path d="M60 34c-22-8-40 8-40 32 0 24 18 42 40 42s40-18 40-42c0-24-18-40-40-32z" fill="#f7a07e"/><path d="M60 36q-10 34 0 70" stroke="#e7816a" stroke-width="3" fill="none"/>` + shine(40, 58) + leaf(62, 32, -25) + leaf(58, 32, -155, '#6fb565') + face(60, 72, { e: 'happy' }),
    Lemon: () => `<path d="M14 66c6-26 26-38 46-38s40 12 46 38c-6 26-26 38-46 38S20 92 14 66z" fill="#f5d33b"/><circle cx="12" cy="66" r="5" fill="#f5d33b"/><circle cx="108" cy="66" r="5" fill="#f5d33b"/>` + shine(40, 52, 6, 10, -60) + leaf(62, 30, -20) + face(60, 66, { e: 'wink', m: 'cat' }),
    Kiwi: () => `<circle cx="60" cy="64" r="40" fill="#8b6a3e"/><circle cx="60" cy="64" r="34" fill="#8fc540"/><circle cx="60" cy="64" r="12" fill="#f2f5d8"/>` + [...Array(16)].map((_, i) => { const a = i / 16 * Math.PI * 2, x = 60 + 20 * Math.cos(a), y = 64 + 20 * Math.sin(a); return `<ellipse cx="${x}" cy="${y}" rx="1.4" ry="2.6" fill="#2b2b1d" transform="rotate(${a * 180 / Math.PI + 90} ${x} ${y})"/>`; }).join('') + face(60, 60, { s: .8 }),
    Plum: () => `<circle cx="60" cy="68" r="36" fill="#7a3f8f"/><path d="M60 34q8 34 0 70" stroke="#5f2f71" stroke-width="3" fill="none"/>` + shine(42, 56) + stem(60, 33, 9) + leaf(61, 26, -20) + face(60, 68, { col: '#fff' }),
    Cherry: () => `<path d="M60 18q-14 20-24 50M60 18q10 24 26 46" stroke="#5f7d36" stroke-width="3.5" fill="none" stroke-linecap="round"/>` + leaf(60, 18, -30) + `<circle cx="84" cy="80" r="20" fill="#c3243a"/>${shine(78, 72, 4, 6)}<circle cx="40" cy="82" r="24" fill="#d72c45"/>` + shine(32, 72, 5, 8) + face(40, 80, { e: 'happy', m: 'open', s: .85 }) + face(84, 78, { s: .6, blush: false }),
    Pomelo: () => `<circle cx="60" cy="66" r="42" fill="#cfe07a"/>` + shine(36, 48, 7, 11) + stem(60, 25, 7) + leaf(61, 20, -15) + leaf(59, 20, -160, '#6fb565') + face(60, 66, { e: 'star', m: 'open' })
  };

  // ---------- who is who ----------
  const P = (bg, o) => ({ bg, kind: 'person', o });
  const A = (bg, o) => ({ bg, kind: 'animal', o });
  const CH = {
    // Powerpuff Girls
    Blossom: P('#fbd6e4', { skin: '#f6d7bf', hair: '#e2582c', hs: 'long', suit: '#f48fb8', e: 'huge', iris: '#e05a9a', m: 'smile', x: ['bow'], bowC: '#d6302c', blush: false }),
    Bubbles: P('#d6ecfb', { skin: '#f6d7bf', hair: '#f5d33b', hs: 'short', hs2: 'pigtails', suit: '#6cb8ec', e: 'huge', iris: '#3a8fd9', m: 'open', blush: false }),
    Buttercup: P('#d8f0d6', { skin: '#f6d7bf', hair: '#1b1b2a', hs: 'side', hs2: 'flip', suit: '#5ec26a', e: 'huge', iris: '#3a9a4a', m: 'smirk', blush: false }),
    // Team 7
    Naruto: P('#fde8c2', { hair: '#f5c32c', hs: 'spiky', suit: '#f28b1e', trim: '#2a3a6a', e: 'happy', m: 'grin', x: ['band', 'whiskers'], band: '#2a3a6a', plate: true }),
    Sasuke: P('#dcdcea', { hair: '#20223a', hs: 'spiky', suit: '#2e3150', e: 'dot', m: 'flat', x: ['band'], band: '#2a3a6a', plate: true, blush: false }),
    Sakura: P('#fbdbe8', { hair: '#f29ac2', hs: 'bob', suit: '#d6302c', e: 'big', iris: '#3f9a52', m: 'smile', x: ['band'], band: '#c0302c', plate: true }),
    // Demon Slayer
    Tanjiro: P('#e0eee4', { hair: '#5a1f1f', hs: 'short', suit: '#2f7a4a', trim: '#20242c', e: 'big', iris: '#a8433a', m: 'smile', x: ['forehead', 'earrings'] }),
    Nezuko: P('#f8dce8', { hair: '#20141c', hs: 'long', suit: '#f29ac2', e: 'big', iris: '#e05a9a', m: 'none', x: ['bamboo', 'hairband'], hb: '#f29ac2' }),
    Zenitsu: P('#fdf0c2', { hair: '#f5c32c', hs: 'bob', suit: '#f2a830', trim: '#fff', e: 'big', iris: '#b5862a', m: 'open', x: [] }),
    Inosuke: P('#e9e2d6', { skin: '#f6d7bf', hair: '#20242c', hs: 'bald', suit: '#3a6fd1', e: 'none', m: 'none', x: ['boar'], blush: false }),
    // Scooby gang
    'Scooby-Doo': A('#f3e2c6', { c: '#b5793a', c2: '#d9a46a', ears: 'floppy', earC: '#8a5a2b', muz: 'long', spots: '#3a2618', collar: '#3a8fd9', tag: '#f2c230', e: 'dot' }),
    Shaggy: P('#e1efcf', { hair: '#8a6a3a', hs: 'side', suit: '#7fae4e', e: 'closed', m: 'grin', x: ['goatee'] }),
    Fred: P('#dce8fa', { hair: '#f5d33b', hs: 'swept', suit: '#fff', trim: '#3a8fd9', e: 'dot', m: 'smile', x: ['ascot'] }),
    Daphne: P('#ece0f6', { hair: '#e2582c', hs: 'long', suit: '#8a5bc7', e: 'big', iris: '#3f9a52', m: 'smile', x: ['hairband'], hb: '#7fd17f' }),
    Velma: P('#fde2c8', { skin: '#f6d7bf', hair: '#8a4a2b', hs: 'bob', suit: '#f28b1e', e: 'dot', m: 'o', x: ['glasses'] }),
    // Sailor Scouts
    'Sailor Moon': P('#fbe9f2', { skin: '#f6d7bf', hair: '#f5d33b', hs: 'bob', hs2: 'buns', suit: '#fff', e: 'big', iris: '#3a8fd9', m: 'smile', x: ['sailor', 'tiara', 'gem'], bowC: '#d6302c', tiaraC: '#e8b33a', gem: '#d6302c', prop: 'wand' }),
    'Sailor Mercury': P('#dcecfb', { skin: '#f6d7bf', hair: '#3a6fd1', hs: 'bob', suit: '#fff', e: 'big', iris: '#3a6fd1', m: 'smile', x: ['sailor', 'tiara', 'gem'], bowC: '#3a8fd9', gem: '#6cc4ec' }),
    'Sailor Mars': P('#fbdcdc', { skin: '#f6d7bf', hair: '#20141c', hs: 'long', suit: '#fff', e: 'big', iris: '#8a3a9a', m: 'smirk', x: ['sailor', 'tiara', 'gem'], bowC: '#c0302c', gem: '#d6302c' }),
    'Sailor Jupiter': P('#dff2dc', { skin: '#f6d7bf', hair: '#7a4a2b', hs: 'short', hs2: 'pony', suit: '#fff', e: 'big', iris: '#3f9a52', m: 'smile', x: ['sailor', 'tiara', 'gem'], bowC: '#e8a8d0', gem: '#4caf50' }),
    'Sailor Venus': P('#fdf0d0', { skin: '#f6d7bf', hair: '#f5c32c', hs: 'long', suit: '#fff', e: 'big', iris: '#3a8fd9', m: 'smile', x: ['sailor', 'tiara', 'bow', 'gem'], bowC: '#d6302c', gem: '#f2902a' }),
    // Hero Squad (our own heroes)
    Bolt: P('#fdf0c2', { hair: '#3a2618', hs: 'short', suit: '#f2b705', mask: '#1f2b52', x: ['mask', 'cape'], cape: '#1f2b52', prop: 'bolt', trim: '#fff', starC: '#fff' }),
    Blaze: P('#fbd3cc', { skin: '#c98b62', hair: '#1b1210', hs: 'spiky', suit: '#e0412f', mask: '#7a1d14', x: ['mask', 'cape'], cape: '#7a1d14', prop: 'flame' }),
    Frost: P('#d7ecfb', { skin: '#f6d7bf', hair: '#e9eef7', hs: 'swept', suit: '#4aa3df', mask: '#2d6fa8', x: ['mask', 'cape'], cape: '#2d6fa8', prop: 'flake' }),
    Shadow: P('#ddd6ee', { skin: '#8d5a3b', hair: '#0f0b16', hs: 'short', suit: '#3b2e63', mask: '#15102a', x: ['mask', 'cape'], cape: '#15102a', prop: 'moon' }),
    Titan: P('#d6eed9', { skin: '#e0a77d', hair: '#6b3b1f', hs: 'short', suit: '#3f9a52', mask: '#1e4d28', x: ['mask', 'cape'], cape: '#1e4d28', prop: 'fist', big: true }),
    Nova: P('#f9d8ec', { hair: '#f0b03c', hs: 'long', suit: '#d6479a', mask: '#5c1544', x: ['mask', 'cape'], cape: '#5c1544', prop: 'star' }),
    // Marvel (hinted)
    'Iron Man': P('#fbd6c9', { suit: '#c8302a', trim: '#e8b33a', skin: '#e8b33a', hs: 'bald', x: ['faceplate'], prop: 'glow' }),
    'Captain America': P('#d6e2f8', { hair: '#e0b04a', hs: 'short', suit: '#2f5fb3', trim: '#d23b3b', mask: '#2f5fb3', x: ['mask'], prop: 'star' }),
    Thor: P('#dde3ee', { hair: '#e9c35b', hs: 'long', suit: '#5b6474', cape: '#c0302c', beard: '#d9a94a', x: ['cape', 'beard'], prop: 'hammer' }),
    Hulk: P('#dcefd2', { skin: '#6dad45', hair: '#1f2a1a', hs: 'short', suit: '#7a4a9e', e: 'angry', m: 'frown', big: true }),
    'Black Widow': P('#f2d5d5', { skin: '#f6d7bf', hair: '#c8402a', hs: 'long', suit: '#22222e', e: 'dot', m: 'smirk' }),
    Hawkeye: P('#e7dcf4', { hair: '#a06a3a', hs: 'short', suit: '#6b4aa6', e: 'dot', m: 'smirk', prop: 'bowarrow' }),
    // DC (hinted)
    Superman: P('#d9e4fb', { hair: '#1b1b2a', hs: 'side', suit: '#2c5fcf', cape: '#d23b3b', x: ['cape', 'curl'] }),
    Batman: P('#d9d9e2', { hair: '#1d1f29', hs: 'bald', suit: '#3b3e4c', cape: '#1d1f29', mask: '#2a2c38', x: ['cape', 'cowl'], m: 'flat' }),
    'Wonder Woman': P('#f8d9d6', { skin: '#d9a27a', hair: '#1b1210', hs: 'long', suit: '#c3303a', trim: '#e8b33a', x: ['tiara'], prop: 'lasso' }),
    'The Flash': P('#fde0cf', { hair: '#d23022', hs: 'bald', suit: '#d23022', trim: '#f2c230', mask: '#d23022', x: ['cowl'], prop: 'bolt' }),
    Aquaman: P('#d3eef0', { skin: '#d9a27a', hair: '#d9a94a', hs: 'long', suit: '#e38a2c', trim: '#3f9a52', beard: '#c99a3e', x: ['beard'], prop: 'trident' }),
    'Green Lantern': P('#d6f0dc', { skin: '#c98b62', hair: '#1b1210', hs: 'short', suit: '#2f9a4a', trim: '#1b1b1b', mask: '#2f9a4a', x: ['mask'], prop: 'ring' }),
    Cyborg: P('#e1e6ec', { skin: '#6b4430', hair: '#1b1210', hs: 'bald', suit: '#8c98a8', trim: '#d23b3b', x: ['half'], e: 'dot' }),
    // Dragon Ball
    Goku: P('#fde3c8', { hair: '#1b1b2a', hs: 'goku', suit: '#f28b1e', trim: '#2a4aa8', e: 'dot', m: 'grin' }),
    Vegeta: P('#dce2f4', { hair: '#1b1b2a', hs: 'flame', suit: '#2a4aa8', trim: '#fff', e: 'angry', m: 'smirk', blush: false }),
    Gohan: P('#e6dcf4', { hair: '#1b1b2a', hs: 'spiky', suit: '#6b4aa6', trim: '#d6302c', e: 'dot', m: 'smile' }),
    Piccolo: P('#dcefd2', { skin: '#7fc45a', hs: 'bald', suit: '#7a4a9e', cape: '#f4f1ea', x: ['cape', 'antenna', 'pointears'], e: 'angry', m: 'flat', blush: false }),
    Krillin: P('#fde8d0', { hs: 'bald', suit: '#f28b1e', trim: '#2a4aa8', x: ['dots'], e: 'dot', m: 'open' }),
    Trunks: P('#ece0f6', { hair: '#b9a3e8', hs: 'bob', suit: '#3a4a8a', e: 'dot', m: 'smile', prop: 'sword' }),
    // One Piece
    Luffy: P('#fde0d0', { hair: '#1b1b2a', hs: 'short', suit: '#d6302c', e: 'happy', m: 'grin', x: ['scar', 'strawhat'] }),
    Zoro: P('#dff0dc', { hair: '#4caf50', hs: 'short', suit: '#f4f1ea', e: 'dot', m: 'flat', x: ['swords', 'haramaki'], blush: false }),
    Nami: P('#fde6cc', { hair: '#f28b1e', hs: 'long', suit: '#3a8fd9', e: 'big', iris: '#8a5a2b', m: 'smile', prop: 'staff' }),
    Usopp: P('#f3e6cc', { skin: '#c98b62', hair: '#1b1210', hs: 'curly', suit: '#c9a36a', e: 'dot', m: 'grin', x: ['longnose', 'band'], band: '#f2c230' }),
    Sanji: P('#fdf0c8', { hair: '#f5d33b', hs: 'side', suit: '#20242c', tieC: '#20242c', e: 'dot', m: 'smirk', x: ['tie', 'eyecover', 'curlbrow'] }),
    Chopper: A('#fbdce6', { c: '#9a6a3a', c2: '#d9b48a', ears: 'antlers', muz: 'none', noseC: '#3a8fd9', e: 'big', hat: `<path d="M38 34c0-16 10-24 22-24s22 8 22 24z" fill="#f29ac2"/><ellipse cx="60" cy="36" rx="28" ry="6" fill="#f29ac2"/><path d="M54 18h12M60 12v12" stroke="#fff" stroke-width="3"/>`, acc: `<ellipse cx="60" cy="72" rx="6" ry="4.5" fill="#3a8fd9"/>` }),
    Robin: P('#e6e0f2', { skin: '#e0b896', hair: '#1b1210', hs: 'long', suit: '#6b4aa6', e: 'dot', m: 'smile' }),
    Franky: P('#dcecfb', { hair: '#3a8fd9', hs: 'pomp', suit: '#f28b1e', e: 'none', m: 'grin', x: ['shades'], big: true }),
    Brook: P('#ece6f2', { skin: '#f4f1ea', hair: '#1b1210', hs: 'afro', suit: '#20242c', x: ['skull', 'tophat'], hat: '#20242c', blush: false }),
    Jinbe: P('#d6e8f6', { skin: '#5d8fc4', hair: '#1b1b2a', hs: 'short', suit: '#f28b1e', e: 'dot', m: 'flat', x: ['tusks', 'fishman'], blush: false }),
    // Ninja Turtles
    Leonardo: A('#d6e6f8', { c: '#6dad45', c2: '#9bcf6e', muz: 'none', bandana: '#3a6fd1', acc: `<path d="M50 78q10 6 20 0" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` }),
    Donatello: A('#e9dcf4', { c: '#6dad45', c2: '#9bcf6e', muz: 'none', bandana: '#8a4ac7', acc: `<path d="M50 78q10 6 20 0" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` }),
    Raphael: A('#f8d6d6', { c: '#6dad45', c2: '#9bcf6e', muz: 'none', bandana: '#d6302c', acc: `<path d="M50 80q10-4 20 0" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` }),
    Michelangelo: A('#fde3c8', { c: '#6dad45', c2: '#9bcf6e', muz: 'none', bandana: '#f28b1e', acc: `<path d="M48 76q12 12 24 0z" fill="#b8433f"/>` }),
    // Paw Patrol (hinted)
    Chase: A('#d8e4f8', { c: '#a8774a', c2: '#e9d3b4', ears: 'pointy', inner: '#e9c39a', muz: 'normal', hat: dogHat('#2f5fb3', '<path d="M58 22h4l2 6h-8z" fill="#f2c230"/>'), collar: '#2f5fb3' }),
    Marshall: A('#fbd9d6', { c: '#f4f1ea', c2: '#fff', ears: 'floppy', earC: '#3a2618', muz: 'normal', spots: '#3a2618', hat: dogHat('#d6302c', '<path d="M60 20l3 6h-6z" fill="#f2c230"/>'), collar: '#d6302c' }),
    Skye: A('#fbdcea', { c: '#d9b48a', c2: '#f4e6d2', ears: 'floppy', earC: '#c09a6e', muz: 'normal', hat: `<path d="M34 40q26-8 52 0v8q-26-8-52 0z" fill="#f29ac2"/><circle cx="46" cy="42" r="6" fill="#bfe6f8" stroke="#f29ac2" stroke-width="2"/><circle cx="74" cy="42" r="6" fill="#bfe6f8" stroke="#f29ac2" stroke-width="2"/>`, collar: '#f29ac2' }),
    Rocky: A('#dff0dc', { c: '#a7aab0', c2: '#e6e8ec', ears: 'pointy', inner: '#d6d9de', muz: 'normal', hat: dogHat('#3f9a52'), collar: '#3f9a52' }),
    Rubble: A('#fdf0c8', { c: '#d9a46a', c2: '#f4e2c6', ears: 'folded', muz: 'normal', rx: 32, hat: dogHat('#f2c230', '<path d="M52 20h16v5H52z" fill="#e0a520"/>'), collar: '#f2c230' }),
    Zuma: A('#fde3c8', { c: '#8a5a2b', c2: '#b98a5a', ears: 'floppy', earC: '#6b4423', muz: 'normal', hat: dogHat('#f28b1e'), collar: '#f28b1e' }),
    // Santa's reindeer (classic poem names)
    Dasher: A('#e4ecf8', { c: '#a8774a', c2: '#e9d3b4', ears: 'antlers', muz: 'normal', acc: `<path d="M36 90q24 10 48 0v8q-24 10-48 0z" fill="#d6302c"/>` }),
    Dancer: A('#fbdce8', { c: '#b88a5a', c2: '#f0dcc0', ears: 'antlers', muz: 'normal', e: 'happy', acc: `<path d="M74 30l10-6v12z M74 30l-10-6v12z" fill="#f29ac2"/>` }),
    Prancer: A('#fdf0c8', { c: '#9a6a3a', c2: '#e2c8a4', ears: 'antlers', muz: 'normal', e: 'wink', acc: `<circle cx="60" cy="94" r="6" fill="#f2c230" stroke="#c9a24a" stroke-width="1.5"/>` }),
    Vixen: A('#ece0f6', { c: '#8a5a3a', c2: '#d9b48a', ears: 'antlers', muz: 'normal', e: 'dot', acc: `<path d="M38 52q6-4 12 0M70 52q6-4 12 0" stroke="${INK}" stroke-width="2" fill="none"/>` }),
    Comet: A('#dce6fa', { c: '#b0855a', c2: '#ecd6b8', ears: 'antlers', muz: 'normal', e: 'star', acc: `<path d="M96 24l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#f2c230"/><path d="M92 30l-14 6M94 34l-12 10" stroke="#f2c230" stroke-width="2" stroke-linecap="round" opacity=".6"/>` }),
    Cupid: A('#fbd6dd', { c: '#c09060', c2: '#f2e0c8', ears: 'antlers', muz: 'normal', e: 'happy', acc: `<path d="M60 102c-6-5-10-8-8-12 2-3 6-2 8 1 2-3 6-4 8-1 2 4-2 7-8 12z" fill="#e2463f"/>` }),
    Donner: A('#dfe6ee', { c: '#7a5232', c2: '#c9a47a', ears: 'antlers', muz: 'normal', e: 'closed', acc: `<path d="M40 94h40v8H40z" fill="#3f9a52"/>` }),
    Blitzen: A('#fdf3c8', { c: '#9a7048', c2: '#e2c49a', ears: 'antlers', muz: 'normal', e: 'dot', acc: `<path d="M64 88l-10 12h7l-4 10 12-14h-7z" fill="#f2c230"/>` }),
    // Zodiac
    Rat: A('#e8e4ee', { c: '#a7a3b4', c2: '#d6d2de', ears: 'round', muz: 'snout', noseC: '#f4a3b0', acc: `<path d="M44 74h-14M44 78l-12 4M76 74h14M76 78l12 4" stroke="#8a8698" stroke-width="1.4"/>` }),
    Ox: A('#efe2cc', { c: '#8a5a3a', c2: '#e9d3b4', ears: 'horns', muz: 'snout', noseC: '#e9c3a8' }),
    Tiger: A('#fde3c8', { c: '#f28b1e', c2: '#fff', ears: 'round', inner: '#fff', stripes: '#3a2618', muz: 'normal', noseC: '#e2667a' }),
    Rabbit: A('#fbe6ee', { c: '#f4f1ea', c2: '#fff', ears: 'long', muz: 'normal', noseC: '#f29ab0', y: 70 }),
    Dragon: A('#dff2dc', { c: '#4caf50', c2: '#f2d048', ears: 'dragon', muz: 'normal', noseC: '#2c7334', e: 'dot' }),
    Snake: A('#e4f2d4', { c: '#7fc45a', c2: '#5a9a3a', shape: 'snake', muz: 'none', e: 'happy' }),
    Horse: A('#f3e4d0', { c: '#b5793a', c2: '#e2c49a', ears: 'mane', maneC: '#5a3a1e', muz: 'long', noseC: '#5a3a1e', rx: 25 }),
    Goat: A('#eef0e6', { c: '#f4f1ea', c2: '#fff', ears: 'goat', muz: 'normal', noseC: '#c9a0a8', goatee: true }),
    Monkey: A('#f3e2cc', { c: '#8a5a2b', c2: '#f0d0aa', ears: 'side', muz: 'normal', e: 'happy' }),
    Rooster: A('#fde6d6', { c: '#f4f1ea', c2: '#fff', comb: true, muz: 'beak', e: 'dot' }),
    Dog: A('#f3e4cc', { c: '#d9a46a', c2: '#f4e2c6', ears: 'floppy', earC: '#a8774a', muz: 'normal', e: 'happy', patch: '#c08a50' }),
    Pig: A('#fbdde3', { c: '#f4b0bc', c2: '#f4b0bc', ears: 'folded', muz: 'snout', noseC: '#ef8a9e' })
  };

  function body(n, theme) {
    if (theme === 'mix' || !theme) theme = (theme === 'mix' ? MIX[n] : (byId.dwarfs.names.includes(n) ? 'dwarfs' : MIX[n]));
    if (!byId[theme] || !byId[theme].names.includes(n)) theme = MIX[n];
    if (theme === 'dwarfs') return null;
    if (theme === 'fruits') return [FRUIT_BG[n], FRUIT[n]()];
    if (theme === 'rainbow') { const c = RAINBOW[n], [e, m] = RBFACE[n]; return [RBBG[n], `<path d="M60 22c24 0 40 18 40 44 0 24-18 40-40 40S20 90 20 66c0-26 16-44 40-44z" fill="${c}"/>${shine(42, 46)}` + face(60, 66, { e, m, col: n === 'Yellow' ? INK : '#fff' })]; }
    if (theme === 'planets') {
      const [bg, c, deco, r, ring] = PLANET[n];
      const front = ring ? `<defs><clipPath id="rf${n}"><rect x="0" y="62" width="120" height="60"/></clipPath></defs><g clip-path="url(#rf${n})">${ring}</g>` : '';
      return [bg, `<defs><clipPath id="pl${n}"><circle cx="60" cy="62" r="${r}"/></clipPath></defs>${ring || ''}<circle cx="60" cy="62" r="${r}" fill="${c}"/><g clip-path="url(#pl${n})">${deco}</g>${shine(60 - r * .45, 62 - r * .4, r * .16, r * .26)}` +
        face(60, 60, { s: Math.max(.6, r / 40), e: n === 'Pluto' ? 'happy' : 'dot', m: n === 'Jupiter' ? 'open' : 'smile' }) + front];
    }
    if (THING[n] && (theme === 'elements' || theme === 'fiveelements' || theme === 'weather' || theme === 'seasons')) { const [bg, b, x, y, f] = THING[n]; return [bg, b + (f.e === 'none' ? mouth(x, y + 9, f.m) : face(x, y, f))]; }
    const c = CH[n]; if (!c) return null;
    return [c.bg, c.kind === 'animal' ? animal(c.o) : person(c.o)];
  }
  function svg(n, size, theme) {
    if (!n) return window.Dwarfs.mystery(size);
    const b = body(n, theme);
    if (!b) return window.Dwarfs.svg(n, size) || window.Dwarfs.mystery(size);
    return wrap(b[0], b[1], n, size);
  }
  // groups that fit this many people (exact size), plus the dwarfs for a small legacy-sized group
  const fits = n => GROUPS.filter(g => g.names.length === n);
  const group = id => byId[id] || null;
  window.Chars = { GROUPS, group, fits, MIX, MAX, svg, mystery: s => window.Dwarfs.mystery(s), INFO: window.Dwarfs.info };
})();
