// Офлайн-кеш. Після будь-якої зміни файлів гри збільште V, інакше встановлена гра лишиться на старій версії.
const V = 'olymp-4';
const FILES = ['./', 'manifest.webmanifest', 'css/style.css', 'lib/three.min.js',
  ...['core', 'pwa', 'audio', 'nav', 'world', 'models', 'people', 'surface', 'stages', 'cataclysm', 'finale', 'main'].map(n => `js/${n}.js`),
  ...['exo2-cyr', 'exo2-lat', 'golos-cyr', 'golos-lat'].map(n => `fonts/${n}.woff2`), 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('olymp-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(q.mode === 'navigate' ? './' : q, { ignoreSearch: true })).then(r => r || fetch(q)));
});
