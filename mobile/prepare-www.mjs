// Copies the website files into mobile/www for the Android build.
// sw.js is left out: the app ships its files, so it needs no offline cache.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
const files = ['index.html', 'app.css', 'app.js', 'config.js', 'dwarfs.js', 'manifest.webmanifest', 'icons', 'vendor'];
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of files) cpSync(`../${f}`, `www/${f}`, { recursive: true });
console.log('www ready:', files.join(', '));
