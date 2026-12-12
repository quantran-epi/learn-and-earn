// 3 minigame dùng chung hạ tầng nối từ: lượt/ngày server-side, lịch mở per-game, điểm qua
// logPoints, admin tặng lượt + push. Một engine, ba luật.
//
// Chống gian: server giữ đáp án + hạn giờ; client chỉ nhận "mặt nạ" để vẽ. Riêng game nghe
// buộc phải gửi từ xuống client (Web Speech đọc chính từ đó) — giới hạn đã biết, chấp nhận
// vì đây là game học, điểm/đ lượt vẫn do server chốt.
//
// Hạn giờ: TỔNG thời gian của lượt, chốt tại LÚC SERVER NHẬN request (sếp chốt 2026-12-12).
// Sai thì sửa tại chỗ, hạn không đổi.

const DAY_MS = 86_400_000;
const vnToday = (ts) => new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

// word|nghĩa tiếng Việt. Một pool dùng cho cả 3 game (nghe lấy từ 4–7 chữ cho dễ nghe).
export const POOL = [
  // Nguồn: từ vựng tiếng Anh lớp 9 (content/grade9/english.json + chương trình lớp 9),
  // đã bỏ các từ quá cơ bản (cat, dog, book...). Mỗi dòng: từ|nghĩa tiếng Việt.
  'although|mặc dù', 'because|bởi vì', 'environment|môi trường', 'pollution|sự ô nhiễm',
  'discover|khám phá', 'invention|phát minh', 'tradition|truyền thống', 'celebrate|tổ chức kỷ niệm',
  'generation|thế hệ', 'communicate|giao tiếp', 'experience|kinh nghiệm', 'knowledge|kiến thức',
  'education|giáo dục', 'important|quan trọng', 'difficult|khó khăn', 'necessary|cần thiết',
  'possible|có thể', 'dangerous|nguy hiểm', 'beautiful|đẹp', 'expensive|đắt tiền',
  'convenient|thuận tiện', 'comfortable|thoải mái', 'responsible|có trách nhiệm', 'population|dân số',
  'temperature|nhiệt độ', 'adventure|cuộc phiêu lưu', 'equipment|thiết bị', 'instrument|nhạc cụ',
  'vegetable|rau củ', 'celebration|lễ kỷ niệm', 'competition|cuộc thi', 'exhibition|cuộc triển lãm',
  'technology|công nghệ', 'information|thông tin', 'connection|sự kết nối', 'comfort|sự thoải mái',
  'suggestion|lời gợi ý', 'preparation|sự chuẩn bị', 'expression|cách diễn đạt', 'achievement|thành tựu',
  'encourage|khuyến khích', 'improve|cải thiện', 'protect|bảo vệ', 'provide|cung cấp',
  'receive|nhận được', 'remember|nhớ', 'understand|hiểu', 'describe|mô tả',
  'consider|xem xét', 'continue|tiếp tục', 'introduce|giới thiệu', 'translate|dịch',
  'volunteer|tình nguyện', 'material|vật liệu', 'modern|hiện đại', 'culture|văn hoá',
  'religion|tôn giáo', 'distance|khoảng cách', 'language|ngôn ngữ', 'holiday|kỳ nghỉ',
  'festival|lễ hội', 'garbage|rác', 'recycle|tái chế', 'natural|tự nhiên',
  'southern|thuộc miền nam', 'northern|thuộc miền bắc', 'villager|dân làng', 'national|thuộc quốc gia',
  'creative|sáng tạo', 'inventor|nhà phát minh', 'discovery|sự khám phá', 'audience|khán giả',
  'hometown|quê nhà', 'program|chương trình', 'message|tin nhắn', 'decision|quyết định',
  'attention|sự chú ý', 'attitude|thái độ', 'majority|đa số', 'quality|chất lượng',
  // Từ 5–6 chữ (mức Dễ) — vẫn là từ vựng lớp 9.
  'easy|dễ', 'hard|khó', 'late|muộn', 'safe|an toàn', 'good|tốt', 'best|tốt nhất', 'though|mặc dù', 'almost|gần như', 'enough|đủ', 'famous|nổi tiếng',
  'health|sức khoẻ', 'future|tương lai', 'safety|sự an toàn', 'advice|lời khuyên', 'career|sự nghiệp',
  'sports|thể thao', 'travel|du lịch', 'design|thiết kế', 'energy|năng lượng', 'freedom|tự do',
  'history|lịch sử', 'respect|sự tôn trọng', 'balance|sự cân bằng', 'journey|hành trình', 'library|thư viện',
  'delicious|ngon', 'favourite|yêu thích', 'cultural|thuộc văn hoá', 'wonderful|tuyệt vời',
].map((row) => { const [w, vi] = row.split('|'); return { w: w.replace(/\d+$/, ''), vi }; });

// Luật từng game. `len` = độ dài từ cho từng mức.
export const GAMES = {
  wordfill: {
    id: 'wordfill', name: 'Đoán chữ còn thiếu', icon: '⌨️', daily: 2,
    desc: 'Đoán các chữ cái còn thiếu để hoàn thành từ tiếng Anh.',
    levels: {
      easy: { name: 'Dễ', rounds: 5, ms: 30000, points: 15, reveal: 2, len: [4, 5] },
      medium: { name: 'Trung bình', rounds: 5, ms: 20000, points: 20, reveal: 2, len: [6, 7] },
      hard: { name: 'Khó', rounds: 5, ms: 15000, points: 30, reveal: 1, len: [8, 10] },
      super: { name: 'Siêu cấp', rounds: 5, ms: 15000, points: 50, reveal: 1, len: [9, 12] },
    },
  },
  listen: {
    id: 'listen', name: 'Nghe & chọn từ', icon: '🔊', daily: 3,
    desc: 'Nghe một từ tiếng Anh rồi chọn đúng từ vừa nghe.',
    levels: {
      easy: { name: 'Dễ', rounds: 5, ms: 30000, points: 15, options: 3, len: [4, 6] },
      medium: { name: 'Trung bình', rounds: 5, ms: 20000, points: 20, options: 4, len: [6, 8] },
      hard: { name: 'Khó', rounds: 5, ms: 15000, points: 30, options: 4, len: [8, 10] },
      super: { name: 'Siêu cấp', rounds: 5, ms: 15000, points: 50, options: 4, len: [9, 12] },
    },
  },
  scramble: {
    id: 'scramble', name: 'Xếp chữ', icon: '🔤', daily: 3,
    desc: 'Xếp các chữ cái lộn xộn thành từ tiếng Anh đúng.',
    levels: {
      easy: { name: 'Dễ', rounds: 5, ms: 30000, points: 15, hints: 3, len: [4, 5] },
      medium: { name: 'Trung bình', rounds: 5, ms: 20000, points: 20, hints: 2, len: [6, 7] },
      hard: { name: 'Khó', rounds: 5, ms: 15000, points: 30, hints: 1, len: [8, 10] },
      super: { name: 'Siêu cấp', rounds: 5, ms: 15000, points: 50, hints: 0, len: [9, 12] },
    },
  },
};

export const MINI_IDS = Object.keys(GAMES);
// Danh sách cho list minigame + admin (id, tên, icon, mô tả, lượt/ngày).
export const MINI_GAME_LIST = MINI_IDS.map((id) => {
  const g = GAMES[id];
  return { id: g.id, name: g.name, icon: g.icon, desc: g.desc, daily: g.daily };
});

// ---------- Tiện ích ----------
const pick = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length)];

// Xáo tới khi KHÁC thứ tự đáp án (sếp chốt: "garden" không được xếp lại thành g-a-r-d-e-n).
export function scrambleLetters(word, rnd = Math.random) {
  const chars = [...word];
  if (chars.length < 2) return chars;
  for (let i = 0; i < 60; i++) {
    for (let k = chars.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [chars[k], chars[j]] = [chars[j], chars[k]]; }
    if (chars.join('') !== word) return chars;
  }
  // Từ mà mọi hoán vị đều trùng (vd "aaaa") hoặc rnd xấu: xoay 1 bước.
  const rotated = [...word.slice(1), word[0]];
  return rotated.join('') === word ? chars : rotated;
}

// Chọn `n` từ khác trong pool, ưu tiên cùng chữ cái đầu (game nghe khó hơn, tự nhiên hơn).
function distractors(word, n, rnd = Math.random) {
  const same = POOL.filter((p) => p.w !== word && p.w[0] === word[0]);
  const rest = POOL.filter((p) => p.w !== word && p.w[0] !== word[0]);
  const out = [];
  const bag = [...same.sort(() => rnd() - 0.5), ...rest.sort(() => rnd() - 0.5)];
  for (const p of bag) { if (out.length >= n) break; if (!out.some((x) => x.w === p.w)) out.push(p); }
  return out;
}

function wordsFor(len, rnd = Math.random) {
  const [a, b] = len;
  const list = POOL.filter((p) => p.w.length >= a && p.w.length <= b);
  return (list.length ? list : POOL).slice().sort(() => rnd() - 0.5);
}

// ---------- State: mỗi game một khoá, reset theo ngày VN ----------
export function gameOf(state, id, now = Date.now()) {
  const day = vnToday(now);
  if (!isObj(state.mini)) state.mini = {};
  let c = isObj(state.mini[id]) ? state.mini[id] : null;
  if (!c || c.day !== day) { c = { day, used: 0, bonus: 0, run: null }; state.mini[id] = c; }
  c.used = num(c.used); c.bonus = num(c.bonus);
  if (!isObj(c.run)) c.run = null;
  return c;
}

export function turnsLeftOf(state, id, now = Date.now()) {
  if (id === 'chain') return null;   // chain tự tính ở word-chain.mjs
  const c = gameOf(state, id, now);
  return Math.max(0, GAMES[id].daily + c.bonus - c.used);
}

// ---------- Mặt nạ hiển thị ----------
function maskOf(word, reveal, rnd = Math.random) {
  const idx = word.split('').map((_, i) => i);
  const open = new Set(idx.sort(() => rnd() - 0.5).slice(0, Math.min(reveal, Math.max(0, word.length - 1))));
  return word.split('').map((ch, i) => (open.has(i) ? ch : ''));
}

function roundFor(game, lv, used, rnd = Math.random) {
  const bag = wordsFor(lv.len, rnd).filter((p) => !used.has(p.w));
  const pickWord = (bag.length ? bag : wordsFor(lv.len, rnd))[0] || POOL[0];
  used.add(pickWord.w);
  const base = { word: pickWord.w, vi: pickWord.vi, len: pickWord.w.length };
  if (game === 'wordfill') {
    // Bàn phím: đủ chữ của đáp án + 2 chữ nhiễu, xáo sẵn (chỉ là tập chữ, không lộ thứ tự).
    const decoy = [...'qwxyzjkv'].filter((c) => !pickWord.w.includes(c)).slice(0, 2);
    const keys = [...pickWord.w.split(''), ...decoy].sort(() => rnd() - 0.5);
    return { ...base, mask: maskOf(pickWord.w, lv.reveal, rnd), keys };
  }
  if (game === 'listen') {
    const opts = [pickWord, ...distractors(pickWord.w, lv.options - 1, rnd)].map((p) => p.w);
    return { ...base, speak: pickWord.w, options: opts.sort(() => rnd() - 0.5) };
  }
  // mask = các ô đã lộ đáp án (gợi ý mở dần). Ban đầu rỗng; mỗi lần xin gợi ý mở 1 ô.
  return { ...base, letters: scrambleLetters(pickWord.w, rnd), hintsLeft: lv.hints, mask: pickWord.w.split('').map(() => '') };
}

// ---------- Bắt đầu ----------
export function startGame(state, game, level, now = Date.now()) {
  const def = GAMES[game];
  const lv = def && def.levels[level];
  if (!lv) { const e = new Error('Mức không hợp lệ'); e.code = 'level'; throw e; }
  const c = gameOf(state, game, now);
  if (c.run && now <= num(c.run.deadlineAt)) return { run: c.run, resumed: true };
  if (Math.max(0, def.daily + c.bonus - c.used) <= 0) { const e = new Error('Hết lượt hôm nay'); e.code = 'turns'; throw e; }
  const used = new Set();
  const rounds = [];
  for (let i = 0; i < lv.rounds; i++) rounds.push(roundFor(game, lv, used));
  c.used += 1;
  c.run = { id: `${game}-${now.toString(36)}-${Math.floor(Math.random() * 1296).toString(36)}`, level, rounds, idx: 0, deadlineAt: now + lv.ms, startedAt: now, budgetMs: lv.ms };
  return { run: c.run, resumed: false };
}

// Mở gợi ý cho 1 ô của Xếp chữ (trừ trên server).
export function useHint(state, game, now = Date.now()) {
  const c = gameOf(state, game, now);
  const r = c.run;
  if (!r) return null;
  const round = r.rounds[r.idx];
  if (!round || round.hintsLeft <= 0) return null;
  const i = round.mask.findIndex((ch) => !ch);
  if (i < 0) return null;
  round.mask[i] = round.word[i];
  round.hintsLeft -= 1;
  return round;
}

// ---------- Trả lời ----------
// payload: wordfill = chuỗi user ghép (dùng chữ đã mở); listen = index lựa chọn;
// scramble = chuỗi đã xếp. Hạn đã chốt tại `t0` (lúc server NHẬN request) — kiểm TRƯỚC khi
// so đáp án, nên AI/so khớp chậm không làm mất lượt (sếp chốt 2026-12-12).
export function submit(state, game, payload, now = Date.now()) {
  const c = gameOf(state, game, now);
  const r = c.run;
  if (!r) { const e = new Error('Chưa có lượt nào đang chơi'); e.code = 'norun'; throw e; }
  if (now > num(r.deadlineAt)) {
    // Hết giờ mà chưa xong => thua (dọn lượt). Không trả lượt: đã trừ lúc start.
    const left = r.rounds.length - r.idx;
    c.run = null;
    const e = new Error('Hết giờ — lượt này thua'); e.code = 'timeout'; e.left = left;
    throw e;
  }
  const round = r.rounds[r.idx];
  const lv = GAMES[game].levels[r.level];
  let ok = false;
  let picked = null;
  if (game === 'wordfill' || game === 'scramble') {
    // Wordfill: client gửi chuỗi ĐÃ ghép đủ chữ (chữ mở sẵn do client điền từ mask).
    const s = String(payload == null ? '' : payload).toLowerCase().replace(/[^a-z]/g, '');
    ok = s === round.word;
  } else {
    // Number(null) === 0 và Number('') === 0 — nếu không chặn thì payload rỗng sẽ được
    // tính là "chọn lựa chọn #0", có thể trùng đáp án (bug thật, test bắt 2026-12-12).
    const raw = payload;
    const valid = (typeof raw === 'number' && Number.isInteger(raw)) || (typeof raw === 'string' && /^\d{1,2}$/.test(raw));
    const i = valid ? Number(raw) : -1;
    picked = i >= 0 ? round.options[i] || null : null;
    ok = picked != null && picked === round.word;
  }
  if (!ok) {
    // Sai trong hạn: cho làm lại chính từ đó, hạn KHÔNG đổi.
    return { ok: true, correct: false, word: round.word, vi: round.vi, letter: round.word[0], idx: r.idx, rounds: r.rounds.length };
  }
  r.idx += 1;
  if (r.idx >= r.rounds.length) {
    c.run = null;
    return { ok: true, correct: true, won: true, gained: lv.points, level: r.level, rounds: r.rounds.length, word: round.word, vi: round.vi };
  }
  // Mỗi từ có hạn RIÊNG: xong từ này thì bắt đầu tính giờ cho từ tiếp (15s/từ ở mức khó).
  r.deadlineAt = now + lv.ms;
  return { ok: true, correct: true, won: false, next: r.rounds[r.idx], idx: r.idx, rounds: r.rounds.length, word: round.word, vi: round.vi, deadlineAt: r.deadlineAt };
}

// Bỏ lượt đang chơi (thua chủ động), không hoàn lượt.
export function giveUp(state, game, now = Date.now()) {
  const c = gameOf(state, game, now);
  const had = !!c.run;
  c.run = null;
  return { had };
}

// Giây còn lại của lượt — client vẽ đồng hồ theo số này, không tự tính.
export const msLeft = (run, now = Date.now()) => (run ? Math.max(0, num(run.deadlineAt) - now) : 0);
