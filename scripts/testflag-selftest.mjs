// Kiểm cờ test (dev unlock) do admin bật: state.events[type].data.test === true.
// Bật → 12 Đêm làm đêm bất kỳ, Tết đổi mâm nhiều lần + sẵn 200 vàng; tắt → chặn lại như cũ.
// Chạy: node scripts/testflag-selftest.mjs   (KHÔNG đụng scripts/data.json — chỉ RAM)
import assert from 'node:assert/strict';
import { newData, applyAction, readState, TET_TRAY_REWARD } from './local-state.mjs';
import { winterNight } from '../js/event-pools.js';
import { TET_TRAYS, tetSet, tetDishInTray } from '../js/tet-data.js';
import { clearTestMark } from './admin-api.mjs';

const answersFor = (set) => Object.fromEntries(set.map((q) => [q.id, q.answer]));
const nightAnswers = (n) => answersFor(winterNight(n).qs);

const data = newData();
const uid = 'u:testflag';
data.users[uid] = readState(data, uid);

// 1) 12 Đêm — chưa có cờ: nhảy đêm 5 khi chưa xong 1-4 bị chặn.
data.users[uid].events = { winter12: { on: Date.now(), data: {} } };
assert.throws(() => applyAction(data, uid, { type: 'winter12', night: 5, answers: nightAnswers(5) }, 'w-off'), /Đêm trước/);

// 2) Bật cờ test: đêm 5 chạy được, chấm đúng bộ câu đêm 5.
data.users[uid].events.winter12.data.test = true;
let r = applyAction(data, uid, { type: 'winter12', night: 5, answers: nightAnswers(5) }, 'w-on');
assert.equal(r.passed, true);
assert.equal(r.gained, winterNight(5).pts);
assert.equal(readState(data, uid).winter12.done[5].total, winterNight(5).count);
// Vẫn không cộng đôi một đêm.
assert.equal(applyAction(data, uid, { type: 'winter12', night: 5, answers: nightAnswers(5) }, 'w-on2').gained, 0);
// Vẫn chấm đúng bộ câu của đêm: gửi bộ câu đêm khác bị chặn.
assert.throws(() => applyAction(data, uid, { type: 'winter12', night: 6, answers: nightAnswers(5) }, 'w-bad'), /không khớp/);

// 3) Tắt cờ test: lại phải tuần tự.
delete data.users[uid].events.winter12.data.test;
assert.throws(() => applyAction(data, uid, { type: 'winter12', night: 7, answers: nightAnswers(7) }, 'w-off2'), /Đêm trước/);

// 4) Tết — chưa có cờ: chọn mâm 1 lần.
data.users[uid].events.tet = { on: Date.now(), data: {} };
applyAction(data, uid, { type: 'tet', op: 'tray', trayId: 'tray-1' }, 't-off');
assert.equal(readState(data, uid).tet.coins, 0, 'không cờ test thì không cộng sẵn vàng');
assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'tray', trayId: 'tray-2' }, 't-off2'), /không đổi được/);

// 5) Bật cờ test: đổi mâm được (2 lần), có sẵn >= 200 vàng.
data.users[uid].events.tet.data.test = true;
const uid2 = 'u:testflag2';
data.users[uid2] = readState(data, uid2);
data.users[uid2].events = { tet: { on: Date.now(), data: { test: true } } };
applyAction(data, uid2, { type: 'tet', op: 'tray', trayId: 'tray-1' }, 't1');
assert.ok(readState(data, uid2).tet.coins >= 200, 'test: chọn mâm cộng sẵn >= 200 vàng');
applyAction(data, uid2, { type: 'tet', op: 'tray', trayId: 'tray-2' }, 't2');
applyAction(data, uid2, { type: 'tet', op: 'tray', trayId: 'tray-3' }, 't3');
assert.equal(readState(data, uid2).tet.tray, 'tray-3', 'test: đổi mâm 2 lần');

// 6) Vẫn chặn mua món ngoài mâm hiện tại.
const wrongDish = TET_TRAYS.flatMap((t) => t.dishes).find((d) => !tetDishInTray('tray-3', d.id));
assert.throws(() => applyAction(data, uid2, { type: 'tet', op: 'buy', dishId: wrongDish.id }, 'tb0'), /không thuộc mâm/);

// 7) +300 đúng 1 lần khi đủ mâm, và được đánh dấu rewardTest.
const tray3 = TET_TRAYS.find((t) => t.id === 'tray-3');
const xpBefore = readState(data, uid2).xp;
let rewards = 0;
for (const d of tray3.dishes) {
  const out = applyAction(data, uid2, { type: 'tet', op: 'buy', dishId: d.id }, 'tb-' + d.id);
  if (out.gained === TET_TRAY_REWARD) { rewards++; assert.equal(out.piece.tray, 'tray-3'); }
}
assert.equal(rewards, 1);
const end = readState(data, uid2);
assert.equal(end.xp - xpBefore, TET_TRAY_REWARD, 'cộng đúng 300 điểm');
assert.equal(end.tet.rewardTest, true, 'đánh dấu lần +300 khi test');

// 8) Tắt cờ test → chặn đổi mâm như cũ.
delete data.users[uid2].events.tet.data.test;
assert.throws(() => applyAction(data, uid2, { type: 'tet', op: 'tray', trayId: 'tray-1' }, 'tz'), /không đổi được/);

// 9) Tắt cờ test qua đúng code admin (clearTestMark) → rewardTest về undefined, điểm không đổi,
// vàng/món đã mua còn nguyên.
const xpKeep = readState(data, uid2).xp;
const coinsKeep = readState(data, uid2).tet.coins;
const boughtKeep = readState(data, uid2).tet.bought.length;
delete data.users[uid2].events.tet.data.test;
clearTestMark(readState(data, uid2));
assert.equal(readState(data, uid2).tet.rewardTest, undefined, 'tắt cờ: xoá dấu rewardTest');
assert.equal(readState(data, uid2).xp, xpKeep, 'tắt cờ: không đổi điểm');
assert.equal(readState(data, uid2).tet.coins, coinsKeep, 'tắt cờ: không đổi vàng');
assert.equal(readState(data, uid2).tet.bought.length, boughtKeep, 'tắt cờ: không mất món đã mua');

console.log('testflag-selftest: OK — test bật: 12 Đêm nhảy đêm, Tết đổi mâm 2 lần + 200 vàng + rewardTest; tắt: chặn lại');
