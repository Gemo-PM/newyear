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

// push notifications: Firebase config, a small white status-bar icon, and the Android 13+ permission
if (existsSync('google-services.json')) cpSync('google-services.json', 'android/app/google-services.json');
else console.warn('google-services.json missing: push notifications are off in this build');
writeFileSync(`${res}/drawable/ic_stat_ny.xml`, `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:pathData="M12,2.5l2.5,6.1 6.6,0.5 -5,4.3 1.6,6.4L12,16.3 6.3,19.8 7.9,13.4 2.9,9.1l6.6,-0.5z"/>
</vector>
`);
writeFileSync(`${res}/values/ny_colors.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ny_gold">#F2D48A</color>\n</resources>\n`);
const man = 'android/app/src/main/AndroidManifest.xml';
let m = readFileSync(man, 'utf8');
if (!m.includes('POST_NOTIFICATIONS')) m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n</manifest>');
// camera for the reveal-show photo (the page asks through getUserMedia; Capacitor turns that into the Android prompt)
if (!m.includes('android.permission.CAMERA')) m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>');
m = m.replace(/(<application[^>]*>)/, `$1
        <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_ny" />
        <meta-data android:name="com.google.firebase.messaging.default_notification_color" android:resource="@color/ny_gold" />`);
writeFileSync(man, m);

// version: build number from CI
const n = Number(process.env.GITHUB_RUN_NUMBER || 1);
const gradle = 'android/app/build.gradle';
writeFileSync(gradle, readFileSync(gradle, 'utf8')
  .replace(/versionCode \d+/, `versionCode ${n}`)
  .replace(/versionName "[^"]*"/, `versionName "${process.env.APP_VERSION || '0.0.0'}"`)
  // sign every build with mobile/debug.keystore, so a new version installs over the old one
  .replace(/^android \{/m, `android {
    signingConfigs {
        debug {
            storeFile file('../../debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }`));
console.log('android customized, version 2.0.' + n);

// MainActivity: if Android kills the WebView's renderer in the background, start the screen again instead of
// leaving it blank, and make the WebView repaint when the app comes back to the front
const act = 'android/app/src/main/java/io/github/gemopm/newyeardraw/MainActivity.java';
if (!existsSync(act)) throw new Error('MainActivity.java not found at ' + act);
writeFileSync(act, `package io.github.gemopm.newyeardraw;

import android.os.Bundle;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (bridge == null) return;
        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                recreate();
                return true;
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        if (bridge == null) return;
        WebView w = bridge.getWebView();
        if (w == null) return;
        w.onResume();
        w.resumeTimers();
        w.invalidate();
        w.requestLayout();
    }
}
`);
