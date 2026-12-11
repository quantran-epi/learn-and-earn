// Kiểm bảng quà bao lì xì Tết: 12 bao, mọi giải thưởng < 300, càng cao càng hiếm,
// có cả rỗng / điểm / quà tiền mặt; quay TẤT ĐỊNH và phân bố thực tế khớp trọng số.
// Chạy: node scripts/tet-lixi-selftest.mjs   (không đụng scripts/data.json)
import assert from 'node:assert/strict';
import { TET_LIXI_COUNT, TET_LIXI_TABLE, TET_LIXI_WEIGHT, TET_LIXI_OFFERS, tetLixiRoll, tetLixiOffer, tetLixiIndexOk } from '../js/tet-lixi.js';
import { DEFAULT_REWARDS as REWARDS } from '../js/rewards.js';

// 1) Hình dạng bảng.
assert.equal(TET_LIXI_COUNT, 12, 'cảnh dựng đúng 12 bao');
assert.ok(TET_LIXI_TABLE.every((o) => o.w > 0), 'trọng số phải dương');
assert.equal(TET_LIXI_WEIGHT, TET_LIXI_TABLE.reduce((n, o) => n + o.w, 0));

// 2) Trần 300 điểm: mọi phần thưởng đều dưới trần (sếp chốt 2026-12-11).
const CAP = 300;
for (const o of TET_LIXI_TABLE) {
  if (o.kind === 'xp') assert.ok(o.amount > 0 && o.amount < CAP, `xp ${o.amount} phải trong (0,300)`);
  if (o.kind === 'gift') {
    const item = REWARDS.find((r) => r.id === o.offer);
    assert.ok(item, `quà ${o.offer} phải có trong danh mục rewards.js`);
    assert.ok(item.cost < CAP, `quà ${o.offer} giá ${item.cost} ≥ trần ${CAP}`);
    assert.ok(tetLixiOffer(o.offer), `thiếu nhãn hiển thị cho ${o.offer}`);
  }
  assert.ok(['empty', 'xp', 'gift'].includes(o.kind), `kind lạ: ${o.kind}`);
}

// 3) Có đủ 3 loại, và trọng số giảm dần theo giá trị (càng cao càng hiếm).
assert.ok(TET_LIXI_TABLE.some((o) => o.kind === 'empty'), 'phải có bao rỗng');
assert.ok(TET_LIXI_TABLE.some((o) => o.kind === 'gift'), 'phải có quà tiền mặt');
const xp = TET_LIXI_TABLE.filter((o) => o.kind === 'xp').sort((a, b) => a.amount - b.amount);
for (let i = 1; i < xp.length; i++) assert.ok(xp[i].w <= xp[i - 1].w, `xp ${xp[i].amount} phải hiếm hơn xp ${xp[i - 1].amount}`);
const gifts = TET_LIXI_TABLE.filter((o) => o.kind === 'gift')
  .map((o) => ({ w: o.w, cost: REWARDS.find((r) => r.id === o.offer).cost }))
  .sort((a, b) => a.cost - b.cost);
for (let i = 1; i < gifts.length; i++) assert.ok(gifts[i].w <= gifts[i - 1].w, 'quà đắt hơn phải hiếm hơn');

// 4) Trần kỳ vọng: mở hết 12 bao không thể vượt 300×12 — trên thực tế thấp hơn nhiều.
const ev = TET_LIXI_TABLE.reduce((n, o) => n + (o.kind === 'xp' ? o.amount : 0) * o.w, 0) / TET_LIXI_WEIGHT;
assert.ok(ev < 12, `EV mỗi bao phải nhỏ (đang ${ev.toFixed(2)} điểm)`);

// 5) Quay tất định: cùng seed → cùng kết quả; seed khác → đổi.
const a1 = tetLixiRoll('u:test|1700000000000|3');
const a2 = tetLixiRoll('u:test|1700000000000|3');
assert.equal(a1, a2, 'cùng seed phải cùng kết quả');
const bag = new Set();
for (let i = 0; i < TET_LIXI_COUNT; i++) bag.add(tetLixiRoll(`u:test|1700000000000|${i}`).kind);
assert.ok(bag.size >= 2, 'một chợ phải ra ít nhất 2 loại kết quả');

// 6) Phân bố thực tế: 50k seed — rỗng ~nhóm đông nhất, quà đắt nhất hiếm (<1%).
const N = 50000, hit = {};
for (let i = 0; i < N; i++) {
  const o = tetLixiRoll(`u:${i}|${i * 7 % 9973}|${i % 12}`);
  hit[o.kind + (o.amount || o.offer || '')] = (hit[o.kind + (o.amount || o.offer || '')] || 0) + 1;
}
const emptyRate = (hit.empty || 0) / N;
const topGiftRate = (hit['giftcash-50k'] || 0) / N;
const anyGiftRate = (hit['giftcash-5k'] + hit['giftcash-10k'] + hit['giftcash-20k'] + hit['giftcash-50k']) / N;
assert.ok(emptyRate > 0.2 && emptyRate < 0.45, `tỉ lệ rỗng ~30% (đang ${(emptyRate * 100).toFixed(1)}%)`);
assert.ok(topGiftRate < 0.01, `quà 100k phải dưới 1% (đang ${(topGiftRate * 100).toFixed(2)}%)`);
assert.ok(anyGiftRate > 0.005 && anyGiftRate < 0.05, `quà tiền mặt ~1% (đang ${(anyGiftRate * 100).toFixed(2)}%)`);

// 7) Index hợp lệ.
assert.ok(tetLixiIndexOk(0) && tetLixiIndexOk(11));
for (const bad of [-1, 12, 1.5, '3', null, undefined, NaN]) assert.ok(!tetLixiIndexOk(bad), `index ${bad} phải bị chặn`);

console.log('tet-lixi-selftest OK · EV', ev.toFixed(2), 'đ/bao · rỗng', (emptyRate * 100).toFixed(1) + '%', '· quà tiền mặt', (anyGiftRate * 100).toFixed(2) + '%');
