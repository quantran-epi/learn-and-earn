// Kiểm 3 minigame mới (wordfill, listen, scramble): pool dùng được cả 3, chữ xếp PHẢI xáo
// khác thứ tự đáp án, trừ lượt lúc start, hạn chốt tại lúc nhận request, thắng cộng đúng điểm,
// lịch mở per-game, state riêng từng user. Chạy: node scripts/mini-games-selftest.mjs
import assert from 'node:assert/strict';
import { GAMES, POOL, MINI_GAME_LIST, scrambleLetters, gameOf, turnsLeftOf, startGame, submit, giveUp, useHint } from './mini-games.mjs';
import { MINIGAMES, isOpenToday, scheduleOf, MINIGAME_DEFAULT_SCHEDULE } from './word-chain.mjs';

const NOON = new Date('2026-12-12T12:00:00+07:00').getTime();
const state0 = () => ({ mini: null });
// rnd tuần tự để test tất định.
const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };

// --- Pool: đủ dùng cho cả 3 mức của cả 3 game ---
{
  assert.ok(POOL.length >= 70, 'pool đủ lớn');
  assert.ok(POOL.every((p) => /^[a-z]{4,12}$/.test(p.w)), 'từ chỉ chữ thường 4–12');
  assert.ok(POOL.every((p) => p.vi.length > 0), 'mọi từ có nghĩa tiếng Việt');
  assert.equal(new Set(POOL.map((p) => p.w)).size, POOL.length, 'không trùng từ');
  for (const [id, g] of Object.entries(GAMES)) {
    for (const [lv, cfg] of Object.entries(g.levels)) {
      const n = POOL.filter((p) => p.w.length >= cfg.len[0] && p.w.length <= cfg.len[1]).length;
      assert.ok(n >= 5, `${id}/${lv} cần ít nhất 5 từ trong dải ${cfg.len.join('–')} (có ${n})`);
    }
  }
  assert.deepEqual(MINI_GAME_LIST.map((g) => g.id), ['wordfill', 'listen', 'scramble']);
}

// --- MINIGAMES gộp đủ 4 game + lịch mặc định riêng từng game ---
{
  assert.deepEqual(MINIGAMES.map((g) => g.id), ['chain', 'wordfill', 'listen', 'scramble']);
  for (const id of ['chain', 'wordfill', 'listen', 'scramble']) assert.ok(MINIGAME_DEFAULT_SCHEDULE[id], `${id} có lịch mặc định`);
}

// --- Xếp chữ: chữ đưa ra KHÔNG BAO GIỜ đúng thứ tự đáp án ---
{
  for (const { w } of POOL) {
    // rnd xấu: luôn trả 0 => Fisher-Yates vẫn ra thứ tự khác; nếu trùng thì phải xoay vòng.
    assert.notEqual(scrambleLetters(w, () => 0).join(''), w, `"${w}" phải bị xáo`);
    assert.notEqual(scrambleLetters(w, () => 0.999).join(''), w, `"${w}" phải bị xáo (rnd cao)`);
    assert.notEqual(scrambleLetters(w).join(''), w, `"${w}" phải bị xáo (rnd thường)`);
  }
  // Giữ đúng đa tập chữ cái (không làm mất/đổi chữ).
  for (const { w } of POOL) assert.deepEqual([...scrambleLetters(w)].sort(), [...w].sort(), `"${w}" giữ nguyên chữ cái`);
  // 60 lần liên tiếp cùng 1 từ, không lần nào ra trùng thứ tự.
  for (let i = 0; i < 60; i++) assert.notEqual(scrambleLetters('garden').join(''), 'garden');
  assert.deepEqual(scrambleLetters('aa').join(''), 'aa', 'từ 1 chữ cái lặp: không xáo được thì giữ nguyên');
}

// --- Lượt: 2–3/ngày, trừ NGAY lúc start, resume không trừ thêm ---
{
  for (const [id, g] of Object.entries(GAMES)) {
    const s = state0();
    assert.equal(turnsLeftOf(s, id, NOON), g.daily, `${id}: ${g.daily} lượt/ngày`);
    startGame(s, id, 'easy', NOON);
    assert.equal(turnsLeftOf(s, id, NOON), g.daily - 1, `${id}: start trừ 1 lượt`);
    const again = startGame(s, id, 'easy', NOON + 1000);
    assert.equal(again.resumed, true, `${id}: lượt dở được nối tiếp`);
    assert.equal(turnsLeftOf(s, id, NOON + 1000), g.daily - 1, `${id}: resume không trừ thêm`);
    // Dùng hết lượt rồi start phải bị chặn.
    const c = gameOf(s, id, NOON);
    c.used = g.daily + c.bonus;
    assert.throws(() => startGame(s, id, 'easy', NOON + 2_000_000), /Hết lượt/, `${id}: hết lượt thì chặn`);
  }
}

// --- wordfill: mặt nạ che đúng `reveal` chữ, phần còn lại rỗng ---
{
  for (const level of ['easy', 'medium', 'hard']) {
    const s = state0();
    const { run } = startGame(s, 'wordfill', level, NOON);
    assert.equal(run.rounds.length, GAMES.wordfill.levels[level].rounds, `${level}: đúng số từ`);
    for (const r of run.rounds) {
      const open = r.mask.filter(Boolean).length;
      assert.equal(open, GAMES.wordfill.levels[level].reveal, 'số chữ mở sẵn đúng mức');
      assert.equal(r.mask.length, r.word.length, 'mặt nạ cùng độ dài từ');
      r.mask.forEach((ch, i) => { if (ch) assert.equal(ch, r.word[i], 'chữ mở phải đúng vị trí'); });
      assert.ok(r.vi, 'có nghĩa tiếng Việt (hiện luôn)');
      assert.ok(r.word.length >= GAMES.wordfill.levels[level].len[0], 'độ dài đúng dải mức');
    }
  }
}

// --- listen: có lựa chọn chứa đáp án, đúng số lựa chọn, không trùng ---
{
  for (const level of ['easy', 'medium', 'hard']) {
    const s = state0();
    const { run } = startGame(s, 'listen', level, NOON);
    const want = GAMES.listen.levels[level].options;
    for (const r of run.rounds) {
      assert.equal(r.options.length, want, 'đúng số lựa chọn');
      assert.equal(new Set(r.options).size, want, 'không trùng lựa chọn');
      assert.ok(r.options.includes(r.word), 'có đáp án trong lựa chọn');
      assert.ok(r.speak, 'có từ để đọc');
    }
  }
}

// --- scramble: mỗi từ có chữ xáo khác đáp án + số gợi ý đúng mức ---
{
  for (const level of ['easy', 'medium', 'hard']) {
    const s = state0();
    const { run } = startGame(s, 'scramble', level, NOON);
    for (const r of run.rounds) {
      assert.notEqual(r.letters.join(''), r.word, 'chữ xáo KHÁC thứ tự đáp án');
      assert.deepEqual([...r.letters].sort(), [...r.word].sort(), 'đủ chữ cái');
      assert.equal(r.hintsLeft, GAMES.scramble.levels[level].hints, 'số gợi ý đúng mức');
    }
  }
}

// --- submit: sai trong hạn => làm lại, hạn KHÔNG đổi; đúng => sang từ; đủ => thắng + điểm ---
for (const [id, g] of Object.entries(GAMES)) {
  const s = state0();
  const { run } = startGame(s, id, 'easy', NOON);
  const deadline = run.deadlineAt;
  const first = run.rounds[0];
  const wrong = id === 'listen' ? (first.options.indexOf(first.word) + 1) % first.options.length : 'zzzz';
  const bad = submit(s, id, wrong, NOON + 1000);
  assert.equal(bad.correct, false, `${id}: sai thì correct=false`);
  assert.equal(gameOf(s, id, NOON).run.deadlineAt, deadline, `${id}: hạn không đổi sau khi sai`);
  assert.equal(gameOf(s, id, NOON).run.idx, 0, `${id}: vẫn ở từ cũ`);

  // Trả lời đúng lần lượt tới hết.
  let out = null;
  let t = NOON + 1500;
  for (let i = 0; i < run.rounds.length; i++) {
    const round = gameOf(s, id, NOON).run.rounds[i];
    const val = id === 'listen' ? round.options.indexOf(round.word) : round.word;
    out = submit(s, id, val, t);
    t += 200;
    assert.equal(out.correct, true, `${id}: đáp án đúng phải được nhận`);
  }
  assert.equal(out.won, true, `${id}: xong hết từ => thắng`);
  assert.equal(out.gained, g.levels.easy.points, `${id}: +đúng điểm mức`);
  assert.equal(gameOf(s, id, NOON).run, null, `${id}: dọn lượt sau khi thắng`);
}

// --- hạn chốt tại LÚC NHẬN request: trả lời sau hạn => thua, không tính đúng ---
{
  const s = state0();
  const { run } = startGame(s, 'wordfill', 'easy', NOON);
  const err = (() => { try { submit(s, 'wordfill', run.rounds[0].word, NOON + GAMES.wordfill.levels.easy.ms + 1); } catch (e) { return e; } })();
  assert.equal(err.code, 'timeout', 'quá hạn => timeout');
  assert.equal(gameOf(s, 'wordfill', NOON).run, null, 'dọn lượt');
}

// --- giveUp: bỏ lượt, không hoàn lượt ---
{
  const s = state0();
  startGame(s, 'listen', 'easy', NOON);
  giveUp(s, 'listen', NOON + 100);
  assert.equal(gameOf(s, 'listen', NOON).run, null);
  assert.equal(turnsLeftOf(s, 'listen', NOON + 100), GAMES.listen.daily - 1, 'không hoàn lượt');
}

// --- hint (scramble): trừ trên server, hết thì thôi ---
{
  const s = state0();
  startGame(s, 'scramble', 'easy', NOON);
  const max = GAMES.scramble.levels.easy.hints;
  for (let i = 0; i < max; i++) assert.ok(useHint(s, 'scramble', NOON), 'còn gợi ý');
  assert.equal(useHint(s, 'scramble', NOON), null, 'hết gợi ý thì không mở thêm');
}

// --- state riêng từng user + reset theo ngày ---
{
  const a = state0(), b = state0();
  startGame(a, 'wordfill', 'easy', NOON);
  assert.equal(turnsLeftOf(b, 'wordfill', NOON), GAMES.wordfill.daily, 'user B không bị trừ vì A chơi');
  assert.equal(turnsLeftOf(a, 'wordfill', NOON + 86_400_000), GAMES.wordfill.daily, 'qua ngày reset');
}

// --- lịch mở per-game: đọc đúng ngày trong tuần, chặn ngoài lịch ---
{
  const config = { minigames: { wordfill: { days: [2] }, listen: { days: [4] }, scramble: { days: [] } } };
  const tue = new Date('2026-12-15T12:00:00+07:00').getTime();   // thứ 3
  assert.equal(isOpenToday(config, 'wordfill', tue), true, 'wordfill mở T3');
  assert.equal(isOpenToday(config, 'listen', tue), false, 'listen đóng T3');
  assert.equal(isOpenToday(config, 'scramble', tue), false, 'lịch rỗng = không mở');
  assert.deepEqual(scheduleOf(config, 'wordfill'), [2]);
}

console.log('OK — 3 minigame: pool 4–10 chữ có nghĩa TV, xếp chữ LUÔN khác thứ tự đáp án (60 lần liên tiếp + rnd xấu), lượt trừ lúc start, hạn chốt lúc nhận request, sai thì sửa không đổi hạn, thắng +10/20/30, gợi ý trừ server, per-user + reset ngày, lịch riêng từng game');
