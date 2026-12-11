/* Original dwarf avatars, one per alias. Plain SVG strings, no external art. */
(function () {
  const D = {
    Doc:     { hat: '#e07a3f', bg: '#fbe3d2', beard: '#f4f1ea', tag: 'Wise and in charge' },
    Grumpy:  { hat: '#b8433f', bg: '#f6d9d6', beard: '#ece6dc', tag: 'Grumbles, secretly sweet' },
    Happy:   { hat: '#e3b23c', bg: '#fbefc9', beard: '#f7f3ea', tag: 'Always smiling' },
    Sleepy:  { hat: '#5b7bd5', bg: '#dbe3fa', beard: '#efece6', tag: 'Five more minutes' },
    Bashful: { hat: '#d46a9f', bg: '#f8dcea', beard: '#f3efe8', tag: 'Shy but kind' },
    Sneezy:  { hat: '#3fa58a', bg: '#d4efe6', beard: '#efebe3', tag: 'Bless you!' },
    Dopey:   { hat: '#8a63d2', bg: '#e6dcf8', beard: null,      tag: 'Goofy and lovable' }
  };
  const NAMES = Object.keys(D);
  const ink = '#3a2618', skin = '#f2c6a0', nose = '#e7a07e';

  function eyes(a) {
    switch (a) {
      case 'Doc': return `<circle cx="49" cy="70" r="2.6" fill="${ink}"/><circle cx="71" cy="70" r="2.6" fill="${ink}"/>
        <g fill="none" stroke="${ink}" stroke-width="2"><circle cx="49" cy="70" r="7"/><circle cx="71" cy="70" r="7"/><path d="M56 70h8M42 69l-8-3M78 69l8-3"/></g>`;
      case 'Grumpy': return `<circle cx="49" cy="71" r="2.6" fill="${ink}"/><circle cx="71" cy="71" r="2.6" fill="${ink}"/>
        <path d="M41 62l14 5M79 62l-14 5" stroke="${ink}" stroke-width="3.4" stroke-linecap="round"/>`;
      case 'Happy': return `<path d="M43 71q6-7 12 0M65 71q6-7 12 0" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`;
      case 'Sleepy': return `<path d="M43 70q6 4 12 0M65 70q6 4 12 0" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M43 67h12M65 67h12" stroke="${ink}" stroke-width="1.6" opacity=".5"/>`;
      case 'Bashful': return `<circle cx="49" cy="73" r="2.3" fill="${ink}"/><circle cx="71" cy="73" r="2.3" fill="${ink}"/>
        <path d="M44 65q5-2 10 0M66 65q5-2 10 0" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`;
      case 'Sneezy': return `<path d="M44 66l9 4-9 4M76 66l-9 4 9 4" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'Dopey': return `<circle cx="48" cy="69" r="7" fill="#fff" stroke="${ink}" stroke-width="1.4"/><circle cx="72" cy="69" r="7" fill="#fff" stroke="${ink}" stroke-width="1.4"/>
        <circle cx="50" cy="70" r="3" fill="${ink}"/><circle cx="70" cy="68" r="3" fill="${ink}"/>`;
    }
  }
  function mouth(a) {
    switch (a) {
      case 'Grumpy': return `<path d="M52 99q8-6 16 0" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`;
      case 'Happy': return `<path d="M50 94q10 12 20 0z" fill="#b8433f" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`;
      case 'Sleepy': return `<ellipse cx="60" cy="97" rx="3.5" ry="4.5" fill="#7a3b2e"/>`;
      case 'Bashful': return `<path d="M55 96q5 3 10 0" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>`;
      case 'Sneezy': return `<ellipse cx="60" cy="97" rx="5" ry="4" fill="#7a3b2e"/>`;
      case 'Dopey': return `<path d="M46 90q14 14 28 0" fill="#b8433f" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/><rect x="57" y="90.5" width="6" height="5" rx="1" fill="#fff"/>`;
      default: return `<path d="M52 95q8 6 16 0" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`;
    }
  }
  function extras(a) {
    if (a === 'Sleepy') return `<g fill="#fff" font-family="Unbounded,sans-serif" font-weight="800"><text x="92" y="44" font-size="13">z</text><text x="102" y="32" font-size="9">z</text></g>`;
    if (a === 'Sneezy') return `<path d="M76 84l8 2M75 90l8 4M45 84l-8 2M45 90l-8 4" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>`;
    return '';
  }

  function svg(alias, size) {
    const c = D[alias]; if (!c) return '';
    const big = alias === 'Dopey';
    const blush = (alias === 'Happy' || alias === 'Bashful' || alias === 'Dopey')
      ? `<ellipse cx="41" cy="81" rx="5.5" ry="3.5" fill="#ef8a8a" opacity="${alias === 'Bashful' ? .85 : .5}"/><ellipse cx="79" cy="81" rx="5.5" ry="3.5" fill="#ef8a8a" opacity="${alias === 'Bashful' ? .85 : .5}"/>` : '';
    const beard = c.beard
      ? `<path d="M33 79q1 34 27 37 26-3 27-37-9 13-27 13T33 79z" fill="${c.beard}"/><path d="M46 89q7-7 14-3 7-4 14 3-7 5-14 2-7 3-14-2z" fill="#ddd6c8"/>`
      : '';
    return `<svg class="dw" viewBox="0 0 120 120" width="${size || 64}" height="${size || 64}" role="img" aria-label="${alias}">
      <circle cx="60" cy="60" r="60" fill="${c.bg}"/>
      <ellipse cx="${big ? 29 : 32}" cy="74" rx="${big ? 11 : 7}" ry="${big ? 13 : 8}" fill="${skin}"/><ellipse cx="${big ? 91 : 88}" cy="74" rx="${big ? 11 : 7}" ry="${big ? 13 : 8}" fill="${skin}"/>
      <ellipse cx="60" cy="76" rx="28" ry="27" fill="${skin}"/>
      ${beard}
      ${blush}
      ${eyes(alias)}
      <ellipse cx="60" cy="81" rx="7" ry="6" fill="${alias === 'Sneezy' ? '#e35d5d' : nose}"/>
      ${mouth(alias)}
      <path d="M27 58Q50-6 98 26q-14 3-8 32z" fill="${c.hat}"/>
      <rect x="24" y="52" width="72" height="11" rx="5.5" fill="${c.hat}"/><rect x="24" y="52" width="72" height="11" rx="5.5" fill="#fff" opacity=".18"/>
      <circle cx="98" cy="26" r="6" fill="#f2d48a" stroke="#c9a24a" stroke-width="1.2"/>
      ${extras(alias)}
    </svg>`;
  }
  function mystery(size) {
    return `<svg class="dw" viewBox="0 0 120 120" width="${size || 64}" height="${size || 64}" role="img" aria-label="Unknown dwarf">
      <circle cx="60" cy="60" r="60" fill="#1b2558"/>
      <ellipse cx="60" cy="78" rx="28" ry="27" fill="#2c3a7a"/>
      <path d="M27 58Q50-6 98 26q-14 3-8 32z" fill="#3a4a92"/><rect x="24" y="52" width="72" height="11" rx="5.5" fill="#3a4a92"/>
      <circle cx="98" cy="26" r="6" fill="#f2d48a"/>
      <text x="60" y="94" text-anchor="middle" font-family="Unbounded,sans-serif" font-weight="800" font-size="30" fill="#f2d48a">?</text>
    </svg>`;
  }
  window.Dwarfs = { NAMES, info: D, svg, mystery };
})();
