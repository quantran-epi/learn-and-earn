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
// 10) CREDIT đêm 12 (sếp chốt 2026-12-17, 951667297/298/300): u:zouk_ chơi đêm 12 trước
// khi khoá; từ giờ bấm đêm 12 báo "Bạn đã hoàn thành đêm 12 rồi" + chặn chơi lại; đúng
// 21:00:00 24/12 VN mới cộng +300, ghi done[12], gửi 1 notice chúc mừng. Trước 21:00 chưa gì.
{
  const { settleWinterCredit, stateForClient, unseenNotices, writeState } = await import('./local-state.mjs');
  const { nightUnlocked, finalNightLockReason, finalNightClaimed, creditPending, FINAL_NIGHT_DONE_TEXT, christmasCreditOpen, setChristmasCreditNotice } = await import('../js/winter-nights.js');
  // Chữ chúc mừng: sếp duyệt PA A (Telegram 951667301) — khoá nguyên văn byte-for-byte.
  {
    const { CHRISTMAS_CREDIT_NOTICE: approved } = await import('../js/winter-nights.js');
    const want = '🎄 Chúc mừng Giáng sinh! Bạn đã hoàn thành 12 Đêm Giáng Sinh và nhận +300 điểm. Chúc bạn một Giáng sinh ấm áp, nhiều niềm vui và học giỏi nhé!';
    assert.ok(Buffer.from(approved).equals(Buffer.from(want)), 'CHRISTMAS_CREDIT_NOTICE khớp nguyên văn PA A đã duyệt');
  }
  // Đổi sang câu giả để kiểm nhánh notice độc lập với chữ thật.
  setChristmasCreditNotice('🎄 Thử nghiệm chúc mừng Giáng sinh');
  const T21 = Date.parse('2026-12-24T21:00:00+07:00');
  const pre = Date.parse('2026-12-24T20:59:59+07:00');
  const T21Late = Date.parse('2026-12-24T21:00:01+07:00');
  const d = newData();
  const z = 'u:zouk_', q = 'u:quantrandev';
  const mkUser = (uid) => {
    const st = readState(d, uid);
    st.events = { winter12: { on: 1, data: { window: { startAt: '2026-12-11', endAt: '2026-12-25' } } } };
    st.winter12 = { done: {} };
    for (let i = 1; i <= 11; i++) st.winter12.done[i] = { right: 5, total: 5, at: 1 };
    st.xp = 6248;
    st.notices = [];
    d.users[uid] = st;
  };
  mkUser(z); mkUser(q);
  d.users[z].winter12.creditNight12 = { pending: true, reason: 'Chơi đêm 12 trước khi khoá bằng client cũ', at: 1 };

  // (a) Trước 21:00 24/12: chưa cộng, chưa notice, done[12] chưa có; bấm đêm 12 vẫn bị chặn + báo đã hoàn thành.
  const stPre = readState(d, z);
  assert.deepEqual(settleWinterCredit(d, z, stPre, pre), { gained: 0, changed: false }, '20:59:59 chưa cộng');
  assert.equal(readState(d, z).xp, 6248, 'trước 21:00 xp không đổi');
  assert.equal(unseenNotices(readState(d, z)).length, 0, 'trước 21:00 chưa gửi notice');
  assert.equal(readState(d, z).winter12.done[12], undefined, 'trước 21:00 chưa ghi done[12]');
  assert.equal(readState(d, z).winter12.creditNight12.pending, true, 'credit còn chờ');
  // Client thấy đêm 12 đã hoàn thành (khoá + báo), không phải "mở vào 24/12".
  const cliState = { done: readState(d, z).winter12.done, events: readState(d, z).events, creditNight12: readState(d, z).winter12.creditNight12 };
  assert.equal(finalNightClaimed(cliState), true, 'client: đêm 12 coi như đã hoàn thành');
  assert.equal(creditPending(cliState), true);
  assert.equal(nightUnlocked(cliState, 12, pre), true, 'đêm 12 hiện ✓ (không khoá ngày)');
  assert.equal(finalNightLockReason(cliState, 12, pre), '', 'không còn báo "Mở vào đêm Giáng sinh 24/12"');
  // Server chặn chơi lại đêm 12 TRƯỚC 21:00 với đúng câu sếp chốt.
  withNow(pre, () => assert.throws(() => applyAction(d, z, { type: 'winter12', night: 12, answers: answersFor(12) }, 'cred-pre'), (e) => e.message === FINAL_NIGHT_DONE_TEXT, 'trước 21:00 bấm đêm 12 báo đã hoàn thành'));
  assert.equal(readState(d, z).xp, 6248, 'bấm bị chặn không cộng điểm');

  // (b) Đúng 21:00:00 24/12: cộng đúng 300 MỘT lần, done[12], xpLog, 1 notice đúng chữ.
  const xpLogBefore = (d.xpLog || []).length;
  withNow(T21, () => {
    const r = applyAction(d, z, { type: 'ackShop', version: '1' }, 'cred-21');
    assert.ok(r.state, 'action trả state');
  });
  const st21 = readState(d, z);
  assert.equal(st21.xp, 6248 + 300, '21:00:00 cộng đúng +300');
  assert.ok(st21.winter12.done[12], 'done[12] được ghi');
  assert.equal(st21.winter12.done[12].credit, true, 'done[12] đánh dấu credit');
  assert.equal(st21.winter12.creditNight12.pending, false, 'credit đã chốt');
  const logs = (d.xpLog || []).slice(xpLogBefore).filter((e) => e.userId === z && e.type === 'winter12');
  assert.equal(logs.length, 1, '1 dòng xpLog');
  assert.equal(logs[0].gained, 300);
  assert.equal(logs[0].why, '12 Đêm Giáng Sinh — đêm 12 (chúc mừng Giáng sinh)');
  assert.equal(logs[0].after, 6548);
  const ns = unseenNotices(st21);
  assert.equal(ns.length, 1, 'đúng 1 notice chúc mừng');
  assert.equal(ns[0].text, '🎄 Thử nghiệm chúc mừng Giáng sinh', 'đúng chữ chúc mừng (đã duyệt)');
  assert.match(ns[0].text, /Giáng sinh/);

  // (c) Mở lại nhiều lần (state/ping/action) không cộng đôi, không gửi thêm notice.
  for (const k of ['c1', 'c2', 'c3']) withNow(T21Late, () => applyAction(d, z, { type: 'ackShop', version: '1' }, k));
  const stAgain = readState(d, z);
  assert.equal(stAgain.xp, 6548, 'không cộng đôi');
  assert.equal((d.xpLog || []).filter((e) => e.userId === z && e.type === 'winter12').length, 1, 'vẫn 1 dòng xpLog');
  assert.equal(unseenNotices(stAgain).length, 1, 'vẫn 1 notice');
  // Bấm đêm 12 sau 21:00 vẫn bị chặn, báo đã hoàn thành, không cộng thêm.
  withNow(T21Late, () => assert.throws(() => applyAction(d, z, { type: 'winter12', night: 12, answers: answersFor(12) }, 'cred-after'), (e) => e.message === FINAL_NIGHT_DONE_TEXT, 'sau 21:00 vẫn chặn'));
  assert.equal(readState(d, z).xp, 6548, 'không cộng thêm');
  // ackNotice xoá khỏi unseen.
  withNow(T21Late, () => applyAction(d, z, { type: 'ackNotice', noticeId: ns[0].id }, 'cred-ack'));
  assert.equal(unseenNotices(readState(d, z)).length, 0, 'ack xong thì hết notice');

  // (d) Nếu user đã tự chơi xong đêm 12 thật (done[12] có sẵn) thì credit bị bỏ, không cộng lần 2.
  const d2 = newData();
  const z2 = 'u:zouk_';
  const s2 = readState(d2, z2);
  s2.events = { winter12: { on: 1, data: { window: { startAt: '2026-12-11', endAt: '2026-12-25' } } } };
  s2.winter12 = { done: { 12: { right: 15, total: 15, at: 1 } }, creditNight12: { pending: true, at: 1 } };
  s2.xp = 1000; s2.notices = [];
  d2.users[z2] = s2;
  const r2 = settleWinterCredit(d2, z2, readState(d2, z2), T21Late);
  assert.equal(r2.gained, 0, 'đã có done[12] thật thì không cộng credit');
  assert.equal(readState(d2, z2).xp, 1000, 'xp không đổi');
  assert.equal(readState(d2, z2).winter12.creditNight12.pending, false, 'credit bị bỏ');
  withNow(T21Late, () => assert.throws(() => applyAction(d2, z2, { type: 'winter12', night: 12, answers: answersFor(12) }, 'done-real'), (e) => e.message === FINAL_NIGHT_DONE_TEXT, 'đã xong thật vẫn chặn chơi lại'));

  // (e) quantrandev không có credit: không bị cộng, không notice, vẫn theo luật cũ (20:59:59 24/12 mở, trước 24/12 khoá).
  withNow(pre, () => {
    const stQ = readState(d, q);
    assert.deepEqual(settleWinterCredit(d, q, stQ, pre), { gained: 0, changed: false });
  });
  withNow(T21, () => {
    const stQ = readState(d, q);
    assert.equal(settleWinterCredit(d, q, stQ, T21).gained, 0, 'quantrandev không có credit → không cộng');
    assert.equal(readState(d, q).xp, 6248, 'quantrandev xp không đổi');
    assert.equal(unseenNotices(readState(d, q)).length, 0, 'quantrandev không nhận notice');
  });
  // quantrandev trước 24/12: đêm 12 vẫn khoá như cũ (không bị ảnh hưởng credit).
  assert.equal(finalNightLockReason({ done: d.users[q].winter12.done, events: d.users[q].events }, 12, T.before), 'Mở vào đêm Giáng sinh 24/12');
  assert.equal(christmasCreditOpen(T21 - 1000), false, '20:59:59.999 chưa mở credit');
  assert.equal(christmasCreditOpen(T21), true, '21:00:00 mở credit');
  // (f) stateForClient giữ creditNight12 cho client; quantrandev không có.
  const sc = stateForClient(readState(d, z), z);
  assert.equal(sc.winter12.creditNight12.pending, false);

  // (g) Chữ chưa duyệt (rỗng): 21:00 vẫn cộng +300 + done[12] nhưng KHÔNG gửi notice;
  // notice để pending, khi có chữ duyệt thì gửi đúng 1 lần, không gửi lại.
  setChristmasCreditNotice('');
  {
    const d3 = newData();
    const z3 = 'u:zouk_';
    const s3 = readState(d3, z3);
    s3.events = { winter12: { on: 1, data: { window: { startAt: '2026-12-11', endAt: '2026-12-25' } } } };
    s3.winter12 = { done: {}, creditNight12: { pending: true, at: 1 } };
    s3.xp = 1000; s3.notices = [];
    d3.users[z3] = s3;
    const st3a = readState(d3, z3);
    const r3 = settleWinterCredit(d3, z3, st3a, T21);
    writeState(d3, z3, st3a);
    assert.equal(r3.gained, 300, 'chưa duyệt chữ vẫn cộng 300 đúng giờ');
    assert.equal(readState(d3, z3).xp, 1300, 'xp cộng 300');
    assert.equal(unseenNotices(readState(d3, z3)).length, 0, 'chưa duyệt chữ: không gửi notice');
    assert.equal(readState(d3, z3).winter12.creditNight12.noticePending, true, 'đánh dấu chờ gửi notice');
    assert.deepEqual(settleWinterCredit(d3, z3, readState(d3, z3), T21Late), { gained: 0, changed: false }, 'chưa duyệt chữ: không làm gì thêm');
    setChristmasCreditNotice('🎄 Chữ đã duyệt');
    const st3b = readState(d3, z3);
    const r3b = settleWinterCredit(d3, z3, st3b, T21Late);
    writeState(d3, z3, st3b);
    assert.deepEqual(r3b, { gained: 0, changed: true }, 'có chữ: gửi bù notice');
    assert.equal(readState(d3, z3).xp, 1300, 'gửi bù notice không cộng thêm điểm');
    assert.equal(readState(d3, z3).winter12.creditNight12.noticePending, false, 'hết chờ notice');
    assert.equal(unseenNotices(readState(d3, z3)).length, 1, '1 notice gửi đúng lúc có chữ');
    assert.equal(unseenNotices(readState(d3, z3))[0].text, '🎄 Chữ đã duyệt');
    assert.equal(settleWinterCredit(d3, z3, readState(d3, z3), T21Late).changed, false, 'không gửi lại');
    assert.equal(readState(d3, z3).xp, 1300, 'không cộng thêm');
  }
}
console.log('winterunlock-selftest: OK');
export { T, withNow, d11, seq };
