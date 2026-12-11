// Runs after `cap add android`: app icon, dark splash, and version number.
import { cpSync, readdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
const res = 'android/app/src/main/res';
const BG = '#0E1430';

// launcher icons (made from icons/icon-512.png and icons/icon-maskable-512.png)
cpSync('res', res, { recursive: true });
rmSync(`${res}/drawable-v24/ic_launcher_foreground.xml`, { force: true });
rmSync(`${res}/drawable/ic_launcher_background.xml`, { force: true });
writeFileSync(`${res}/values/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#080B1D</color>\n</resources>\n`);

// splash: night-blue screen with the icon in the middle instead of the Capacitor logo
for (const d of readdirSync(res)) {
  const f = `${res}/${d}/splash.png`;
  if (d.startsWith('drawable') && existsSync(f)) rmSync(f);
}
writeFileSync(`${res}/drawable/splash.xml`, `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item><color android:color="${BG}"/></item>
    <item android:width="160dp" android:height="160dp" android:gravity="center" android:drawable="@mipmap/ic_launcher_round"/>
</layer-list>
`);
const styles = `${res}/values/styles.xml`;
writeFileSync(styles, readFileSync(styles, 'utf8').replace(
  '<item name="android:background">@drawable/splash</item>',
  `<item name="android:background">@drawable/splash</item>
        <item name="windowSplashScreenBackground">${BG}</item>
        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>`));

// version: build number from CI
const n = Number(process.env.GITHUB_RUN_NUMBER || 1);
const gradle = 'android/app/build.gradle';
writeFileSync(gradle, readFileSync(gradle, 'utf8')
  .replace(/versionCode \d+/, `versionCode ${n}`)
  .replace(/versionName "[^"]*"/, `versionName "1.0.${n}"`));
console.log('android customized, version 1.0.' + n);
