// Kiểm sự kiện Tết: 3 mâm 200 vàng, chọn mâm 1 lần, vàng tính server, mua món chỉ trong mâm, +150 một lần.
// Chạy: node scripts/tet-selftest.mjs   (KHÔNG đụng scripts/data.json — chỉ dùng object trong RAM)
import assert from 'node:assert/strict';
import { newData, applyAction, readState, EVENT_TYPES, isEventType, TET_TRAY_REWARD } from './local-state.mjs';
import { TET_TRAYS, TET_NPCS, TET_MAX_COINS, tetSet, tetDishInTray } from '../js/tet-data.js';

// 0) Khai báo loại event + hình dạng dữ liệu.
assert.ok(isEventType('tet'), 'phải có loại event tet');
assert.ok(EVENT_TYPES.every((t) => isEventType(t.id)));
for (const t of TET_TRAYS) {
  assert.equal(t.dishes.reduce((s, d) => s + d.cost, 0), 200, `${t.id} phải đúng 200 vàng`);
  assert.equal(new Set(t.dishes.map((d) => d.id)).size, t.dishes.length, `${t.id} có món trùng id`);
}
assert.equal(TET_TRAYS.length, 3);
assert.equal(TET_MAX_COINS, 240, 'thu tối đa 240 vàng (sai 8 câu vẫn đủ mâm 200)');
assert.equal(TET_TRAY_REWARD, 150, 'đủ mâm +150 điểm');

const answersFor = (set) => Object.fromEntries(set.map((q) => [q.id, q.answer]));
const wrongFor = (set) => Object.fromEntries(set.map((q) => [q.id, (q.answer + 1) % q.options.length]));

const data = newData();
const uid = 'u:tet';
data.users[uid] = readState(data, uid);

// 1) Event tắt → chặn mọi thao tác (fail-closed).
assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'tray', trayId: 'tray-1' }, 't0'), /chưa mở/);
assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'npc', npcId: 'ba-tu', answers: {} }, 't0b'), /chưa mở/);

data.users[uid].events = { tet: { on: Date.now() } };

// 2) Chọn mâm: sai id chặn, chọn 1 lần, đổi chặn.
assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'tray', trayId: 'tray-9' }, 't1'), /Mâm không hợp lệ/);
applyAction(data, uid, { type: 'tet', op: 'tray', trayId: 'tray-1' }, 't2');
assert.equal(readState(data, uid).tet.tray, 'tray-1');
assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'tray', trayId: 'tray-1' }, 't3'), /đã chọn mâm này/);
assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'tray', trayId: 'tray-2' }, 't3b'), /không đổi được/);

// 3) Chưa có vàng → mua chặn.
assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'buy', dishId: 'banh-chung' }, 't4'), /thiếu/);

// 4) Bộ câu server: mỗi NPC 4 câu, CHỈ Toán + Tiếng Anh (id bắt đầu m/e).
for (const n of TET_NPCS) {
  const set = tetSet(n.id);
  assert.equal(set.length, 4, `${n.id} phải 4 câu`);
  for (const q of set) assert.match(q.id, /^[me]/, `${n.id} lọt câu không phải Toán/Anh: ${q.id}`);
  // Bộ đáp án tự chế / thiếu câu → chặn.
  assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'npc', npcId: n.id, answers: { 'x-y': 0 } }, `t-set-${n.id}`), /không khớp/);
}

// 5) Làm đủ 6 NPC đúng hết → 240 vàng. Làm lại không cộng thêm.
for (const n of TET_NPCS) {
  const r = applyAction(data, uid, { type: 'tet', op: 'npc', npcId: n.id, answers: answersFor(tetSet(n.id)) }, 'n-' + n.id);
  assert.equal(r.gained, 40, `${n.id} lần đầu = 4×5 + 20`);   // 4 câu × 5 + 20
  assert.equal(r.passed, true);
}
assert.equal(readState(data, uid).tet.coins, 240);
const again = applyAction(data, uid, { type: 'tet', op: 'npc', npcId: 'be-na', answers: answersFor(tetSet('be-na')) }, 'n-again');
assert.equal(again.gained, 0, 'làm lại không cộng vàng');
assert.equal(readState(data, uid).tet.coins, 240);
// Sai hết câu lần đầu → 0 vàng, không âm. (Dùng user mới để còn "lần đầu".)
const uid2 = 'u:tet2';
data.users[uid2] = readState(data, uid2);
data.users[uid2].events = { tet: { on: Date.now() } };
const bad = applyAction(data, uid2, { type: 'tet', op: 'npc', npcId: 'ba-tu', answers: wrongFor(tetSet('ba-tu')) }, 'x1');
assert.equal(bad.gained, 20, 'sai hết vẫn được thưởng hoàn thành 20 (không phạt)');
assert.equal(readState(data, uid2).tet.coins, 20);

// 6) Mua món: chỉ trong mâm đã chọn; đủ mâm → +300 đúng 1 lần; dư 10 vàng.
const tray1 = TET_TRAYS[0];
assert.equal(tetDishInTray('tray-1', 'banh-chung'), true);
assert.equal(tetDishInTray('tray-2', 'banh-chung'), false);
assert.throws(() => applyAction(data, uid2, { type: 'tet', op: 'buy', dishId: 'banh-chung' }, 'y0'), /Chọn mâm/);

const xpBefore = readState(data, uid).xp;
let rewards = 0;
for (const d of tray1.dishes) {
  const r = applyAction(data, uid, { type: 'tet', op: 'buy', dishId: d.id }, 'b-' + d.id);
  if (r.gained === TET_TRAY_REWARD) { rewards++; assert.equal(r.piece.tray, 'tray-1'); }
}
assert.equal(rewards, 1, 'thưởng 150 đúng một lần');
const end = readState(data, uid);
assert.equal(end.tet.bought.length, tray1.dishes.length);
assert.equal(end.tet.coins, 40, 'mua hết mâm 200 → dư 40 vàng');
assert.equal(end.xp - xpBefore, TET_TRAY_REWARD, 'cộng đúng 150 điểm game');
assert.ok(end.tet.rewardAt > 0);
assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'buy', dishId: tray1.dishes[0].id }, 'b-dup'), /đã mua rồi/);
assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'buy', dishId: 'ga-luoc' }, 'b-other'), /đã mua rồi|không thuộc mâm/);

// 7) Tắt event giữa chừng → chặn tiếp.
data.users[uid].events = {};
assert.throws(() => applyAction(data, uid, { type: 'tet', op: 'npc', npcId: 'ba-tu', answers: {} }, 'z1'), /chưa mở/);

console.log('tet-selftest: OK — 3 mâm × 200, chọn 1 lần, thu 240 vàng, mua chéo mâm bị chặn, đủ mâm +150 một lần, guard fail-closed');
