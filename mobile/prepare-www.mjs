// Copies the website files into mobile/www for the Android build.
// sw.js is left out: the app ships its files, so it needs no offline cache.
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
const files = ['index.html', 'app.css', 'app.js', 'config.js', 'version.js', 'dwarfs.js', 'chars.js', 'manifest.webmanifest', 'icons', 'vendor'];
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of files) cpSync(`../${f}`, `www/${f}`, { recursive: true });
// the app compares this with the latest GitHub release to offer updates
const v = process.env.APP_VERSION || '0.0.0'; // set by android.yml (next-version.mjs)
writeFileSync('www/version.js', `window.NY_VERSION = '${v}';\n`);
// app only: Capacitor runtime + push plugin, loaded before app.js
cpSync('node_modules/@capacitor/core/dist/capacitor.js', 'www/vendor/capacitor.js');
cpSync('node_modules/@capacitor/push-notifications/dist/plugin.js', 'www/vendor/cap-push.js');
const html = readFileSync('www/index.html', 'utf8');
if (!html.includes('<script src="app.js"></script>')) throw new Error('index.html: app.js script tag not found');
writeFileSync('www/index.html', html.replace('<script src="app.js"></script>',
  '<script src="vendor/capacitor.js"></script>\n<script src="vendor/cap-push.js"></script>\n<script src="app.js"></script>'));
console.log('www ready:', files.join(', '), 'version', v);
