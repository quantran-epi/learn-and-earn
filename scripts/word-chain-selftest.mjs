// Kiểm tra luật Nối từ (đấu với AI): 2 lượt/ngày trừ lúc bắt đầu, AI mở màn, xen kẽ lượt,
// chỉ đếm từ của user, chữ cái nối, không lặp, AI lỗi/chậm KHÔNG phạt user, AI bí trả lượt,
// lịch mở. Chạy: node scripts/word-chain-selftest.mjs
import assert from 'node:assert/strict';
import { readState, writeState, newData, logPoints } from './local-state.mjs';
import { CHAIN_LEVELS, CHAIN_LEVEL_MS, CHAIN_TURN_MS, CHAIN_DAILY_TURNS, chainOf, turnsLeft, startRun, userTurn, aiTurn, expireRun, chainForClient, scheduleLabel, scheduleOf, vnWeekday, isOpenToday, nextOpenLabel } from './word-chain.mjs';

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
  const s = state0();
  startRun(s, 'easy', NOON);
  assert.equal(expireRun(s, NOON + CHAIN_TURN_MS + 1), true);
  startRun(s, 'easy', NOON + CHAIN_TURN_MS + 2);
  expireRun(s, NOON + 2 * CHAIN_TURN_MS + 5);
  assert.equal(turnsLeft(s, NOON + 3 * CHAIN_TURN_MS), 0, 'hết 2 lượt');
  assert.throws(() => startRun(s, 'easy', NOON + 3 * CHAIN_TURN_MS), /Hết lượt/);
}

// --- admin tặng lượt ---
{
  const s = state0();
  const c = chainOf(s, NOON);
  c.used = 2; c.bonus = 1;
  assert.equal(turnsLeft(s, NOON), 1);
}

// --- Siêu khó: 15s/lượt user, 50 từ, 50 điểm; AI không tính giờ ---
{
  const s = state0();
  const { run } = startRun(s, 'super', NOON);
  assert.equal(run.deadlineAt - NOON, 15_000, 'siêu khó: lượt user chỉ 15s');
  assert.equal(CHAIN_LEVELS.super.goal, 50);
  assert.equal(CHAIN_LEVELS.super.points, 50);
  // gửi sát hạn (còn 1s) vẫn hợp lệ
  const sentAt = NOON + 14_000;
  const u = await userTurn(s, wordFor(run.letter, 1), TRUE, clock(sentAt));
  assert.equal(u.ok, true, 'submit sát hạn 15s vẫn hợp lệ');
  // qua hạn thì thua, không gọi AI
  const s2 = state0();
  const r2 = startRun(s2, 'super', NOON).run;
  let asked = 0;
  const err = await userTurn(s2, wordFor(r2.letter, 1), async () => { asked++; return true; }, clock(NOON + 15_001)).catch((e) => e);
  assert.equal(err.code, 'timeout', 'quá 15s => thua');
  assert.equal(asked, 0);
  // lượt AI xong vẫn chỉ 15s cho user
  const a = await aiTurn(s, aiOk(), clock(sentAt + 5_000));
  assert.equal(a.deadlineAt - (sentAt + 5_000), 15_000, 'lượt AI không ăn giờ; user vẫn 15s');

  // Hết giờ KHÔNG được làm màn kết thúc hiện "0/0 từ": server giữ lại số của lượt vừa rồi.
  assert.equal(expireRun(s, NOON), false, 'vừa nhận từ hợp lệ, chưa hết giờ của lượt mới');
  assert.equal(expireRun(s, sentAt + 5_000 + 15_001), true, 'quá hạn lượt user => dọn lượt');
  const cl = chainForClient(s, sentAt + 5_000 + 15_001);
  assert.equal(cl.run, null);
  assert.ok(cl.last && cl.last.goal === 50, `màn kết thúc phải biết mục tiêu (nhận ${JSON.stringify(cl.last)})`);
  assert.equal(cl.last.userWords, u.userWords, 'giữ đúng số từ user đã nối');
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
  assert.equal(chainOf(s, NOON).run.deadlineAt, 0, 'lượt AI không chạy giờ user');
  await assert.rejects(userTurn(s, 'zzz', TRUE, clock(NOON + 1100)), /lượt của AI/, 'không cho user đi 2 lần');
  const a1 = await aiTurn(s, aiOk(), clock(NOON + 3000));
  assert.equal(a1.stuck, false);
  assert.equal(a1.chain.length, 3, 'chuỗi có 3 từ');
  assert.equal(a1.chain.at(-1), a1.word, 'từ AI nằm cuối chuỗi');
  assert.equal(chainOf(s, NOON).run.turns, 'user', 'AI xong -> lại lượt user');
  assert.equal(chainOf(s, NOON).run.deadlineAt, NOON + 3000 + CHAIN_TURN_MS, 'giờ user chạy lại đủ 30s');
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

// --- từ SAI, AI chấm xong đã quá hạn => thua (hết giờ mà chưa có từ hợp lệ) ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  const sentAt = NOON + CHAIN_TURN_MS - 2_000;
  let reads = 0;
  const drift = () => (reads++ === 0 ? sentAt : sentAt + 3_000);
  const err = await userTurn(s, wordFor(run.letter, 1), async () => false, drift).catch((e) => e);
  assert.equal(err.code, 'timeout', 'sai từ + quá hạn = thua');
  assert.equal(chainOf(s, NOON).run, null, 'dọn lượt');
}

// --- từ sai trong hạn: được nhập lại, đồng hồ KHÔNG reset ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  const deadline = run.deadlineAt;
  const at = NOON + 5_000;
  const err = await userTurn(s, wordFor(run.letter, 1), async () => false, clock(at)).catch((e) => e);
  assert.equal(err.code, 'notenglish');
  assert.equal(chainOf(s, NOON).run.deadlineAt, deadline, 'không gia hạn sau từ sai');
  const u = await userTurn(s, wordFor(run.letter, 2), TRUE, clock(at + 1000));
  assert.equal(u.ok, true, 'nhập lại được trong cùng lượt');
  assert.equal(chainOf(s, NOON).run.userWords, 1);
}

// --- gửi SAU hạn => thua ngay, không gọi AI ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  let asked = 0;
  const err = await userTurn(s, wordFor(run.letter, 1), async () => { asked++; return true; }, clock(NOON + CHAIN_TURN_MS + 1)).catch((e) => e);
  assert.equal(err.code, 'timeout');
  assert.equal(asked, 0, 'quá hạn thì không gọi AI');
}

// --- lượt AI chậm: user được đủ 30s sau khi AI xong ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  await userTurn(s, wordFor(run.letter, 1), TRUE, clock(NOON + 1000));
  const a = await aiTurn(s, aiOk(), clock(NOON + 11_000));     // AI nghĩ 10s
  assert.equal(a.deadlineAt, NOON + 11_000 + CHAIN_TURN_MS, 'user có đủ 30 giây sau khi AI xong');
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

// --- quá giờ = thua ---
{
  const s = state0();
  const { run } = startRun(s, 'easy', NOON);
  const err = await userTurn(s, wordFor(run.letter, 1), TRUE, clock(NOON + CHAIN_TURN_MS + 1)).catch((e) => e);
  assert.equal(err.code, 'timeout');
  assert.equal(chainOf(s, NOON + CHAIN_TURN_MS + 1).run, null);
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
