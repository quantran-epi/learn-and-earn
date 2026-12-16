// Luật mở khoá 12 Đêm: test flag mở hết; không flag thì tuần tự; đêm 12 CHỈ mở đúng
// đêm Giáng sinh 24/12 giờ VN (00:00 → hết 24/12), trước/sau đều khoá.
import assert from 'node:assert/strict';
import { nightUnlocked, testModeOn, christmasEveOpen, finalNightLockReason, vnDateOf, FINAL_NIGHT } from '../js/winter-nights.js';

const test = (done = {}) => ({ done, events: { winter12: { on: 1, data: { test: true } } } });
const seq = (done = {}) => ({ done, events: { winter12: { on: 1, data: {} } } });
const d11 = {}; for (let i = 1; i <= 11; i++) d11[i] = { right: 5 };

// Mốc giờ VN: 0h = 17:00 UTC hôm trước.
const T = {
  before: Date.parse('2026-12-23T23:59:59+07:00'),   // 23:59:59 23/12 VN
  start:  Date.parse('2026-12-24T00:00:00+07:00'),   // 00:00:00 24/12 VN
  late:   Date.parse('2026-12-24T23:59:59.999+07:00'), // hết 24/12 VN
  after:  Date.parse('2026-12-25T00:00:00+07:00'),   // 00:00:00 25/12 VN
  earlier: Date.parse('2026-12-20T12:00:00+07:00'),
};
// Đổi giờ thật của máy: Date.now override tạm để kiểm nhánh server (applyAction).
const withNow = (ts, fn) => { const orig = Date.now; Date.now = () => ts; try { return fn(); } finally { Date.now = orig; } };

// 1) Test flag + chưa xong đêm nào ⇒ mọi đêm 1..12 mở (kể cả đêm 12 ngoài 24/12).
for (let n = 1; n <= 12; n++) assert.equal(nightUnlocked(test(), n), true, `test mode night ${n}`);
assert.equal(nightUnlocked(test(), 12, T.before), true, 'test mode mở đêm 12 cả trước 24/12');
assert.equal(finalNightLockReason(test(), 12, T.before), '', 'test mode không báo khoá');
assert.equal(FINAL_NIGHT, 12);

// 2) Không flag, done rỗng ⇒ chỉ đêm 1.
assert.equal(nightUnlocked(seq(), 1, T.start), true);
assert.equal(nightUnlocked(seq(), 2, T.start), false);
assert.equal(nightUnlocked(seq(), 12, T.start), false);

// 3) done = {1} ⇒ đêm 2 mở, đêm 3 chưa.
assert.equal(nightUnlocked(seq({ 1: { right: 5 } }), 2, T.start), true);
assert.equal(nightUnlocked(seq({ 1: { right: 5 } }), 3, T.start), false);

// 4) done 1..5 ⇒ đêm 6 mở, đêm 7 chưa.
const d5 = {}; for (let i = 1; i <= 5; i++) d5[i] = { right: 5 };
assert.equal(nightUnlocked(seq(d5), 6, T.start), true);
assert.equal(nightUnlocked(seq(d5), 7, T.start), false);

// 5) Đã xong đêm nào cũng "mở" (để hiện ✓), kể cả khi tuần tự.
assert.equal(nightUnlocked(seq({ 3: { right: 5 } }), 3, T.before), true);

// 6) LUẬT GIÁNG SINH (sếp chốt 2026-12-16): xong 11 đêm, đêm 12 chỉ mở đúng 24/12 VN.
assert.equal(nightUnlocked(seq(d11), 12, T.earlier), false, '20/12: đêm 12 khoá dù xong 11 đêm');
assert.equal(nightUnlocked(seq(d11), 12, T.before), false, '23:59:59 23/12 VN: vẫn khoá');
assert.equal(nightUnlocked(seq(d11), 12, T.start), true, '00:00:00 24/12 VN: mở');
assert.equal(nightUnlocked(seq(d11), 12, T.late), true, '23:59:59.999 24/12 VN: vẫn mở');
assert.equal(nightUnlocked(seq(d11), 12, T.after), false, '00:00:00 25/12 VN: khoá lại');
// Các đêm 1..11 KHÔNG bị luật Giáng sinh ảnh hưởng.
assert.equal(nightUnlocked(seq(d5), 6, T.before), true);
assert.equal(nightUnlocked(seq(d11), 11, T.before), true);
// Đã xong đêm 12 từ trước thì vẫn hiện trạng thái xong (không khoá ngược).
assert.equal(nightUnlocked(seq({ ...d11, 12: { right: 15 } }), 12, T.after), true);
// Ngày VN của mốc: 24/12 17:00 UTC = 00:00 25/12 VN → khoá.
assert.equal(christmasEveOpen(Date.parse('2026-12-24T16:59:59Z')), true, '23:59:59 24/12 VN');
assert.equal(christmasEveOpen(Date.parse('2026-12-24T17:00:00Z')), false, '00:00 25/12 VN');
assert.equal(vnDateOf(Date.parse('2026-12-23T17:00:00Z')), '2026-12-24');

// 7) Lý do khoá cho UI.
assert.equal(finalNightLockReason(seq(d11), 12, T.before), 'Mở vào đêm Giáng sinh 24/12');
assert.equal(finalNightLockReason(seq(d11), 12, T.start), '');
assert.equal(finalNightLockReason(seq(d5), 12, T.before), '', 'chưa xong 11 đêm thì không báo khoá Giáng sinh');
assert.equal(finalNightLockReason(seq(d11), 11, T.before), '');
assert.equal(finalNightLockReason({ done: {}, events: { winter12: { data: { test: true } } } }, 12, T.before), '');

// 8) robustness: thiếu events.winter12 không ném, không mở hết.
assert.doesNotThrow(() => nightUnlocked({ done: {} }, 2));
assert.equal(nightUnlocked({ done: {} }, 2), false);
assert.equal(nightUnlocked({}, 1), true);
assert.equal(nightUnlocked(null, 2), false);
assert.equal(testModeOn(null), false);
assert.equal(testModeOn({ events: { winter12: { data: { test: 'true' } } } }), false); // phải đúng boolean


// 9) SERVER (applyAction): ranh giới đúng giờ VN, không tin client, chặn cả khi xong 11 đêm.
const { newData, applyAction, readState } = await import('./local-state.mjs');
const { winterNight } = await import('../js/event-pools.js');
const answersFor = (n) => Object.fromEntries(winterNight(n).qs.map((q) => [q.id, q.answer]));
{
  const data = newData();
  const uid = 'u:christmas';
  data.users[uid] = readState(data, uid);
  data.users[uid].events = { winter12: { on: 1, data: { window: { startAt: '2026-12-01', endAt: '2026-12-31' } } } };
  const mkDone11 = () => { const w = { done: {} }; for (let i = 1; i <= 11; i++) w.done[i] = { right: 5, total: 5, at: 1 }; data.users[uid].winter12 = w; data.idem = {}; };
  // Trước 24/12 (23:59:59 23/12 VN): đêm 12 bị chặn.
  mkDone11();
  withNow(T.before, () => assert.throws(() => applyAction(data, uid, { type: 'winter12', night: 12, answers: answersFor(12) }, 'c-before'), /Giáng sinh 24\/12|24\/12/, '23:59:59 23/12 chặn đêm 12'));
  assert.equal(readState(data, uid).winter12.done[12], undefined, 'bị chặn không ghi done');
  // 00:00 24/12 VN: mở, chấm đúng, +300.
  withNow(T.start, () => {
    const r = applyAction(data, uid, { type: 'winter12', night: 12, answers: answersFor(12) }, 'c-start');
    assert.equal(r.passed, true, 'đêm 12 đạt đúng 24/12');
    assert.equal(r.gained, 300, 'đêm 12 +300');
  });
  assert.ok(readState(data, uid).winter12.done[12], 'đêm 12 được ghi');
  // 25/12 trở đi: chưa xong đêm 12 thì khoá lại.
  mkDone11();
  withNow(T.after, () => assert.throws(() => applyAction(data, uid, { type: 'winter12', night: 12, answers: answersFor(12) }, 'c-after'), /Giáng sinh 24\/12|24\/12/, '00:00 25/12 chặn đêm 12'));
  // Cờ test: bỏ qua luật ngày.
  data.users[uid].events.winter12.data.test = true;
  withNow(T.before, () => {
    const r = applyAction(data, uid, { type: 'winter12', night: 12, answers: answersFor(12) }, 'c-test');
    assert.equal(r.passed, true, 'cờ test mở đêm 12 ngoài 24/12');
  });
}
console.log('winterunlock-selftest: OK');
export { T, withNow, d11, seq };
