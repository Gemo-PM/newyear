// Copies the website files into mobile/www for the Android build.
// sw.js is left out: the app ships its files, so it needs no offline cache.
import { cpSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
const files = ['index.html', 'app.css', 'app.js', 'config.js', 'version.js', 'dwarfs.js', 'manifest.webmanifest', 'icons', 'vendor'];
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of files) cpSync(`../${f}`, `www/${f}`, { recursive: true });
// the app compares this with the latest GitHub release to offer updates
const v = '1.0.' + Number(process.env.GITHUB_RUN_NUMBER || 0);
writeFileSync('www/version.js', `window.NY_VERSION = '${v}';\n`);
console.log('www ready:', files.join(', '), 'version', v);
