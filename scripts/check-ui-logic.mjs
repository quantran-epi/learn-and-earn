// Kiểm tra nhanh mấy chỗ logic thuần vừa sửa. Chạy: node scripts/check-ui-logic.mjs
import assert from 'node:assert/strict';
const { activePromo } = await import('./local-state.mjs');

// Khuyến mãi: hết hạn / tắt phải trả null để popup + nút nổi tự ẩn.
const now = Date.now();
assert.equal(activePromo({ promo: { percent: 20, endsAt: now - 1, startedAt: 1 } }, now), null, 'hết hạn -> null');
assert.equal(activePromo({ promo: { percent: 0, endsAt: now + 3600e3 } }, now), null, 'percent 0 -> null');
assert.equal(activePromo({ promo: null }, now), null, 'không promo -> null');
const p = activePromo({ promo: { percent: 15, endsAt: now + 3600e3, startedAt: 999 } }, now);
assert.equal(p.id, '999', 'id đợt lấy từ startedAt');
assert.equal(p.percent, 15);

// Đếm ngược: copy từ JS chạy trong app (giữ cùng công thức).
const promoCountdown = (endsAt, at = Date.now()) => {
  const s = Math.floor(Math.max(0, endsAt - at) / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p2 = (n) => String(n).padStart(2, '0');
  if (d > 0) return `${d}d ${p2(h)}:${p2(m)}`;
  if (h > 0) return `${h}:${p2(m)}:${p2(sec)}`;
  return `${p2(m)}:${p2(sec)}`;
};
assert.equal(promoCountdown(now + (2 * 86400 + 5 * 3600 + 30 * 60) * 1000, now), '2d 05:30');
assert.equal(promoCountdown(now + (4 * 3600 + 25 * 60 + 10) * 1000, now), '4:25:10');
assert.equal(promoCountdown(now + (25 * 60 + 10) * 1000, now), '25:10');
assert.equal(promoCountdown(now - 5000, now), '00:00', 'hết hạn -> 00:00');

// Rotator: đi hết cả bộ rồi mới lặp, không lặp liền nhau.
function makeRotator(lines) {
  let bag = []; let last = '';
  return () => {
    if (!bag.length) {
      bag = [...lines];
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[0] === last && bag.length > 1) [bag[0], bag[1]] = [bag[1], bag[0]];
    }
    last = bag.shift(); return last;
  };
}
const rot = makeRotator(['a', 'b', 'c', 'd']);
let prev = '', repeats = 0;
const seen = new Set();
for (let i = 0; i < 400; i++) {
  const v = rot();
  if (v === prev) repeats++;
  prev = v; seen.add(v);
}
assert.equal(repeats, 0, 'không lặp câu liền nhau');
assert.equal(seen.size, 4, 'dùng hết cả bộ');

console.log('OK — activePromo, countdown, rotator');
