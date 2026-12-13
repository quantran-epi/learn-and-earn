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

// (d) không đặt -> MẶC ĐỊNH: quà thường 5, quà >= 2000✦ chỉ 1 (sếp 2026-12-13).
{
  const { d } = setup();
  const cheap = d.config.rewards.find((r) => (r.cost || 0) < 2000 && !('stock' in r) && !('limitPerUser' in r));
  const dear = d.config.rewards.find((r) => (r.cost || 0) >= 2000 && !('stock' in r) && !('limitPerUser' in r));
  assert.equal(rewardLimit(cheap), 5, 'quà thường mặc định 5');
  assert.equal(rewardLimit(dear), 1, 'quà >= 2000 mặc định 1');
  assert.equal(rewardLimit({ cost: 50, stock: 0, limitPerUser: 0 }), null, 'admin đặt 0 -> vô hạn');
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

console.log('OK — giới hạn quà: mặc định 5/1, dưới/đúng/vượt, admin sửa & mở khoá, per-user, API trực tiếp bị chặn');
