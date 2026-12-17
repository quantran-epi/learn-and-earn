// Giới hạn đổi quà mỗi user: dưới/đúng/vượt giới hạn, config cũ, admin sửa, chặn ở server.
import assert from 'node:assert/strict';
import { newData, applyAction, seedUser, applyRewardEdit, clientRewards, rewardLimit } from './local-state.mjs';

const setup = (stock) => {
  const d = newData();
  const item = d.config.rewards[0];
  if (stock !== undefined) { item.stock = stock; delete item.limitPerUser; }
  seedUser(d, 'u:rltest');
  const u = d.users['u:rltest'];
  u.xp = 1e6; u.activeDays = 999; u.streak = 999; u.redemptions = [];
  return { d, item, u };
};
const buy = (d, item, tag) => applyAction(d, 'u:rltest', { type: 'buy', rewardId: item.id }, tag);
const count = (d, item) => (d.users["u:rltest"].redemptions || []).filter((r) => (r.boxId || r.rewardId) === item.id).length;

// (a) dưới giới hạn -> OK, (b) đúng giới hạn -> OK lần cuối, (c) vượt -> chặn, không trừ điểm.
{
  const { d, item, u } = setup(2);
  buy(d, item, 'a');
  assert.equal(count(d, item), 1, 'dưới giới hạn mua được');
  const xpBefore = d.users["u:rltest"].xp;
  buy(d, item, 'b');
  assert.equal(count(d, item), 2, 'đúng giới hạn: lần cuối vẫn OK');
  const xpAtLimit = d.users["u:rltest"].xp;
  assert.equal(xpBefore - xpAtLimit > 0, true, 'lần cuối vẫn trừ điểm (mua thật)');
  assert.throws(() => buy(d, item, 'c'), /chỉ đổi được 2 lần/, 'vượt giới hạn bị chặn');
  assert.equal(d.users["u:rltest"].xp, xpAtLimit, 'bị chặn KHÔNG trừ điểm');
}

// (d) không đặt -> MẶC ĐỊNH THEO BẬC GIÁ (sếp chốt 2026-12-13):
//     <100✦→10 · 100–499✦→5 · 500–1499✦→3 · 1500–2000✦→2 · >2000✦→1
//     hộp bí ẩn (mystery) -> vô hạn, kiểm TRƯỚC bảng giá.
{
  for (const [cost, want] of [[50, 10], [99, 10], [100, 5], [499, 5], [500, 3], [1499, 3], [1500, 2], [2000, 2], [2001, 1], [5000, 1]]) {
    assert.equal(rewardLimit({ id: 'x', cost }), want, `cost ${cost} → mặc định ${want}`);
  }
  for (const cost of [300, 800, 1700]) {
    assert.equal(rewardLimit({ id: 'box', cost, mystery: true }), null, `hộp bí ẩn ${cost}✦ không giới hạn`);
  }
  assert.equal(rewardLimit({ cost: 5000, limitPerUser: 2 }), 2, 'admin đặt tay thắng mặc định (cash-500k ca thật)');
  assert.equal(rewardLimit({ cost: 5000, stock: 2 }), 2, 'stock cũng thắng mặc định');
  assert.equal(rewardLimit({ cost: 50, stock: 0, limitPerUser: 0 }), null, 'admin đặt 0 -> vô hạn');
}

// (d0) đếm shop THẬT (config của data.json hiện tại) rơi vào từng mức — để đối chiếu tay.
{
  const { d } = setup();
  const buckets = { '10 (<100)': 0, '5 (100-499)': 0, '3 (500-1499)': 0, '2 (1500-2000)': 0, '1 (>2000)': 0, '∞ (hộp bí ẩn)': 0, 'override admin': 0 };
  for (const r of d.config.rewards) {
    if (r.limitPerUser != null || r.stock != null) buckets['override admin']++;
    else if (r.mystery) buckets['∞ (hộp bí ẩn)']++;
    else {
      const c = Number(r.cost) || 0;
      if (c < 100) buckets['10 (<100)']++;
      else if (c < 500) buckets['5 (100-499)']++;
      else if (c < 1500) buckets['3 (500-1499)']++;
      else if (c <= 2000) buckets['2 (1500-2000)']++;
      else buckets['1 (>2000)']++;
    }
  }
  console.log('Đếm shop mặc định:', JSON.stringify(buckets));
}

// (d2) admin đặt 0 -> vô hạn thật (mua nhiều hơn 5).
{
  const { d, item } = setup();
  item.stock = 0; item.limitPerUser = 0;
  buy(d, item, 'q1'); buy(d, item, 'q2'); buy(d, item, 'q3'); buy(d, item, 'q4'); buy(d, item, 'q5'); buy(d, item, 'q6');
  assert.equal(count(d, item), 6, 'admin mở khoá -> mua 6 lần');
}

// (e) admin sửa stock -> có hiệu lực ngay.
{
  const { d, item, u } = setup();
  applyRewardEdit(d.config, item.id, 'stock', '1');
  assert.equal(item.limitPerUser, 1, 'admin đặt -> limitPerUser=1');
  buy(d, item, 'y1');
  assert.throws(() => buy(d, item, 'y2'), /chỉ đổi được 1 lần/, 'hiệu lực ngay');
  applyRewardEdit(d.config, item.id, 'stock', '0');
  assert.equal(rewardLimit(item), null, 'gửi 0 -> bỏ giới hạn');
  buy(d, item, 'y3');
  assert.equal(count(d, item), 2, 'bỏ giới hạn -> mua lại được');
}

// (f) per-user: user khác không bị ảnh hưởng; gọi thẳng applyAction (bỏ qua UI) vẫn bị chặn.
{
  const { d, item } = setup(1);
  seedUser(d, 'u:rltest2');
  const u2 = d.users['u:rltest2'];
  u2.xp = 1e6; u2.activeDays = 999; u2.streak = 999; u2.redemptions = [];
  buy(d, item, 'z1');
  assert.throws(() => buy(d, item, 'z2'), /chỉ đổi được 1 lần/, 'API trực tiếp vẫn chặn');
  applyAction(d, 'u:rltest2', { type: 'buy', rewardId: item.id }, 'z3');
  assert.equal((d.users["u:rltest2"].redemptions||[]).filter(r=>(r.boxId||r.rewardId)===item.id).length, 1, 'user khác mua được (per-user)');
}

// UI: clientRewards trả limit/bought/soldOut đúng.
{
  const { d, item, u } = setup(1);
  let cw = clientRewards(d.config, 'u:rltest', d.users['u:rltest']).find((r) => r.id === item.id);
  assert.deepEqual({ limit: cw.limit, bought: cw.bought, soldOut: cw.soldOut }, { limit: 1, bought: 0, soldOut: false }, 'trước khi mua');
  buy(d, item, 'u1');
  cw = clientRewards(d.config, 'u:rltest', d.users['u:rltest']).find((r) => r.id === item.id);
  assert.deepEqual({ limit: cw.limit, bought: cw.bought, soldOut: cw.soldOut }, { limit: 1, bought: 1, soldOut: true }, 'hết lượt -> soldOut');
}

// Chế độ quà bí mật: mặc định bật (ẩn), admin tắt -> clientRewards trả tên/icon thật,
// món tierOnly đã mở khoá vẫn lộ như cũ, id/giá/minDays giữ nguyên.
{
  const { d } = setup();
  const uid = 'u:rltest';
  // User cấp thấp (chưa mở tierOnly) để thấy đủ 6–7 món bị ẩn.
  const low = { activeDays: 0, streak: 0, rewards: [], redemptions: [] };
  const on = clientRewards(d.config, uid, low);
  const onMasked = on.filter((r) => r.masked);
  assert.ok(onMasked.length >= 6, 'mặc định bật: có món bị ẩn');
  assert.ok(onMasked.every((r) => r.name === 'Quà bí mật' && r.icon === '❓'), 'bật: tên/icon bị thay');
  d.config.secretRewards = false;
  const off = clientRewards(d.config, uid, low);
  const allDefs = new Map(d.config.rewards.map((r) => [r.id, r]));
  assert.equal(off.filter((r) => r.masked).length, 0, 'tắt: không còn cờ masked');
  assert.ok(off.every((r) => r.name === (allDefs.get(r.id)?.name || r.name) && r.icon !== '❓'), 'tắt: trả tên/icon thật');
  assert.equal(off.length, on.length, 'tắt: vẫn đủ danh mục');
  d.config.secretRewards = true;
  const again = clientRewards(d.config, uid, low);
  assert.equal(again.filter((r) => r.masked).length, onMasked.length, 'bật lại: ẩn như cũ');
}

console.log('OK — giới hạn quà: mặc định theo bậc 10/5/3/2/1, hộp bí ẩn vô hạn, override thắng, dưới/đúng/vượt, admin sửa & mở khoá, per-user, API trực tiếp bị chặn; quà bí mật bật/tắt');
