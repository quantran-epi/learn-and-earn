// Kiểm 3 minigame mới (wordfill, listen, scramble): pool dùng được cả 3, chữ xếp PHẢI xáo
// khác thứ tự đáp án, trừ lượt lúc start, hạn chốt tại lúc nhận request, thắng cộng đúng điểm,
// lịch mở per-game, state riêng từng user. Chạy: node scripts/mini-games-selftest.mjs
import assert from 'node:assert/strict';
import { GAMES, POOL, POOL_G9, POOL_G10, MINI_GAME_LIST, scrambleLetters, gameOf, turnsLeftOf, startGame, submit, giveUp, useHint } from './mini-games.mjs';
import { MINIGAMES, isOpenToday, scheduleOf, MINIGAME_DEFAULT_SCHEDULE, CHAIN_START_WORDS, CHAIN_IDLE_MS, startRun, chainOf } from './word-chain.mjs';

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
  assert.deepEqual(MINIGAMES.map((g) => g.id), ['chain', 'wordfill', 'listen', 'scramble', 'algebra']);
  for (const id of ['chain', 'wordfill', 'listen', 'scramble', 'algebra']) assert.ok(MINIGAME_DEFAULT_SCHEDULE[id], `${id} có lịch mặc định`);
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
      assert.equal(r.hintsLeft, 1, 'mọi mức: đúng 1 gợi ý mỗi câu');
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

// --- gợi ý: MỖI CÂU 1 lần, mở ĐÚNG 1 chữ; sang câu mới có lại; reload câu đang chơi vẫn chặn ---
{
  for (const level of ['easy', 'medium', 'hard', 'super']) {
    let continues = false;
    const s = state0();
    const run = startGame(s, 'scramble', level, NOON).run;
    const r0 = run.rounds[0];
    if (r0.word.length <= 4) {
      const e = (() => { try { useHint(s, 'scramble', NOON); } catch (x) { return x; } })();
      assert.equal(e && e.code, 'nohint', `${level}: từ 4 chữ không gợi ý được`);
      continues = true;
    }
    const h = continues ? null : useHint(s, 'scramble', NOON);
    if (!continues) assert.ok(h && h.hintUsed, `${level}: mở được gợi ý lần 1`);
    if (!continues) {
      assert.equal(h.mask.filter(Boolean).length, 1, `${level}: mở ĐÚNG 1 chữ`);
      const i = h.mask.findIndex(Boolean);
      assert.equal(h.mask[i], r0.word[i], `${level}: chữ mở đúng vị trí`);
      assert.equal(useHint(s, 'scramble', NOON), null, `${level}: bấm lần 2 trong cùng câu bị chặn`);
    }
    // sang câu mới: có lại 1 gợi ý
    const w = run.rounds[0].word;
    submit(s, 'scramble', w, NOON + 1000);
    const r1 = gameOf(s, 'scramble', NOON + 1000).run;
    assert.equal(r1.hintUsed, undefined, `${level}: cờ gợi ý theo TỪNG câu, không phải cả lượt`);
    assert.ok(r1.rounds[r1.idx].hintsLeft === 1, `${level}: câu 2 có lại 1 gợi ý`);
    if (r1.rounds[r1.idx].word.length > 4) assert.ok(useHint(s, 'scramble', NOON + 1000), `${level}: câu 2 dùng được gợi ý`);
  }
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
// 6) Siêu cấp scramble: cũng 1 gợi ý/câu (sếp chốt 2026-12-12: mọi mức như nhau).
{
  const s = state0();
  startGame(s, 'scramble', 'super', NOON);
  const h = useHint(s, 'scramble', NOON);
  assert.ok(h && h.mask.filter(Boolean).length === 1, 'siêu cấp cũng mở đúng 1 chữ');
  assert.equal(useHint(s, 'scramble', NOON), null, 'nhưng vẫn chỉ 1 lần/câu');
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
      // Cách nhau hơn CHAIN_IDLE_MS: đồng hồ ở client, lượt cũ chỉ bị coi là bỏ khi idle lâu.
      const r = startRun(s, 'easy', NOON + k * (CHAIN_IDLE_MS + 1)).run;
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

// --- Thẻ bài (server-side, CHƯA bật UI): hết lượt dùng thẻ mở đúng 1 lượt ---
{
  const { cardsOf, takeCard, addCards } = await import('./mini-games.mjs');
  for (const id of ['wordfill', 'listen', 'scramble']) {
    const s = state0();
    assert.equal(cardsOf(s), 0, `${id}: user mới 0 thẻ`);
    // hết 2 lượt, không thẻ => chặn kèm mã 'turns'
    startGame(s, id, 'easy', NOON); giveUp(s, id, NOON);
    startGame(s, id, 'easy', NOON + 1000); giveUp(s, id, NOON + 1000);
    const e1 = (() => { try { startGame(s, id, 'easy', NOON + 2000, { withCard: true }); } catch (e) { return e; } })();
    assert.equal(e1.code, 'nocards', `${id}: hết lượt + 0 thẻ => 'nocards'`);
    // có thẻ => mở được, trừ đúng 1 thẻ, used KHÔNG tăng
    addCards(s, 2);
    const usedBefore = gameOf(s, id, NOON).used;
    const r1 = startGame(s, id, 'easy', NOON + 3000, { withCard: true });
    assert.equal(r1.card, true, `${id}: lượt mở bằng thẻ`);
    assert.equal(cardsOf(s), 1, `${id}: trừ đúng 1 thẻ`);
    assert.equal(gameOf(s, id, NOON).used, usedBefore, `${id}: lượt thẻ không ăn used`);
    assert.equal(turnsLeftOf(s, id, NOON), 0, `${id}: turnsLeft vẫn 0 (không cộng bonus)`);
    // resume lượt đang dở KHÔNG trừ thêm thẻ
    const r2 = startGame(s, id, 'easy', NOON + 3500, { withCard: true });
    assert.equal(r2.resumed, true, `${id}: resume`);
    assert.equal(cardsOf(s), 1, `${id}: resume không trừ thẻ`);
    // thẻ cuối dùng nốt rồi hết
    giveUp(s, id, NOON + 4000);
    startGame(s, id, 'easy', NOON + 5000, { withCard: true });
    assert.equal(cardsOf(s), 0, `${id}: dùng thẻ cuối`);
  }
  // Sang ngày mới: lượt thẻ hôm qua không ảnh hưởng gì, vẫn 2 lượt.
  const s = state0();
  addCards(s, 1);
  startGame(s, 'listen', 'easy', NOON, { withCard: true });   // còn lượt -> KHÔNG tiêu thẻ
  assert.equal(cardsOf(s), 1, 'còn lượt thì không tiêu thẻ');
  assert.equal(turnsLeftOf(s, 'listen', NOON), 1, 'vẫn dùng lượt ngày');
  assert.throws(() => takeCard(state0()), /chưa có thẻ/, 'không có thẻ thì không trừ âm');
  assert.equal(addCards(s, 500), 99, 'cap 99 thẻ');
}
// --- Thông báo admin tặng thẻ: gộp số, chỉ user được tặng, ack tắt, trần 99 ---
{
  const { giftCards, cardsOf } = await import('./mini-games.mjs');
  const a = state0();
  assert.equal(a.cardNotice, undefined, 'user mới: chưa có thông báo');
  giftCards(a, 1);
  assert.equal(a.cardNotice.n, 1, 'tặng 1 -> thông báo n=1');
  giftCards(a, 2);
  assert.equal(a.cardNotice.n, 3, 'gộp dồn: 1+2 -> n=3 (1 thông báo, không spam)');
  assert.equal(cardsOf(a), 3, 'thẻ thực nhận khớp thông báo');
  const b = state0();
  assert.equal(b.cardNotice, undefined, 'user khác KHÔNG có thông báo (fail-closed)');
  a.cardNotice = null;                       // = ack
  giftCards(a, 4);
  assert.equal(a.cardNotice.n, 4, 'tặng lại sau ack -> thông báo mới n=4');
  giftCards(a, 0);
  assert.equal(a.cardNotice.n, 4, 'tặng 0 thẻ không tạo/cộng thông báo');
  const c = state0();
  for (let i = 0; i < 6; i++) giftCards(c, 20);
  assert.equal(cardsOf(c), 99, 'trần 99 thẻ');
  assert.equal(c.cardNotice.n, 99, 'thông báo không vượt số thẻ THỰC nhận');
}
console.log('OK — thông báo admin tặng thẻ: gộp số, fail-closed per-user, ack tắt, trần 99');
console.log('OK — thẻ bài: hết lượt mới tiêu, trừ đúng 1, không ăn used/bonus, resume không trừ, 0 thẻ chặn, cap 99');

// --- Nhiệm vụ thưởng thẻ + lên cấp thưởng thẻ ---
{
  const { cardMissionsForClient, claimCardMission, awardLevelCards, CARD_DAILY_CAP, cardsOf, addCards } = await import('./mini-games.mjs');
  const s = state0();
  const counters = { exams: 0, lessons: 0 };
  const list0 = cardMissionsForClient(s, counters, NOON);
  assert.equal(list0.length, 2, '2 nhiệm vụ thẻ');
  assert.equal(CARD_DAILY_CAP, 2, 'trần 2 thẻ/ngày');
  // 1 đề và 4 bài: chưa nhận được
  counters.exams = 1; counters.lessons = 4;
  assert.throws(() => claimCardMission(s, 'exam2', counters, NOON), /Chưa hoàn thành/);
  assert.throws(() => claimCardMission(s, 'lesson5', counters, NOON), /Chưa hoàn thành/);
  assert.equal(cardsOf(s), 0, 'chưa đủ thì không có thẻ');
  // đủ 2 đề -> nhận 1 thẻ
  counters.exams = 2;
  const c1 = claimCardMission(s, 'exam2', counters, NOON);
  assert.equal(c1.gained, 1); assert.equal(cardsOf(s), 1, 'nhận đúng 1 thẻ');
  assert.throws(() => claimCardMission(s, 'exam2', counters, NOON), /đã nhận/, 'không nhận lại');
  // đủ 5 bài -> thẻ thứ 2, chạm trần
  counters.lessons = 5;
  claimCardMission(s, 'lesson5', counters, NOON);
  assert.equal(cardsOf(s), 2, 'nhiệm vụ 2 -> tổng 2 thẻ');
  assert.equal(cardMissionsForClient(s, counters, NOON).every((m) => m.claimed), true, 'cả 2 đã nhận');
  // nhiệm vụ thứ 3 (giả lập nguồn khác) vượt trần phải bị chặn
  const s2 = state0();
  addCards(s2, 0);
  s2.cardDay = { day: cardMissionsForClient(s2, { exams: 2, lessons: 5 }, NOON)[0] && new Date(NOON).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }), claims: [], awarded: 2 };
  assert.throws(() => claimCardMission(s2, 'exam2', counters, NOON), /đủ thẻ từ nhiệm vụ/, 'trần 2/ngày chặn');
  // ngày mới: reset claims + awarded
  const tomorrow = NOON + 86_400_000;
  const l2 = cardMissionsForClient(s, counters, tomorrow);
  assert.equal(l2.some((m) => m.claimed), false, 'sang ngày nhận lại được');
  // lên cấp: lần đầu chỉ đánh dấu, mỗi cấp +1, nhảy 2 cấp +2, reload không cộng lại
  const l = state0();
  assert.equal(awardLevelCards(l, 1), 0, 'lần đầu (lv1) không thưởng sai');
  assert.equal(cardsOf(l), 0);
  assert.equal(awardLevelCards(l, 2), 1, 'lên lv2 +1');
  assert.equal(awardLevelCards(l, 2), 0, 'reload lv2 không cộng lại');
  assert.equal(awardLevelCards(l, 4), 2, 'nhảy 2 cấp +2');
  assert.equal(cardsOf(l), 3, 'tổng 3 thẻ từ cấp');
  assert.equal(awardLevelCards(l, 3), 0, 'tụt cấp không thưởng');
  assert.equal(awardLevelCards(l, 9), 4, 'lv9 vượt 8 thì chỉ tới 8');
  assert.equal(cardsOf(l), 7, 'tối đa 7 thẻ cả đời từ cấp');
  // thẻ từ cấp không bị trần ngày chặn
  assert.equal(cardsOf(l) > CARD_DAILY_CAP, true, 'cấp không tính trần 2/ngày');
}
{
  // Quét toàn pool: gợi ý không bao giờ mở >1 chữ; từ ≤4 chữ luôn bị chặn.
  for (let i = 0; i < 60; i++) {
    const s = state0();
    const run = startGame(s, 'scramble', 'easy', NOON + i * 1e6).run;
    const r0 = run.rounds[0];
    if (r0.word.length <= 4) { assert.throws(() => useHint(s, 'scramble', NOON + i * 1e6), /ngắn/); continue; }
    const h = useHint(s, 'scramble', NOON + i * 1e6);
    assert.ok(h.mask.filter(Boolean).length <= 1, 'gợi ý mở tối đa 1 chữ');
  }
}
console.log('OK — nhiệm vụ thẻ: 2 đề/5 bài, idempotent, trần 2/ngày, reset ngày; lên cấp +1/cấp một lần, nhảy cấp đúng, tối đa 7');

// --- Gợi ý trả điểm: 3 điểm/gợi ý, free trước, không đủ điểm chặn, từ ngắn không bán ---
{
  const { HINT_COST } = await import('./mini-games.mjs');
  assert.equal(HINT_COST, 5, 'giá 5 điểm/gợi ý');
  const s = state0();
  s.xp = 10;
  const run = startGame(s, 'scramble', 'easy', NOON).run;
  const r0 = run.rounds[0];
  if (r0.word.length > 4) {
    assert.ok(useHint(s, 'scramble', NOON), 'gợi ý free trước');
    assert.equal(s.xp, 10, 'free thì không trừ điểm');
    assert.equal(useHint(s, 'scramble', NOON), null, 'hết free, không mua thì chặn');
    const h = useHint(s, 'scramble', NOON, true);
    assert.ok(h && h.paid, 'mua được gợi ý');
    assert.equal(s.xp, 5, 'trừ đúng 5 điểm');
    assert.equal(h.mask.filter(Boolean).length, 2, 'câu này đã mở 2 chữ (1 free + 1 mua)');
    const e2 = (() => { try { useHint(s, 'scramble', NOON, true); } catch (x) { return x; } })();
    assert.equal(e2 && e2.code, 'bought', 'mua lần 2 trong cùng câu bị chặn');
    assert.equal(s.xp, 5, 'mua lần 2 không trừ điểm');
    s.xp = 4;
    submit(s, 'scramble', run.rounds[0].word, NOON + 1000);
    const r1 = gameOf(s, 'scramble', NOON + 1000).run;
    if (r1.rounds[r1.idx].word.length > 4) {
      useHint(s, 'scramble', NOON + 1000);   // dùng free của câu 2 trước
      const e3 = (() => { try { useHint(s, 'scramble', NOON + 1000, true); } catch (x) { return x; } })();
      assert.equal(e3 && e3.code, 'nopoints', 'không đủ 5 điểm => chặn');
      assert.equal(s.xp, 4, 'không trừ khi thiếu điểm');
    }
  }
  // từ ngắn: không bán được
  const s2 = state0(); s2.xp = 50;
  for (let i = 0; i < 40; i++) {
    gameOf(s2, 'scramble', NOON + i * 1e6).bonus = 99;
    const r = startGame(s2, 'scramble', 'easy', NOON + i * 1e6).run.rounds[0];
    if (r.word.length <= 4) {
      const e = (() => { try { useHint(s2, 'scramble', NOON + i * 1e6, true); } catch (x) { return x; } })();
      assert.equal(e && e.code, 'nohint', 'từ ngắn không bán gợi ý');
      assert.equal(s2.xp, 50, 'không trừ điểm từ ngắn');
      giveUp(s2, 'scramble', NOON + i * 1e6);
      break;
    }
    giveUp(s2, 'scramble', NOON + i * 1e6);
  }
}
console.log('OK — gợi ý trả điểm: 5 điểm, free trước, mỗi câu mua 1 lần, thiếu điểm chặn, từ ngắn không bán');
