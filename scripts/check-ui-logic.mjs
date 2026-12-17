// Kiểm tra nhanh mấy chỗ logic thuần vừa sửa. Chạy: node scripts/check-ui-logic.mjs
import assert from 'node:assert/strict';
const { activePromo, effectiveRewards } = await import('./local-state.mjs');

// Khuyến mãi: hết hạn / tắt phải trả null để popup + nút nổi tự ẩn.
const now = Date.now();
assert.equal(activePromo({ promo: { percent: 20, endsAt: now - 1, startedAt: 1 } }, now), null, 'hết hạn -> null');
assert.equal(activePromo({ promo: { percent: 0, endsAt: now + 3600e3 } }, now), null, 'percent 0 -> null');
assert.equal(activePromo({ promo: null }, now), null, 'không promo -> null');
const p = activePromo({ promo: { percent: 15, endsAt: now + 3600e3, startedAt: 999 } }, now);
assert.equal(p.id, '999', 'id đợt lấy từ startedAt');
assert.equal(p.percent, 15);

// Ping mang giá đã giảm: danh mục server trả về phải có originalCost, và phải quay lại
// giá gốc khi chương trình hết hạn — đây là dữ liệu app dùng để vẽ lại màn Quà.
const cfg = { rewards: [], rate: 1, promotions: [] };
cfg.rewards = [{ id: 'x1', icon: '🎁', name: 'X1', cost: 1000 }, { id: 'x2', icon: '🎁', name: 'X2', cost: 2000 }];
const t0 = Date.now();
cfg.promotions = [{ id: 'p1', percent: 50, startsAt: t0, endsAt: t0 + 60_000, ids: ['x1'], scope: 'pick', createdBy: '', historyAt: 0 }];
const discounted = effectiveRewards(cfg).find((r) => r.id === 'x1');
assert.equal(discounted.cost, 500, 'giá sau khuyến mãi');
assert.equal(discounted.originalCost, 1000, 'originalCost có trong payload để vẽ gạch ngang');
assert.equal(effectiveRewards(cfg).find((r) => r.id === 'x2').originalCost, undefined, 'món ngoài phạm vi không bị gạch');
// Hết hạn -> payload trả giá gốc, không còn originalCost.
cfg.promotions = [{ ...cfg.promotions[0], endsAt: t0 - 1 }];
const restored = effectiveRewards(cfg).find((r) => r.id === 'x1');
assert.equal(restored.cost, 1000, 'hết hạn -> về giá gốc');
assert.equal(restored.originalCost, undefined, 'hết hạn -> không còn gạch ngang');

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

// Chuỗi ngày: chỉ hiện khi lần học cuối là hôm nay/hôm qua; 2 ngày trước = đứt chuỗi.
const { streakForClient, stateForClient, newData, readState, seedUser } = await import('./local-state.mjs');
const iso = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const NOW = new Date('2026-12-04T10:00:00+07:00');
const mk = (lastActiveDay, streak) => ({ lastActiveDay, streak });
assert.equal(streakForClient(mk(iso(NOW), 7), NOW), 7, 'hôm nay -> giữ chuỗi');
assert.equal(streakForClient(mk(iso(new Date(NOW.getTime() - 864e5)), 7), NOW), 7, 'hôm qua -> giữ chuỗi');
assert.equal(streakForClient(mk(iso(new Date(NOW.getTime() - 3 * 864e5)), 96), NOW), 0, '3 ngày trước -> đứt chuỗi');
assert.equal(streakForClient(mk('', 5), NOW), 0, 'chưa học lần nào -> 0');

// Gốc không bị mutate: stateForClient chỉ đổi bản trả về.
const data = newData();
seedUser(data, 'u:streaktest', 2);
data.users['u:streaktest'].lastActiveDay = iso(new Date(Date.now() - 3 * 864e5));
data.users['u:streaktest'].streak = 42;
const original = data.users['u:streaktest'].streak;
const sent = stateForClient(readState(data, 'u:streaktest'), 'u:streaktest');
assert.equal(sent.streak, 0, 'bản gửi client đã zero');
assert.equal(readState(data, 'u:streaktest').streak, original, 'data gốc giữ nguyên');

// Fix không làm tụt cấp: daysFor lấy max nên streak=0 vẫn còn activeDays.
const { daysFor, levelFor } = await import('../js/levels.js');
const fresh = readState(data, 'u:streaktest');
assert.equal(daysFor(fresh.activeDays, 0), daysFor(fresh.activeDays, original), 'cấp không đổi khi streak về 0');
assert.equal(levelFor(fresh.activeDays, 0).lv, levelFor(fresh.activeDays, original).lv);

// Nối từ: từ bị từ chối thì ô nhập phải quay lại (bug thật 2026-12-12: startLoading ẩn
// #v-ask, nhánh lỗi chỉ stopLoading nên ô nhập mất hẳn). Guard: mọi nhánh lỗi trong
// handler gửi từ đều phải đi qua resumeAsk/refresh, và resumeAsk phải mở lại #v-ask.
{
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/word-chain.js', import.meta.url), 'utf8');
  const fn = src.slice(src.indexOf('function resumeAsk'), src.indexOf('function paintPlay'));
  assert.match(fn, /\$\('v-ask'\)\.hidden = false/, 'resumeAsk phải mở lại ô nhập');
  assert.match(fn, /\$\('v-word'\)\.disabled = false/, 'resumeAsk phải bỏ khoá ô nhập');
  assert.match(fn, /\$\('v-word'\)\.focus\(\)/, 'resumeAsk phải focus lại ô nhập');
  const branch = src.slice(src.indexOf("await call('link'"), src.indexOf("$('v-go').onclick = startGame"));
  assert.ok((branch.match(/return resumeAsk\(/g) || []).length >= 2, 'các lỗi từ/lỗi AI đều quay lại ô nhập');
}

console.log('OK — streakForClient, không mutate gốc, cấp không tụt; ô nhập nối từ không biến mất khi từ bị từ chối');

// --- Tab Bài làm: gom "bài làm nhiều lần" theo stepId, bỏ exam và bài chỉ làm 1 lần ---
// Cùng thuật toán với renderLessons() trong admin/admin.js (giữ đồng bộ khi sửa 1 bên).
const repeatRuns = (entries) => {
  const byStep = {};
  for (const e of entries) {
    if (!e || e.mode === 'exam' || !e.stepId) continue;
    const k = `${e.subject}:${e.stepId}`;
    const r = byStep[k] || (byStep[k] = { stepId: e.stepId, subject: e.subject, runs: 0, correct: 0, total: 0 });
    r.runs++; r.correct += e.correct || 0; r.total += e.total || 0;
  }
  return Object.values(byStep).filter((r) => r.runs > 1 && r.total > 0).sort((a, b) => b.runs - a.runs);
};
assert.equal(repeatRuns([
  { mode: 'complete', subject: 'math', stepId: 'm6', correct: 5, total: 5 },
  { mode: 'complete', subject: 'math', stepId: 'm6', correct: 3, total: 5 },
  { mode: 'boss', subject: 'math', stepId: 'm6', correct: 8, total: 8 },
  { mode: 'complete', subject: 'math', stepId: 'm9', correct: 4, total: 4 },
  { mode: 'exam', subject: 'math', stepId: '', correct: 10, total: 10 },
]).length, 1, 'chỉ m6 làm >1 lần; m9 1 lần và exam bị loại');
const rep = repeatRuns([
  { mode: 'complete', subject: 'math', stepId: 'm6', correct: 5, total: 5 },
  { mode: 'complete', subject: 'math', stepId: 'm6', correct: 3, total: 5 },
]);
assert.equal(rep[0].runs, 2, 'đếm 2 lượt');
assert.equal(rep[0].correct, 8, 'cộng đúng');
assert.equal(rep[0].total, 10, 'cộng tổng');
console.log('OK — bài làm nhiều lần: gom theo stepId, bỏ exam/1-lần, cộng đúng/tổng đúng');

// --- Streak: ngày nào được tính là "hoạt động" ---
// Chuỗi NGÀY LỊCH VN có HOẠT ĐỘNG HỌC THẬT. touchDay() là chỗ duy nhất tăng streak.
// Đường gọi touchDay: làm bài body/thử thách/boss (applyAction), claimMission, vùng event,
// 12 đêm, cá, đền, mở bao lì xì Tết. KHÔNG gọi: mở app (visit), nối từ, mini game, đại số —
// các đường này chỉ cộng điểm. Test quét source để thiếu/chèn nhầm chỗ là fail ngay.
{
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../scripts/local-state.mjs', import.meta.url), 'utf8');
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const inTouchDay = src.indexOf('export function touchDay');
  const before = strip(src.slice(0, inTouchDay));
  assert.equal((before.match(/touchDay\(/g) || []).length, 0, 'touchDay là nguồn duy nhất tăng streak');
  assert.match(src, /state\.streak = prev === yesterdayStr\(\) \? num\(state\.streak\) \+ 1 : 1/,
    'streak +1 chỉ khi ngày chốt streak đúng HÔM QUA, ngược lại reset 1 (trong recordValidExam)');
  const sites = (src.match(/touchDay\(state\)/g) || []).length;
  assert.ok(sites >= 6, `touchDay được gọi ở ${sites} đường hoạt động thật (làm bài, mission, event, đêm, cá, đền, lì xì)`);
  // Đường chỉ cộng điểm thì KHÔNG được đụng streak — nối từ/mini game/đại số nằm ở
  // local-server.mjs, nên phải không có touchDay nào trong file đó.
  const srv = strip(readFileSync(new URL('../scripts/local-server.mjs', import.meta.url), 'utf8'));
  assert.equal((srv.match(/touchDay/g) || []).length, 0, 'nối từ / mini game / đại số không tính streak');
}
// Streak giờ tăng ở recordValidExam (đề hợp lệ ≥90% đủ số theo cấp), KHÔNG còn tăng ở touchDay.
{
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../scripts/local-state.mjs', import.meta.url), 'utf8');
  const td = src.slice(src.indexOf('export function touchDay'), src.indexOf('function streakAlive'));
  assert.ok(!/state\.streak\s*[+]?=/.test(td.replace(/state\.streakReq/g, '')), 'touchDay không tự tăng streak');
  assert.match(td, /streakReq = streakRequirement\(/, 'touchDay chụp mức streak cần cho ngày mới');
  const rv = src.slice(src.indexOf('export function recordValidExam'), src.indexOf('export function streakInfoForClient'));
  assert.match(rv, /state\.streakValid >= req/, 'chốt streak khi đủ số đề hợp lệ theo cấp');
  assert.match(rv, /state\.streakAwardedDay !== d/, 'mỗi ngày chỉ chốt streak 1 lần');
}
console.log('OK — streak chỉ tăng ở touchDay/recordValidExam đúng luật: đủ đề hợp lệ ≥90% theo cấp mới +1, hôm qua nối tiếp, nghỉ reset 1');
