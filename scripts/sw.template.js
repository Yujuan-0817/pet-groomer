// Built by scripts/build.mjs: VERSION and FILES are filled in from the contents of the site,
// so any change to any file makes a new version that replaces the old cache in one go.
const VERSION = '__VERSION__', FILES = __FILES__, CACHE = 'janes-playground-' + VERSION;

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('janes-playground-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' && (u.pathname === '/' || u.pathname === '/index.html') ? '/' : u.pathname;
  if (FILES.includes(key)) e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(r => r || fetch(e.request)));
});
