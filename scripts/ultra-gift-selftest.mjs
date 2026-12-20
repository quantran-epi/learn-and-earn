// Quà tối thượng Điện thoại Samsung 63.000✦: 5 mảnh ghép kiểu ghép tranh trẻ em,
// mỗi nhiệm vụ THÁNG nhận thành công mở 1 mảnh (1→5), giữ nguyên qua tháng, chống nhận trùng,
// ẩn tên/icon/ảnh phía server tới khi đủ 5/5, mua bị chặn khi thiếu mảnh, có đủ mảnh mới xét tiếp cổng cấp/ngày/streak.
// Chạy: node scripts/ultra-gift-selftest.mjs (chỉ Node, không cần mạng).
import assert from 'node:assert/strict';
import { newData, readState, writeState, EMPTY_STATE, applyAction, clientRewards, seedUser } from './local-state.mjs';
import { ULTRA_ID, ULTRA_NAME, ULTRA_ICON, ULTRA_PIECES, ULTRA_TILES, ultraPiecesOf, ultraRevealed, ultraArtInner, ultraSvg, ultraPieceSvg, ultraMosaic as ultraServerMosaic, ultraOpenedPieces } from './ultra-art.mjs';
import { ultraMosaic, ultraPlaceholderSvg, ultraPiecesOf as clientPiecesOf } from '../js/ultra.js';
import { weekKey, monthKey } from '../js/progress.js';
import { levelFor, daysFor, isRewardUnlocked, rewardGate } from '../js/levels.js';
import { emptyCounters } from '../js/progress.js';
const fullCounters = () => ({ ...emptyCounters(), lessons: 9999, exams: 9999, correct: 9999, subjects: ['math', 'physics', 'english'], bestStreak: 9999, examHigh: 9999, minutes: 9999, perfect: 9999, bosses: 9999, cards: 9999, hardCards: 9999 });

// 1. Hằng số + hình: 5 mảnh, đúng hệ toạ độ 400×400, không kéo giãn ảnh.
assert.equal(ULTRA_ID, 'phone-pro');
assert.equal(ULTRA_PIECES, 5);
assert.equal(ULTRA_TILES.length, 5);
for (const t of ULTRA_TILES) {
  assert.ok(t.d && t.d.startsWith('M'), `mảnh ${t.n}: có path`);
  assert.ok(t.cx >= 0 && t.cx <= 400 && t.cy >= 0 && t.cy <= 400, `mảnh ${t.n}: tâm trong hệ 400×400`);
}
// Ảnh quà: mọi SVG dùng viewBox 0 0 400 400 + preserveAspectRatio meet (không stretch), scale đồng đều.
const artSrc = ultraArtInner('t');
const svgs = { full: ultraSvg('full'), piece: ultraPieceSvg(3, 't3', 'ug-art', null), mosaic: ultraServerMosaic(5, { sfx: 'm' }), m2: ultraServerMosaic(2, { compact: true, fresh: 2, sfx: 'm2' }) };
for (const [k, html] of Object.entries(svgs)) {
  const tags = html.match(/<svg[^>]*>/g) || [];
  assert.ok(tags.length >= 1, `${k}: có svg`);
  for (const tag of tags) {
    assert.ok(tag.includes('viewBox="0 0 400 400"'), `${k}: viewBox vuông 400×400`);
    assert.ok(tag.includes('preserveAspectRatio="xMidYMid meet"'), `${k}: meet, không kéo giãn`);
  }
  assert.ok(!/scale\([^)]*[\s,][^)]*\)/.test(html.replace(/scale\(0\.73\)/g, '')), `${k}: không có scale khác trục (chỉ scale đồng đều 0.73)`);
  assert.ok(!/background-size\s*:\s*100%\s+100%/.test(html), `${k}: không stretch`);
}
assert.ok(artSrc.includes('translate(200 191.05) scale(0.73) translate(-200 -160)'), 'điện thoại thu nhỏ đồng đều 0.73, có dịch tâm');
const layers5 = (svgs.mosaic.match(/class="ug-layer/g) || []).length;
const layers2 = (svgs.m2.match(/class="ug-layer/g) || []).length;
assert.equal(layers5, 5, 'mosaic đủ 5 mảnh: 5 layer');
assert.equal(layers2, 5, 'mosaic 2/5: vẫn 5 layer (2 mở + 3 khoá)');
assert.equal((svgs.m2.match(/is-locked/g) || []).length, 3, 'mosaic 2/5: 3 mảnh khoá');
assert.equal((svgs.mosaic.match(/is-locked/g) || []).length, 0, 'mosaic 5/5: không còn khoá');
assert.ok(svgs.m2.includes('ug-clip-m2-1') && svgs.m2.includes('ug-clip-m2-2') && !svgs.m2.includes('ug-clip-m2-3'), 'chỉ mảnh ≤ n mở clip ảnh');
// Client chỉ placeholder chung: không tên/chữ/id thật; ô ≤ n có placeholder "?", ô > n khoá "🔒 Mảnh N".
const clientM = ultraMosaic(2, { sfx: 'cm' });
assert.ok(!/SAMSUNG|phone-pro|Điện thoại|translate\(200/i.test(clientM), 'mosaic client không chứa tên/chữ/art thật');
assert.equal((clientM.match(/class="ug-layer is-open/g) || []).length, 2, 'client: 2 ô mở');
assert.equal((clientM.match(/is-locked/g) || []).length, 3, 'client: 3 ô khoá');
assert.ok(clientM.includes('🔒') && clientM.includes('Mảnh 3') && clientM.includes('Mảnh 5'), 'ô khoá có 🔒 Mảnh N');
assert.ok(ultraPlaceholderSvg(1).includes('?') && !/SAMSUNG|Điện thoại/i.test(ultraPlaceholderSvg(1)), 'placeholder chung chỉ có ?');
// Server art: chỉ mảnh ≤ n; mảnh 1–4 không chữ SAMSUNG/đồng hồ màn hình; mảnh 5 mới có.
const op1 = ultraOpenedPieces(1), op4 = ultraOpenedPieces(4), op5 = ultraOpenedPieces(5);
assert.equal(op1.length, 1); assert.equal(op4.length, 4); assert.equal(op5.length, 5);
assert.ok(!JSON.stringify(op4).includes('SAMSUNG'), 'mảnh 1–4 không có chữ SAMSUNG');
assert.ok(JSON.stringify(op5).includes('SAMSUNG'), 'đủ 5/5: art thật có chữ SAMSUNG');
assert.ok(!JSON.stringify(op1).includes('phone-pro') && !JSON.stringify(op1).includes('Điện thoại'), 'art server không kèm tên/id');
for (const x of [...op1, ...op4, ...op5]) assert.ok(x.svg.includes('viewBox="0 0 400 400"') && x.svg.includes('preserveAspectRatio="xMidYMid meet"'), 'art mảnh vuông, meet');
// Path mảnh phải khít nhau: tổng diện tích có dấu = 400×400 = 160000.
const area = (d) => {
  const nums = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
  let a = 0;
  for (let i = 0; i + 3 < nums.length; i += 2) a += nums[i] * nums[i + 3] - nums[i + 2] * nums[i + 1];
  return a / 2;
};
const sumArea = ULTRA_TILES.reduce((s, t) => s + area(t.d), 0);
assert.ok(Math.abs(sumArea - 160000) < 1, `5 mảnh phủ kín vuông 400×400 (tổng diện tích ${sumArea})`);
assert.ok(ULTRA_TILES.every((t, i) => i === 0 || t.n === i + 1), 'mảnh đánh số 1→5');

// 2. State: user cũ default 0 mảnh; clamp 0..5; null/rác an toàn.
const d = newData();
const uid = 'u:ultratest';
d.users[uid] = { xp: 50, streak: 3, activeDays: 5 };
const s0 = readState(d, uid);
assert.equal(s0.ultraPieces, 0, 'user cũ mặc định 0 mảnh');
assert.equal(s0.xp, 50, 'field cũ giữ nguyên');
assert.equal(ultraPiecesOf({ ultraPieces: -2 }), 0);
assert.equal(ultraPiecesOf({ ultraPieces: 99 }), 5);
assert.equal(ultraPiecesOf({ ultraPieces: 2.7 }), 2);
assert.equal(ultraPiecesOf({ ultraPieces: 'x' }), 0);
assert.equal(ultraPiecesOf(null), 0);
d.users[uid].ultraPieces = 7; assert.equal(readState(d, uid).ultraPieces, 5, 'readState clamp >5');
d.users[uid].ultraPieces = 0;
assert.equal(ultraRevealed({ ultraPieces: 4 }), false);
assert.equal(ultraRevealed({ ultraPieces: 5 }), true);
assert.equal(clientPiecesOf({ ultraPieces: 7 }), 5, 'client clamp');

// 3. Nhiệm vụ tháng mở đúng 1 mảnh / lần; nhiệm vụ ngày/tuần không mở; nhận trùng idem không mở thêm.
{
  const d2 = newData();
  const u = 'u:ultra1';
  seedUser(d2, u, 1);
  const st = readState(d2, u);
  const mk = monthKey();
  const wk = weekKey();
  st.periods = { weekKey: wk, monthKey: mk, week: fullCounters(), month: fullCounters(), claimedWeek: [], claimedMonth: [] };
  writeState(d2, u, st);
  // Tìm mission tháng hiện tại từ stateForClient? Dùng applyAction với missionId thật.
  const { stateForClient } = await import('./local-state.mjs');
  const pm = stateForClient(readState(d2, u), u).periodMissions;
  const monthM = pm.find((m) => m.period === 'month');
  const weekM = pm.find((m) => m.period === 'week');
  assert.ok(monthM && weekM, 'có nhiệm vụ tháng và tuần');
  // Ngày: nhiệm vụ ngày không mở mảnh.
  const dayM = stateForClient(readState(d2, u), u).missions[0];
  assert.ok(dayM, 'có nhiệm vụ ngày');
  { let cur = readState(d2, u); cur.daily.counters = { lessons: 9999, exams: 9999, correct: 9999, subjects: ['math','physics','english'], bestStreak: 9999, examHigh: 9999, minutes: 9999, perfect: 9999, bosses: 9999, cards: 9999, hardCards: 9999 }; cur.daily.counters[dayM.metric] = dayM.metric === 'subjects' ? ['math','physics','english'] : 9999; writeState(d2, u, cur); }
  const rDay = applyAction(d2, u, { type: 'claimMission', missionId: dayM.id, period: 'day' }, 'd1');
  assert.equal(rDay.ultraPiece, 0, 'nhiệm vụ ngày không mở mảnh');
  assert.equal(readState(d2, u).ultraPieces, 0, 'sau ngày vẫn 0 mảnh');
  // Tuần: không mở mảnh.
  assert.equal(readState(d2, u).ultraPieces, 0, 'tuần không mở mảnh');
  const rWeek = applyAction(d2, u, { type: 'claimMission', missionId: weekM.id, period: 'week' }, 'w1');
  assert.equal(rWeek.ultraPiece, 0, 'nhiệm vụ tuần không mở mảnh');
  assert.equal(readState(d2, u).ultraPieces, 0, 'sau tuần vẫn 0 mảnh');
  // Tháng: +1 mảnh, response ultraPiece=1.
  const rM1 = applyAction(d2, u, { type: 'claimMission', missionId: monthM.id, period: 'month' }, 'm1');
  assert.equal(rM1.ultraPiece, 1, 'nhiệm vụ tháng mở mảnh 1');
  assert.equal(readState(d2, u).ultraPieces, 1, 'state lưu 1 mảnh');
  // Idem cùng actionId: không mở thêm, vẫn trả ultraPiece cũ.
  const rM1b = applyAction(d2, u, { type: 'claimMission', missionId: monthM.id, period: 'month' }, 'm1');
  assert.equal(rM1b.duplicate, true);
  assert.equal(rM1b.ultraPiece, 1, 'idem trả mảnh cũ để UI mở modal đúng');
  assert.equal(readState(d2, u).ultraPieces, 1, 'idem không mở thêm mảnh');
  // Nhận lại cùng mission (actionId mới) bị chặn, không mở mảnh.
  assert.throws(() => applyAction(d2, u, { type: 'claimMission', missionId: monthM.id, period: 'month' }, 'm2'), /đã nhận/, 'nhận trùng nhiệm vụ bị chặn');
  assert.equal(readState(d2, u).ultraPieces, 1, 'bị chặn không mở mảnh');
  // API trực tiếp gửi kèm ultraPieces=5 vào action khác: applyAction bỏ qua field lạ, không cộng mảnh.
  try { applyAction(d2, u, { type: 'claimMission', missionId: monthM.id, period: 'month', ultraPieces: 5, pieces: 5 }, 'm3'); } catch {}
  assert.equal(readState(d2, u).ultraPieces, 1, 'client không tự set được mảnh');
}

// 4. Sang tháng mới: mảnh đã mở GIỮ NGUYÊN (không reset), nhiệm vụ tháng mới mở tiếp mảnh kế, tối đa 5.
{
  const RealDate = globalThis.Date;
  const shift = (ms) => {
    class FakeDate extends RealDate { constructor(...a) { super(...(a.length ? a : [RealDate.now() + ms])); } static now() { return RealDate.now() + ms; } }
    globalThis.Date = FakeDate;
  };
  try {
    const d3 = newData();
    const u = 'u:ultra2';
    seedUser(d3, u, 1);
    let st = readState(d3, u);
    st.periods = { weekKey: weekKey(), monthKey: monthKey(), week: fullCounters(), month: fullCounters(), claimedWeek: [], claimedMonth: [] };
    writeState(d3, u, st);
    const { stateForClient } = await import('./local-state.mjs');
    // 6 tháng liên tiếp: mỗi tháng nhận nhiệm vụ tháng -> mảnh 1,2,3,4,5,5 (không vượt 5).
    const base = RealDate.parse('2027-01-15T05:00:00Z');
    const want = [1, 2, 3, 4, 5, 5];
    for (let m = 0; m < 6; m++) {
      const t = RealDate.parse(`${2027 + Math.floor((m) / 12)}-${String((m % 12) + 1).padStart(2, '0')}-15T05:00:00Z`);
      shift(t - RealDate.now());
      // readState dưới FakeDate: reset kỳ tháng của state cũ về tháng hiện tại + cho counters đủ.
      let cur = readState(d3, u);
      cur.periods.monthKey = monthKey();
      cur.periods.claimedMonth = [];
      cur.periods.month = fullCounters();
      cur.periods.week = fullCounters();
      cur.periods.weekKey = weekKey();
      writeState(d3, u, cur);
      const monthM = stateForClient(readState(d3, u), u).periodMissions.find((x) => x.period === 'month');
      const r = applyAction(d3, u, { type: 'claimMission', missionId: monthM.id, period: 'month' }, `mo-${m}`);
      assert.equal(readState(d3, u).ultraPieces, want[m], `tháng #${m + 1}: mảnh=${want[m]}`);
      assert.equal(r.ultraPiece, m < 5 ? m + 1 : 0, `tháng #${m + 1}: response ultraPiece`);
    }
    // Đủ 5 mảnh rồi: tháng sau nữa vẫn 5, không lộ mảnh 6.
    const t2 = base + 8 * 30 * 864e5;
    shift(t2 - RealDate.now());
    let cur = readState(d3, u);
    cur.periods.monthKey = monthKey();
    cur.periods.claimedMonth = [];
    cur.periods.month = fullCounters();
    writeState(d3, u, cur);
    const monthM = stateForClient(readState(d3, u), u).periodMissions.find((x) => x.period === 'month');
    const r6 = applyAction(d3, u, { type: 'claimMission', missionId: monthM.id, period: 'month' }, 'mo-6');
    assert.equal(r6.ultraPiece, 0, 'đủ 5 mảnh: nhiệm vụ tháng không mở thêm');
    assert.equal(readState(d3, u).ultraPieces, 5, 'vẫn 5 mảnh');
  } finally { globalThis.Date = RealDate; }
}

// 5. Server ẩn danh tuyệt đối: chưa đủ 5 mảnh, dù đủ cấp/ngày/streak, clientRewards không lộ tên/icon;
//    đủ 5 mảnh -> lộ; đã sở hữu -> lộ.
{
  const d4 = newData();
  seedUser(d4, 'u:ultra3', 3, { streak: 120, xp: 2e6 });
  const u = d4.users['u:ultra3'];
  u.activeDays = 200; u.streak = 200; u.ultraPieces = 0;
  const cfg = d4.config;
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  for (const n of [0, 1, 4]) {
    const list = clientRewards(cfg, 'u:ultra3', { activeDays: 200, streakDate: today, streak: 200, ultraPieces: n, rewards: [], redemptions: [] });
    const got = list.find((x) => x.ultra);
    assert.ok(got, 'catalog có placeholder quà tối thượng');
    assert.equal(got.name, 'Quà bí mật', `thiếu mảnh (${n}/5): tên vẫn ẩn`);
    assert.equal(got.icon, '❓', `thiếu mảnh (${n}/5): icon vẫn ẩn`);
    assert.equal(got.masked, true);
    assert.equal(got.id, 'ultimate', 'chưa đủ mảnh: không lộ id thật');
    assert.equal(got.ultraPieces, n);
    assert.equal(got.cost, undefined); assert.equal(got.minDays, undefined); assert.equal(got.minStreak, undefined); assert.equal(got.tierOnly, undefined);
    assert.ok(!JSON.stringify(list).includes('phone-pro') && !JSON.stringify(list).includes('Điện thoại') && !JSON.stringify(list).includes('Samsung') && !JSON.stringify(list).includes('63000'), 'API không lộ id/giá/tên quà tối thượng');
  }
  const full = clientRewards(cfg, 'u:ultra3', { activeDays: 200, streakDate: today, streak: 200, ultraPieces: 5, rewards: [], redemptions: [] }).find((x) => x.id === ULTRA_ID);
  assert.equal(full.name, ULTRA_NAME, 'đủ 5 mảnh: lộ tên thật');
  assert.equal(full.icon, ULTRA_ICON);
  assert.equal(full.masked, undefined);
  assert.equal(full.cost, 63000);
  assert.equal(full.tierOnly, true);
  const owned = clientRewards(cfg, 'u:ultra3', { activeDays: 0, streak: 0, ultraPieces: 0, rewards: [ULTRA_ID] }).find((x) => x.id === ULTRA_ID);
  assert.equal(owned.name, ULTRA_NAME, 'đã sở hữu: lộ');
  // Cổng thật: lv8 + 120 ngày + streak 90.
  const gate = rewardGate(full);
  assert.equal(gate.minDays, 120);
  assert.equal(gate.minStreak, 90);
  assert.equal(gate.level.lv, 8);
  assert.equal(isRewardUnlocked(full, levelFor(120, 90), 120, 90), true, 'đúng ngưỡng mở');
  assert.equal(isRewardUnlocked(full, levelFor(120, 89), 120, 89), false, 'thiếu streak khoá');
  assert.equal(isRewardUnlocked(full, levelFor(119, 90), 119, 90), false, 'thiếu ngày khoá');
}

// 5b. stateForClient: ultraArt chỉ chứa mảnh đã mở; trước 5/5 không art thật/chữ SAMSUNG/tên.
{
  const dArt = newData();
  seedUser(dArt, 'u:ultraart', 1);
  const { stateForClient } = await import('./local-state.mjs');
  for (const n of [0, 1, 4]) {
    const st = readState(dArt, 'u:ultraart'); st.ultraPieces = n; writeState(dArt, 'u:ultraart', st);
    const out = stateForClient(readState(dArt, 'u:ultraart'), 'u:ultraart');
    const j = JSON.stringify(out);
    assert.equal(out.ultraArt.length, n, `mảnh đã mở ${n}: đúng ${n} art`);
    assert.ok(!j.includes('SAMSUNG') && !j.includes('phone-pro') && !j.includes('Điện thoại'), `state ${n}/5 không lộ tên/chữ/id`);
  }
  const st = readState(dArt, 'u:ultraart'); st.ultraPieces = 5; writeState(dArt, 'u:ultraart', st);
  const out = stateForClient(readState(dArt, 'u:ultraart'), 'u:ultraart');
  assert.equal(out.ultraArt.length, 5, 'đủ 5/5: đủ 5 art thật');
  assert.ok(JSON.stringify(out.ultraArt).includes('SAMSUNG'), 'đủ 5/5: art thật');
}

// 6. Mua: chưa đủ 5 mảnh -> chặn ở server kể cả đủ cấp/ngày/streak/tiền; đủ 5 mảnh -> mua được 1 lần;
//    actionId idem trả ultraPiece đúng; mảnh không tốn điểm.
{
  const d5 = newData();
  const u = 'u:ultra4';
  seedUser(d5, u, 3, { streak: 120, xp: 3e6 });
  const st = d5.users[u];
  st.activeDays = 150; st.streak = 150; st.xp = 200000; st.redemptions = [];
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  st.streakDate = today; st.lastActiveDay = today;
  for (const n of [0, 4]) {
    st.ultraPieces = n;
    const xp0 = st.xp;
    assert.throws(() => applyAction(d5, u, { type: 'buy', rewardId: ULTRA_ID }, `b${n}`), /mảnh ghép/i, `thiếu mảnh ${n}/5: mua bị chặn`);
    assert.equal(d5.users[u].xp, xp0, 'bị chặn không trừ điểm');
  }
  // KHÔNG có action nào client tự cộng mảnh.
  const before = readState(d5, u).ultraPieces;
  try { applyAction(d5, u, { type: 'buy', rewardId: 'lesson1', ultraPieces: 5 }, 'zz'); } catch {}
  assert.equal(readState(d5, u).ultraPieces, before, 'mua món khác không cộng mảnh');
  d5.users[u].ultraPieces = 5;
  const xp1 = d5.users[u].xp;
  const rb = applyAction(d5, u, { type: 'buy', rewardId: ULTRA_ID }, 'ok1');
  assert.equal(rb.duplicate, false);
  assert.equal((d5.users[u].redemptions || []).filter((r) => r.rewardId === ULTRA_ID).length, 1, 'đủ 5 mảnh mua được phone-pro');
  assert.equal(xp1 - d5.users[u].xp, 63000, 'trừ đúng 63.000✦');
  assert.equal(d5.users[u].ultraPieces, 5, 'mua không tiêu mảnh');
  const rb2 = applyAction(d5, u, { type: 'buy', rewardId: ULTRA_ID }, 'ok1');
  assert.equal(rb2.duplicate, true, 'idem không mua 2 lần');
  assert.equal((d5.users[u].redemptions || []).filter((r) => r.rewardId === ULTRA_ID).length, 1, 'chỉ 1 đơn');
}

// 7. Client store mặc định ultraPieces=0; catalog server (DEFAULT_REWARDS) có phone-pro ultra đúng cấu hình.
{
  const d6 = newData();
  const pro = d6.config.rewards.find((x) => x.id === ULTRA_ID);
  assert.ok(pro, 'DEFAULT_REWARDS có phone-pro');
  assert.equal(pro.ultra, true);
  assert.equal(pro.tierOnly, true);
  assert.equal(pro.cost, 63000);
  assert.equal(pro.minDays, 120);
  assert.equal(pro.minStreak, 90);
  assert.equal(pro.name, ULTRA_NAME);
  assert.equal(pro.icon, ULTRA_ICON);
}

console.log('OK — quà tối thượng: 5 mảnh ghép kiểu tranh trẻ em khít 400×400, SVG vuông không méo, tháng mở 1 mảnh (ngày/tuần không), giữ qua tháng, idem không mở thêm, tối đa 5, ẩn tuyệt đối tới 5/5, mua chặn khi thiếu mảnh, đủ mảnh mới mua được');
