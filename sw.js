// Offline-first app shell. Asset tĩnh (css/js/icon) vẫn cache-first để mở app nhanh và
// chạy được offline; chỉ HTML thì network-first để bản deploy mới lên là thấy ngay.
//
// Lý do: trước đây cache key là chuỗi viết tay, đổi CSS xong quên bump thì máy đã cài app
// giữ bản cũ vĩnh viễn. Giờ CACHE do scripts/stamp-sw.mjs sinh từ hash nội dung các file
// shell, chạy trong .github/workflows/deploy.yml trước khi upload Pages. Giữ "dev" ở repo;
// bản deploy luôn có hash. Đổi asset = đổi cache key = SW mới cài, cache cũ bị xoá.
const CACHE = 'len10-quest-37ae6b960d';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/style.css', './css/gap-fallback.css', './css/legacy-fixes.css', './css/vung1.css', './css/xmas.css', './css/newyear.css', './css/tet.css', './css/birthday.css', './css/ultra.css', './css/event-page.css', './css/no-copy.css',
  './js/app.js', './js/app.legacy.js', './js/event-countdown.js', './js/quota.js', './js/xmas.js', './js/seasons.js', './js/winter-nights.js', './js/openworld.js', './js/openworld-terrain.js', './js/event-pools.js', './js/fish-data.js', './js/fish-game.js', './js/fish-engine.js', './js/event-ui.js', './js/stage-game.js', './js/den-hung-data.js', './js/den-hung-stages.js', './js/den-hung-engine.js', './js/den-hung-game.js', './js/chua-huong-data.js', './js/chua-huong-stages.js', './js/chua-huong-engine.js', './js/chua-huong-game.js', './js/event-api.js', './js/word-chain.js', './js/mini-play.js', './js/math-algebra.js', './js/event-fx.js', './js/tet-data.js', './js/tet-market.js', './js/tet-npc-models.js', './js/tet-trays.js', './js/tet-audio.js', './js/tet-lixi.js', './js/content-winter.js', './js/winter-journey.js', './js/winter-scene.js', './js/winter-earth-zoom.js', './js/vung1.js', './js/vung1-boot.js', './js/vung-data.js', './js/vung1-lite.js', './js/vung1-pool.js', './js/tour.js', './js/exam.js', './js/content.js', './js/rewards.js', './js/ultra.js', './js/answer-trace.js', './js/copy-guard.js', './js/mystery-box.js', './js/levels.js', './js/progress.js', './js/vendor/canvas-confetti.js', './js/content-math.js', './js/content-physics.js', './js/content-english.js',
  './js/content-biology.js', './js/content-math-extra.js', './js/content-physics-extra.js', './js/content-english-extra.js', './js/content-extra.js', './js/content-expansion.js', './js/content-source.js', './js/db.js', './js/store.js', './version.json',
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
// Tập đường dẫn ĐÃ normalise của SHELL + STATIC: chọn cache-first hay network-first.
// './js/app.js' -> '/js/app.js'. So khớp tuyệt đối (không "chứa") để không nhận nhầm.
const SHELL_PATHS = new Set([...SHELL, ...STATIC].map((p) => new URL(p, self.location).pathname));
const shellMatch = (pathname) => SHELL_PATHS.has(pathname);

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

  // Asset trong SHELL/STATIC: cache-first (offline-first cho app shell).
  // Asset KHÁC: network-first rồi cache. Trước đây cache-first cho MỌI asset same-origin
  // ⇒ file mới không khai SHELL bị cache vĩnh viễn ở lần tải đầu và hash không đổi nên
  // không bao giờ cập nhật (sếp bắt 2026-12-11: push event mà máy đã cài không thấy).
  if (shellMatch(url.pathname)) {
    event.respondWith(caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone()));
      return res;
    }).catch(() => Response.error())));
    return;
  }

  event.respondWith(fetch(req).then((res) => {
    if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone()));
    return res;
  }).catch(() => caches.match(req).then((cached) => cached || Response.error())));
});
