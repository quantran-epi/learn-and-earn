// Kiểm 3 minigame mới (wordfill, listen, scramble): pool dùng được cả 3, chữ xếp PHẢI xáo
// khác thứ tự đáp án, trừ lượt lúc start, hạn chốt tại lúc nhận request, thắng cộng đúng điểm,
// lịch mở per-game, state riêng từng user. Chạy: node scripts/mini-games-selftest.mjs
import assert from 'node:assert/strict';
import { GAMES, POOL, POOL_G9, POOL_G10, MINI_GAME_LIST, scrambleLetters, gameOf, turnsLeftOf, startGame, submit, giveUp, useHint } from './mini-games.mjs';
import { MINIGAMES, isOpenToday, scheduleOf, MINIGAME_DEFAULT_SCHEDULE, CHAIN_START_WORDS, startRun, chainOf } from './word-chain.mjs';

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
  for (const level of ['easy', 'medium', 'hard', 'super']) {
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
  for (const level of ['easy', 'medium', 'hard', 'super']) {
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
  for (const level of ['easy', 'medium', 'hard', 'super']) {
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

// --- 4 mức: 5 câu/mức, 15s/câu ở Khó + Siêu cấp, điểm 15/20/30/50, đúng hết mới thắng ---
{
  const want = { easy: [15, 30_000], medium: [20, 20_000], hard: [30, 15_000], super: [50, 15_000] };
  for (const [id] of Object.entries(GAMES)) {
    for (const [lv, [pts, ms]] of Object.entries(want)) {
      const s = state0();
      const { run } = startGame(s, id, lv, NOON);
      assert.equal(run.rounds.length, 5, `${id}/${lv}: đúng 5 câu`);
      assert.equal(run.deadlineAt - NOON, ms, `${id}/${lv}: ${ms / 1000}s cho câu đầu`);
      assert.equal(GAMES[id].levels[lv].points, pts, `${id}/${lv}: ${pts} điểm`);
      // trả lời đúng 5 lần => thắng đúng điểm
      let out = null, t = NOON + 100;
      for (let i = 0; i < 5; i++) {
        const rd = gameOf(s, id, NOON).run.rounds[i];
        out = submit(s, id, id === 'listen' ? rd.options.indexOf(rd.word) : rd.word, t);
        t += 100;
        if (i < 4) assert.equal(out.won, false, `${id}/${lv}: chưa đủ 5 câu thì chưa thắng`);
      }
      assert.equal(out.won, true);
      assert.equal(out.gained, pts, `${id}/${lv}: +${pts}`);
    }
  }
  // Khó: mỗi câu có hạn riêng 15s, không cộng dồn
  const s = state0();
  const { run } = startGame(s, 'wordfill', 'hard', NOON);
  const rd0 = gameOf(s, 'wordfill', NOON).run.rounds[0];
  submit(s, 'wordfill', rd0.word, NOON + 5_000);
  const r2 = gameOf(s, 'wordfill', NOON).run;
  assert.equal(r2.deadlineAt - (NOON + 5_000), 15_000, 'câu tiếp cũng 15s, tính từ lúc xong câu trước');
}

console.log('OK — 3 minigame: pool 4–10 chữ có nghĩa TV, xếp chữ LUÔN khác thứ tự đáp án (60 lần liên tiếp + rnd xấu), lượt trừ lúc start, hạn chốt lúc nhận request, sai thì sửa không đổi hạn, thắng +15/20/30/50 (5 câu/mức), gợi ý trừ server, per-user + reset ngày, lịch riêng từng game');

// ================= EDGE CASES =================
// 1) Gửi trùng (double-click / retry mạng): câu 2 phải được nhận, không bị tính là sai.
{
  for (const [id] of Object.entries(GAMES)) {
    const s = state0();
    startGame(s, id, 'easy', NOON);
    const r0 = gameOf(s, id, NOON).run.rounds[0];
    const val = (rd) => (id === 'listen' ? rd.options.indexOf(rd.word) : rd.word);
    const a1 = submit(s, id, val(r0), NOON + 100);
    assert.equal(a1.correct, true);
    // gửi LẠI đúng câu vừa xong (client retry) => server đang ở câu 2, phải trả correct=false
    // chứ không được nhảy cóc/đánh dấu đúng (chống cộng điểm oan).
    const a2 = submit(s, id, val(r0), NOON + 150);
    // Game gõ: gửi lặp là chuỗi của câu trước => luôn sai. Game nghe: index đó có thể trùng
    // đáp án câu sau (hợp lệ), nên chỉ kiểm không nhảy quá 1 câu và không cộng điểm.
    if (id !== 'listen') assert.equal(a2.correct, false, `${id}: gửi lặp phải sai`);
    assert.ok(!a2.won || a2.correct, `${id}: gửi lặp không được thắng oan`);
    const idx = gameOf(s, id, NOON).run ? gameOf(s, id, NOON).run.idx : 5;
    assert.ok(idx <= 2, `${id}: mỗi lần gửi chỉ tiến tối đa 1 câu (idx=${idx})`);
  }
}
// 2) Submit rỗng / rác: không crash, không đúng.
{
  for (const [id] of Object.entries(GAMES)) {
    const s = state0();
    startGame(s, id, 'easy', NOON);
    for (const v of [null, undefined, '', '   ', '!!!', -1, 999, {}, []]) {
      const o = submit(s, id, v, NOON + 100);
      assert.equal(o.correct, false, `${id}: giá trị rác ${JSON.stringify(v)} không được đúng`);
    }
    assert.equal(gameOf(s, id, NOON).run.idx, 0, `${id}: vẫn câu 1 sau loạt rác`);
  }
}
// 3) wordfill: gõ HOA/thường lẫn, có khoảng trắng => vẫn so đúng.
{
  const s = state0();
  const r = startGame(s, 'wordfill', 'easy', NOON).run.rounds[0];
  const o = submit(s, 'wordfill', ` ${r.word.toUpperCase()} `, NOON + 100);
  assert.equal(o.correct, true, 'chuẩn hoá hoa/thường + khoảng trắng');
}
// 4) Resume giữa lượt: hạn KHÔNG bị reset, câu hiện tại giữ nguyên.
{
  const s = state0();
  const r = startGame(s, 'scramble', 'easy', NOON);
  const dl = r.run.deadlineAt;
  const again = startGame(s, 'scramble', 'easy', NOON + 5_000);
  assert.equal(again.resumed, true);
  assert.equal(gameOf(s, 'scramble', NOON).run.deadlineAt, dl, 'resume không gia hạn');
  assert.equal(again.run.rounds[again.run.idx].word, r.run.rounds[0].word, 'vẫn đúng câu đang làm');
}
// 5) Hết lượt: start bị chặn; giveUp không hoàn lượt; ngày mới có lại.
{
  const s = state0();
  const daily = GAMES.listen.daily;
  for (let i = 0; i < daily; i++) { startGame(s, 'listen', 'easy', NOON + i * 1e6); giveUp(s, 'listen', NOON + i * 1e6); }
  assert.throws(() => startGame(s, 'listen', 'easy', NOON + 9e6), /Hết lượt/);
  assert.equal(turnsLeftOf(s, 'listen', NOON + 86_400_000), daily, 'ngày mới reset');
}
// 5b) MỌI game đều 2 lượt/ngày (sếp chốt 2026-12-12): start 3 lần, lần 3 bị chặn;
// admin tặng 1 lượt (bonus) thì chơi thêm được đúng 1 lượt.
{
  for (const id of ['wordfill', 'listen', 'scramble']) {
    const s = state0();
    assert.equal(GAMES[id].daily, 2, `${id}: 2 lượt/ngày`);
    startGame(s, id, 'easy', NOON); giveUp(s, id, NOON);
    startGame(s, id, 'easy', NOON + 60_000); giveUp(s, id, NOON + 60_000);
    assert.equal(turnsLeftOf(s, id, NOON + 60_000), 0, `${id}: hết 2 lượt`);
    assert.throws(() => startGame(s, id, 'easy', NOON + 120_000), /Hết lượt/, `${id}: lần 3 bị chặn`);
    gameOf(s, id, NOON).bonus = 1;
    assert.equal(turnsLeftOf(s, id, NOON + 120_000), 1, `${id}: tặng 1 lượt`);
    startGame(s, id, 'easy', NOON + 120_000);
    assert.throws(() => startGame(s, id, 'easy', NOON + 180_000), /Hết lượt/, `${id}: dùng hết lượt tặng cũng chặn`);
  }
  assert.equal(MINI_GAME_LIST.every((g) => g.daily === 2), true, 'list game cũng 2 lượt/ngày');
  // Dữ liệu cũ "used 3" hôm nay: không âm, chỉ chặn tới mai.
  const s = state0();
  gameOf(s, 'listen', NOON).used = 3;
  assert.equal(turnsLeftOf(s, 'listen', NOON), 0, 'used 3 (dữ liệu cũ) => 0, không âm');
  gameOf(s, 'listen', NOON).bonus = 1;
  assert.equal(turnsLeftOf(s, 'listen', NOON), 0, 'used 3 + tặng 1 = 2+1-3 => 0 (kẹp, không âm)');
  gameOf(s, 'listen', NOON).bonus = 2;
  assert.equal(turnsLeftOf(s, 'listen', NOON), 1, 'used 3 + tặng 2 => còn 1');
  assert.equal(turnsLeftOf(s, 'listen', NOON + 86_400_000), 2, 'sang ngày mới về 2');
}
// 6) Siêu cấp scramble: 0 gợi ý => useHint trả null ngay.
{
  const s = state0();
  startGame(s, 'scramble', 'super', NOON);
  assert.equal(useHint(s, 'scramble', NOON), null, 'siêu cấp không có gợi ý');
}
// 7) Từ ngắn/1 chữ: scramble không lộ thứ tự dù xáo thất bại.
{
  assert.deepEqual(scrambleLetters('a').join(''), 'a');
  assert.deepEqual(scrambleLetters('ab', () => 0).join(''), 'ba', '2 chữ vẫn đảo được');
}
// 8) Mask wordfill: không bao giờ lộ hết cả từ (luôn còn ít nhất 1 ô trống).
{
  for (const lv of ['easy', 'medium', 'hard', 'super']) {
    for (let i = 0; i < 30; i++) {
      const s = state0();
      const run = startGame(s, 'wordfill', lv, NOON).run;
      for (const r of run.rounds) assert.ok(r.mask.some((c) => !c), `${lv}: còn ít nhất 1 ô trống`);
    }
  }
}
// 9) listen: đáp án luôn nằm trong options và không lặp; options không rỗng.
{
  for (let i = 0; i < 30; i++) {
    const s = state0();
    for (const r of startGame(s, 'listen', 'hard', NOON).run.rounds) {
      assert.ok(r.options.includes(r.word));
      assert.equal(new Set(r.options).size, r.options.length);
    }
  }
}
// 10) Không trừ lượt khi start bị chặn vì hết lượt.
{
  const s = state0();
  const c = gameOf(s, 'wordfill', NOON);
  c.used = GAMES.wordfill.daily;
  try { startGame(s, 'wordfill', 'easy', NOON); } catch {}
  assert.equal(gameOf(s, 'wordfill', NOON).used, GAMES.wordfill.daily, 'không trừ thêm khi bị chặn');
  assert.equal(gameOf(s, 'wordfill', NOON).run, null, 'không tạo run khi bị chặn');
}
console.log('OK — edge cases: gửi lặp, giá trị rác, hoa/thường, resume không gia hạn, hết lượt, siêu cấp 0 gợi ý, mask luôn còn ô trống, options hợp lệ, không trừ lượt khi bị chặn');

// --- Pool theo mức: Dễ/TB = lớp 9; Khó = lớp 9 + lớp 10; Siêu cấp = lớp 10 ---
{
  const g9 = new Set(POOL_G9.map((p) => p.w));
  const g10 = new Set(POOL_G10.map((p) => p.w));
  for (const [id, g] of Object.entries(GAMES)) {
    for (const [lv, cfg] of Object.entries(g.levels)) {
      const src = lv === 'super' ? POOL_G10 : lv === 'hard' ? POOL : POOL_G9;
      const ok = src.filter((p) => p.w.length >= cfg.len[0] && p.w.length <= cfg.len[1]).length;
      assert.ok(ok >= 30, `${id}/${lv} cần ≥30 từ trong dải ${cfg.len.join('–')} (có ${ok})`);
    }
  }
  // Mức thấp chỉ lấy lớp 9; siêu cấp chỉ lấy lớp 10.
  for (let i = 0; i < 40; i++) {
    for (const id of ['wordfill', 'scramble']) {
      const s = state0();
      for (const r of startGame(s, id, 'easy', NOON).run.rounds) assert.ok(g9.has(r.word) && !g10.has(r.word), `${id}/Dễ chỉ dùng lớp 9`);
      const s2 = state0();
      for (const r of startGame(s2, id, 'super', NOON).run.rounds) assert.ok(g10.has(r.word), `${id}/Siêu cấp dùng lớp 10`);
    }
  }
}

// --- Cấm trùng: chơi nhiều lượt liên tiếp cùng user, 3 game không lặp từ (tới khi cạn pool) ---
{
  for (const id of ['wordfill', 'listen', 'scramble']) {
    const s = state0();
    const seen = new Set();
    // Mở khoá lượt cho test (bonus lớn) — chỉ để chơi nhiều lượt liên tiếp.
    for (let run = 0; run < 40; run++) {
      gameOf(s, id, NOON).bonus = 999;
      const r = startGame(s, id, 'medium', NOON + run * 60_000).run;
      for (const round of r.rounds) {
        assert.ok(!seen.has(round.word), `${id}: từ "${round.word}" bị lặp ở lượt ${run}`);
        seen.add(round.word);
      }
    }
    assert.equal(seen.size, 200, `${id}: 40 lượt × 5 câu = 200 từ khác nhau`);
  }
}

// --- Cạn pool: xoay vòng NGẦM, không crash, không báo, trong 1 lượt vẫn không trùng ---
{
  for (const id of ['wordfill', 'listen', 'scramble']) {
    const s = state0();
    gameOf(s, id, NOON).bonus = 999;
    // Giả lập user đã chơi hết sạch pool: đánh dấu mọi từ đã dùng.
    state0(); // noop, giữ khai báo rõ ràng
    s.miniUsed = { [id]: POOL.map((p) => p.w) };
    const r = startGame(s, id, 'medium', NOON).run;
    assert.equal(r.rounds.length, 5, `${id}: cạn pool vẫn ra đủ 5 câu`);
    assert.equal(new Set(r.rounds.map((x) => x.word)).size, 5, `${id}: trong lượt không lặp từ`);
    // Không ném lỗi, không mã lỗi nào cả.
    assert.equal(gameOf(s, id, NOON).run.rounds.length, 5);
  }
}

// --- Cách ly user: usedWords của user A không ảnh hưởng user B ---
{
  const a = state0();
  const b = state0();
  gameOf(a, 'scramble', NOON).bonus = 999;
  gameOf(b, 'scramble', NOON).bonus = 999;
  const wa = startGame(a, 'scramble', 'medium', NOON).run.rounds.map((r) => r.word);
  const wb = startGame(b, 'scramble', 'medium', NOON).run.rounds.map((r) => r.word);
  assert.deepEqual(a.miniUsed.scramble, wa, 'A chỉ ghi từ của A');
  assert.deepEqual(b.miniUsed.scramble, wb, 'B chỉ ghi từ của B');
  // Lượt 2 của A không đụng pool của B: từ mới của A có thể trùng từ của B (không chung lịch sử).
  assert.ok(!startGame(a, 'scramble', 'medium', NOON + 60_000).run.rounds.some((r) => wa.includes(r.word)), 'A không lặp từ của chính A');
}

// --- Nối từ: ưu tiên từ khởi đầu CHƯA dùng; cạn thì cho phép lặp (mềm) ---
{
  for (let i = 0; i < 25; i++) {
    const s = { chain: null, miniUsed: null };
    const used = [];
    for (let k = 0; k < 12; k++) {
      // Bơm lượt để chơi liên tiếp trong cùng ngày (chỉ phục vụ test).
      chainOf(s, NOON).bonus = 99;
      const r = startRun(s, 'easy', NOON + k * 1e6).run;
      assert.ok(!used.includes(r.startWord), `từ mở màn "${r.startWord}" bị lặp`);
      used.push(r.startWord);
    }
  }
  // Cạn lịch sử: đánh dấu hết từ khởi đầu => vẫn chạy, không ném lỗi.
  const s = { chain: null, miniUsed: { chain: [...CHAIN_START_WORDS] } };
  chainOf(s, NOON).bonus = 99;
  const r = startRun(s, 'easy', NOON).run;
  assert.ok(CHAIN_START_WORDS.includes(r.startWord), 'cạn thì cho phép lặp, không crash');
}
console.log('OK — pool theo mức (Dễ/TB lớp 9, Khó lớp 9+10, Siêu cấp lớp 10), cấm trùng 40 lượt/3 game, cạn pool xoay vòng ngầm, cách ly user, nối từ ưu tiên từ mới');
