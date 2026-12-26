const APP_VERSION = '20261226d';
const CACHE_NAME = 'hosela-hub-' + APP_VERSION;
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/dashboard-reports.js',
  './js/mock-backend.js',
  './js/payroll.js',
  './js/late-leave.js',
  './js/kontrak.js',
  './js/teguran.js',
  './js/push.js',
  './js/absensi-saya.js',
  './js/persetujuan-absensi.js',
  './js/photo-storage.js',
  './js/preview.js',
  './js/real-backend.js',
  './js/work-checklist.js',
  './js/supabase-client.js',
  './assets/logo.png',
  './assets/logo-icon.svg',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png',
  './manifest.webmanifest'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// ---------------------------------------------------------------------------
// Notifikasi HP (web push, 26 Des 2026). Isi pesan dari Edge Function kirim-push:
// { id, judul, isi, url, tag, tahan, aksi: [{ id, judul, url }] }
// Tombol aksi hanya tampil di Android/PC; iPhone membuka `url` saat ditekan.
// ---------------------------------------------------------------------------
function isiPushDariEvent(event) {
  if (!event || !event.data) return {};
  try { return event.data.json() || {}; } catch (e) {
    try { return { isi: event.data.text() }; } catch (e2) { return {}; }
  }
}

function urlAmanSamaAsal(url) {
  try {
    const u = new URL(url || '/', self.location.origin);
    return u.origin === self.location.origin ? u.href : self.location.origin + '/';
  } catch (e) {
    return self.location.origin + '/';
  }
}

self.addEventListener('push', event => {
  const d = isiPushDariEvent(event);
  const aksi = Array.isArray(d.aksi) ? d.aksi.slice(0, 2) : [];
  const aksiUrl = {};
  aksi.forEach(a => { if (a && a.id) aksiUrl[a.id] = a.url || d.url || '/'; });
  const opsi = {
    body: String(d.isi || ''),
    icon: '/assets/logo.png',
    badge: '/assets/logo.png',
    data: { url: d.url || '/', aksiUrl, id: d.id || null },
    actions: aksi.filter(a => a && a.id && a.judul).map(a => ({ action: String(a.id), title: String(a.judul) })),
    requireInteraction: !!d.tahan,
    vibrate: [200, 100, 200],
    timestamp: Date.now()
  };
  if (d.tag) { opsi.tag = String(d.tag); opsi.renotify = true; }
  event.waitUntil(self.registration.showNotification(String(d.judul || 'Hosela Hub'), opsi));
});

self.addEventListener('notificationclick', event => {
  const n = event.notification;
  const data = (n && n.data) || {};
  if (n) n.close();
  const tujuan = urlAmanSamaAsal((event.action && data.aksiUrl && data.aksiUrl[event.action]) || data.url || '/');
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if (c.url && c.url.indexOf(self.location.origin) === 0 && 'focus' in c) {
          c.postMessage({ type: 'hh-buka', url: tujuan });
          return c.focus();
        }
      }
      return self.clients.openWindow ? self.clients.openWindow(tujuan) : null;
    })
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
