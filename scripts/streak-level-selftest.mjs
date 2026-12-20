// Streak theo cấp + đề hợp lệ ≥90% + gate streak món ≥5000 + admin sửa minStreak.
// Chạy: node scripts/streak-level-selftest.mjs (chỉ Node, không cần mạng).
import assert from 'node:assert/strict';
import { STEPS } from '../js/content.js';
import { LEVELS, levelFor, levelForCost, streakRequirement, defaultMinStreak, rewardMinStreak, rewardGate, isRewardUnlocked, STREAK_GATE_MIN_COST } from '../js/levels.js';
import { newData, readState, applyAction, makeExam, seedUser, clientRewards, applyRewardEdit, recordValidExam, streakForClient, streakInfoForClient, vnToday } from './local-state.mjs';

const day = (offset = 0) => new Date(Date.now() + offset * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const today = vnToday();
const lessonOf = (subject, idx = 0) => STEPS[subject][idx];
const allCorrect = (qs) => Object.fromEntries(qs.map((q) => [q.id, q.answer]));
const mostlyCorrect = (qs, nRight) => Object.fromEntries(qs.map((q, i) => [q.id, i < nRight ? q.answer : (q.answer + 1) % q.options.length]));

// 1. Bảng yêu cầu theo cấp (8 cấp): 1 · 1 · 1 · 2 · 2 · 2 · 3 · 3.
assert.equal(LEVELS.length, 8, '8 cấp hiện có');
assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(streakRequirement), [1, 1, 1, 2, 2, 2, 3, 3], 'bảng streakRequirement theo cấp');
assert.equal(streakRequirement(LEVELS[0]), 1, 'nhận object level');
assert.equal(streakRequirement({ lv: 8 }), 3);
assert.equal(streakRequirement(99), 3, 'vượt bảng -> mức cao nhất');

// 2. Điều kiện đề hợp lệ: đúng ≥90%. Bài học 4–5 câu -> phải đúng hết; đề 10 câu -> 9/10 tính, 8/10 không.
{
  const d = newData();
  const uid = 'u:st-low';
  seedUser(d, uid, 1);
  const st = readState(d, uid);
  st.xp = 0; st.streak = 0; st.activeDays = 0; st.lastActiveDay = ''; st.streakDate = ''; st.streakDay = ''; st.streakValid = 0; st.streakValidKeys = []; st.streakAwardedDay = ''; st.daily = { date: today, done: 0, goal: 3, scored: {}, counters: {}, claimed: [] };
  d.users[uid] = st;

  // Bài 5 câu: 4/5 = 80% -> không tính streak.
  const step5 = STEPS.math.find((s) => s.questions.length === 5);
  const bad = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step5.id, answers: mostlyCorrect(step5.questions, 4) }, 'a-bad');
  assert.equal(bad.correct, 4); assert.equal(bad.total, 5);
  assert.equal(bad.streakGain, null, '80% không phải đề hợp lệ');
  assert.equal(readState(d, uid).streak, 0, 'streak chưa tăng khi chưa có đề hợp lệ');
  assert.equal(readState(d, uid).streakValid, 0);

  // Đúng hết (100% ≥90%) -> đề hợp lệ, cấp 1 chỉ cần 1 đề -> streak = 1.
  const ok = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step5.id, answers: allCorrect(step5.questions) }, 'a-ok');
  assert.ok(ok.streakGain && ok.streakGain.valid === 1 && ok.streakGain.req === 1 && ok.streakGain.awarded === true, 'đủ đề -> chốt streak');
  const after = readState(d, uid);
  assert.equal(after.streak, 1, 'cấp 1: 1 đề hợp lệ giữ streak = 1');
  assert.equal(after.streakAwardedDay, today);
  assert.equal(streakForClient(after), 1);

  // Làm lại cùng bài đúng hết lần nữa: không tính thêm (chống farm 1 bài).
  const dup = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step5.id, answers: allCorrect(step5.questions) }, 'a-dup');
  assert.equal(dup.streakGain && dup.streakGain.duplicate, true, 'cùng bài: không tính lại');
  assert.equal(readState(d, uid).streakValid, 1);

  // Đề 10 câu: 8/10 = 80% không tính; 9/10 = 90% tính.
  const ex1 = makeExam(d, uid, 'english');
  assert.equal(ex1.length, 10);
  const exBad = applyAction(d, uid, { type: 'exam', subject: 'english', answers: mostlyCorrect(ex1, 8) }, 'ex-bad');
  assert.equal(exBad.streakGain, null, 'đề 8/10 không tính streak');
  const ex2 = makeExam(d, uid, 'english');
  const exGood = applyAction(d, uid, { type: 'exam', subject: 'english', answers: mostlyCorrect(ex2, 9) }, 'ex-good');
  assert.ok(exGood.streakGain && exGood.streakGain.valid >= 2, 'đề 9/10 là đề hợp lệ');
}

// 3. Cấp cao cần nhiều đề hơn: cấp 7 cần 3 đề mới giữ streak; 1–2 đề chưa đủ.
{
  const d = newData();
  const uid = 'u:st-high';
  seedUser(d, uid, 3);
  const st = readState(d, uid);
  st.activeDays = 95; st.streak = 10; st.lastActiveDay = day(-1); st.streakDate = day(-1);
  st.streakDay = ''; st.streakValid = 0; st.streakValidKeys = []; st.streakAwardedDay = ''; st.xp = 1000;
  st.daily = { date: today, done: 0, goal: 3, scored: {}, counters: {}, claimed: [] };
  d.users[uid] = st;
  const lv = levelFor(st.activeDays, st.streak);
  assert.equal(lv.lv >= 7, true, 'user fixture cấp 7+');
  const req = streakRequirement(lv);
  assert.equal(req, 3, 'cấp 7 cần 3 đề/ngày');

  const steps = STEPS.math.slice(0, 4);
  const r1 = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: steps[0].id, answers: allCorrect(steps[0].questions) }, 'h1');
  assert.equal(r1.streakGain.valid, 1); assert.equal(r1.streakGain.awarded, false, '1 đề chưa đủ cấp 7');
  assert.equal(readState(d, uid).streak, 10, 'streak chưa tăng');
  const r2 = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: steps[1].id, answers: allCorrect(steps[1].questions) }, 'h2');
  assert.equal(r2.streakGain.valid, 2); assert.equal(r2.streakGain.awarded, false, '2 đề chưa đủ cấp 7');
  assert.equal(streakForClient(readState(d, uid)), 10, 'hôm qua vẫn giữ hiển thị tới hết hôm nay');
  const r3 = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: steps[2].id, answers: allCorrect(steps[2].questions) }, 'h3');
  assert.equal(r3.streakGain.valid, 3); assert.equal(r3.streakGain.awarded, true, 'đủ 3 đề -> giữ streak');
  assert.equal(readState(d, uid).streak, 11, 'streak +1 sau khi đủ điều kiện hôm nay');
  // Làm thêm đề thứ 4: vẫn đếm valid nhưng không cộng streak thêm.
  const r4 = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: steps[3].id, answers: allCorrect(steps[3].questions) }, 'h4');
  assert.equal(r4.streakGain.valid, 4); assert.equal(r4.streakGain.awarded, false, 'không cộng streak lần 2 trong ngày');
  assert.equal(readState(d, uid).streak, 11);
}

// 4. Qua ngày reset: nếu hôm qua không đủ đề (không chốt streak), hôm nay bắt đầu lại từ 1.
{
  const d = newData();
  const uid = 'u:st-reset';
  seedUser(d, uid, 1);
  const st = readState(d, uid);
  st.activeDays = 0; st.streak = 5; st.lastActiveDay = today; st.streakDate = day(-1); // hôm qua có chốt, nhưng hôm nay bắt đầu mới
  st.streakDay = ''; st.streakValid = 0; st.streakValidKeys = []; st.streakAwardedDay = day(-1); st.xp = 0;
  st.daily = { date: today, done: 0, goal: 3, scored: {}, counters: {}, claimed: [] };
  d.users[uid] = st;
  // Giả lập hôm qua KHÔNG đủ: streakDate = 2 ngày trước; hôm nay đủ 1 đề -> bắt đầu lại 1.
  st.streakDate = day(-2);
  d.users[uid] = st;
  const step = STEPS.math[0];
  const out = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step.id, answers: allCorrect(step.questions) }, 'r1');
  assert.equal(out.streakGain.awarded, true);
  assert.equal(readState(d, uid).streak, 1, 'streak chốt hụt hôm qua -> hôm nay bắt đầu lại 1');
}

// 5. Dữ liệu cũ (user thật chưa có streakDate): giữ streak hiện tại khi chạm lần đầu, không wipe oan.
{
  const d = newData();
  seedUser(d, 'u:legacy', 2);
  const st = readState(d, 'u:legacy');
  st.streak = 33; st.activeDays = 40; st.lastActiveDay = day(-1); st.streakDate = ''; st.streakDay = ''; st.streakValid = 0; st.streakValidKeys = []; st.streakAwardedDay = ''; st.streakReq = 0;
  d.users['u:legacy'] = st;
  assert.equal(streakForClient(readState(d, 'u:legacy')), 33, 'trước khi chạm: streak cũ vẫn hiện');
  const step = STEPS.math[0];
  // Chỉ 2 đề đúng (80%) -> hôm nay chưa đủ; streak cũ vẫn còn hiển thị vì hôm qua chốt.
  applyAction(d, 'u:legacy', { type: 'complete', subject: 'math', stepId: step.id, answers: mostlyCorrect(step.questions, 2) }, 'l1');
  assert.equal(readState(d, 'u:legacy').streak, 33, 'không bị xoá streak khi chưa đủ hôm nay');
  assert.equal(readState(d, 'u:legacy').streakDate, day(-1), 'streakDate lấy từ lastActiveDay cũ');
}

// 6. streakInfoForClient: phản ánh req/valid/awarded theo cấp và hôm nay.
{
  const d = newData();
  seedUser(d, 'u:info', 1);
  const st = readState(d, 'u:info');
  st.activeDays = 0; st.streak = 0; st.lastActiveDay = ''; st.streakDate = ''; st.streakDay = ''; st.streakValid = 0; st.streakValidKeys = []; st.streakAwardedDay = ''; st.streakReq = 0;
  d.users['u:info'] = st;
  let info = streakInfoForClient(readState(d, 'u:info'));
  assert.deepEqual({ req: info.req, valid: info.valid, met: info.met, lv: info.lv }, { req: 1, valid: 0, met: false, lv: 1 });
  const step = STEPS.math[0];
  applyAction(d, 'u:info', { type: 'complete', subject: 'math', stepId: step.id, answers: allCorrect(step.questions) }, 'i1');
  info = streakInfoForClient(readState(d, 'u:info'));
  assert.deepEqual({ req: info.req, valid: info.valid, met: info.met, streak: info.streak, awarded: info.awarded }, { req: 1, valid: 1, met: true, streak: 1, awarded: true });
}

// 7. Bảng gate streak món ≥5000: mặc định theo tầng + per-item admin thắng.
assert.equal(STREAK_GATE_MIN_COST, 5000);
const tierExpect = [[4999, 0], [5000, 7], [5349, 7], [5350, 7], [8349, 7], [8350, 14], [9899, 14], [9900, 21], [16399, 21], [16400, 45], [19099, 45], [19100, 60], [20759, 60], [20760, 70], [30000, 70], [49999, 70], [50000, 90], [63000, 90], [90000, 90]];
for (const [cost, want] of tierExpect) assert.equal(defaultMinStreak(cost), want, `defaultMinStreak(${cost}) = ${want}`);
assert.equal(rewardMinStreak({ cost: 5000 }), 7);
assert.equal(rewardMinStreak({ cost: 5000, minStreak: 0 }), 0, 'admin đặt 0 = không cần streak');
assert.equal(rewardMinStreak({ cost: 5000, minStreak: 9 }), 9, 'per-item admin thắng tầng');
assert.equal(rewardMinStreak({ cost: 4000, minStreak: 9 }), 0, 'dưới 5000 không áp streak gate');
assert.equal(rewardMinStreak({ cost: 2500, originalCost: 5000 }), 7, 'khuyến mãi không hạ cổng (dùng giá gốc)');
assert.equal(rewardGate({ cost: 9900, tierOnly: true, minDays: 90 }).minStreak, 21, 'rewardGate kèm minStreak');
assert.equal(rewardGate({ cost: 50000, tierOnly: true, minDays: 120, minStreak: 90 }).minStreak, 90, 'quà 50k: gate streak 90 ngày');
assert.equal(levelForCost(50000).lv, 8, 'quà 50k về cấp cuối'); assert.equal(levelForCost(63000).lv, 8, 'quà 63k về cấp cuối');
assert.equal(rewardGate({ cost: 63000, tierOnly: true, minDays: 120, minStreak: 90 }).minDays, 120);

// 8. Gate đủ 3 điều kiện (cấp + ngày + streak) khi mua; quà <5000 giữ gate cũ.
{
  const d = newData();
  const uid = 'u:gate-buy';
  seedUser(d, uid, 3);
  const item = d.config.rewards.find((r) => r.id === 'bicycle') || d.config.rewards.find((r) => Number(r.cost) === 5000);
  assert.ok(item && Number(item.cost) >= 5000);
  const st = readState(d, uid);
  st.xp = 100000; st.activeDays = 60; st.streak = 2; st.lastActiveDay = today; st.streakDate = today; st.streakDay = today; st.streakValid = 1; st.streakAwardedDay = today; st.streakReq = 2;
  d.users[uid] = st;
  assert.throws(() => applyAction(d, uid, { type: 'buy', rewardId: item.id }, 'g1'), /streak tối thiểu 7/, 'cấp+ngày đủ nhưng thiếu streak -> chặn');
  const st2 = readState(d, uid); st2.streak = 7; d.users[uid] = st2;
  const beforeN = readState(d, uid).redemptions.length;
  const ok = applyAction(d, uid, { type: 'buy', rewardId: item.id }, 'g2');
  assert.equal(ok.state.redemptions.length, beforeN + 1, 'đủ cấp+ngày+streak -> mua được');
  // Quà <5000 không cần streak: streak 0 vẫn mua được nếu đủ cấp/ngày.
  const cheap = d.config.rewards.find((r) => Number(r.cost) < 5000 && !r.tierOnly && Number(r.cost) <= levelFor(0, 0).maxCost);
  const uid2 = 'u:gate-cheap';
  seedUser(d, uid2, 1);
  const s2 = readState(d, uid2); s2.xp = 10000; s2.streak = 0; s2.lastActiveDay = ''; s2.streakDate = ''; d.users[uid2] = s2;
  const before2 = readState(d, uid2).redemptions.length;
  const r2 = applyAction(d, uid2, { type: 'buy', rewardId: cheap.id }, 'c1');
  assert.equal(r2.state.redemptions.length, before2 + 1, 'quà <5000 giữ gate cũ (không cần streak)');
}

// 9. Admin sửa minStreak per-item: lưu, bỏ về mặc định, chặn rác; clientRewards gửi minStreak.
{
  const d = newData();
  const item = d.config.rewards.find((r) => r.id === 'camera-mini-pro');
  assert.equal(rewardMinStreak(item), 21, 'mặc định camera-mini-pro 9900 -> 21');
  applyRewardEdit(d.config, 'camera-mini-pro', 'minStreak', '12');
  assert.equal(item.minStreak, 12);
  assert.equal(rewardMinStreak(item), 12, 'admin đặt 12 thắng mặc định 21');
  applyRewardEdit(d.config, 'camera-mini-pro', 'minStreak', 'default');
  assert.equal(item.minStreak, undefined, 'bỏ đặt riêng');
  assert.equal(rewardMinStreak(item), 21, 'về lại mặc định theo tầng');
  applyRewardEdit(d.config, 'camera-mini-pro', 'minStreak', '0');
  assert.equal(rewardMinStreak(item), 0, 'đặt 0 = tắt streak gate món này');
  assert.throws(() => applyRewardEdit(d.config, 'camera-mini-pro', 'minStreak', '-1'), /0 đến 365/);
  assert.throws(() => applyRewardEdit(d.config, 'camera-mini-pro', 'minStreak', '999'), /0 đến 365/);
  applyRewardEdit(d.config, 'camera-mini-pro', 'minStreak', '12');
  const cw = clientRewards(d.config, 'u:x', { activeDays: 0, streak: 0 }).find((r) => r.id === 'camera-mini-pro');
  assert.equal(cw.minStreak, 12, 'payload client có minStreak');
  const cheap = clientRewards(d.config, 'u:x', { activeDays: 0, streak: 0 }).find((r) => Number(r.cost) < 5000);
  assert.equal(cheap.minStreak, undefined, 'quà <5000 không gửi minStreak');
}

// 10. Đổi cấp giữa chuỗi: mức cần chụp lúc mở ngày (streakReq), không phá streak oan nếu cấp đổi giữa ngày.
{
  const d = newData();
  const uid = 'u:lvl-change';
  seedUser(d, uid, 1);
  const st = readState(d, uid);
  st.activeDays = 20; st.streak = 5; st.lastActiveDay = day(-1); st.streakDate = day(-1); st.streakDay = ''; st.streakValid = 0; st.streakValidKeys = []; st.streakAwardedDay = ''; st.streakReq = 0; st.xp = 0;
  st.daily = { date: today, done: 0, goal: 3, scored: {}, counters: {}, claimed: [] };
  d.users[uid] = st;
  const step = STEPS.math[0];
  // Mở ngày ở cấp 3 (20 ngày) -> cần 1 đề.
  const r = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step.id, answers: allCorrect(step.questions) }, 'lc1');
  assert.equal(r.streakGain.req, 1);
  assert.equal(r.streakGain.awarded, true);
  assert.equal(readState(d, uid).streak, 6);

  // Lên cấp giữa ngày (sau khi đã chốt streak hôm nay): mức cần hôm nay giữ nguyên (streakReq
  // đã chụp đầu ngày), làm thêm đề không reset streak; sang ngày mới mới áp mức của cấp mới.
  const stMid = readState(d, uid);
  assert.equal(stMid.streakAwardedDay, today);
  stMid.activeDays = 60; // nhảy lên cấp 5 (cần 2 đề/ngày) giữa ngày
  stMid.streak = 60;      // streak dài đủ lên cấp 5 luôn
  d.users[uid] = stMid;
  const rExtra = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: STEPS.math[1].id, answers: allCorrect(STEPS.math[1].questions) }, 'lc2');
  assert.equal(rExtra.streakGain.req, 1, 'mức cần hôm nay chụp đầu ngày, không đổi giữa chừng');
  assert.equal(readState(d, uid).streak, 60, 'đã chốt hôm nay: không cộng thêm, cũng không reset');
  // Sang ngày hôm sau: mức cần tính theo cấp hiện tại (cấp 5 -> 2 đề), vẫn nối tiếp streak nếu đủ.
  const stNext = readState(d, uid);
  stNext.streakDay = ''; stNext.streakValid = 0; stNext.streakValidKeys = []; stNext.streakReq = 0;
  stNext.streakDate = day(-1); stNext.streakAwardedDay = day(-1);
  stNext.lastActiveDay = day(-1); stNext.activeDays = 62; stNext.xp = 0;
  stNext.daily = { date: today, done: 0, goal: 3, scored: {}, counters: {}, claimed: [] };
  d.users[uid] = stNext;
  const doneKeys = new Set(stNext.streakValidKeys);
  const info = streakInfoForClient(readState(d, uid));
  assert.equal(info.req, 2, 'cấp 5 cần 2 đề/ngày');
  assert.equal(info.streak, 60, 'streak hôm qua còn sống trong ngày hôm nay');
}

// 11. Hồi quy: streak gốc đã đứt (streakDate cũ) không được dùng để mở cổng streak khi mua —
// mọi tính toán cấp/ngày/cổng dùng streak còn sống (streakForClient), không dùng state.streak thô.
{
  const d = newData();
  const uid = 'u:stale-streak';
  seedUser(d, uid, 1);
  const st = readState(d, uid);
  st.xp = 999999; st.activeDays = 68; st.streak = 10;
  st.lastActiveDay = day(-12); st.streakDate = day(-12); st.streakDay = day(-12);
  st.streakValid = 0; st.streakValidKeys = []; st.streakAwardedDay = '';
  st.redemptions = [];
  d.users[uid] = st;
  assert.equal(streakForClient(readState(d, uid)), 0, 'chuỗi đã đứt -> streak sống = 0');
  assert.throws(() => applyAction(d, uid, { type: 'buy', rewardId: 'bicycle' }, 'stale-buy1'), /streak tối thiểu 7/, 'cổng streak dùng streak sống: chặn khi streak đã đứt');
  assert.equal(readState(d, uid).xp, 999999, 'không bị trừ điểm khi bị chặn');
  const bc = clientRewards(d.config, uid, readState(d, uid)).find((r) => r.id === 'bicycle');
  assert.equal(bc.minStreak, 7);
  // Quà dưới 5000 vẫn mua được bình thường khi streak 0 (cấp từ activeDays 68).
  const cheapItem = clientRewards(d.config, uid, readState(d, uid)).find((r) => Number(r.cost) < 5000 && Number(r.cost) <= 16400);
  assert.ok(cheapItem, 'có món rẻ để thử');
}

// 12. Hồi quy migration dữ liệu cũ (chưa có streakDate): không reset streak khi user đã hoạt động
// hôm nay trước khi cập nhật; nối tiếp +1 nếu hoạt động gần nhất là hôm qua.
{
  const d = newData();
  const uid = 'u:old-today';
  const step = STEPS.math.find((s) => s.questions.length === 5);
  seedUser(d, uid, 1);
  d.users[uid] = { xp: 50, streak: 12, activeDays: 30, lastActiveDay: today, progress: {}, daily: { date: today, done: 0, goal: 3, scored: {}, counters: {}, claimed: [] } };
  const r = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step.id, answers: allCorrect(step.questions) }, 'old-1');
  assert.ok(r.streakGain && r.streakGain.awarded, 'dữ liệu cũ: đề hợp lệ được tính');
  assert.equal(readState(d, uid).streak, 12, 'old lastActiveDay=hôm nay: giữ nguyên streak 12, không reset cũng không +1');
  assert.equal(readState(d, uid).streakDate, today);

  const uid2 = 'u:old-yesterday';
  d.users[uid2] = { xp: 50, streak: 12, activeDays: 30, lastActiveDay: day(-1), progress: {}, daily: { date: day(-1), done: 0, goal: 3, scored: {}, counters: {}, claimed: [] } };
  const r2 = applyAction(d, uid2, { type: 'complete', subject: 'math', stepId: step.id, answers: allCorrect(step.questions) }, 'old-2');
  assert.equal(r2.streakGain.awarded, true);
  assert.equal(readState(d, uid2).streak, 13, 'old lastActiveDay=hôm qua: nối tiếp 12 -> 13');
}

// 13. Qua ngày mới (giả lập 00:00 VN bằng cách dời đồng hồ Date 1 ngày): ngày mới reset bộ đếm đề,
// cấp đổi -> mức cần chụp lại; thiếu 1 đề thì đêm qua ngày streak đứt (0 sống, học lại = 1),
// không có chuyện cộng dồn nhầm streak cũ.
{
  const RealDate = globalThis.Date;
  const shift = 24 * 3600 * 1000;
  class FakeDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [RealDate.now() + shift])); }
    static now() { return RealDate.now() + shift; }
  }
  const d = newData();
  const uid = 'u:midnight';
  seedUser(d, uid, 1);
  const st = readState(d, uid);
  const yDay = today;
  st.xp = 0; st.activeDays = 20; st.streak = 5; st.lastActiveDay = yDay; st.streakDate = yDay; st.streakDay = yDay; st.streakValid = 1; st.streakValidKeys = ['math:lesson:m7']; st.streakReq = 1; st.streakAwardedDay = yDay; st.streakPopupDay = yDay;
  st.daily = { date: yDay, done: 1, goal: 3, scored: {}, counters: {}, claimed: [] };
  d.users[uid] = st;
  // Ngày mới: dữ liệu cũ chưa touchDay, streakForClient vẫn thấy hôm qua -> sống = 5.
  globalThis.Date = FakeDate;
  try {
    assert.equal(streakForClient(readState(d, uid)), 5, 'sau 00:00: chuỗi hôm qua còn sống');
    const info = streakInfoForClient(readState(d, uid));
    assert.equal(info.valid, 0, 'ngày mới: bộ đếm đề hợp lệ về 0');
    assert.equal(info.req, 1, 'ngày mới: mức cần chụp theo cấp hiện tại (20 ngày -> cấp 3 -> 1 đề)');
    assert.equal(info.popupDay, yDay, 'popup hôm qua không tính cho hôm nay');
    // Làm 1 đề hợp lệ hôm nay -> nối tiếp +1 (5 -> 6).
    const step = STEPS.math.find((s) => s.questions.length === 5);
    const r = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step.id, answers: allCorrect(step.questions) }, 'mid-1');
    assert.equal(r.streakGain.awarded, true);
    assert.equal(readState(d, uid).streak, 6, 'qua 00:00 + đủ đề: 5 -> 6');
    assert.equal(readState(d, uid).streakDate, new RealDate(RealDate.now() + shift).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }));
  } finally { globalThis.Date = RealDate; }
}
// 13b. Thiếu đề hôm qua (đã qua 00:00, hôm qua không đủ đề): streak đứt -> 0 sống; làm đủ hôm nay = 1.
{
  const RealDate = globalThis.Date;
  const shift = 24 * 3600 * 1000;
  class FakeDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [RealDate.now() + shift])); }
    static now() { return RealDate.now() + shift; }
  }
  const d = newData();
  const uid = 'u:missed';
  d.users[uid] = { xp: 0, activeDays: 60, streak: 10, lastActiveDay: today, streakDate: day(-1), streakDay: today, streakValid: 1, streakValidKeys: [], streakReq: 2, streakAwardedDay: day(-1), progress: {}, daily: { date: today, done: 0, goal: 3, scored: {}, counters: {}, claimed: [] } };
  // Hôm qua (today thật) chỉ có 1/2 đề hợp lệ -> streakDate vẫn ở hôm kia (day(-1)); sau 00:00 chuỗi đã đứt.
  globalThis.Date = FakeDate;
  try {
    assert.equal(streakForClient(readState(d, uid)), 0, 'thiếu đề hôm qua: streak sống = 0 sau 00:00');
    const step = STEPS.math.find((s) => s.questions.length === 5);
    // Hôm nay cấp vẫn 6 (60 ngày) cần 2 đề; làm 1 đề chưa đủ chốt.
    const r1 = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step.id, answers: allCorrect(step.questions) }, 'miss-1');
    assert.equal(r1.streakGain.req, 2, 'cấp 6 cần 2 đề/ngày');
    assert.equal(r1.streakGain.awarded, false);
    assert.equal(readState(d, uid).streak, 10, 'chưa đủ đề: streak gốc chưa bị sửa (chỉ hiện 0 cho client)');
    const step2 = STEPS.math.find((s) => s.id !== step.id && s.questions.length === 5);
    const r2 = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step2.id, answers: allCorrect(step2.questions) }, 'miss-2');
    assert.equal(r2.streakGain.awarded, true);
    assert.equal(readState(d, uid).streak, 1, 'đứt chuỗi: đủ đề hôm nay thì bắt đầu lại = 1');
  } finally { globalThis.Date = RealDate; }
}

// 14. Mạng đứt sau khi server đã ghi: client gửi lại đúng actionId (idem) -> nhận lại streakGain
// cũ (để vẫn hiện toast giữ chuỗi), điểm/streak không cộng đôi.
{
  const d = newData();
  const uid = 'u:idem-retry';
  seedUser(d, uid, 1);
  const st = readState(d, uid);
  st.xp = 0; st.streak = 0; st.activeDays = 0; st.lastActiveDay = ''; st.streakDate = ''; st.streakDay = ''; st.streakValid = 0; st.streakValidKeys = []; st.streakAwardedDay = ''; st.daily = { date: today, done: 0, goal: 3, scored: {}, counters: {}, claimed: [] };
  d.users[uid] = st;
  const step = STEPS.math.find((s) => s.questions.length === 5);
  const act = { type: 'complete', subject: 'math', stepId: step.id, answers: allCorrect(step.questions) };
  const r1 = applyAction(d, uid, act, 'retry-1');
  assert.equal(r1.streakGain.awarded, true);
  const xp1 = readState(d, uid).xp;
  const r2 = applyAction(d, uid, act, 'retry-1');
  assert.equal(r2.duplicate, true);
  assert.equal(r2.gained, 0);
  assert.equal(r2.streakGain && r2.streakGain.awarded, true, 'retry idem vẫn trả streakGain đã chốt để client hiện toast');
  assert.equal(readState(d, uid).xp, xp1, 'retry không cộng điểm lần 2');
  assert.equal(readState(d, uid).streak, 1, 'retry không cộng streak lần 2');
}

console.log('OK — streak theo cấp: bảng 1/1/1/2/2/2/3/3, đề hợp lệ ≥90% (bài 4–5 câu, đề 10 câu), chống lặp cùng bài, đủ mới chốt +1, qua ngày reset, dữ liệu cũ giữ streak, gate streak món ≥5000 theo tầng + per-item admin, mua đủ 3 điều kiện');
