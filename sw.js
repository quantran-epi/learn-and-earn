// Offline-first app shell cho nội dung bài học; CSS/JS thì network-first để bản deploy
// mới lên là thấy ngay.
//
// Lý do: trước đây mọi thứ đều cache-first và CACHE chỉ đổi khi có người nhớ bump tay.
// Quên bump = máy đã cài app chạy CSS cũ vĩnh viễn, sửa giao diện xong sếp vẫn thấy bản
// cũ. Giờ:
//   - HTML/JS/CSS: network-first, mạng hỏng mới rơi về cache (app vẫn mở offline được).
//   - Ảnh + manifest: cache-first (đổi rất ít, tải nhanh).
// CACHE vẫn tăng khi đổi danh sách tài sản, nhưng không còn là điều kiện để thấy bản mới.
const CACHE = 'len10-quest-f6631b5701';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/app.js', './js/exam.js', './js/content.js', './js/rewards.js', './js/mystery-box.js', './js/levels.js', './js/progress.js', './js/vendor/canvas-confetti.js', './js/content-math.js', './js/content-physics.js', './js/content-english.js', './js/content-math-extra.js', './js/content-physics-extra.js', './js/content-english-extra.js', './js/content-extra.js', './js/content-expansion.js', './js/content-source.js', './js/db.js', './js/store.js',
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

const isStatic = (url) => /\.(png|jpe?g|webp|svg|ico|woff2?|webmanifest)$/i.test(url.pathname);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const url = new URL(req.url);

  if (isStatic(url)) {
    event.respondWith(caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone()));
      return res;
    })));
    return;
  }

  // Network-first: bản mới thắng; mất mạng thì dùng cache, cuối cùng mới tới index.html.
  event.respondWith(fetch(req).then((res) => {
    if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone()));
    return res;
  }).catch(() => caches.match(req).then((cached) => cached || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
