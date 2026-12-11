// Filled in with the Supabase project's URL and publishable (public) key.
// The publishable key is safe to ship: all data access goes through the database functions.
window.NY_CONFIG = {
  url: 'https://dvzmbmhtrncoccnhkhzp.supabase.co',
  key: 'sb_publishable_HBOpN4n3DhNTK8TJ0PL9Yg_hRuF_EFI',
  // Public website. The Android app uses it for invite links and email links.
  site: 'https://newyear-draw.jmsmemoracion.workers.dev/',
  // GitHub repo that publishes the Android builds (used by Check for updates).
  repo: 'Gemo-PM/newyear',
  // Android app download, shown to visitors on Android phones.
  apk: 'https://github.com/Gemo-PM/newyear/releases/latest/download/new-year-draw.apk',
  fcm: true   // Android app push (mobile/google-services.json)
};
