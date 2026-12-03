// Offline-first app shell. Content lives in JS modules cached with the shell.
const CACHE = 'len10-quest-v104';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/app.js', './js/exam.js', './js/content.js', './js/rewards.js', './js/mystery-box.js', './js/levels.js', './js/progress.js', './js/vendor/canvas-confetti.js', './js/content-math.js', './js/content-physics.js', './js/content-english.js', './js/content-math-extra.js', './js/content-physics-extra.js', './js/content-english-extra.js', './js/content-extra.js', './js/content-expansion.js', './js/content-source.js', './js/db.js', './js/store.js',
  './icon-192.png', './icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone()));
      return res;
    }).catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
  );
});
