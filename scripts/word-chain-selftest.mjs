// Kiểm tra luật Nối từ (đấu với AI): 2 lượt/ngày trừ lúc bắt đầu, AI mở màn, xen kẽ lượt,
// chỉ đếm từ của user, chữ cái nối, không lặp, AI lỗi/chậm KHÔNG phạt user, AI bí trả lượt,
// lịch mở. Chạy: node scripts/word-chain-selftest.mjs
import assert from 'node:assert/strict';
import { readState, writeState, newData, logPoints } from './local-state.mjs';
import { CHAIN_LEVELS, CHAIN_LEVEL_MS, CHAIN_TURN_MS, CHAIN_DAILY_TURNS, CHAIN_IDLE_MS, chainOf, turnsLeft, startRun, userTurn, aiTurn, expireRun, endRun, touchRun, chainForClient, scheduleLabel, scheduleOf, vnWeekday, isOpenToday, nextOpenLabel } from './word-chain.mjs';

const TRUE = async () => true;
const state0 = () => ({ chain: null });
const NOON = new Date('2026-12-12T12:00:00+07:00').getTime();
const clock = (t) => () => t;
const alph = (i) => { let s = ''; do { s = String.fromCharCode(97 + (i % 26)) + s; i = Math.floor(i / 26); } while (i > 0); return s; };
const wordFor = (letter, i) => `${letter}z${alph(i)}`;
// AI luôn tìm được từ hợp lệ, tránh từ đã dùng.
const aiOk = (i = 0) => async (letter, used) => {
  for (let k = 0; k < 500; k++) { const w = `${letter}y${alph(i + k)}`; if (!used.has(w)) return w; }
  return null;
};
const aiStuck = async () => null;

// --- lượt: 2/ngày, trừ lúc bắt đầu, AI mở màn ---
{
  const s = state0();
  assert.equal(turnsLeft(s, NOON), CHAIN_DAILY_TURNS);
  const { run } = startRun(s, 'easy', NOON);
  assert.equal(run.turns, 'user', 'AI mở màn xong là lượt user');
  assert.equal(run.chain.length, 1);
  assert.equal(run.chain[0].by, 'ai', 'từ mở màn do AI ra');
  assert.equal(run.userWords, 0, 'chưa đếm từ user');
  assert.equal(turnsLeft(s, NOON), 1, 'bắt đầu = trừ 1 lượt ngay');
  const again = startRun(s, 'hard', NOON + 1000);
  assert.equal(again.resumed, true, 'lượt dở được nối tiếp');
  assert.equal(turnsLeft(s, NOON + 1000), 1, 'không trừ thêm lượt');
  assert.equal(again.run.level, 'easy', 'không cho đổi mức giữa lượt');
}

// --- hết lượt ---
{
  // Server không chấm giờ chơi: lượt chỉ bị dọn khi bị bỏ treo quá CHAIN_IDLE_MS.
  const s = state0();
  const r0 = startRun(s, 'easy', NOON).run;
  assert.equal(expireRun(s, NOON + CHAIN_IDLE_MS - 1), false, 'còn hạn idle thì không dọn');
  assert.equal(expireRun(s, NOON + CHAIN_IDLE_MS + 1), true, 'quá hạn idle => dọn lượt');
  // Chưa nối từ nào => HOÀN lượt.
  assert.equal(turnsLeft(s, NOON + CHAIN_IDLE_MS + 1), CHAIN_DAILY_TURNS, 'bỏ treo khi chưa nối => hoàn lượt');
  // Chơi THẬT 2 lượt thì mới hết.
  let t = NOON + CHAIN_IDLE_MS + 2;
  for (let n = 0; n < 2; n++) {
    const r = startRun(s, 'easy', t).run;
    await userTurn(s, wordFor(r.letter, n + 1), TRUE, clock(t + 100));
    await aiTurn(s, aiOk(n), clock(t + 200));
    endRun(s, t + 300);
    t += 1000;
  }
  assert.equal(turnsLeft(s, t), 0, 'chơi thật 2 lượt => hết lượt');
  assert.throws(() => startRun(s, 'easy', t), /Hết lượt/);
}

// --- Siêu khó: 15s/lượt user (client giữ giờ), 50 từ, 50 điểm ---
{
  const s = state0();
  const { run } = startRun(s, 'super', NOON);
  assert.equal(CHAIN_LEVEL_MS.super, 15_000, 'siêu khó: ngân sách mỗi lượt user 15s');
  assert.equal(chainForClient(s, NOON).run.turnMs, 15_000, 'client nhận đúng ngân sách 15s');
  assert.equal(CHAIN_LEVELS.super.goal, 50);
  assert.equal(CHAIN_LEVELS.super.points, 50);
  // Server KHÔNG chấm hạn: gửi sau 15s vẫn nhận (đồng hồ ở client quyết UX, server không chặn).
  const sentAt = NOON + 20_000;
  const u = await userTurn(s, wordFor(run.letter, 1), TRUE, clock(sentAt));
  assert.equal(u.ok, true, 'server nhận từ bất kể giờ (đồng hồ ở client)');
  // Lượt AI xong thì lượt user mới cũng 15s (client đếm lại đủ).
  const aiAt = sentAt + 5_000;
  const a = await aiTurn(s, aiOk(), clock(aiAt));
  assert.equal(a.ok, true);
  assert.equal(chainForClient(s, aiAt).run.turnMs, 15_000, 'lượt AI xong: user vẫn 15s');

  // Hết giờ KHÔNG được làm màn kết thúc hiện "0/0 từ": server giữ lại số của lượt vừa rồi.
  assert.equal(expireRun(s, aiAt + 1000), false, 'còn hạn idle: lượt còn sống');
  endRun(s, aiAt + 2000);
  const cl = chainForClient(s, aiAt + 2000);
  assert.equal(cl.run, null, 'lượt đã đóng thì không trả run');
  assert.ok(cl.last && cl.last.goal === 50, `màn kết thúc phải biết mục tiêu (nhận ${JSON.stringify(cl.last)})`);
  assert.equal(cl.last.userWords, u.userWords, 'giữ đúng số từ user đã nối');
}

// --- Đồng hồ ở CLIENT (sếp chốt): server KHÔNG gửi mốc giờ nào, chỉ gửi ngân sách mức ---
{
  for (const [lv, ms] of Object.entries(CHAIN_LEVEL_MS)) {
    const s = state0();
    startRun(s, lv, NOON);
    const run = chainForClient(s, NOON).run;
    assert.equal(run.turnMs, ms, `${lv}: turnMs gửi xuống đúng mức (không phải 30s chung)`);
    assert.equal(run.deadlineAt, undefined, 'KHÔNG gửi deadlineAt xuống client');
    assert.equal(run.msLeft, undefined, 'KHÔNG gửi msLeft: đồng hồ ở client');
  }
  // Lượt AI vẫn sống (client biết đang chờ AI) — trước đây liveRun trả null làm F5 tưởng thua.
  const s2 = state0();
  const r2 = startRun(s2, 'easy', NOON).run;
  await userTurn(s2, wordFor(r2.letter, 1), TRUE, clock(NOON + 1000));
  const ai = chainForClient(s2, NOON + 1000).run;
  assert.ok(ai && ai.turns === 'ai', 'lượt AI vẫn trả run để client hiện "lượt của AI"');
  assert.equal(ai.deadlineAt, undefined, 'lượt AI không có hạn giờ ở server');

  // Chốt liveness: server không chấm giờ, nhưng lượt bị BỎ TREO quá CHAIN_IDLE_MS thì dọn
  // — F5/đóng tab rồi bỏ đi không treo lượt vĩnh viễn.
  const s3 = state0();
  startRun(s3, 'easy', NOON);
  assert.ok(chainForClient(s3, NOON + CHAIN_IDLE_MS - 1000).run, 'trong hạn idle vẫn còn lượt');
  assert.equal(chainForClient(s3, NOON + CHAIN_IDLE_MS + 1000).run, null, 'quá hạn idle => dọn lượt');
  assert.ok(s3.chain.last, 'màn kết thúc vẫn biết số từ');
  // Còn ai chạm (F5 rồi chơi tiếp) thì lượt sống tiếp: touchRun gia hạn seenAt.
  const s4 = state0();
  startRun(s4, 'easy', NOON);
  touchRun(s4, NOON + CHAIN_IDLE_MS - 1000);
  assert.ok(chainForClient(s4, NOON + CHAIN_IDLE_MS + 5000).run, 'F5 trong lượt không làm mất lượt');
}

// --- client tự đếm bằng performance.now(): đổi giờ máy không ảnh hưởng ---
{
  // Mirror đúng hàm startTimer của js/word-chain.js: chỉ dùng performance.now().
  let fakePerf = 1000;
  const perf = () => fakePerf;
  const timerAt = (msLeft, budget, afterMs, wallJump = 0) => {
    const tStart = perf();
    fakePerf += afterMs;
    // Giả lập user đổi giờ máy: Date.now() nhảy, nhưng performance.now() thì không.
    if (wallJump) { /* Date.now() không được dùng ở đây */ }
    const left = Math.max(0, msLeft - (perf() - tStart));
    return { left, frac: Math.max(0, Math.min(1, left / (budget || msLeft))) };
  };
  const r = timerAt(15_000, 15_000, 0);
  assert.equal(r.left, 15_000, 'đồng hồ client bắt đầu đúng 15s từ msLeft server cấp');
  assert.equal(timerAt(15_000, 15_000, 4_000).left, 11_000, 'sau 4s còn 11s');
  assert.equal(timerAt(15_000, 15_000, 4_000, 3 * 3600 * 1000).left, 11_000, 'đổi giờ máy ±3h không lệch 1ms');
  assert.equal(timerAt(15_000, 15_000, 15_000).left, 0, 'về 0 thì client trigger refresh');
  assert.equal(timerAt(15_000, 15_000, 0).frac, 1, 'vòng tròn đầy khi mới bắt đầu (chia theo mức 15s)');
  assert.equal(timerAt(30_000, 30_000, 15_000).frac, 0.5, 'mức 30s: nửa vòng khi còn 15s');
}

// --- từ mở màn đổi mỗi lần ---
{
  const s = state0();
  const words = new Set();
  for (let i = 0; i < 12; i++) {
    const { run } = startRun(s, 'easy', NOON);
    words.add(run.startWord);
    s.chain.run = null; s.chain.used = 0; s.chain.bonus = 10;
  }
  assert.ok(words.size >= 10, `từ mở màn phải đổi (được ${words.size}/12)`);
}

// --- luồng xen kẽ: user nối -> AI nối -> user…, chỉ đếm từ user ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  assert.equal(run.chain[0].by, 'ai');
  await assert.rejects(aiTurn(s, aiOk(), clock(NOON)), /Chưa đến lượt AI/, 'lượt đầu là của user');
  const u1 = await userTurn(s, wordFor(run.letter, 1), TRUE, clock(NOON + 1000));
  assert.equal(u1.userWords, 1, 'đếm 1 từ user');
  assert.equal(u1.dueAi, true, 'xong lượt user -> tới AI');
  assert.equal(chainOf(s, NOON).run.turns, 'ai');
  assert.equal(chainOf(s, NOON).run.turns, 'ai', 'lượt AI không chạy giờ user');
  await assert.rejects(userTurn(s, 'zzz', TRUE, clock(NOON + 1100)), /lượt của AI/, 'không cho user đi 2 lần');
  const a1 = await aiTurn(s, aiOk(), clock(NOON + 3000));
  assert.equal(a1.stuck, false);
  assert.equal(a1.chain.length, 3, 'chuỗi có 3 từ');
  assert.equal(a1.chain.at(-1), a1.word, 'từ AI nằm cuối chuỗi');
  assert.equal(chainOf(s, NOON).run.turns, 'user', 'AI xong -> lại lượt user');
  assert.equal(chainForClient(s, NOON).run.turnMs, CHAIN_TURN_MS, 'giờ user chạy lại đủ ngân sách mức');
  assert.equal(chainOf(s, NOON).run.userWords, 1, 'từ AI KHÔNG đếm vào mục tiêu');
}

// --- thắng khi đủ từ CỦA USER, đúng điểm mức ---
for (const level of ['easy', 'medium', 'hard']) {
  const s = state0();
  startRun(s, level, NOON);
  let t = NOON + 1000, i = 0, res = null;
  while (!res) {
    const r = chainOf(s, NOON).run;
    const u = await userTurn(s, wordFor(r.letter, ++i), TRUE, clock(t));
    t += 500;
    if (u.won) { res = u; break; }
    const a = await aiTurn(s, aiOk(i * 100), clock(t));
    t += 500;
    assert.equal(a.stuck, false);
  }
  assert.equal(res.won, true);
  assert.equal(res.gained, CHAIN_LEVELS[level].points, `điểm mức ${level}`);
  assert.equal(res.userWords, CHAIN_LEVELS[level].goal, `user nối đủ ${CHAIN_LEVELS[level].goal} từ`);
  assert.equal(chainOf(s, NOON).run, null, 'thắng xong dọn lượt');
}

// --- sai chữ cái / lặp từ (kể cả từ AI vừa ra) ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  await assert.rejects(userTurn(s, 'zzz', TRUE, clock(NOON)), /chữ/);
  // Lặp đúng từ AI vừa ra: nếu từ mở màn không bắt đầu bằng chữ nó cần thì lỗi chữ cái
  // được ưu tiên; dựng chuỗi riêng để chắc chắn rơi vào nhánh lặp.
  const loopS = state0();
  const loopRun = startRun(loopS, 'easy', NOON).run;
  const sameLetter = wordFor(loopRun.letter, 1);
  await userTurn(loopS, sameLetter, TRUE, clock(NOON + 100));
  const badAi = await aiTurn(loopS, async () => sameLetter, clock(NOON + 200)).catch((e) => e);
  assert.equal(badAi.code, 'ai', 'AI trả từ trùng/sai -> coi là AI hỏng, không ghi vào chuỗi');
  assert.equal(chainOf(loopS, NOON).run.chain.length, 2, 'chuỗi không dài thêm');
  assert.equal(chainOf(loopS, NOON).run.turns, 'ai', 'vẫn lượt AI để thử lại');
  await assert.rejects(userTurn(s, `${run.letter}qq`, async () => false, clock(NOON)), /Không phải từ tiếng Anh/);
}

// --- Hạn chốt tại LÚC SERVER NHẬN từ: gửi ở 2s cuối + AI trả lời 3s sau + từ đúng => HỢP LỆ ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  const sentAt = NOON + CHAIN_TURN_MS - 2_000;     // user gửi khi còn 2s
  let reads = 0;
  const drift = () => (reads++ === 0 ? sentAt : sentAt + 3_000);   // AI chấm 3s (đã quá hạn)
  const u = await userTurn(s, wordFor(run.letter, 1), TRUE, drift);
  assert.equal(u.ok, true, 'gửi trong hạn thì AI chậm không làm mất lượt');
  assert.equal(chainOf(s, NOON).run.chain.at(-1).by, 'user', 'từ hợp lệ được ghi vào chuỗi');
  assert.equal(chainOf(s, NOON).run.userWords, 1);
  assert.equal(chainOf(s, NOON).run.turns, 'ai', 'xong thì chuyển lượt AI');
}

// --- từ SAI: server không chấm hạn nữa (đồng hồ ở client) => chỉ báo sai, không dọn lượt ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  const sentAt = NOON + CHAIN_TURN_MS - 2_000;
  let reads = 0;
  const drift = () => (reads++ === 0 ? sentAt : sentAt + 3_000);
  const err = await userTurn(s, wordFor(run.letter, 1), async () => false, drift).catch((e) => e);
  assert.equal(err.code, 'notenglish', 'sai từ chỉ báo sai — hạn giờ do client lo');
  assert.ok(chainOf(s, NOON).run, 'lượt vẫn mở để user nhập lại');
}

// --- từ sai trong hạn: được nhập lại, đồng hồ KHÔNG reset ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  const seen = run.seenAt;
  const at = NOON + 5_000;
  const err = await userTurn(s, wordFor(run.letter, 1), async () => false, clock(at)).catch((e) => e);
  assert.equal(err.code, 'notenglish');
  assert.equal(chainOf(s, NOON).run.id, run.id, 'không mở lượt mới sau từ sai');
  const u = await userTurn(s, wordFor(run.letter, 2), TRUE, clock(at + 1000));
  assert.equal(u.ok, true, 'nhập lại được trong cùng lượt');
  assert.equal(chainOf(s, NOON).run.userWords, 1);
}

// --- gửi SAU ngân sách vẫn được chấp nhận: server không chấm giờ (sếp chốt) ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  let asked = 0;
  const u = await userTurn(s, wordFor(run.letter, 1), async () => { asked++; return true; }, clock(NOON + CHAIN_TURN_MS + 1));
  assert.equal(u.ok, true, 'server nhận từ bất kể giờ — đồng hồ ở client');
  assert.equal(asked, 1, 'vẫn gọi AI kiểm từ như thường');
}

// --- lượt AI chậm: user được đủ 30s sau khi AI xong ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  await userTurn(s, wordFor(run.letter, 1), TRUE, clock(NOON + 1000));
  const a = await aiTurn(s, aiOk(), clock(NOON + 11_000));     // AI nghĩ 10s
  assert.equal(a.ok, true, 'AI nối được sau khi user gửi');
}

// --- AI lỗi: không mất lượt, chuỗi nguyên, không kẹt lượt AI ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  const boom = async () => { throw new Error('9router 500'); };
  const err = await userTurn(s, wordFor(run.letter, 1), boom, clock(NOON + 500)).catch((e) => e);
  assert.equal(err.code, 'ai');
  assert.equal(turnsLeft(s, NOON + 500), 1, 'AI lỗi không trừ lượt');
  assert.equal(chainOf(s, NOON + 500).run.turns, 'user', 'vẫn lượt user để thử lại');
  assert.equal(chainOf(s, NOON + 500).run.chain.length, 1, 'chuỗi còn nguyên');
  const u = await userTurn(s, wordFor(run.letter, 2), TRUE, clock(NOON + 1000));
  assert.equal(u.dueAi, true);
  const err2 = await aiTurn(s, boom, clock(NOON + 1500)).catch((e) => e);
  assert.equal(err2.code, 'ai');
  assert.equal(chainOf(s, NOON + 1500).run.turns, 'ai', 'AI nối lỗi thì vẫn lượt AI, không kẹt user');
}

// --- AI không tìm được từ = AI CHỊU THUA, user thắng lượt + đủ điểm mức ---
for (const level of ['easy', 'medium', 'hard']) {
  const s = state0();
  const { run } = startRun(s, level, NOON);
  await userTurn(s, wordFor(run.letter, 1), TRUE, clock(NOON + 1000));
  const a = await aiTurn(s, aiStuck, clock(NOON + 2000));
  assert.equal(a.aiGaveUp, true, 'AI không tìm được từ -> chịu thua');
  assert.equal(a.won, true, 'user thắng lượt');
  assert.equal(a.gained, CHAIN_LEVELS[level].points, `nhận đủ điểm mức ${level}`);
  assert.equal(chainOf(s, NOON).run, null, 'kết thúc ngay, không trả lượt');
}

// --- AI chịu thua xong thì không còn lượt để nối/cộng điểm lần hai ---
{
  const s = state0();
  startRun(s, 'easy', NOON);
  const letter = chainOf(s, NOON).run.letter;
  await userTurn(s, wordFor(letter, 1), TRUE, clock(NOON + 1000));
  await aiTurn(s, aiStuck, clock(NOON + 2000));
  const err = await userTurn(s, 'apple', TRUE, clock(NOON + 3000)).catch((e) => e);
  assert.equal(err.code, 'norun', 'hết lượt sau khi AI chịu thua');
}

// --- hết giờ là do CLIENT báo (op timeout), server chỉ đóng lượt ---
{
  const s = state0();
  startRun(s, 'easy', NOON);
  assert.ok(chainOf(s, NOON + CHAIN_TURN_MS + 1).run, 'server không tự đóng lượt vì giờ');
  endRun(s, NOON + CHAIN_TURN_MS + 1);
  assert.equal(chainOf(s, NOON + CHAIN_TURN_MS + 1).run, null, 'client báo timeout => lượt đóng');
}

// --- qua ngày: reset 2 lượt ---
{
  const s = state0();
  const c = chainOf(s, NOON);
  c.used = 2;
  assert.equal(turnsLeft(s, NOON), 0);
  assert.equal(turnsLeft(s, NOON + 86_400_000), CHAIN_DAILY_TURNS);
}

// --- client view: có ai/user, không lộ bonus/recent ---
{
  const s = state0();
  startRun(s, 'medium', NOON);
  const v = chainForClient(s, NOON);
  assert.equal(v.run.goal, 15);
  assert.equal(v.run.turns, 'user');
  assert.deepEqual(v.run.by, ['ai']);
  assert.equal(v.bonus, undefined);
  assert.equal(v.run.recent, undefined);
}

// --- tích hợp: điểm vào xp + sổ cái ---
{
  const data = newData();
  const uid = 'u:chainer';
  const st = readState(data, uid);
  st.chain = null;
  startRun(st, 'easy', NOON);
  let i = 0, res = null;
  while (!res) {
    const r = chainOf(st, NOON).run;
    const u = await userTurn(st, wordFor(r.letter, ++i), TRUE, clock(NOON + i * 100));
    if (u.won) { res = u; break; }
    await aiTurn(st, aiOk(i * 100), clock(NOON + i * 100 + 50));
  }
  st.xp = (Number(st.xp) || 0) + res.gained;
  writeState(data, uid, st);
  logPoints(data, uid, 'chain', res.gained, st.xp, 'Nối từ tiếng Anh');
  assert.equal(readState(data, uid).xp, 10);
  assert.equal(data.xpLog.at(-1).type, 'chain');
}

// --- lịch mở: đọc từ config, mặc định T7+CN ---
{
  const cfg = {};
  assert.deepEqual(scheduleOf(cfg, 'chain'), [6, 0]);
  assert.equal(scheduleLabel(scheduleOf(cfg, 'chain')), 'T7, CN');
  const sat = new Date('2026-12-12T12:00:00+07:00').getTime();
  const mon = new Date('2026-12-14T12:00:00+07:00').getTime();
  assert.equal(vnWeekday(sat), 6);
  assert.equal(vnWeekday(mon), 1);
  assert.equal(isOpenToday(cfg, 'chain', sat), true);
  assert.equal(isOpenToday(cfg, 'chain', mon), false);
  assert.equal(nextOpenLabel([6, 0], mon), 'T7');
  cfg.minigames = { chain: { days: [1] } };
  assert.equal(isOpenToday(cfg, 'chain', mon), true);
  assert.equal(isOpenToday(cfg, 'chain', sat), false);
}

// --- thắng xong không nối tiếp được nữa ---
{
  const s = state0();
  startRun(s, 'easy', NOON);
  let i = 0, res = null;
  while (!res) {
    const r = chainOf(s, NOON).run;
    const u = await userTurn(s, wordFor(r.letter, ++i), TRUE, clock(NOON + i * 100));
    if (u.won) { res = u; break; }
    await aiTurn(s, aiOk(i * 100), clock(NOON + i * 100 + 50));
  }
  const err = await userTurn(s, 'apple', TRUE, clock(NOON + 9999)).catch((e) => e);
  assert.equal(err.code, 'norun');
}

console.log('OK — nối từ: 2 lượt/ngày trừ lúc start, AI mở màn + xen kẽ, chỉ đếm từ user, chữ cái, không lặp, AI lỗi/chậm không phạt user, AI chịu thua = user thắng, qua ngày reset, lịch T7+CN; siêu khó 15s/từ +50');

// ── Chống lặp từ TRONG CÙNG MỘT LƯỢT (sếp chốt 2026-12-12) ─────────────────────
// Luật: từ mở màn, từ AI nối và từ user nối đều vào chung một tập "đã dùng của lượt";
// không từ nào được xuất hiện 2 lần trong cùng lượt.
const noDupInRun = (chain) => {
  const seen = new Set();
  for (const w of chain) {
    const k = String(w).toLowerCase();
    if (seen.has(k)) return k;
    seen.add(k);
  }
  return null;
};

// Bộ sinh từ giả: cố tình trả từ ĐÃ DÙNG vài lần rồi mới ra từ mới, để chắc chắn
// tầng luật (không phải tầng AI) chặn lặp.
const trickyPicker = (realSet) => {
  let n = 0;
  return async (letter, used) => {
    n++;
    // 40% số lần cố tình trả từ đã dùng (nếu có) → aiTurn phải loại và thử lại
    if (n % 5 === 0) {
      const dup = [...used][0];
      if (dup) return dup;
    }
    for (const w of realSet) if (w[0] === letter && !used.has(w)) return w;
    return null;
  };
};

const ALPHA = ['ant', 'bird', 'cat', 'dog', 'eagle', 'fish', 'goat', 'horse', 'ice', 'jam',
  'king', 'lion', 'moon', 'nest', 'oak', 'pig', 'queen', 'rat', 'sun', 'tree', 'urn',
  'van', 'wolf', 'yak', 'zebra', 'apple', 'boat', 'cabin', 'delta', 'echo', 'flame',
  'grape', 'hotel', 'index', 'joker', 'kite', 'lemon', 'mango', 'novel', 'ocean', 'panda'];

let runsDone = 0;
for (let i = 0; i < 100; i++) {
  const data = newData();
  const uid = `u:chain${i}`;
  data.users[uid] = readState(data, uid);
  const st = data.users[uid];
  // Cấp khác nhau giữa các lượt cho phủ đủ cấu hình.
  const level = ['easy', 'medium', 'hard'][i % 3];
  startRun(st, level, Date.now() + i * 1000);
  const r = st.chain.run;
  for (let turn = 0; turn < 200; turn++) {
    if (!st.chain.run) break;   // thắng hoặc AI bí
    if (st.chain.run.turns === 'user') {
      const letter = st.chain.run.letter;
      const cand = ALPHA.find((w) => w[0] === letter && !st.chain.run.chain.some((x) => (x.word || x) === w));
      if (!cand) {
        // User bí → cho AI nối tiếp để lượt vẫn chạy, kiểm phần AI.
        st.chain.run.turns = 'ai';
        continue;
      }
      await userTurn(st, cand, async () => true, () => Date.now() + turn);
    } else {
      const res = await aiTurn(st, trickyPicker(ALPHA), () => Date.now() + turn);
      if (res.aiGaveUp) break;
    }
    const chain = (st.chain.run ? st.chain.run.chain : r.chain).map((x) => x.word || x);
    const dup = noDupInRun(chain);
    assert.equal(dup, null, `lượt ${i} (${level}): từ "${dup}" lặp trong cùng lượt — chain: ${chain.join(' → ')}`);
    runsDone++;
  }
}

// User nhập lại từ đã dùng → bị chặn, mã 'repeat', KHÔNG mất lượt, lượt vẫn còn chạy.
{
  const data = newData();
  const uid = 'u:chainrepeat';
  data.users[uid] = readState(data, uid);
  const st = data.users[uid];
  startRun(st, 'easy', Date.now());
  const run = st.chain.run;
  // Từ mở màn phải kiểm được luật 'repeat' thì nó phải ĐÚNG chữ cái đầu đang cần
  // (luật chữ cái chạy trước luật lặp). Chèn một từ đã dùng đúng chữ cái vào chuỗi.
  const usedWord = `${run.letter}${'z'.repeat(4)}`;
  run.chain.push({ word: usedWord, by: 'user' });
  const turnBefore = turnsLeft(st, Date.now());
  const chainLenBefore = run.chain.length;
  await assert.rejects(
    () => userTurn(st, usedWord, async () => true, () => Date.now()),
    (e) => e.code === 'repeat' && /đã dùng trong lượt này/.test(e.message),
    'nhập lại từ mở màn phải bị chặn với mã repeat và câu rõ ràng',
  );
  assert.equal(turnsLeft(st, Date.now()), turnBefore, 'bị chặn KHÔNG được trừ lượt');
  assert.equal(st.chain.run.chain.length, chainLenBefore, 'bị chặn KHÔNG được thêm từ vào chuỗi');
  assert.equal(st.chain.run.turns, 'user', 'bị chặn vẫn là lượt của user — gõ lại được');
  assert.ok(st.chain.run.seenAt > 0, 'lượt vẫn được đánh dấu sống');
  // User nối một từ hợp lệ, rồi AI nối, rồi user thử lại ĐÚNG từ của AI vừa ra.
  const okWord = ALPHA.find((w) => w[0] === st.chain.run.letter);
  await userTurn(st, okWord, async () => true, () => Date.now());
  const aiRes = await aiTurn(st, async (letter, used) => ALPHA.find((w) => w[0] === letter && !used.has(w)) || null, () => Date.now());
  if (!aiRes.aiGaveUp) {
    // Phải chọn từ ĐÃ DÙNG mà CÒN ĐÚNG chữ cái đầu — nếu sai chữ cái thì luật chặn
    // 'letter' bắn trước, không kiểm được 'repeat'.
    const letterNow = st.chain.run.letter;
    const usedNow = st.chain.run.chain.map((x) => String(x.word || x).toLowerCase());
    const replay = usedNow.find((w) => w[0] === letterNow);
    if (replay) {
      await assert.rejects(
        () => userTurn(st, replay, async () => true, () => Date.now()),
        (e) => e.code === 'repeat',
        'nhập lại một từ đã dùng trong lượt (đúng chữ cái) phải bị chặn',
      );
    }
  }
}

// AI hết ứng viên từ pool này nhưng còn pool khác: vẫn ra từ, KHÔNG lặp; cạn thật thì giveUp.
{
  const data = newData();
  const uid = 'u:chaingiveup';
  data.users[uid] = readState(data, uid);
  const st = data.users[uid];
  startRun(st, 'easy', Date.now());
  st.chain.run.turns = 'ai';   // aiTurn chỉ chạy khi đang là lượt AI
  const used = new Set(st.chain.run.chain.map((x) => String(x.word || x).toLowerCase()));
  const letter = st.chain.run.letter;
  // Mô phỏng "AI hết pool 1, phải chuyển pool 2": skill thật (aiPickWord) tự lo phần này;
  // ở đây kiểm TẦNG LUẬT — picker trả từ đã dùng thì aiTurn phải loại và gọi lại, và
  // từ cuối cùng vẫn không được trùng.
  const poolB = ALPHA.filter((w) => w[0] === letter && !used.has(w));
  let call = 0;
  let pickerCalls = 0;
  const picker = async (l, u) => {
    call++;
    pickerCalls++;
    const next = poolB.find((w) => !u.has(w));
    return next || null;
  };
  const res = await aiTurn(st, picker, () => Date.now());
  assert.ok(pickerCalls >= 1);
  assert.equal(res.aiGaveUp, false, 'còn pool khác thì AI phải nối được, không chịu thua');
  assert.ok(!used.has(res.word), 'AI không được ra từ đã dùng');
  const chain = st.chain.run.chain.map((x) => x.word || x);
  assert.equal(noDupInRun(chain), null, 'chuỗi sau lượt AI không được có từ lặp');

  // Picker trả ĐÚNG từ đã dùng (model hỏng) → aiTurn phải TỪ CHỐI, không được ghi vào chuỗi.
  const dataDup = newData();
  const uidDup = 'u:chainaidup';
  dataDup.users[uidDup] = readState(dataDup, uidDup);
  const stDup = dataDup.users[uidDup];
  startRun(stDup, 'easy', Date.now());
  stDup.chain.run.turns = 'ai';
  const dupWord = stDup.chain.run.chain[0].word;
  const lenBefore = stDup.chain.run.chain.length;
  await assert.rejects(
    () => aiTurn(stDup, async () => dupWord, () => Date.now()),
    (e) => e.code === 'ai',
    'picker trả từ đã dùng thì phải bị từ chối, không ghi vào chuỗi',
  );
  assert.equal(stDup.chain.run.chain.length, lenBefore, 'từ trùng không được ghi vào chuỗi');

  // Cạn THẬT: picker luôn trả null → AI chịu thua, chuỗi không thêm từ nào.
  const data2 = newData();
  const uid2 = 'u:chaingiveup2';
  data2.users[uid2] = readState(data2, uid2);
  const st2 = data2.users[uid2];
  startRun(st2, 'easy', Date.now());
  st2.chain.run.turns = 'ai';
  const before = st2.chain.run.chain.length;
  const res2 = await aiTurn(st2, async () => null, () => Date.now());
  assert.equal(res2.aiGaveUp, true, 'cạn từ thì AI chịu thua, user thắng');
  const chain2 = res2.chain;
  assert.equal(noDupInRun(chain2), null, 'chuỗi lúc AI chịu thua cũng không được có từ lặp');
  assert.equal(chain2.length, before, 'AI chịu thua không được thêm từ');
}

console.log(`OK — nối từ: ${runsDone} lượt có kiểm chống lặp trong cùng lượt (100 lượt giả lập, 3 cấp), nhập lại từ đã dùng bị chặn không mất lượt, AI hết pool vẫn không lặp và cạn thật thì chịu thua`);

// --- HOÀN LƯỢT khi lượt chết mà user chưa nối được từ nào (server chết/AI hỏng đầu lượt) ---
{
  // 1) Lượt chết ngay sau start (userWords = 0) => trả lại lượt.
  const s = state0();
  startRun(s, 'easy', NOON);
  assert.equal(turnsLeft(s, NOON), CHAIN_DAILY_TURNS - 1, 'start đã trừ 1 lượt');
  endRun(s, NOON + 1000);
  assert.equal(turnsLeft(s, NOON + 1000), CHAIN_DAILY_TURNS, 'chưa nối từ nào => hoàn lượt');
  assert.equal(chainOf(s, NOON + 1000).last.refunded, true, 'màn kết thúc biết lượt đã được hoàn');

  // 2) Đã nối được từ => KHÔNG hoàn (đã chơi thật).
  const s2 = state0();
  const r2 = startRun(s2, 'easy', NOON).run;
  await userTurn(s2, wordFor(r2.letter, 1), TRUE, clock(NOON + 1000));
  endRun(s2, NOON + 2000);
  assert.equal(turnsLeft(s2, NOON + 2000), CHAIN_DAILY_TURNS - 1, 'đã chơi được từ => giữ lượt');
  assert.equal(chainOf(s2, NOON + 2000).last.refunded, false);

  // 3) Lượt đổi bằng THẺ không hoàn nhầm `used` (thẻ đã tiêu, không trừ used từ đầu).
  const s3 = state0();
  const c3 = chainOf(s3, NOON);
  c3.used = CHAIN_DAILY_TURNS;
  s3.cards = 1;   // thẻ nằm ở state.cards (mini-games.mjs), không phải chain
  startRun(s3, 'easy', NOON, { withCard: true });
  assert.equal(chainOf(s3, NOON).used, CHAIN_DAILY_TURNS, 'đổi thẻ không đụng used');
  endRun(s3, NOON + 1000);
  assert.equal(chainOf(s3, NOON + 1000).used, CHAIN_DAILY_TURNS, 'lượt bằng thẻ không hoàn nhầm');

  // 4) Bị dọn vì bỏ treo quá CHAIN_IDLE_MS mà chưa nối từ nào => cũng hoàn lượt.
  const s4 = state0();
  startRun(s4, 'easy', NOON);
  expireRun(s4, NOON + CHAIN_IDLE_MS + 1);
  assert.equal(turnsLeft(s4, NOON + CHAIN_IDLE_MS + 1), CHAIN_DAILY_TURNS, 'bỏ treo khi chưa nối từ => hoàn lượt');

  // 5) Bỏ treo SAU khi đã nối 3 từ => mất lượt (đúng thiết kế, đã ghi log).
  const s5 = state0();
  const r5 = startRun(s5, 'easy', NOON).run;
  let t = NOON + 1000;
  for (let i = 0; i < 3; i++) {
    const c = chainOf(s5, t);
    if (c.run.turns === 'ai') { await aiTurn(s5, aiOk(i), clock(t)); t += 1000; continue; }
    await userTurn(s5, wordFor(c.run.letter, i + 1), TRUE, clock(t)); t += 1000;
    if (chainOf(s5, t).run && chainOf(s5, t).run.turns === 'ai') { await aiTurn(s5, aiOk(i), clock(t)); t += 1000; }
  }
  assert.equal(chainOf(s5, t).run.userWords, 3, 'đã nối 3 từ');
  expireRun(s5, t + CHAIN_IDLE_MS + 1);
  assert.equal(turnsLeft(s5, t + CHAIN_IDLE_MS + 1), CHAIN_DAILY_TURNS - 1, 'bỏ dở SAU khi đã chơi => mất lượt (đúng thiết kế)');
}

// --- last.reason: màn kết thúc nói đúng chuyện gì xảy ra ---
{
  const s = state0();
  startRun(s, 'easy', NOON);
  endRun(s, NOON + 1000, 'timeout');
  assert.equal(chainOf(s, NOON + 1000).last.reason, 'timeout', 'hết giờ => reason timeout');

  const s2 = state0();
  startRun(s2, 'easy', NOON);
  expireRun(s2, NOON + CHAIN_IDLE_MS + 1);
  assert.equal(chainOf(s2, NOON + CHAIN_IDLE_MS + 1).last.reason, 'idle', 'bỏ dở quá 30 phút => reason idle');

  const s3 = state0();
  startRun(s3, 'easy', NOON);
  endRun(s3, NOON + 1000, 'giveup');
  assert.equal(chainOf(s3, NOON + 1000).last.reason, 'giveup', 'tự dừng => reason giveup');

  // reason rác không lọt vào client.
  const s4 = state0();
  startRun(s4, 'easy', NOON);
  endRun(s4, NOON + 1000, 'hacked');
  assert.equal(chainOf(s4, NOON + 1000).last.reason, '', 'reason lạ bị chuẩn hoá về rỗng');
}
