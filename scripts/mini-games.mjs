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

// Pool từ vựng ở scripts/mini-pool.mjs (lớp 9 cho Dễ/TB, lớp 10 cho Khó/Siêu cấp).
import { POOL_G9, POOL_G10 } from './mini-pool.mjs';

// Một pool chung (chỉ để tra nghĩa / tạo từ nhiễu); mỗi mức lấy pool riêng qua poolFor().
export const POOL = [...POOL_G9, ...POOL_G10];
export { POOL_G9, POOL_G10 };

// Mức Khó: lớp 9 khó + lớp 10; Siêu cấp: lớp 10 là chính (sếp chốt 2026-12-12).
const poolFor = (level) => (level === 'super' ? POOL_G10 : level === 'hard' ? POOL : POOL_G9);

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
    id: 'listen', name: 'Nghe & chọn từ', icon: '🔊', daily: 2,
    desc: 'Nghe một từ tiếng Anh rồi chọn đúng từ vừa nghe.',
    levels: {
      easy: { name: 'Dễ', rounds: 5, ms: 30000, points: 15, options: 3, len: [4, 6] },
      medium: { name: 'Trung bình', rounds: 5, ms: 20000, points: 20, options: 4, len: [6, 8] },
      hard: { name: 'Khó', rounds: 5, ms: 15000, points: 30, options: 4, len: [8, 10] },
      super: { name: 'Siêu cấp', rounds: 5, ms: 15000, points: 50, options: 4, len: [9, 12] },
    },
  },
  scramble: {
    id: 'scramble', name: 'Xếp chữ', icon: '🔤', daily: 2,
    desc: 'Xếp các chữ cái lộn xộn thành từ tiếng Anh đúng.',
    levels: {
      easy: { name: 'Dễ', rounds: 5, ms: 30000, points: 15, hints: 1, len: [4, 5] },
      medium: { name: 'Trung bình', rounds: 5, ms: 20000, points: 20, hints: 1, len: [6, 7] },
      hard: { name: 'Khó', rounds: 5, ms: 15000, points: 30, hints: 1, len: [8, 10] },
      super: { name: 'Siêu cấp', rounds: 5, ms: 15000, points: 50, hints: 1, len: [9, 12] },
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

// ---------- Từ đã dùng: per-user, per-game, lưu ở state.miniUsed ----------
// 3 game mới: KHÔNG chọn lại từ đã dùng. Cạn pool thì xoay vòng NGẦM (sếp chốt 2026-12-12:
// không báo user), chỉ tránh lặp với vài từ gần nhất để không thấy trùng ngay trước mắt.
const USED_MAX = 2000;
const USED_RECENT = 12;
function usedBag(state) {
  if (!isObj(state.miniUsed)) state.miniUsed = {};
  return state.miniUsed;
}
export function usedOf(state, game) {
  const bag = usedBag(state);
  const list = Array.isArray(bag[game]) ? bag[game].filter((w) => typeof w === 'string') : [];
  bag[game] = list.slice(-USED_MAX);
  return bag[game];
}
function remember(state, game, words) {
  const list = usedOf(state, game);
  for (const w of words) if (!list.includes(w)) list.push(w);
  usedBag(state)[game] = list.slice(-USED_MAX);
}
const recentOf = (state, game, n = USED_RECENT) => new Set(usedOf(state, game).slice(-n));

// Chọn `n` từ khác trong pool, ưu tiên cùng chữ cái đầu (game nghe khó hơn, tự nhiên hơn)
// và cùng độ dài gần đúng — để lựa chọn không lộ đáp án vì dài/ngắn khác thường.
function distractors(word, n, level, rnd = Math.random) {
  const pool = poolFor(level);
  const near = (p) => Math.abs(p.w.length - word.length) <= 2;
  const same = pool.filter((p) => p.w !== word && p.w[0] === word[0] && near(p));
  const rest = pool.filter((p) => p.w !== word && p.w[0] !== word[0] && near(p));
  const out = [];
  const bag = [...same.sort(() => rnd() - 0.5), ...rest.sort(() => rnd() - 0.5)];
  for (const p of bag) { if (out.length >= n) break; if (!out.some((x) => x.w === p.w)) out.push(p); }
  return out;
}

function wordsFor(level, len, rnd = Math.random) {
  const [a, b] = len;
  const pool = poolFor(level);
  const list = pool.filter((p) => p.w.length >= a && p.w.length <= b);
  return (list.length ? list : pool).slice().sort(() => rnd() - 0.5);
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

// ---------- Thẻ bài: 1 thẻ = 1 lượt chơi thêm, dùng NGAY cho lượt đó ----------
// Không cộng vào `bonus` (không mang sang ngày khác), không tăng `used`: hết thẻ là hết.
export const CARD_MAX = 99;
export const cardsOf = (state) => Math.min(CARD_MAX, num(state.cards));
// Cộng/trừ thẻ tại server. Trả số thẻ còn lại; ném lỗi khi không đủ.
export function addCards(state, n) {
  state.cards = Math.min(CARD_MAX, Math.max(0, cardsOf(state) + Math.round(Number(n) || 0)));
  return state.cards;
}
// Admin tặng thẻ: cộng thẻ + GỘP thông báo chưa đọc (nhiều lần tặng = 1 thông báo
// tổng số, không spam modal). Chỉ gọi từ route admin, không phải từ nhiệm vụ/lên cấp.
export function giftCards(state, n) {
  const add = Math.max(0, Math.round(Number(n) || 0));
  if (!add) return cardsOf(state);
  const before = cardsOf(state);
  addCards(state, add);
  const real = cardsOf(state) - before;   // trần 99: chỉ báo số thẻ THỰC SỰ nhận
  if (real > 0) {
    const prev = state.cardNotice && typeof state.cardNotice === 'object' ? num(state.cardNotice.n) : 0;
    state.cardNotice = { n: Math.min(99, prev + real), at: Date.now() };
  }
  return cardsOf(state);
}

export function takeCard(state) {
  const left = cardsOf(state);
  if (left <= 0) { const e = new Error('Bạn chưa có thẻ. Hoàn thành nhiệm vụ để kiếm thêm.'); e.code = 'nocards'; throw e; }
  state.cards = left - 1;
  return state.cards;
}

// ---------- Nhiệm vụ thưởng thẻ (sếp chốt 2026-12-12) ----------
// Chỉ 2 nhiệm vụ đề, mỗi cái 1 thẻ, TRẦN 2 thẻ/ngày từ nhiệm vụ. Đếm bằng counter thật
// server đã có (exams = đề thử thách xong, lessons = bài luyện xong), reset theo ngày VN.
export const CARD_DAILY_CAP = 2;
export const CARD_MISSIONS = [
  { id: 'exam2', name: 'Làm 2 đề thử thách', metric: 'exams', target: 2, cards: 1, icon: '📝' },
  { id: 'lesson5', name: 'Làm 5 đề luyện', metric: 'lessons', target: 5, cards: 1, icon: '📖' },
];
function cardDay(state, now) {
  const day = vnToday(now);
  if (!isObj(state.cardDay) || state.cardDay.day !== day) state.cardDay = { day, claims: [], awarded: 0 };
  state.cardDay.claims = Array.isArray(state.cardDay.claims) ? state.cardDay.claims.filter((x) => typeof x === 'string') : [];
  state.cardDay.awarded = num(state.cardDay.awarded);
  return state.cardDay;
}
export function cardMissionsForClient(state, counters = {}, now = Date.now()) {
  const d = cardDay(state, now);
  return CARD_MISSIONS.map((m) => ({
    id: m.id, name: m.name, icon: m.icon, cards: m.cards, target: m.target,
    progress: Math.min(m.target, Math.max(0, num(counters[m.metric]))),
    claimed: d.claims.includes(m.id),
  }));
}
// Nhận thưởng: idempotent 1 lần/ngày/nhiệm vụ, chặn khi chưa xong hoặc đã đủ trần 2/ngày.
export function claimCardMission(state, id, counters = {}, now = Date.now()) {
  const d = cardDay(state, now);
  const m = CARD_MISSIONS.find((x) => x.id === id);
  if (!m) { const e = new Error('Nhiệm vụ không hợp lệ'); e.code = 'mission'; throw e; }
  if (d.claims.includes(id)) { const e = new Error('Nhiệm vụ này đã nhận thưởng rồi'); e.code = 'claimed'; throw e; }
  if (num(counters[m.metric]) < m.target) { const e = new Error('Chưa hoàn thành nhiệm vụ này'); e.code = 'unfinished'; throw e; }
  if (d.awarded + m.cards > CARD_DAILY_CAP) { const e = new Error('Hôm nay đã nhận đủ thẻ từ nhiệm vụ'); e.code = 'cap'; throw e; }
  d.claims = [...d.claims, id];
  d.awarded += m.cards;
  addCards(state, m.cards);
  return { cards: cardsOf(state), awarded: d.awarded, gained: m.cards };
}
// Lên cấp: +1 thẻ mỗi cấp, MỘT lần đời/user (state.cardAwardLv = cấp cao nhất đã thưởng).
// Nguồn riêng, KHÔNG tính vào trần 2 thẻ/ngày (chỉ xảy ra vài lần đời).
export function awardLevelCards(state, lv) {
  const lvNum = Math.max(1, num(lv));
  const prev = num(state.cardAwardLv);
  if (!prev) { state.cardAwardLv = lvNum; return 0; }   // lần đầu: đánh dấu, không thưởng cấp cũ
  if (lvNum <= prev) return 0;
  const gained = Math.min(lvNum, 8) - prev > 0 ? Math.min(lvNum, 8) - prev : 0;
  state.cardAwardLv = Math.min(lvNum, 8);
  if (gained) addCards(state, gained);
  return gained;
}

// ---------- Mặt nạ hiển thị ----------
function maskOf(word, reveal, rnd = Math.random) {
  const idx = word.split('').map((_, i) => i);
  const open = new Set(idx.sort(() => rnd() - 0.5).slice(0, Math.min(reveal, Math.max(0, word.length - 1))));
  return word.split('').map((ch, i) => (open.has(i) ? ch : ''));
}

function roundFor(game, lv, level, used, fresh, rnd = Math.random) {
  const bag = wordsFor(level, lv.len, rnd).filter((p) => !fresh.has(p.w) && !used.has(p.w));
  // Cạn pool: xoay vòng NGẦM — lấy từ đã dùng nhưng khác từ của lượt hiện tại.
  const pool = bag.length ? bag : wordsFor(level, lv.len, rnd).filter((p) => !used.has(p.w));
  const pickWord = (pool.length ? pool : wordsFor(level, lv.len, rnd))[0] || POOL[0];
  used.add(pickWord.w);
  const base = { word: pickWord.w, vi: pickWord.vi, len: pickWord.w.length };
  if (game === 'wordfill') {
    // Bàn phím: đủ chữ của đáp án + 2 chữ nhiễu, xáo sẵn (chỉ là tập chữ, không lộ thứ tự).
    const decoy = [...'qwxyzjkv'].filter((c) => !pickWord.w.includes(c)).slice(0, 2);
    const keys = [...pickWord.w.split(''), ...decoy].sort(() => rnd() - 0.5);
    return { ...base, mask: maskOf(pickWord.w, lv.reveal, rnd), keys };
  }
  if (game === 'listen') {
    const opts = [pickWord, ...distractors(pickWord.w, lv.options - 1, level, rnd)].map((p) => p.w);
    return { ...base, speak: pickWord.w, options: opts.sort(() => rnd() - 0.5) };
  }
  // mask = các ô đã lộ đáp án (gợi ý mở dần). Ban đầu rỗng; mỗi lần xin gợi ý mở 1 ô.
  return { ...base, letters: scrambleLetters(pickWord.w, rnd), hintsLeft: lv.hints, mask: pickWord.w.split('').map(() => '') };
}

// ---------- Bắt đầu ----------
// `withCard`: hết lượt ngày thì tiêu 1 thẻ để mở đúng lượt này (server trừ thẻ, không
// đụng turns/bonus). Client KHÔNG tự khai còn lượt — server luôn tính lại.
export function startGame(state, game, level, now = Date.now(), opts = {}) {
  const def = GAMES[game];
  const lv = def && def.levels[level];
  if (!lv) { const e = new Error('Mức không hợp lệ'); e.code = 'level'; throw e; }
  const c = gameOf(state, game, now);
  if (c.run && now <= num(c.run.deadlineAt)) return { run: c.run, resumed: true, card: false };
  const left = Math.max(0, def.daily + c.bonus - c.used);
  let card = false;
  if (left <= 0) {
    if (!opts.withCard) { const e = new Error('Hết lượt hôm nay'); e.code = 'turns'; throw e; }
    takeCard(state);   // ném 'nocards' khi không đủ thẻ
    card = true;
  }
  const used = new Set();
  // Từ của user này ở game này: cấm trùng; 12 từ gần nhất cũng né để không thấy lặp liền.
  const fresh = new Set([...usedOf(state, game), ...recentOf(state, game)]);
  const rounds = [];
  for (let i = 0; i < lv.rounds; i++) rounds.push(roundFor(game, lv, level, used, fresh));
  remember(state, game, rounds.map((r) => r.word));
  // Lượt mua bằng thẻ không tính vào `used` (không ăn lượt ngày hôm sau, không đụng bonus).
  if (!card) c.used += 1;
  c.run = { id: `${game}-${now.toString(36)}-${Math.floor(Math.random() * 1296).toString(36)}`, level, rounds, idx: 0, deadlineAt: now + lv.ms, startedAt: now, budgetMs: lv.ms, card };
  return { run: c.run, resumed: false, card };
}

// Gợi ý: MỖI CÂU một lần, mở ĐÚNG 1 chữ (sếp chốt 2026-12-12). `hintsLeft` nằm trên từng
// round nên reload câu đang chơi vẫn bị chặn; sang câu mới tự có lại.
export const HINT_COST = 5;
// `paid`: mua thêm 1 gợi ý bằng 3 điểm (khi đã dùng hết gợi ý miễn phí của câu).
export function useHint(state, game, now = Date.now(), paid = false) {
  const c = gameOf(state, game, now);
  const r = c.run;
  if (!r) return null;
  const round = r.rounds[r.idx];
  if (!round) return null;
  // Từ ≤4 chữ: 1 chữ gợi ý là gần như cho không đáp án -> không gợi ý (sếp chốt 2026-12-12).
  if (round.word.length <= 4) { const e = new Error('Từ này ngắn, không cần gợi ý'); e.code = 'nohint'; throw e; }
  if (round.hintsLeft <= 0) {
    if (!paid) return null;
    // Mỗi câu chỉ MUA được 1 lần (1 free + 1 mua = tối đa 2 chữ mở bởi gợi ý).
    if (round.bought) { const e = new Error('Đã mua gợi ý câu này'); e.code = 'bought'; throw e; }
    // Trừ xp tại server, không âm, log 'hint' ở route.
    const xp = num(state.xp);
    if (xp < HINT_COST) { const e = new Error(`Bạn cần ${HINT_COST} điểm để đổi 1 gợi ý`); e.code = 'nopoints'; throw e; }
    state.xp = xp - HINT_COST;
    round.hintsLeft = 1;
    round.bought = true;
  }
  const i = round.mask.findIndex((ch) => !ch);
  if (i < 0) return null;
  round.mask[i] = round.word[i];
  round.hintsLeft -= 1;
  round.hintUsed = true;   // câu này đã dùng gợi ý
  return { ...round, hintUsed: true, paid: !!paid };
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
