// Giới hạn đổi quà mỗi user: dưới/đúng/vượt giới hạn, config cũ, admin sửa, chặn ở server.
import assert from 'node:assert/strict';
import { newData, applyAction, seedUser, applyRewardEdit, clientRewards, rewardLimit, backlogPush, readState } from './local-state.mjs';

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

// Quà bí mật LUÔN ẩn (bỏ công tắc admin): cờ cũ secretRewards:false bị bỏ qua, món tierOnly
// tự lộ tên thật khi user đủ điều kiện, id/giá/minDays giữ nguyên.
{
  const { d } = setup();
  const uid = 'u:rltest';
  // User cấp thấp (chưa mở tierOnly) để thấy đủ 6–7 món bị ẩn.
  const low = { activeDays: 0, streak: 0, rewards: [], redemptions: [] };
  const on = clientRewards(d.config, uid, low);
  const onMasked = on.filter((r) => r.masked);
  assert.ok(onMasked.length >= 6, 'mặc định bật: có món bị ẩn');
  assert.ok(onMasked.every((r) => r.name === 'Quà bí mật' && r.icon === '❓'), 'bật: tên/icon bị thay');
  d.config.secretRewards = false;   // cờ cũ trong data.json: phải bị bỏ qua hoàn toàn
  const legacy = clientRewards(d.config, uid, low);
  assert.equal(legacy.filter((r) => r.masked).length, onMasked.length, 'cờ cũ secretRewards:false bị bỏ qua: vẫn ẩn như cũ');
  assert.ok(legacy.filter((r) => r.masked).every((r) => r.name === 'Quà bí mật' && r.icon === '❓'), 'cờ cũ: tên/icon vẫn bị thay');
  assert.equal(legacy.length, on.length, 'cờ cũ: vẫn đủ danh mục');
  // User đủ điều kiện (activeDays + streak tier) -> món tierOnly tự lộ tên thật, món ẩn thường vẫn ẩn.
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const elig = { activeDays: 999, streakDate: today, streak: 999, rewards: [], redemptions: [] };
  const hi = clientRewards(d.config, uid, elig);
  const defs = new Map(d.config.rewards.map((r) => [r.id, r]));
  const tier = d.config.rewards.filter((r) => r.tierOnly);
  assert.ok(tier.length > 0, 'có món tierOnly');
  for (const r of tier) {
    if (r.ultra) {
      // Quà tối thượng: chưa đủ 5 mảnh chỉ có placeholder chung (không id thật/giá/tier).
      const got = hi.find((x) => x.ultra);
      assert.equal(got.name, 'Quà bí mật', 'chưa đủ mảnh: quà tối thượng vẫn ẩn ' + r.id);
      assert.equal(got.icon, '❓');
      assert.equal(got.id, 'ultimate');
      assert.equal(got.cost, undefined);
      continue;
    }
    const got = hi.find((x) => x.id === r.id);
    assert.equal(got.name, defs.get(r.id).name, 'đủ điều kiện: tierOnly lộ tên thật ' + r.id);
    assert.notEqual(got.icon, '❓', 'đủ điều kiện: tierOnly lộ icon thật ' + r.id);
    assert.equal(got.masked, undefined);
  }
  const lowTier = on.find((x) => x.id === tier.find((r) => !r.ultra).id);
  assert.equal(lowTier.name, 'Quà bí mật', 'chưa đủ điều kiện: tierOnly vẫn ẩn');
  // Chưa mở khoá streak tier (activeDays đủ nhưng streak thấp) -> vẫn ẩn.
  const noStreak = clientRewards(d.config, uid, { activeDays: 999, streakDate: today, streak: 0, rewards: [], redemptions: [] });
  assert.ok(noStreak.filter((r) => r.masked).length >= tier.length, 'thiếu streak: quà bí mật vẫn ẩn');
  // 4 quà ẩn: giày (tablet), vé Sapa (phone) + quà tối thượng Điện thoại Samsung (phone-pro) sau khi push.
  // (Sếp chốt 2026-12-20: bỏ máy tính bảng/tablet-pro, chỉ giữ Điện thoại Samsung làm quà tối thượng.)
  const named = { tablet: 'Giày thể thao chính hãng', phone: 'Vé du lịch Sapa' };
  for (const [id, name] of Object.entries(named)) {
    const r = on.find((x) => x.id === id);
    assert.ok(r && r.name === 'Quà bí mật' && r.icon === '❓' && r.masked === true && r.tierOnly === true, 'ẩn 100%: ' + id);
    assert.ok(!JSON.stringify(on).includes(name), 'API không lộ tên quà ẩn: ' + name);
    const got = hi.find((x) => x.id === id);
    assert.equal(got.name, name, 'đủ điều kiện lộ đúng tên: ' + id);
  }
  const pro = newData();
  seedUser(pro, uid);
  // phone-pro (quà tối thượng Điện thoại Samsung) nay nằm sẵn trong DEFAULT_REWARDS (code).
  {
    const r = pro.config.rewards.find((x) => x.id === 'phone-pro');
    assert.ok(r && r.ultra === true, 'phone-pro có trong danh mục mặc định, cờ ultra');
    assert.deepEqual([r.tierOnly, r.minDays, r.minStreak, r.cost, r.icon, r.name], [true, 120, 90, 63000, '📱', 'Điện thoại Samsung'], 'field quà tối thượng');
  }
  const proLow = clientRewards(pro.config, uid, low);
  assert.ok(!JSON.stringify(proLow).includes('Điện thoại') && !JSON.stringify(proLow).includes('Samsung'), 'API không lộ tên quà tối thượng khi chưa đủ điều kiện');
  {
    const r = proLow.find((x) => x.id === 'phone-pro');
    assert.ok(r === undefined, 'không lộ entry phone-pro thật xuống client');
    const ph = proLow.find((x) => x.ultra);
    assert.ok(ph && ph.name === 'Quà bí mật' && ph.icon === '❓' && ph.masked === true && ph.id === 'ultimate', 'ẩn 100%: placeholder chung');
    assert.ok(!JSON.stringify(proLow).includes('phone-pro'), 'API không chứa id phone-pro');
  }
  const proDef = new Map(pro.config.rewards.map((x) => [x.id, x]));
  const proElig = clientRewards(pro.config, uid, { ...elig, ultraPieces: 5 });
  assert.equal(proElig.find((x) => x.id === 'phone-pro').name, proDef.get('phone-pro').name, 'đủ điều kiện lộ tên thật: phone-pro');
  assert.equal(proElig.find((x) => x.id === 'phone-pro').masked, undefined);
  // Thiếu 1 điều kiện -> vẫn ẩn: thiếu ngày (100), thiếu streak (89), thiếu cấp (75 ngày, cấp 6).
  const cases = [
    ['thiếu ngày', { activeDays: 119, streakDate: today, streak: 99, rewards: [], redemptions: [] }],
    ['thiếu streak', { activeDays: 999, streakDate: today, streak: 89, rewards: [], redemptions: [] }],
    ['thiếu cấp', { activeDays: 75, streakDate: today, streak: 20, rewards: [], redemptions: [] }],
  ];
  for (const [why, st] of cases) {
    const out = clientRewards(pro.config, uid, st);
    assert.ok(out.find((x) => x.id === 'phone-pro') === undefined, why + ': không lộ entry thật');
    const r = out.find((x) => x.ultra);
    assert.ok(r.masked === true && r.name === 'Quà bí mật' && r.icon === '❓', why + ': vẫn ẩn phone-pro');
  }
  // Đúng điều kiện tối thiểu: 120 ngày + streak 90 + cấp 8 + đủ 5 mảnh -> lộ.
  const edge = clientRewards(pro.config, uid, { activeDays: 120, streakDate: today, streak: 90, ultraPieces: 5, rewards: [], redemptions: [] });
  assert.equal(edge.find((x) => x.id === 'phone-pro').name, proDef.get('phone-pro').name, 'đủ đúng ngưỡng: lộ phone-pro');
  // Mua khi chưa đủ điều kiện -> server chặn.
  const buySt = pro.users[uid];
  buySt.xp = 100000; buySt.activeDays = 120; buySt.streak = 89; buySt.streakDate = today; buySt.ultraPieces = 5;
  assert.throws(() => applyAction(pro, uid, { type: 'buy', rewardId: 'phone-pro' }, 1), /streak/i, 'mua thiếu streak 90 -> chặn');
  buySt.streak = 90; buySt.activeDays = 119;
  assert.throws(() => applyAction(pro, uid, { type: 'buy', rewardId: 'phone-pro' }, 1), /ngày/i, 'mua thiếu ngày 120 -> chặn');
  buySt.activeDays = 120; buySt.streak = 90; buySt.ultraPieces = 0;
  assert.throws(() => applyAction(pro, uid, { type: 'buy', rewardId: 'phone-pro' }, 2), /mảnh ghép/i, 'đủ cấp/ngày/streak nhưng thiếu mảnh ghép -> chặn');
  buySt.ultraPieces = 5;
  applyAction(pro, uid, { type: 'buy', rewardId: 'phone-pro' }, 2);
  assert.equal((pro.users[uid].redemptions || []).filter((r) => r.rewardId === 'phone-pro').length, 1, 'đủ điều kiện mua được phone-pro');
  assert.ok(!pro.config.rewards.some((x) => x.id === 'tablet-pro') && !pro.config.rewardBacklog.some((x) => x.id === 'tablet-pro'), 'tablet-pro đã bỏ hẳn');

}

console.log('OK — giới hạn quà: mặc định theo bậc 10/5/3/2/1, hộp bí ẩn vô hạn, override thắng, dưới/đúng/vượt, admin sửa & mở khoá, per-user, API trực tiếp bị chặn; quà bí mật luôn ẩn, cờ cũ bỏ qua, đủ điều kiện tự lộ');
