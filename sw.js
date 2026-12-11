// Offline-first app shell. Asset tĩnh (css/js/icon) vẫn cache-first để mở app nhanh và
// chạy được offline; chỉ HTML thì network-first để bản deploy mới lên là thấy ngay.
//
// Lý do: trước đây cache key là chuỗi viết tay, đổi CSS xong quên bump thì máy đã cài app
// giữ bản cũ vĩnh viễn. Giờ CACHE do scripts/stamp-sw.mjs sinh từ hash nội dung các file
// shell, chạy trong .github/workflows/deploy.yml trước khi upload Pages. Giữ "dev" ở repo;
// bản deploy luôn có hash. Đổi asset = đổi cache key = SW mới cài, cache cũ bị xoá.
const CACHE = 'len10-quest-9be6e06e6b';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/style.css', './css/gap-fallback.css', './css/legacy-fixes.css', './css/vung1.css',
  './js/app.js', './js/app.legacy.js', './js/event-countdown.js', './js/quota.js', './js/winter-nights.js', './js/event-pools.js', './js/event-api.js', './js/event-fx.js', './js/winter-journey.js', './js/winter-scene.js', './js/winter-earth-zoom.js', './js/vung1.js', './js/vung1-boot.js', './js/vung-data.js', './js/vung1-lite.js', './js/vung1-pool.js', './js/tour.js', './js/exam.js', './js/content.js', './js/rewards.js', './js/mystery-box.js', './js/levels.js', './js/progress.js', './js/vendor/canvas-confetti.js', './js/content-math.js', './js/content-physics.js', './js/content-english.js', './js/content-math-extra.js', './js/content-physics-extra.js', './js/content-english-extra.js', './js/content-extra.js', './js/content-expansion.js', './js/content-source.js', './js/db.js', './js/store.js', './version.json',
];
const STATIC = ['./icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([...SHELL, ...STATIC])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// HTML: network-first (nhỏ, cần bản mới ngay). Mất mạng -> cache -> cuối cùng là index.html.
const isDoc = (req, url) => req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const url = new URL(req.url);

  if (isDoc(req, url)) {
    event.respondWith(fetch(req).then((res) => {
      if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone()));
      return res;
    }).catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html'))));
    return;
  }

  // Asset: cache-first. Cache key đổi khi asset đổi nên đây không phải chỗ kẹt bản cũ.
  // Riêng version.json: network-first, PHẢI thấy bản mới ngay — đây là tín hiệu duy nhất
  // để app biết đã có bản deploy mới. Cache nó rồi thì app kẹt bản cũ mãi.
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(req).then((res) => {
      if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone()));
      return res;
    }).catch(() => caches.match(req).then((cached) => cached || Response.error())));
    return;
  }

  // Ảnh địa danh: network-first rồi cache. Không pre-cache (5MB); thay ảnh cùng đường dẫn
  // thì máy đã cài vẫn thấy bản mới thay vì kẹt cache-first vĩnh viễn.
  if (url.pathname.includes('/img/landmarks/')) {
    event.respondWith(fetch(req).then((res) => {
      if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone()));
      return res;
    }).catch(() => caches.match(req).then((cached) => cached || Response.error())));
    return;
  }

  event.respondWith(caches.match(req).then((cached) => cached || fetch(req).then((res) => {
    if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone()));
    return res;
  }).catch(() => Response.error())));
});
