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
// 9) Vùng 3: id v3* thuộc vùng 3; vùng 2 mở KHÔNG mở luôn vùng 3; chặn cả 2 phía.
assert.equal(regionOf('v3cuchi'), 'v3');
assert.equal(regionSet(uid, 'v3pacbo', 0).length, VUNG1_POOL.v3pacbo.pieces, 'vùng 3 có bộ câu riêng');
{
  const d3 = newData();
  d3.users['u:v3'] = readState(d3, 'u:v3');
  d3.users['u:v3'].events = { treasure_land: { on: Date.now(), data: { regions: { v1: Date.now(), v2: Date.now() } } } };
  const ids = regionSet('u:v3', 'v3dongloc', 0);
  assert.throws(() => applyAction(d3, 'u:v3', { type: 'region', kind: 'story', landmarkId: 'v3dongloc', answers: {} }, 'c1'), /Vùng này chưa mở/);
  assert.throws(() => applyAction(d3, 'u:v3', { type: 'region', kind: 'painting', landmarkId: 'v3dongloc' }, 'c2'), /Vùng này chưa mở/);
  d3.users['u:v3'].events.treasure_land.data.regions.v3 = Date.now();
  const r3 = applyAction(d3, 'u:v3', { type: 'region', kind: 'story', landmarkId: 'v3dongloc', answers: answersFor(ids, 0) }, 'c3');
  assert.equal(r3.passed, true, 'mở vùng 3 thì chấm được địa danh vùng 3');
  assert.equal(r3.gained, 30);
  assert.equal(applyAction(d3, 'u:v3', { type: 'region', kind: 'painting', landmarkId: 'v3dongloc' }, 'c4').gained, 20);
  d3.users['u:v3'].events = {};
  assert.throws(() => applyAction(d3, 'u:v3', { type: 'region', kind: 'story', landmarkId: 'v3pacbo', answers: {} }, 'c5'), /chưa mở/);
}
// Mọi địa danh trong REGION_PIECES phải có bộ câu riêng, và mọi vùng trong dữ liệu phải
// khớp số mảnh — bắt lỗi lệch giữa js/vung-data.js, pool và REGION_PIECES.
{
  const { REGION_PIECES } = await import('./local-state.mjs');
  for (const [id, pieces] of Object.entries(REGION_PIECES)) {
    assert.ok(VUNG1_POOL[id], `${id} thiếu trong pool`);
    assert.equal(VUNG1_POOL[id].pieces, pieces, `${id} lệch số mảnh`);
  }
  for (const id of Object.keys(VUNG1_POOL)) assert.ok(REGION_PIECES[id], `${id} thiếu trong REGION_PIECES`);
}
// 10) Dung sai 1 lượt: app cũ tăng tries thêm 1 sau mỗi lần trượt (bug Sơn Đoòng), máy thứ
// hai có thể giữ số lượt cũ. Bộ câu lệch đúng 1 phải chấm được; lệch 2 thì vẫn chặn.
{
  const d4 = newData();
  d4.users['u:tol'] = readState(d4, 'u:tol');
  d4.users['u:tol'].events = { treasure_land: { on: Date.now(), data: { regions: { v1: Date.now() } } } };
  const t0 = regionSet('u:tol', 'sondoong', 0);
  const res1 = applyAction(d4, 'u:tol', { type: 'region', kind: 'story', landmarkId: 'sondoong', answers: answersFor(t0, t0.length) }, 't1');
  assert.equal(res1.passed, false, 'lượt 0 trượt');
  assert.equal(readState(d4, 'u:tol').regionTry.sondoong, 1);
  // Server đang ở lượt 1. Client cũ gửi bộ của lượt 2 → vẫn chấm được.
  const t2 = regionSet('u:tol', 'sondoong', 2);
  const res2 = applyAction(d4, 'u:tol', { type: 'region', kind: 'story', landmarkId: 'sondoong', answers: answersFor(t2, 0) }, 't2');
  assert.equal(res2.passed, true, 'bộ câu lệch 1 lượt vẫn chấm được');
  assert.equal(res2.gained, 30);
  // Bộ câu lệch 2 lượt (máy cũ hơn hẳn) → vẫn chặn.
  d4.users['u:tol'].regionTry = { ...d4.users['u:tol'].regionTry, sapa: 3 };
  assert.throws(() => applyAction(d4, 'u:tol', { type: 'region', kind: 'story', landmarkId: 'sapa', answers: answersFor(regionSet('u:tol', 'sapa', 1), 0) }, 't3'), /không khớp/);
}

// 11) Migrate mô hình cũ state.event = {v1} -> events.treasure_land, không mất dữ liệu.
const legacyData = newData();
legacyData.users['u:old'] = { event: { v1: 1234 }, xp: 0 };
const migrated = readState(legacyData, 'u:old');
assert.equal(migrated.event, undefined, 'bỏ khoá cũ');
assert.equal(migrated.events.treasure_land.on, 1234, 'giữ mốc bật');
assert.equal(migrated.events.treasure_land.data.regions.v1, 1234, 'giữ vùng đã mở');

console.log('OK — region: ngưỡng 70%, xoay bộ câu theo seed+lượt, chống gửi bộ đáp án tự chế, +30/+20 idempotent');

// 12) Mảnh ghép + câu chuyện đặc biệt: mỗi địa danh xong rơi 1 mảnh; đủ bộ vùng → +200;
// đủ mọi vùng đang có dữ liệu → +1000. Gọi lại/replay không cộng đôi.
{
  const { REGION_PIECES, REGION_SPECIAL, REGION_ALL_SPECIAL, REGION_IDS } = await import('./local-state.mjs');
  const byRegion = {};
  for (const id of Object.keys(REGION_PIECES)) (byRegion[regionOf(id)] ||= []).push(id);
  const play = (d, uid, id) => applyAction(d, uid, { type: 'region', kind: 'story', landmarkId: id, answers: answersFor(regionSet(uid, id, 0), 0) }, `p-${id}`);

  const d5 = newData();
  const u5 = 'u:pieces';
  d5.users[u5] = readState(d5, u5);
  d5.users[u5].events = { treasure_land: { on: Date.now(), data: { regions: Object.fromEntries(REGION_IDS.map((r) => [r, Date.now()])) } } };
  const v1ids = byRegion.v1;
  let last;
  for (const id of v1ids) last = play(d5, u5, id);
  const st5 = readState(d5, u5);
  const td = st5.events.treasure_land.data;
  assert.deepEqual(td.pieces.v1, v1ids, 'mỗi địa danh rơi đúng 1 mảnh, đúng thứ tự');
  assert.ok(td.storyDone.v1, 'đủ bộ vùng 1 → mở câu chuyện đặc biệt');
  assert.equal(last.piece.storyOpened, true, 'lượt cuối báo mở chuyện vùng');
  assert.equal(last.bonus >= REGION_SPECIAL, true, 'lượt cuối có thưởng chuyện vùng');
  // Mọi vùng đang có dữ liệu xong → +1000 đúng 1 lần.
  for (const r of REGION_IDS.slice(1)) for (const id of byRegion[r]) play(d5, u5, id);
  const td2 = readState(d5, u5).events.treasure_land.data;
  assert.ok(td2.allStoryDone, 'đủ mọi vùng → allStoryDone');
  // Replay toàn bộ: không cộng thêm mảnh/điểm.
  const before = readState(d5, u5).xp;
  for (const id of Object.keys(REGION_PIECES)) {
    const r = applyAction(d5, u5, { type: 'region', kind: 'story', landmarkId: id, answers: answersFor(regionSet(u5, id, 0), 0) }, `again-${id}`);
    assert.equal(r.gained, 0, `${id} gọi lại không cộng điểm`);
  }
  assert.equal(readState(d5, u5).xp, before, 'replay không đổi điểm');
  assert.equal(readState(d5, u5).events.treasure_land.data.pieces.v1.length, v1ids.length, 'mảnh không nhân đôi');
  // Điểm chuyện vùng đúng 1 lần (không phải mỗi lần vào).
  const td3 = readState(d5, u5).events.treasure_land.data;
  assert.equal(typeof td3.storyDone.v1, 'number', 'storyDone lưu mốc thời gian');
  assert.equal(typeof td3.allStoryDone, 'number', 'allStoryDone lưu mốc thời gian');

  // Vùng 2 xong riêng không được thưởng 1000 khi vùng 3 chưa xong.
  const d6 = newData();
  const u6 = 'u:pieces2';
  d6.users[u6] = readState(d6, u6);
  d6.users[u6].events = { treasure_land: { on: Date.now(), data: { regions: { v1: Date.now(), v2: Date.now() } } } };
  for (const id of byRegion.v1) play(d6, u6, id);
  for (const id of byRegion.v2) play(d6, u6, id);
  assert.equal(readState(d6, u6).events.treasure_land.data.allStoryDone, undefined, 'chưa đủ mọi vùng thì chưa thưởng 1000');
  assert.ok(readState(d6, u6).events.treasure_land.data.pieces.v2, 'vùng 2 có bộ mảnh riêng');
}

console.log('OK — mảnh ghép: 1 mảnh/địa danh, +200/vùng, +1000 đủ mọi vùng, idempotent');

// 13) Vùng 4 (Mắt Biển): id v4* thuộc vùng 4; mở v1..v3 KHÔNG mở v4; pool khớp số mảnh.
{
  const { REGION_PIECES } = await import('./local-state.mjs');
  const d7 = newData();
  const u7 = 'u:v4';
  d7.users[u7] = readState(d7, u7);
  d7.users[u7].events = { treasure_land: { on: Date.now(), data: { regions: { v1: Date.now(), v2: Date.now(), v3: Date.now() } } } };
  assert.equal(regionOf('v4culaocham'), 'v4');
  assert.equal(regionOf('v4nhathang'), 'v4');
  assert.throws(() => applyAction(d7, u7, { type: 'region', kind: 'story', landmarkId: 'v4lyson', answers: {} }, 'd1'), /Vùng này chưa mở/, 'chưa mở v4 thì chặn');
  assert.throws(() => applyAction(d7, u7, { type: 'region', kind: 'painting', landmarkId: 'v4lyson' }, 'd2'), /Vùng này chưa mở/, 'chặn cả bức tranh');
  d7.users[u7].events.treasure_land.data.regions.v4 = Date.now();
  for (const id of ['v4culaocham', 'v4condao', 'v4lyson', 'v4phuquoc', 'v4nhathang']) {
    assert.ok(VUNG1_POOL[id], `${id} có pool`);
    assert.equal(VUNG1_POOL[id].pieces, REGION_PIECES[id], `${id} khớp số mảnh`);
    assert.ok(VUNG1_POOL[id].qs.length >= 16, `${id} đủ câu để xoay vòng`);
    const rr = applyAction(d7, u7, { type: 'region', kind: 'story', landmarkId: id, answers: answersFor(regionSet(u7, id, 0), 0) }, `e-${id}`);
    assert.equal(rr.passed, true, `${id} chấm được khi mở v4`);
    assert.ok(rr.gained >= 30, `${id} cộng ít nhất 30 (địa danh cuối vùng cộng thêm 200)`);
    assert.equal(applyAction(d7, u7, { type: 'region', kind: 'painting', landmarkId: id }, `f-${id}`).gained, 20);
  }
  const v4data = readState(d7, u7).events.treasure_land.data;
  assert.equal(v4data.pieces.v4.length, 5, 'vùng 4 rơi đủ 5 mảnh');
  assert.ok(v4data.storyDone.v4, 'đủ bộ vùng 4 → mở câu chuyện đặc biệt');
  assert.equal(v4data.allStoryDone, undefined, 'mới 4 vùng thì chưa thưởng 1000');
}
// 14) Dữ liệu vùng 4 phải có trong js/vung-data.js, đúng id + số mảnh + môn.
{
  const { REGION_PIECES: RP } = await import('./local-state.mjs');
  const src = (await import('node:fs')).readFileSync(new URL('../js/vung-data.js', import.meta.url), 'utf8');
  const m = src.match(/v4: \{[\s\S]*?\n  \},/);
  assert.ok(m, 'js/vung-data.js có khối v4');
  for (const id of ['v4culaocham', 'v4condao', 'v4lyson', 'v4phuquoc', 'v4nhathang']) {
    const at = m[0].indexOf(`id:'${id}'`);
    assert.ok(at > -1, `${id} có trong dữ liệu vùng 4`);
    const next = m[0].indexOf(`id:'v4`, at + 4);
    const block = m[0].slice(at, next > -1 ? next : m[0].length);
    assert.ok(block.includes(`pieces:${RP[id]},`), `${id} khai đúng số mảnh`);
    assert.ok(/sub:'(math|physics|english)'/.test(block), `${id} khai đúng môn`);
  }
}

console.log('OK — vùng 4: chặn khi chưa mở, chấm +30/+20, pool khớp, đủ 5 mảnh → chuyện vùng');

// 15) Quà thật của địa danh: mở bức tranh → đúng 1 đơn trong redemptions, mở lại vẫn 1.
{
  const { LANDMARK_GIFTS, applyAction: act, readState: rd, REGION_PIECES } = await import('./local-state.mjs');
  const catalog = new Set((await import('../js/rewards.js')).DEFAULT_REWARDS.map((r) => r.id));
  for (const [id, g] of Object.entries(LANDMARK_GIFTS)) {
    assert.ok(REGION_PIECES[id], `${id} có quà nhưng không phải địa danh`);
    assert.ok(catalog.has(g), `${id}: quà ${g} không có trong danh mục`);
  }
  assert.equal(Object.keys(LANDMARK_GIFTS).length, Object.keys(REGION_PIECES).length, 'mọi địa danh đều có quà');
  // LUẬT TOÀN CỤC 2026-12-16: quà địa danh không bao giờ > 500 điểm (trước đây có 550/700/800/1600).
  const { DEFAULT_REWARDS: giftCatalog } = await import('../js/rewards.js');
  const costOf = new Map(giftCatalog.map((r) => [r.id, r.cost]));
  for (const [id, gid] of Object.entries(LANDMARK_GIFTS)) {
    assert.ok(costOf.get(gid) < 200, `quà địa danh ${id} (${gid}) = ${costOf.get(gid)} điểm, phải < 200`);
  }
  // js/vung-data.js (khai báo hiển thị) phải khớp bản sao server.
  const src = (await import('node:fs')).readFileSync(new URL('../js/vung-data.js', import.meta.url), 'utf8');
  const g = {}; new Function('window', src)(g);
  for (const lm of Object.values(g.VUNG_REGIONS).flatMap((r) => r.landmarks)) {
    assert.equal(lm.gift, LANDMARK_GIFTS[lm.id], `${lm.id}: gift trong vung-data lệch server`);
    assert.ok(lm.reward, `${lm.id} thiếu chuỗi quà hiển thị`);
  }

  const d = newData();
  const u = 'u:gift';
  d.users[u] = readState(d, u);
  d.users[u].events = { treasure_land: { on: Date.now(), data: { regions: { v1: Date.now(), v2: Date.now(), v3: Date.now(), v4: Date.now() } } } };
  const open = (id, key) => act(d, u, { type: 'region', kind: 'painting', landmarkId: id }, key);

  const r1 = open('sondoong', 'g1');
  assert.equal(r1.gained, 20, 'bức tranh vẫn cộng +20');
  assert.ok(r1.gift?.rewardId, 'trả quà về app để chạy hiệu ứng');
  assert.ok(costOf.get(r1.gift?.rewardId) < 200, 'quà địa danh phần lớn < 200 điểm');
  assert.equal(r1.gift?.rid, 'gift-sondoong');
  let orders = rd(d, u).redemptions.filter((o) => o.landmarkId === 'sondoong');
  assert.equal(orders.length, 1, 'mở bức tranh tạo đúng 1 đơn quà');
  assert.equal(orders[0].rewardId, r1.gift?.rewardId);
  assert.equal(orders[0].cost, 0, 'quà đặc biệt không trừ điểm');
  assert.equal(orders[0].fulfilled, false, 'chờ admin gửi');

  const r2 = open('sondoong', 'g2');   // gọi lại (kể cả actionId khác)
  assert.equal(r2.gained, 0, 'mở lại không cộng điểm');
  assert.equal(r2.gift, null, 'mở lại không báo quà mới');
  orders = rd(d, u).redemptions.filter((o) => o.landmarkId === 'sondoong');
  assert.equal(orders.length, 1, 'mở lại không sinh đơn thứ 2');

  // Đơn bị cắt khỏi giỏ (quá 200 đơn) thì lần mở lại tạo lại đúng rid — vẫn 1 đơn/địa danh.
  const st = rd(d, u);
  st.redemptions = st.redemptions.filter((o) => o.landmarkId !== 'sondoong');
  st.regions.sondoong = { ...st.regions.sondoong, painting: 0 };   // coi như chưa mở
  d.users[u] = st;
  const r3 = open('sondoong', 'g3');
  assert.equal(r3.gained, 20);
  orders = rd(d, u).redemptions.filter((o) => o.landmarkId === 'sondoong');
  assert.equal(orders.length, 1, 'đơn mất thì tạo lại đúng một đơn');
  assert.equal(orders[0].rid, 'gift-sondoong', 'rid cố định theo địa danh');

  // Mỗi địa danh một đơn riêng — không gộp, không nhân đôi khi chơi cả vùng.
  for (const id of ['sapa', 'thanhho', 'ghenh', 'babie', 'bautrang']) open(id, `v1-${id}`);
  orders = rd(d, u).redemptions;
  assert.equal(orders.length, 6, 'vùng 1: 6 địa danh → 6 đơn');
  assert.equal(new Set(orders.map((o) => o.rid)).size, 6, 'rid không trùng');
}
console.log('OK — quà thật: 1 đơn/địa danh, mở lại không nhân đôi, gift khớp vung-data');
