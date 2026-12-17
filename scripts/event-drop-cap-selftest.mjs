// LUẬT TOÀN CỤC (sếp chốt 2026-12-16, 951667255/256): MỌI event/mở quà random TUYỆT ĐỐI
// KHÔNG BAO GIỜ ra vật phẩm >= 800 điểm; quà >= 200 điểm rơi rất thấp (200–499 ~2–3%,
// 500–799 <1%). Quà >= 800 chỉ đạt qua cày điểm/streak (đổi shop). Selftest mô phỏng
// lớn mọi đường rơi quà.
// Chạy: node scripts/event-drop-cap-selftest.mjs
import assert from 'node:assert/strict';
import { DEFAULT_REWARDS, MYSTERY_BOXES, rollMysteryBox } from '../js/rewards.js';
import { DROP_HARD_CAP, DROP_RARE_MIN, DROP_MID_MIN, fromBox } from '../js/mystery-box.js';
import { LANDMARK_GIFTS, REGION_PIECES, newData, applyAction, readState, vnToday } from './local-state.mjs';
import { TET_LIXI_TABLE, tetLixiOffer, tetLixiRoll, TET_LIXI_COUNT } from '../js/tet-lixi.js';

const N = 100000; // mỗi hộp 100k lượt
const cap = (r) => Number(r?.originalCost ?? r?.cost) || 0;

// 0) Hằng số luật toàn cục.
assert.equal(DROP_HARD_CAP, 800);
assert.equal(DROP_RARE_MIN, 500);
assert.equal(DROP_MID_MIN, 200);
// fromBox chặn mọi món >= 800 kể cả khi admin đặt giá gốc cao.
assert.equal(fromBox({ id: 'x', cost: 801 }), false, 'fromBox phải chặn > 800');
assert.equal(fromBox({ id: 'x', cost: 800 }), false, 'mức 800 BỊ CẤM (>=800)');
assert.equal(fromBox({ id: 'x', cost: 799 }), true, 'dưới 800 mới được (hiếm)');
assert.equal(fromBox({ id: 'x', cost: 500, originalCost: 800 }), false, 'originalCost >= 800 phải chặn');
assert.equal(fromBox({ id: 'x', cost: 700, tierOnly: true }), false, 'tierOnly không bao giờ rơi');

// 1) Mô phỏng 100k lượt mỗi hộp ở cấp cao nhất (maxCost 20760): 0 lần >= 800,
//    >=200 rơi rất thấp (200–499 ~2–3%, 500–799 <1%).
for (const box of MYSTERY_BOXES) {
  let forbid = 0, over500 = 0, mid = 0, sum = 0, max = 0;
  for (let i = 0; i < N; i++) {
    const r = rollMysteryBox(box.cost, DEFAULT_REWARDS, { boxId: box.id, activeDays: 300, streak: 300, maxCost: 20760 });
    const c = Number(r.cost);
    if (c >= DROP_HARD_CAP) forbid++;
    else if (c >= DROP_RARE_MIN) over500++;
    else if (c >= DROP_MID_MIN) mid++;
    if (c > max) max = c;
    sum += c;
  }
  assert.equal(forbid, 0, `${box.id}: ${forbid} lần rơi quà >= 800 điểm (LUẬT: tuyệt đối 0)`);
  assert.ok(max < 800, `${box.id}: max rơi ${max} >= 800`);
  const rareRate = over500 / N, midRate = mid / N;
  assert.ok(rareRate <= 0.012, `${box.id}: tỉ lệ 500–799 là ${(rareRate * 100).toFixed(2)}%, phải <1%`);
  assert.ok(rareRate > 0, `${box.id}: tỉ lệ 500–799 phải >0 để còn cơ hội`);
  assert.ok(midRate <= 0.035, `${box.id}: tỉ lệ 200–499 là ${(midRate * 100).toFixed(2)}%, phải ~2–3%`);
  assert.ok(midRate >= 0.015, `${box.id}: tỉ lệ 200–499 quá thấp (${(midRate * 100).toFixed(2)}%)`);
  assert.ok(sum / N < box.cost, `${box.id}: EV ${(sum / N).toFixed(1)} phải < giá hộp ${box.cost}`);
  console.log(`  ${box.id.padEnd(17)} EV ${(sum / N).toFixed(1).padStart(6)} / ${box.cost}  200-499 ${(midRate * 100).toFixed(2)}%  500-799 ${(rareRate * 100).toFixed(2)}%  >=800 0  max ${max}`);
}

// 2) Mọi mức maxCost / activeDays khác nhau vẫn 0 lần >= 800.
for (const maxCost of [300, 800, 1500, 2350, 5000, 16400, 20760]) {
  for (const days of [0, 30, 90, 365]) {
    for (const box of MYSTERY_BOXES) {
      for (let i = 0; i < 2000; i++) {
        const r = rollMysteryBox(box.cost, DEFAULT_REWARDS, { boxId: box.id, activeDays: days, streak: days, maxCost });
        assert.ok(r.cost < DROP_HARD_CAP, `${box.id} maxCost=${maxCost} days=${days}: rơi ${r.id} ${r.cost}`);
        assert.ok(r.cost <= maxCost, `${box.id} maxCost=${maxCost}: rơi ${r.id} ${r.cost} vượt trần cấp`);
      }
    }
  }
}

// 3) Danh mục cố tình toàn món đắt (>=800): hộp không bao giờ trả >=800; toàn >=800
//    thì báo lỗi thay vì rơi quà cấm.
{
  const eliteOnly = [{ id: 'a', name: 'A', cost: 800 }, { id: 'b', name: 'B', cost: 20760 }];
  assert.throws(() => rollMysteryBox(300, eliteOnly, { boxId: 'mystery-box', activeDays: 300, streak: 300, maxCost: 20760 }), /Danh mục quà trống/, 'toàn >=800 phải từ chối, không rơi bừa');
  const midOnly = [{ id: 'm', name: 'M', cost: 700 }, { id: 'n', name: 'N', cost: 799 }];
  for (let i = 0; i < 5000; i++) {
    const r = rollMysteryBox(300, midOnly, { boxId: 'mystery-box', activeDays: 300, streak: 300, maxCost: 20760 });
    assert.ok(r.cost < 800, 'danh mục toàn 500–799 vẫn không vượt 800');
  }
}

// 4) Vùng đất báu vật: MỌI quà địa danh (đường bức tranh, tất định) ≤ 500 điểm.
{
  const byId = new Map(DEFAULT_REWARDS.map((r) => [r.id, r]));
  const ids = Object.keys(LANDMARK_GIFTS);
  assert.equal(ids.length, Object.keys(REGION_PIECES).length, 'mọi địa danh đều có quà');
  for (const id of ids) {
    const it = byId.get(LANDMARK_GIFTS[id]);
    assert.ok(it, `${id}: quà không có trong danh mục`);
    assert.ok(it.cost < 200, `${id}: quà ${it.id} = ${it.cost} điểm, quà địa danh phải < 200`);
  }
  // Mở bức tranh thật qua applyAction cho tất cả địa danh (user test): mọi đơn cost ≤ 500 và
  // đơn cũ không bị xoá/xếp lại.
  const d = newData();
  const u = 'u:dropcap';
  d.users[u] = readState(d, u);
  d.users[u].events = { treasure_land: { on: Date.now(), data: { all: true } } };
  d.users[u].redemptions = [{ rid: 'gift-sapa', rewardId: 'earbuds', name: 'Tai nghe nhét tai', icon: '🎵', cost: 0, landmarkId: 'sapa', at: 1, fulfilled: false, fulfilledAt: 0 }];
  for (const id of ids) {
    if (id === 'sapa') continue;
    const out = applyAction(d, u, { type: 'region', kind: 'painting', landmarkId: id }, `p-${id}`);
    assert.ok(!out.gift || byId.get(out.gift.rewardId).cost < 800, `${id}: gift ${out.gift?.rewardId} >= 800`);
  }
  const st = readState(d, u);
  const legacy = st.redemptions.find((o) => o.rid === 'gift-sapa');
  assert.ok(legacy && legacy.rewardId === 'earbuds', 'đơn cũ của user (earbuds 700) phải giữ nguyên, không thu hồi');
  for (const o of st.redemptions) {
    const c = byId.get(o.rewardId)?.cost ?? 0;
    if (o.rid === 'gift-sapa') continue; // đơn cũ trước luật: giữ nguyên
    assert.ok(c < 800, `đơn mới ${o.rid} = ${o.rewardId} ${c} >= 800`);
  }
}

// 4b) Mô phỏng 100k lần mở tranh (32 địa danh × nhiều mốc thời gian): 0 >=800,
//     200–499 ~2.5%, 500–799 ~0.5%, phần lớn (< 200) ~97%.
{
  const byId = new Map(DEFAULT_REWARDS.map((r) => [r.id, r]));
  const ids = Object.keys(LANDMARK_GIFTS);
  let cheap = 0, mid = 0, rare = 0, forbidden = 0, n = 0;
  const N = 100000;
  for (let i = 0; i < N; i++) {
    const id = ids[i % ids.length];
    const d = newData();
    const u = 'u:sim' + i;
    d.users[u] = readState(d, u);
    d.users[u].events = { treasure_land: { on: 1, data: { all: true } } };
    // mốc painting khác nhau để seed đổi
    const out = applyAction(d, u, { type: 'region', kind: 'painting', landmarkId: id }, 'p-' + i);
    const c = out.gift ? byId.get(out.gift.rewardId).cost : 0;
    n++;
    if (c >= 800) forbidden++;
    else if (c >= 500) rare++;
    else if (c >= 200) mid++;
    else cheap++;
  }
  const pct = (x) => (x / n * 100).toFixed(2) + '%';
  assert.equal(forbidden, 0, `mở tranh: ${forbidden} lần rơi quà >= 800 (CẤM TUYỆT ĐỐI)`);
  assert.ok(rare / n <= 0.01, `mở tranh: 500–799 là ${pct(rare)}, phải ≤1%`);
  assert.ok(rare / n > 0, 'mở tranh: 500–799 phải >0 để còn cơ hội');
  assert.ok(mid / n <= 0.035 && mid / n >= 0.015, `mở tranh: 200–499 là ${pct(mid)}, phải ~2.5%`);
  assert.ok(cheap / n >= 0.95, `mở tranh: quà <200 ${pct(cheap)}, phải phần lớn (≥95%)`);
  console.log(`  mo tranh ${n} luot: <200 ${pct(cheap)}  200-499 ${pct(mid)}  500-799 ${pct(rare)}  >=800 0`);
}

// 5) Hộp bí ẩn đi qua applyAction thật (mua hộp ở cấp cao nhất, 1500 lượt mỗi hộp):
//    không có đơn nào >= 800, tỉ lệ >= 200 rất thấp.
for (const box of MYSTERY_BOXES) {
  const d = newData();
  const u = `u:box-${box.id}`;
  d.users[u] = readState(d, u);
  d.users[u].xp = 1e7; d.users[u].activeDays = 999; d.users[u].streak = 999;
  let over200 = 0, forbid = 0, n = 1500;
  for (let i = 0; i < n; i++) {
    const out = applyAction(d, u, { type: 'buy', rewardId: box.id }, `b-${i}`);
    const cost = Number(out.state.redemptions.at(-1).cost);
    if (cost >= 800) forbid++;
    if (cost >= 200) over200++;
  }
  assert.equal(forbid, 0, `${box.id}: applyAction rơi ${forbid} lần >= 800`);
  assert.ok(over200 / n <= 0.06, `${box.id}: applyAction tỉ lệ >=200 ${(over200 / n * 100).toFixed(2)}% quá cao`);
}

// 6) Hộp đổi đời (claimLifeBox — dùng chung rollMysteryBox luxe): mô phỏng 2000 lượt
//    qua đúng hàm — 0 >= 800. (Đi đường mua luxe ở mục 5; ở đây kiểm thêm danh mục thật.)
for (let i = 0; i < 2000; i++) {
  const r = rollMysteryBox(1700, DEFAULT_REWARDS, { boxId: 'mystery-box-luxe', activeDays: 0, streak: 0, maxCost: 20760 });
  assert.ok(r.cost < 800, `life box rơi ${r.id} ${r.cost} >= 800`);
}

// 7) Tết lì xì: mọi offer quà đều < 200 điểm (hiện ≤ 160) — không bao giờ >= 800.
{
  const byId = new Map(DEFAULT_REWARDS.map((r) => [r.id, r]));
  const offered = new Set(TET_LIXI_TABLE.filter((o) => o.kind === 'gift').map((o) => o.offer));
  assert.ok(offered.size > 0, 'phải có ít nhất 1 offer quà lì xì');
  for (const id of offered) {
    const it = byId.get(id);
    assert.ok(tetLixiOffer(id), `offer ${id} thiếu khai báo`);
    assert.ok(it && it.cost < 200, `lì xì offer ${id} = ${it?.cost} >= 200`);
  }
  // Quét toàn bộ seed thật (user giả × mốc × 12 bao): 0 gift >= 200.
  let gifts = 0;
  for (let u = 0; u < 200; u++) {
    for (let idx = 0; idx < TET_LIXI_COUNT; idx++) {
      const roll = tetLixiRoll(`u:sim${u}|on1|${idx}`);
      if (roll.kind === 'gift') {
        gifts++;
        const it = byId.get(roll.offer);
        assert.ok(it && it.cost < 200, `lì xì rơi ${roll.offer} ${it?.cost}`);
      }
    }
  }
  assert.ok(gifts > 20, 'mô phỏng phải có gift để kiểm');
}

// 8) Catalog: không món nào >= 800 được lọt vào từ box (fromBox false cho mọi món >= 800).
for (const r of DEFAULT_REWARDS) {
  if (r.mystery) continue;
  if (cap(r) >= 800) assert.equal(fromBox(r), false, `${r.id} (${r.cost}) vẫn lọt fromBox`);
}

// 9) Bán lại quà (sếp chốt 2026-12-16, 951667234): quà MIỄN PHÍ (cost 0, event/địa danh)
//    bán được 30% giá niêm yết danh mục (không còn sàn 1 điểm); đơn thường giữ 60%.
{
  const byId = new Map(DEFAULT_REWARDS.map((r) => [r.id, r]));
  const d = newData();
  const u = 'u:selltest';
  d.users[u] = readState(d, u);
  d.users[u].xp = 100;
  d.users[u].events = { treasure_land: { on: 1, data: { all: true } } };
  const out = applyAction(d, u, { type: 'region', kind: 'painting', landmarkId: 'sondoong' }, 'sp-1');
  const rid = out.gift.rid;
  const catalogCost = byId.get(out.gift.rewardId).cost;
  const sold = applyAction(d, u, { type: 'sell', rid }, 'sp-2');
  const want = Math.max(1, Math.round(catalogCost * 0.3));
  assert.equal(sold.gained, want, `quà event ${rid} (giá niêm yết ${catalogCost}) phải bán được 30% = ${want}, thực tế ${sold.gained}`);
  assert.notEqual(sold.gained, 1 === want ? 0 : 1, 'không còn sàn 1 điểm cho quà miễn phí có giá');
  const st = readState(d, u);
  assert.equal(st.redemptions.find((o) => o.rid === rid).refund, want);
  // Đơn thường (mua bằng điểm) vẫn hoàn 60%.
  d.users[u].xp = 10000;
  const buy = applyAction(d, u, { type: 'buy', rewardId: 'socks' }, 'sp-3');
  const ord = buy.state.redemptions.at(-1);
  const sold2 = applyAction(d, u, { type: 'sell', rid: ord.rid }, 'sp-4');
  assert.equal(sold2.gained, Math.max(1, Math.round(ord.cost * 0.6)), 'đơn thường vẫn hoàn 60%');
  // Món không có giá niêm yết (admin xoá khỏi danh mục) → báo lỗi, không hoàn 1 điểm bừa.
  const st2 = readState(d, u);
  st2.redemptions.push({ rid: 'gift-ghost', rewardId: 'khong-co', name: 'Ghost', icon: '👻', cost: 0, at: 1, fulfilled: false });
  d.users[u] = st2;
  assert.throws(() => applyAction(d, u, { type: 'sell', rid: 'gift-ghost' }, 'sp-5'), /không có giá niêm yết/, 'quà free không có giá danh mục bị chặn');
  // Sếp chốt 951667237: quà mở từ hộp bí ẩn bán lại 30% giá niêm yết món, không lời hơn giá hộp.
  const boxIds = [['mystery-box', 300], ['mystery-box-plus', 800], ['mystery-box-luxe', 1700]];
  d.users[u].activeDays = 999;
  const realNow = Date.now;
  let fakeNow = realNow();
  Date.now = () => fakeNow++; // rid duy nhất mỗi vòng (order-<ms>-<rand>)
  try {
  for (const [boxId, boxCost] of boxIds) {
    for (let i = 0; i < 300; i++) {
      d.users[u].xp = 5000;
      const b = applyAction(d, u, { type: 'buy', rewardId: boxId }, `sb-${boxId}-${i}`);
      const bo = b.state.redemptions.at(-1);
      assert.ok(bo.boxCost === boxCost, `${boxId}: boxCost=${boxCost}`);
      const itemCost = byId.get(bo.rewardId)?.cost || bo.cost;
      const s = applyAction(d, u, { type: 'sell', rid: bo.rid }, `sb-${boxId}-${i}-sell`);
      const wantBox = Math.max(1, Math.round(itemCost * 0.3));
      assert.equal(s.gained, wantBox, `${boxId} ra ${bo.rewardId} (${itemCost}) phải bán 30% = ${wantBox}, thực tế ${s.gained}`);
      assert.ok(s.gained < boxCost, `${boxId}: refund ${s.gained} không được >= giá hộp ${boxCost}`);
    }
  }
  } finally { Date.now = realNow; }
}

console.log(`event-drop-cap-selftest: OK (${N} lượt/hộp, 0 lần >=800 trên mọi đường rơi quà; vnToday=${vnToday()})`);
