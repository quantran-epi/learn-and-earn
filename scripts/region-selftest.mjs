// Kiểm ngưỡng 70% + xoay bộ câu cho event vùng đất. Chạy: node scripts/region-selftest.mjs
import assert from 'node:assert/strict';
import { newData, applyAction, readState } from './local-state.mjs';
import { regionSet, passMark, VUNG1_POOL, regionOf } from './vung1-pool.mjs';
import { STEPS } from '../js/content.js';

const IDX = new Map();
for (const steps of Object.values(STEPS)) for (const s of steps) for (const q of s.questions || []) IDX.set(q.id, q);

const data = newData();
const uid = 'u:region';
data.users[uid] = readState(data, uid);
data.users[uid].events = { treasure_land: { on: Date.now(), data: { regions: { v1: Date.now() } } } };

// Bộ câu của lượt 0 phải đúng bằng thứ server rút lại được từ seed.
const set0 = regionSet(uid, 'sondoong', 0);
assert.equal(set0.length, VUNG1_POOL.sondoong.pieces);
// Bộ 3 lượt liên tiếp không được trùng nhau hoàn toàn (xoay vòng thật).
const s0 = regionSet(uid, 'sondoong', 0).join(), s1 = regionSet(uid, 'sondoong', 1).join(), s2 = regionSet(uid, 'sondoong', 2).join();
assert.ok(s0 !== s1 && s1 !== s2 && s0 !== s2, 'bộ câu phải đổi giữa các lượt');
// Khác user thì bộ câu cũng khác.
assert.notEqual(regionSet('u:other', 'sondoong', 0).join(), s0, 'seed phải gắn với user');

const answersFor = (ids, wrong) => Object.fromEntries(ids.map((id, n) => {
  const q = IDX.get(id);
  return [id, n < wrong ? (q.answer + 1) % q.options.length : q.answer];
}));

// 1) TRƯỢT: sai nhiều hơn ngưỡng cho phép → 0 điểm, không mở truyện, sang bộ kế.
const total = set0.length;
const need = passMark(total);
let r = applyAction(data, uid, { type: 'region', kind: 'story', landmarkId: 'sondoong', answers: answersFor(set0, total - need + 1) }, 'a1');
assert.equal(r.gained, 0, 'trượt không cộng điểm');
assert.equal(r.passed, false);
assert.equal(r.correct, need - 1);
assert.equal(readState(data, uid).regions.sondoong?.story, undefined, 'trượt không mở truyện');
assert.equal(readState(data, uid).regionTry.sondoong, 1, 'trượt thì sang lượt kế');

// 2) Vừa đúng ngưỡng → đạt, +30, mở truyện.
const set1 = regionSet(uid, 'sondoong', 1);
r = applyAction(data, uid, { type: 'region', kind: 'story', landmarkId: 'sondoong', answers: answersFor(set1, set1.length - passMark(set1.length)) }, 'a2');
assert.equal(r.passed, true);
assert.equal(r.gained, 30);
assert.ok(readState(data, uid).regions.sondoong.story, 'đạt thì mở truyện');

// 3) Gọi lại không cộng đôi.
r = applyAction(data, uid, { type: 'region', kind: 'story', landmarkId: 'sondoong', answers: answersFor(set1, 0) }, 'a3');
assert.equal(r.gained, 0, 'đã mở truyện thì không cộng lại');

// 4) Bộ đáp án không khớp lượt (client tự gửi câu dễ) → bị chặn.
assert.throws(() => applyAction(data, uid, { type: 'region', kind: 'story', landmarkId: 'sapa', answers: { 'm1-q1': 1 } }, 'a4'), /không khớp/);
// 5) Bức tranh: +20, khoá idempotent.
const before = readState(data, uid).xp;
r = applyAction(data, uid, { type: 'region', kind: 'painting', landmarkId: 'sondoong' }, 'a5');
assert.equal(r.gained, 20);
assert.equal(readState(data, uid).xp, before + 20);
assert.equal(applyAction(data, uid, { type: 'region', kind: 'painting', landmarkId: 'sondoong' }, 'a6').gained, 0);
// 6) Event tắt → chặn.
data.users[uid].events = {};
assert.throws(() => applyAction(data, uid, { type: 'region', kind: 'story', landmarkId: 'sapa', answers: {} }, 'a7'), /chưa mở/);
// 7) Ngưỡng làm tròn: 8 câu → 6, 7 → 5, 6 → 5, 5 → 4 (đúng 70%, không dễ hơn).
assert.deepEqual([8, 7, 6, 5].map(passMark), [6, 5, 5, 4]);
// 8) Vùng 2: id v2* thuộc vùng 2; vùng 1 mở KHÔNG mở luôn vùng 2.
assert.equal(regionOf('sondoong'), 'v1');
assert.equal(regionOf('v2dongvan'), 'v2');
assert.equal(regionOf('khongcodat'), '');
assert.equal(regionSet(uid, 'v2dongvan', 0).length, VUNG1_POOL.v2dongvan.pieces, 'vùng 2 có bộ câu riêng');
{
  const d2 = newData();
  d2.users['u:v2'] = readState(d2, 'u:v2');
  d2.users['u:v2'].events = { treasure_land: { on: Date.now(), data: { regions: { v1: Date.now() } } } };
  const ids = regionSet('u:v2', 'v2vuong', 0);
  assert.throws(() => applyAction(d2, 'u:v2', { type: 'region', kind: 'story', landmarkId: 'v2vuong', answers: {} }, 'b1'), /Vùng này chưa mở/);
  d2.users['u:v2'].events.treasure_land.data.regions.v2 = Date.now();
  const r2 = applyAction(d2, 'u:v2', { type: 'region', kind: 'story', landmarkId: 'v2vuong', answers: answersFor(ids, 0) }, 'b2');
  assert.equal(r2.passed, true, 'mở vùng 2 thì chấm được địa danh vùng 2');
  assert.equal(r2.gained, 30);
}
// 9) Migrate mô hình cũ state.event = {v1} -> events.treasure_land, không mất dữ liệu.
const legacyData = newData();
legacyData.users['u:old'] = { event: { v1: 1234 }, xp: 0 };
const migrated = readState(legacyData, 'u:old');
assert.equal(migrated.event, undefined, 'bỏ khoá cũ');
assert.equal(migrated.events.treasure_land.on, 1234, 'giữ mốc bật');
assert.equal(migrated.events.treasure_land.data.regions.v1, 1234, 'giữ vùng đã mở');

console.log('OK — region: ngưỡng 70%, xoay bộ câu theo seed+lượt, chống gửi bộ đáp án tự chế, +30/+20 idempotent');
