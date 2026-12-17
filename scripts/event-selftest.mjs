// Kiểm guard server 2 event mới (12 Đêm, Ngôi Đền Không Tên) + chấm điểm không tin client.
// Chạy: node scripts/event-selftest.mjs
import assert from 'node:assert/strict';
import { newData, applyAction, readState, EVENT_TYPES, isEventType } from './local-state.mjs';
import { winterNight, WINTER12_NIGHTS, sponzaSet, SPONZA_ITEMS, SPONZA_PASS, SPONZA_PIECE, SPONZA_FINAL } from '../js/event-pools.js';

// 0) Khai báo loại event.
assert.ok(isEventType('winter12') && isEventType('sponza'), 'phải có 2 loại event mới');
assert.ok(EVENT_TYPES.every((t) => isEventType(t.id)));

// Thiết kế 12 đêm: 100 câu, 750 điểm, 4 đêm địa danh.
assert.equal(WINTER12_NIGHTS.length, 12);
assert.equal(WINTER12_NIGHTS.reduce((s, n) => s + n.count, 0), 100);
assert.equal(WINTER12_NIGHTS.reduce((s, n) => s + n.pts, 0), 750);
assert.equal(WINTER12_NIGHTS.filter((n) => n.mark).length, 4);

const answersFor = (set, wrong) => Object.fromEntries(set.map((q, i) => [q.id, i < wrong ? (q.answer + 1) % q.options.length : q.answer]));
const nightAnswers = (n, wrong) => answersFor(winterNight(n).qs, wrong);

const data = newData();
const uid = 'u:event';
data.users[uid] = readState(data, uid);

// 1) Event tắt → chặn (fail-closed).
assert.throws(() => applyAction(data, uid, { type: 'winter12', night: 1, answers: nightAnswers(1, 0) }, 'w0'), /chưa mở/);
assert.throws(() => applyAction(data, uid, { type: 'sponza', itemId: 'lantern', answers: answersFor(sponzaSet('lantern'), 0) }, 's0'), /chưa mở/);

data.users[uid].events = { winter12: { on: Date.now() }, sponza: { on: Date.now() } };

// 2) 12 Đêm: đêm 1 đạt → +30, mở đêm 2; gọi lại không cộng đôi.
let r = applyAction(data, uid, { type: 'winter12', night: 1, answers: nightAnswers(1, 0) }, 'w1');
assert.equal(r.passed, true);
assert.equal(r.gained, 30);
assert.ok(readState(data, uid).winter12.done[1], 'đêm 1 phải được ghi');
assert.equal(applyAction(data, uid, { type: 'winter12', night: 1, answers: nightAnswers(1, 0) }, 'w1b').gained, 0, 'không cộng đôi');

// 3) Nhảy cóc: đêm 3 (địa danh) khi chưa xong đêm 2 → chặn.
assert.throws(() => applyAction(data, uid, { type: 'winter12', night: 3, answers: nightAnswers(3, 0) }, 'w3'), /Đêm trước/);

// 4) Đêm 2 rồi đêm 3: địa danh +70.
assert.equal(applyAction(data, uid, { type: 'winter12', night: 2, answers: nightAnswers(2, 0) }, 'w2').gained, 30);
r = applyAction(data, uid, { type: 'winter12', night: 3, answers: nightAnswers(3, 0) }, 'w3b');
assert.equal(r.gained, 70, 'đêm địa danh +70');

// 5) Trượt (dưới 70%) → không ghi, không cộng.
const n = winterNight(4);
r = applyAction(data, uid, { type: 'winter12', night: 4, answers: nightAnswers(4, n.count) }, 'w4');
assert.equal(r.passed, false);
assert.equal(r.gained, 0);
assert.equal(readState(data, uid).winter12.done[4], undefined);

// 6) Bộ câu không khớp (client tự chọn câu dễ) → chặn.
assert.throws(() => applyAction(data, uid, { type: 'winter12', night: 4, answers: { 'x-y': 0 } }, 'w5'), /không khớp/);
assert.throws(() => applyAction(data, uid, { type: 'winter12', night: 99, answers: {} }, 'w6'), /Đêm không hợp lệ/);

// 7) Ngôi Đền: mỗi vật 5 câu, đúng 3/5 là mở, +15/mảnh, +100 khi đủ 4 (sếp chốt 2026-12-10, hạ ~50% 2026-12-17).
const xpBeforeSponza = readState(data, uid).xp;
const sp0 = sponzaSet('lantern');
assert.equal(sp0.length, 5);
assert.equal(sponzaSet('khongcovatchay').length, 0);
r = applyAction(data, uid, { type: 'sponza', itemId: 'lantern', answers: answersFor(sp0, 0) }, 's1');
assert.equal(r.passed, true);
assert.equal(r.gained, SPONZA_PIECE, 'mỗi mảnh +15');
assert.ok(readState(data, uid).sponza.found.lantern);
// Đúng đúng ngưỡng (SPONZA_PASS câu đúng) vẫn qua; thiếu 1 câu thì trượt.
r = applyAction(data, uid, { type: 'sponza', itemId: 'bell', answers: answersFor(sponzaSet('bell'), 5 - SPONZA_PASS) }, 's2');
assert.equal(r.passed, true);
assert.equal(r.gained, SPONZA_PIECE);
r = applyAction(data, uid, { type: 'sponza', itemId: 'brass', answers: answersFor(sponzaSet('brass'), 5 - SPONZA_PASS + 1) }, 's3');
assert.equal(r.passed, false);
assert.equal(readState(data, uid).sponza.found.brass, undefined);
// Mở lại mảnh cũ → không cộng đôi.
assert.equal(applyAction(data, uid, { type: 'sponza', itemId: 'lantern', answers: answersFor(sp0, 0) }, 's1b').gained, 0);
assert.ok(!readState(data, uid).sponza.finalAt, 'chưa đủ 4 vật thì chưa mở bí mật cuối');
for (const id of ['brass', 'ledger']) {
  if (readState(data, uid).sponza.found[id]) continue;
  r = applyAction(data, uid, { type: 'sponza', itemId: id, answers: answersFor(sponzaSet(id), 0) }, `sf-${id}`);
}
assert.ok(readState(data, uid).sponza.finalAt > 0, 'đủ 4 vật thì mở bí mật cuối');
// Mảnh cuối cộng 15 + 100 = 115; tổng cả event 4×15 + 100 = 160.
assert.equal(r.gained, SPONZA_PIECE + SPONZA_FINAL, 'mảnh cuối = 15 + 100');
const total = readState(data, uid).xp - xpBeforeSponza;
assert.equal(total, 4 * SPONZA_PIECE + SPONZA_FINAL, 'tổng Ngôi Đền = 4×15 + 100');
assert.deepEqual(SPONZA_ITEMS, ['lantern', 'bell', 'brass', 'ledger']);

// 8) Quiz Ngôi Đền CHỈ Toán + Tiếng Anh (không Vật lý).
for (const id of SPONZA_ITEMS) {
  for (const q of sponzaSet(id)) assert.match(q.id, /^[me]/, `${id} lọt câu Vật lý: ${q.id}`);
}

// 9) Tắt event giữa chừng → chặn tiếp.
data.users[uid].events = { winter12: { on: Date.now() } };
assert.throws(() => applyAction(data, uid, { type: 'sponza', itemId: 'ledger', answers: {} }, 's9'), /chưa mở/);

console.log('event-selftest: OK — 12 Đêm 100 câu/750đ; Ngôi Đền 4×15+100=160, quiz Toán+Anh; guard fail-closed, chống cộng đôi');
