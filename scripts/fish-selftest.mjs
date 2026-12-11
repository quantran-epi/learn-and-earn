// Kiểm sự kiện "Cá Lớn Nuốt Cá Bé": 4 vùng tuần tự, 10 câu/vùng, qua 7/10, +30/vùng,
// đủ 4 vùng +200 (=320), xoay câu khi làm lại, chấm server, fail-closed.
// Chạy: node scripts/fish-selftest.mjs   (chỉ dùng object trong RAM — KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { newData, applyAction, readState, EVENT_TYPES, isEventType } from './local-state.mjs';
import { FISH_ZONES, FISH_PASS, FISH_PIECE, FISH_FINAL, FISH_QUESTIONS, fishSet, fishPoolSize } from '../js/fish-data.js';

// 0) Khai báo + hình dạng dữ liệu.
assert.ok(isEventType('fish'), 'phải có loại event fish');
assert.ok(EVENT_TYPES.every((t) => isEventType(t.id)));
assert.equal(FISH_ZONES.length, 4, 'đúng 4 vùng');
const TOTAL = FISH_ZONES.reduce((s, z) => s + z.pts, 0) + FISH_FINAL;
assert.equal(TOTAL, 320, 'tổng phải 320');
assert.equal(FISH_QUESTIONS, 10, '10 câu/vùng');
assert.equal(FISH_PASS, 7, 'qua 7/10');
assert.ok(fishPoolSize() >= 100, `pool phải đủ lớn, đang ${fishPoolSize()}`);

// Pool: chỉ câu tiếng Anh, 3–4 đáp án, đáp án <= 12 ký tự, id không trùng.
for (const z of FISH_ZONES) {
  const set = fishSet(z.n, 0);
  assert.equal(set.length, 10, `vùng ${z.n} phải 10 câu`);
  assert.equal(new Set(set.map((q) => q.id)).size, 10, `vùng ${z.n} có câu trùng trong lượt`);
  for (const q of set) {
    assert.match(q.id, /^e\d+-q/, `lọt câu không phải tiếng Anh: ${q.id}`);
    assert.ok(q.options.length >= 3 && q.options.length <= 4);
    assert.ok(q.options.every((o) => String(o).length <= 12), `đáp án quá dài: ${q.id}`);
    assert.ok(Number.isInteger(q.answer) && q.answer < q.options.length);
  }
}
// 4 vùng liên tiếp không trùng câu.
const four = FISH_ZONES.flatMap((z) => fishSet(z.n, 0).map((q) => q.id));
assert.equal(new Set(four).size, 40, '4 vùng phải 40 câu khác nhau');

const answersFor = (set) => Object.fromEntries(set.map((q) => [q.id, q.answer]));
const wrongFor = (set) => Object.fromEntries(set.map((q) => [q.id, (q.answer + 1) % q.options.length]));
const nearPass = (set) => Object.fromEntries(set.map((q, i) => [q.id, i < FISH_PASS ? q.answer : (q.answer + 1) % q.options.length]));

const data = newData();
const uid = 'u:fish-ev';
data.users[uid] = readState(data, uid);
const triesOf = () => readState(data, uid).fish.try;

// 1) Event tắt → chặn (fail-closed).
assert.throws(() => applyAction(data, uid, { type: 'fish', zone: 1, answers: {} }, 'f0'), /chưa mở/);

data.users[uid].events = { fish: { on: Date.now() } };

// 2) Vùng không hợp lệ → chặn.
assert.throws(() => applyAction(data, uid, { type: 'fish', zone: 0, answers: {} }, 'f1'), /Vùng không hợp lệ/);
assert.throws(() => applyAction(data, uid, { type: 'fish', zone: 5, answers: {} }, 'f1b'), /Vùng không hợp lệ/);

// 3) Nhảy cóc: vùng 2 khi chưa xong vùng 1 → chặn.
assert.throws(() => applyAction(data, uid, { type: 'fish', zone: 2, answers: answersFor(fishSet(2, 0)) }, 'f2'), /Vùng trước chưa xong/);

// 4) Bộ đáp án tự chế / khác bộ server đợi → chặn.
assert.throws(() => applyAction(data, uid, { type: 'fish', zone: 1, answers: { 'x-y': 0 } }, 'f3'), /không khớp/);

// 5) Đúng 6/10 (<7) → trượt, 0 điểm, try tăng 1, sang bộ câu khác.
const zone1t0 = fishSet(1, 0);
const six = answersFor(zone1t0.slice(0, 6));
for (const q of zone1t0.slice(6)) six[q.id] = (q.answer + 1) % q.options.length;
const fail = applyAction(data, uid, { type: 'fish', zone: 1, answers: six }, 'f4');
assert.equal(fail.passed, false, 'đúng 6/10 phải trượt');
assert.equal(fail.gained, 0, 'trượt không cộng điểm');
assert.equal(triesOf()[1], 1, 'trượt phải tăng số lần thử');
assert.equal(readState(data, uid).fish.done[1], undefined, 'trượt không ghi done');
const zone1t1 = fishSet(1, 1);
assert.equal(zone1t0.filter((q) => zone1t1.some((x) => x.id === q.id)).length, 0, 'làm lại phải ra bộ câu khác');

// 6) Đúng đúng ngưỡng 7/10 → qua, +30.
const passRes = applyAction(data, uid, { type: 'fish', zone: 1, answers: nearPass(zone1t1) }, 'f5');
assert.equal(passRes.passed, true, 'đúng 7/10 phải qua');
assert.equal(passRes.gained, FISH_PIECE, 'qua vùng +30');
assert.equal(readState(data, uid).fish.done[1].right, FISH_PASS);

// 7) Làm lại vùng đã xong → 0 điểm, done không đổi.
const t1 = triesOf()[1] || 0;
const replay = applyAction(data, uid, { type: 'fish', zone: 1, answers: answersFor(fishSet(1, 1)) }, 'f6');
assert.equal(replay.gained, 0, 'làm lại vùng đã xong không cộng');

// 8) Qua vùng 2, 3 → mỗi vùng +30; chưa đủ 4 nên chưa có +200.
for (const z of [2, 3]) {
  const set = fishSet(z, 0);
  const r = applyAction(data, uid, { type: 'fish', zone: z, answers: answersFor(set) }, 'f7-' + z);
  assert.equal(r.gained, FISH_PIECE, `vùng ${z} +30`);
  assert.equal(r.bonus, 0, `vùng ${z} chưa đủ 4 → chưa thưởng cuối`);
}

// 9) Vùng 4 → +30 +200 = 230 trong một lần; rewardAt ghi.
const set4 = fishSet(4, 0);
const r4 = applyAction(data, uid, { type: 'fish', zone: 4, answers: answersFor(set4) }, 'f8');
assert.equal(r4.gained, FISH_PIECE + FISH_FINAL, 'vùng 4 = 30 + 200');
assert.equal(r4.bonus, FISH_FINAL, 'bonus cuối 200');
assert.ok(readState(data, uid).fish.rewardAt > 0, 'phải ghi rewardAt');

// Tổng điểm event = 320 đúng.
const state = readState(data, uid);
const evGain = 4 * FISH_PIECE + FISH_FINAL;
assert.equal(state.xp >= evGain, true, `ví phải >= ${evGain}`);

// 10) Gửi lặp với cùng actionId → không cộng đôi (idempotency của applyAction).
const dup = applyAction(data, uid, { type: 'fish', zone: 4, answers: answersFor(set4) }, 'f8');
assert.equal(dup.duplicate, true, 'gửi lặp cùng actionId phải là duplicate');
assert.equal(dup.gained, 0);

// 11) Cờ test: bỏ khoá tuần tự, vẫn không cộng đôi một vùng.
const uidT = 'u:fish-test';
data.users[uidT] = readState(data, uidT);
data.users[uidT].events = { fish: { on: Date.now(), data: { test: true } } };
const t3 = applyAction(data, uidT, { type: 'fish', zone: 3, answers: answersFor(fishSet(3, 0)) }, 'ft-1');
assert.equal(t3.passed, true, 'cờ test cho làm vùng 3 trước');
assert.equal(t3.gained, FISH_PIECE);
const t3again = applyAction(data, uidT, { type: 'fish', zone: 3, answers: answersFor(fishSet(3, 0)) }, 'ft-2');
assert.equal(t3again.gained, 0, 'cờ test không cộng đôi vùng đã xong');

// 12) Event khung ngày đã hết hạn → chặn.
const uidE = 'u:fish-expired';
data.users[uidE] = readState(data, uidE);
data.users[uidE].events = { fish: { on: Date.now() } };
data.config.eventWindows = { fish: { endAt: '2000-01-01' } };
assert.throws(() => applyAction(data, uidE, { type: 'fish', zone: 1, answers: answersFor(fishSet(1, 0)) }, 'fe-1'), /chưa mở/);
delete data.config.eventWindows;

// 13) Đáp án sai kiểu (không phải số nguyên) → chặn.
const bad = answersFor(fishSet(1, 0));
const firstId = Object.keys(bad)[0];
bad[firstId] = 9;
assert.throws(() => applyAction(data, uidT, { type: 'fish', zone: 1, answers: bad }, 'fb-1'), /Đáp án không hợp lệ|không khớp/);

// 14) REGRESSION: client cũ cộng thêm `try` sau mỗi lần trượt (server đã cộng trong state)
//     → client lệch +1, +2… Kiểm server KHÔNG kẹt: bộ của try-1/try/try+1 đều chấp nhận,
//     nên người chơi trượt nhiều lần vẫn gửi được. Nếu server chỉ nhận đúng `try` thì lần
//     trượt thứ N sẽ ra "Bộ câu trả lời không khớp lượt chơi này" và kẹt vĩnh viễn.
{
  const uidL = 'u:fish-drift';
  data.users[uidL] = readState(data, uidL);
  data.users[uidL].events = { fish: { on: Date.now() } };
  // Gửi bộ của try = serverTry + 1 (máy cũ giữ số lượt cao hơn) → phải được nhận.
  const r = applyAction(data, uidL, { type: 'fish', zone: 1, answers: wrongFor(fishSet(1, 1)) }, 'drift-1');
  assert.equal(r.passed, false);
  assert.equal(readState(data, uidL).fish.try[1], 1, 'trượt tăng try 1 lần (không nhân đôi)');
  // Bộ của try-1 cũng phải nhận (máy mới hơn server).
  const r2 = applyAction(data, uidL, { type: 'fish', zone: 1, answers: wrongFor(fishSet(1, 0)) }, 'drift-2');
  assert.equal(r2.passed, false, 'bộ của try-1 vẫn chấm được, không ném lỗi khớp');
}

// 15) REGRESSION: chỉ gửi MỘT PHẦN câu (hết tim/hết giờ giữa lượt) → tập con hợp lệ,
//     KHÔNG được tính là qua dù mọi câu gửi đều đúng (phải đủ 10 câu).
{
  const uidP = 'u:fish-partial';
  data.users[uidP] = readState(data, uidP);
  data.users[uidP].events = { fish: { on: Date.now() } };
  const set = fishSet(1, 0);
  const partial = answersFor(set.slice(0, 7));   // 7/7 đúng nhưng bỏ 3 câu
  const r = applyAction(data, uidP, { type: 'fish', zone: 1, answers: partial }, 'partial-1');
  assert.equal(r.passed, false, 'bỏ dở không được tính qua dù đúng hết câu đã gửi');
  assert.equal(r.gained, 0, 'bỏ dở ≠ điểm');
  assert.equal(readState(data, uidP).fish.done[1], undefined, 'bỏ dở không ghi done');
}

// 16) REGRESSION: state cũ/thiếu field — `fish` rỗng, `try` là mảng, `done` null,
//     `rewardAt` là timestamp (không bị num() cap 1e7 cắt).
{
  const uidN = 'u:fish-norm';
  data.users[uidN] = { events: { fish: { on: Date.now() } }, fish: { done: null, try: [], rewardAt: Date.now() } };
  const st = readState(data, uidN);
  assert.deepEqual(st.fish.done, {}, 'done null → {}');
  assert.deepEqual(st.fish.try, {}, 'try mảng → {}');
  assert.equal(st.fish.rewardAt > 1e7, true, 'rewardAt giữ nguyên timestamp, không bị cap 1e7');
}

// 17) REGRESSION: user khác gọi action — mỗi user có state riêng, không ăn ké điểm.
{
  const uidA = 'u:fish-ownA', uidB = 'u:fish-ownB';
  for (const u of [uidA, uidB]) { data.users[u] = readState(data, u); data.users[u].events = { fish: { on: Date.now() } }; }
  applyAction(data, uidA, { type: 'fish', zone: 1, answers: answersFor(fishSet(1, 0)) }, 'own-a');
  const stB = readState(data, uidB);
  assert.equal(stB.fish.done[1], undefined, 'B không được thừa hưởng done của A');
  assert.equal(stB.xp, 0, 'B không có điểm');
}

// 18) REGRESSION: client không thể tự khai điểm — server bỏ qua mọi field điểm client gửi.
{
  const uidC = 'u:fish-cheat';
  data.users[uidC] = readState(data, uidC);
  data.users[uidC].events = { fish: { on: Date.now() } };
  const r = applyAction(data, uidC, {
    type: 'fish', zone: 1, answers: answersFor(fishSet(1, 0)),
    gained: 999999, xp: 999999, passed: true, pts: 999999,
  }, 'cheat-1');
  assert.equal(r.gained, FISH_PIECE, 'chỉ cộng đúng 30, không nhận điểm client khai');
  assert.equal(readState(data, uidC).xp, FISH_PIECE);
}

console.log('fish-selftest: OK');

