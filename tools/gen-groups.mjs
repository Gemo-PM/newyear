// Writes supabase/functions/start-draw/groups.js from the group lists in chars.js (run after changing chars.js).
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const root = new URL('..', import.meta.url).pathname;
const ctx = { window: { Dwarfs: { info: {}, svg: () => '', mystery: () => '' } } };
vm.runInNewContext(readFileSync(root + 'chars.js', 'utf8'), ctx);
const groups = ctx.window.Chars.GROUPS.map(g => ({ id: g.id, name: g.name, names: g.names }));
const out = '// Generated from chars.js by tools/gen-groups.mjs: do not edit by hand.\nexport const MAX = ' + ctx.window.Chars.MAX +
  ';\nexport const GROUPS = ' + JSON.stringify(groups, null, 0).replace(/\},\{/g, '},\n  {') + ';\n';
const path = root + 'supabase/functions/start-draw/groups.js';
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8') !== out) { console.error('groups.js is out of date: run node tools/gen-groups.mjs'); process.exit(1); }
  console.log('groups.js matches chars.js');
} else { writeFileSync(path, out); console.log('wrote', path, groups.length, 'groups'); }
