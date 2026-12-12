// Minigame Nối từ tiếng Anh — logic thuần, chạy trên server.
// Luật (sếp chốt 2026-12-12):
//   dễ 5 từ · trung bình 15 từ · khó 30 từ; thưởng 10/20/30 điểm khi nối đủ.
//   mỗi từ 30 giây; quá giờ là thua.
//   2 lượt/ngày + lượt admin tặng; trừ lượt NGAY LÚC BẮT ĐẦU (thắng hay thua đều mất).
// Toàn bộ chuỗi + hạn giờ nằm ở đây, client chỉ gửi từng từ — không tin client.
export const CHAIN_LEVELS = {
  easy: { goal: 5, points: 10, name: 'Dễ' },
  medium: { goal: 15, points: 20, name: 'Trung bình' },
  hard: { goal: 30, points: 30, name: 'Khó' },
  super: { goal: 50, points: 50, name: 'Siêu khó' },
};
// Mỗi mức có thời gian riêng cho lượt USER (mức Siêu khó chỉ 15s/từ). Lượt AI không tính giờ.
export const CHAIN_LEVEL_MS = { easy: 30_000, medium: 30_000, hard: 30_000, super: 15_000 };
export const CHAIN_DAILY_TURNS = 2;
export const CHAIN_TURN_MS = 30_000;
export const CHAIN_MAX_WORD = 20;
export const CHAIN_RECENT_MAX = 20;
// Từ đã dùng lâu dài của user (per-user, lưu ở state.miniUsed.chain). Chỉ để HẠN CHẾ trùng
// (sếp chốt 2026-12-12) — khác 3 game kia là cấm trùng tuyệt đối.
export const CHAIN_HISTORY_MAX = 500;
// ---- LỊCH MỞ MINIGAME ----
// Lịch nằm ở data.config.minigames (server, sửa được qua admin) — KHÔNG hard-code rải rác.
// days = các thứ mở, 0 = CN, 1 = T2 … 6 = T7 (giờ VN).
// Đại số tương tác: luật + sinh đề ở math-algebra.mjs, chỉ khai báo ở đây để dùng chung
// danh sách/lịch/admin với các game khác.
export const ALGEBRA_GAME = { id: 'algebra', name: 'Đại số tương tác', icon: '📐', desc: 'Parabol, hệ phương trình, nghiệm, đọc đồ thị — kéo và chọn trong 5 câu.', daily: 2 };

export const MINIGAMES = [
  { id: 'chain', name: 'Nối từ tiếng Anh', icon: '🔗', desc: 'Nối từ bằng chữ cái cuối, 30 giây mỗi từ.', daily: CHAIN_DAILY_TURNS },
  ...MINI_GAME_LIST,
  ALGEBRA_GAME,
];
export const MINIGAME_DEFAULT_SCHEDULE = { chain: [6, 0], wordfill: [2, 4], listen: [2, 4], scramble: [3, 5], algebra: [1, 3] };

const DAY_LABEL = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const dayOrder = (d) => (d === 0 ? 7 : d);                    // tuần Việt bắt đầu T2, CN cuối

// "T7, CN" — đọc từ danh sách thứ.
export const scheduleLabel = (days) => {
  const ds = [...new Set((Array.isArray(days) ? days : []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))]
    .sort((a, b) => dayOrder(a) - dayOrder(b));
  return ds.map((d) => DAY_LABEL[d]).join(', ');
};

// Lịch hiện hành của một game, đã migrate từ config (thiếu thì về mặc định).
export function scheduleOf(config, id) {
  const raw = config?.minigames?.[id];
  const days = Array.isArray(raw?.days) ? raw.days : (MINIGAME_DEFAULT_SCHEDULE[id] || []);
  return [...new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
}

// Thứ của hôm nay theo giờ VN (0 = CN).
const WD_NUM = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
export const vnWeekday = (ts = Date.now()) => {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short' }).format(new Date(ts));
  return WD_NUM[wd] ?? 0;
};

export const isOpenToday = (config, id, ts = Date.now()) => scheduleOf(config, id).includes(vnWeekday(ts));

// Nhãn "hôm nay" / "thứ 7" cho ngày mở gần nhất — client hiện dòng lý do khi đóng.
export const nextOpenLabel = (days, ts = Date.now()) => {
  const today = vnWeekday(ts);
  for (let i = 0; i < 7; i++) {
    const d = (today + i) % 7;
    if (days.includes(d)) return i === 0 ? 'hôm nay' : DAY_LABEL[d];
  }
  return 'không có lịch';
};

// Từ khởi đầu: phổ biến, chữ cái cuối dễ nối tiếp (a,e,i,o,r,s,t,n,y,d,k).
export const CHAIN_START_WORDS = [
  'apple', 'orange', 'banana', 'piano', 'radio', 'camera', 'garden', 'window', 'monkey',
  'dragon', 'rocket', 'planet', 'tiger', 'river', 'summer', 'winter', 'yellow', 'purple',
  'pencil', 'school', 'guitar', 'island', 'market', 'number', 'forest', 'flower', 'silver',
  'candle', 'engine', 'hunter', 'jumper', 'kitten', 'lemon', 'mango', 'needle', 'ocean',
  'parrot', 'puzzle', 'rabbit', 'saddle', 'tunnel', 'umbrella', 'violin', 'walnut', 'yogurt',
];

import { MINI_GAME_LIST, takeCard } from './mini-games.mjs';

const DAY_MS = 86_400_000;
const vnToday = (ts) => new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

// Chuẩn hoá state.chain tại chỗ (KHÔNG thay object: các hàm khác đang giữ tham chiếu),
// reset sang ngày mới.
export function chainOf(state, now = Date.now()) {
  const day = vnToday(now);
  let c = isObj(state.chain) ? state.chain : null;
  if (!c || c.day !== day) {
    c = { day, used: 0, bonus: 0, recent: [], run: null, last: null };
    state.chain = c;
  }
  c.used = num(c.used);
  c.bonus = num(c.bonus);
  c.recent = (Array.isArray(c.recent) ? c.recent : []).filter((w) => typeof w === 'string').slice(-CHAIN_RECENT_MAX);
  if (!isObj(c.run)) c.run = null;
  // Lượt vừa kết thúc (để màn "hết lượt" hiện đúng x/y từ) — chỉ giữ số, không giữ chuỗi.
  c.last = isObj(c.last) ? {
    userWords: num(c.last.userWords), goal: num(c.last.goal),
    level: String(c.last.level || ''), refunded: c.last.refunded === true,
    reason: ['timeout', 'idle', 'giveup'].includes(c.last.reason) ? c.last.reason : '',
  } : null;
  return c;
}

export function turnsLeft(state, now = Date.now()) {
  const c = chainOf(state, now);
  return Math.max(0, CHAIN_DAILY_TURNS + c.bonus - c.used);
}

// Giờ do CLIENT giữ (sếp chốt 2026-12-12): server KHÔNG chấm hạn từng từ. Server chỉ
// cần biết lượt còn sống để không treo vô hạn khi user đóng tab / F5:
// mỗi request chạm `seenAt`; quá CHAIN_IDLE_MS không ai chạm thì lượt coi như bỏ.
export const CHAIN_IDLE_MS = 30 * 60_000;

// Lịch sử từ đã dùng (hạn chế trùng giữa các lượt/ngày). Khác 3 game kia: đây chỉ là ƯU TIÊN.
function histOf(state) {
  if (!isObj(state.miniUsed)) state.miniUsed = {};
  const list = Array.isArray(state.miniUsed.chain) ? state.miniUsed.chain.filter((w) => typeof w === 'string') : [];
  state.miniUsed.chain = list.slice(-CHAIN_HISTORY_MAX);
  return state.miniUsed.chain;
}
function rememberChain(state, ...words) {
  const h = histOf(state);
  for (const w of words) if (w && !h.includes(w)) h.push(w);
  state.miniUsed.chain = h.slice(-CHAIN_HISTORY_MAX);
}

// Lượt đang chơi (nếu có). Không chấm hạn từng từ ở server; chỉ bỏ lượt bị treo khi
// KHÔNG còn ai chạm tới quá CHAIN_IDLE_MS (đóng tab / F5 rồi bỏ đi) — nếu không lượt
// treo vĩnh viễn và user mất lượt mà không chơi được.
export function liveRun(state, now = Date.now()) {
  const c = chainOf(state, now);
  const r = c.run;
  if (!r) return null;
  if (now - num(r.seenAt) > CHAIN_IDLE_MS) { endRun(state, now); return null; }
  return r;
}

// Đánh dấu lượt còn sống (mỗi request trong lượt). Client giữ đồng hồ, server chỉ giữ liveness.
export function touchRun(state, now = Date.now()) {
  const c = chainOf(state, now);
  if (c.run) c.run.seenAt = now;
}

// Kết thúc lượt đang chơi, giữ lại số từ cho màn kết thúc.
// HOÀN LƯỢT khi user CHƯA nối được từ nào: user không phải chịu mất lượt vì server chết,
// vì AI lỗi ngay đầu lượt, hay vì đóng tab trước khi chơi được gì.
// `reason` để màn kết thúc nói đúng chuyện gì xảy ra: timeout | idle | giveup.
export function endRun(state, now = Date.now(), reason = 'giveup') {
  const c = chainOf(state, now);
  if (!c.run) return false;
  const run = c.run;
  c.last = { userWords: num(run.userWords), goal: num(run.goal), level: run.level, refunded: false, reason };
  // Chỉ hoàn khi lượt này CÓ trừ (card = đổi thẻ thì không đụng `used`).
  if (num(run.userWords) === 0 && !run.card) {
    c.used = Math.max(0, num(c.used) - 1);
    c.last.refunded = true;
  }
  c.run = null;
  return true;
}

// Bỏ lượt đang chơi vì không còn ai chạm (đóng tab/F5 rồi bỏ đi). Trả true nếu vừa bỏ.
export function expireRun(state, now = Date.now()) {
  const c = chainOf(state, now);
  if (!c.run) return false;
  if (now - num(c.run.seenAt) <= CHAIN_IDLE_MS) return false;
  return endRun(state, now, 'idle');
}

const lastLetter = (w) => String(w).slice(-1).toLowerCase();

// Bắt đầu lượt. Trả {run} hoặc ném lỗi có `code` để route dịch thành câu tiếng Việt.
// Lượt AI mở màn: chain[0] là từ của AI, user phải nối tiếp chữ cái cuối của nó.
// `withCard`: hết lượt ngày thì tiêu 1 thẻ bài để mở đúng lượt này (không đụng used/bonus).
export function startRun(state, level, now = Date.now(), opts = {}) {
  const lv = CHAIN_LEVELS[level];
  if (!lv) { const e = new Error('Mức không hợp lệ'); e.code = 'level'; throw e; }
  const c = chainOf(state, now);
  if (c.run && now - num(c.run.seenAt) <= CHAIN_IDLE_MS) {
    // Đang có lượt chạy dở (chưa bị bỏ vì treo): trả lại lượt đó, không trừ thêm.
    c.run.seenAt = now;
    return { run: c.run, resumed: true, card: false };
  }
  let card = false;
  if (turnsLeft(state, now) <= 0) {
    if (!opts.withCard) { const e = new Error('Hết lượt hôm nay'); e.code = 'turns'; throw e; }
    takeCard(state);   // ném 'nocards' khi không đủ thẻ
    card = true;
  }
  // Từ mở màn: ưu tiên từ CHƯA dùng lần nào (lịch sử dài hạn), rồi mới đến 20 lượt gần nhất;
  // cạn cả hai thì cho phép lặp (mềm) — sếp chốt 2026-12-12.
  const hist = new Set(histOf(state));
  const freshPool = CHAIN_START_WORDS.filter((w) => !hist.has(w) && !c.recent.includes(w));
  const pool = freshPool.length ? freshPool : CHAIN_START_WORDS.filter((w) => !c.recent.includes(w));
  const bag = pool.length ? pool : CHAIN_START_WORDS;
  const word = bag[Math.floor(Math.random() * bag.length)];
  c.recent = [...c.recent, word].slice(-CHAIN_RECENT_MAX);
  rememberChain(state, word);
  if (!card) c.used += 1;
  // turns = lượt theo thứ tự: 'ai' mở màn, rồi 'user', rồi 'ai'… Chỉ đếm từ của user.
  // KHÔNG có deadlineAt: đồng hồ do client giữ. `seenAt` chỉ để dọn lượt bị treo.
  c.run = {
    id: `ch-${now.toString(36)}-${Math.floor(Math.random() * 1296).toString(36)}`,
    level, goal: lv.goal, turns: 'user', card,
    chain: [{ word, by: 'ai' }], startWord: word, letter: lastLetter(word),
    userWords: 0, seenAt: now, startedAt: now,
  };
  return { run: c.run, resumed: false };
}

const wordList = (run) => run.chain.map((x) => (typeof x === 'string' ? x : x.word));
// Chặn dùng lại từ của cả hai bên — không thể né bằng cách lặp từ AI vừa ra.
const usedWords = (run) => new Set(wordList(run).map((w) => String(w).toLowerCase()));

// Một lượt của USER: kiểm định dạng/chữ cái/lặp tại chỗ, rồi nhờ AI xác nhận từ thật.
// Trả {won, ...}; KHÔNG bao giờ tự trừ lượt chơi (đã trừ lúc start). Ném lỗi có `code`
// cho các ca sai/ hết giờ / AI hỏng.
export async function userTurn(state, word, english, now = () => Date.now()) {
  const t0 = now();
  const c = chainOf(state, t0);
  const r = c.run;
  if (!r) { const e = new Error('Chưa có lượt nào đang chơi'); e.code = 'norun'; throw e; }
  if (r.turns !== 'user') { const e = new Error('Đang là lượt của AI'); e.code = 'notyourturn'; throw e; }
  r.seenAt = t0;
  const w = String(word || '').trim().toLowerCase();
  if (!/^[a-z]{2,20}$/.test(w)) { const e = new Error('Chỉ dùng chữ cái tiếng Anh, 2–20 ký tự'); e.code = 'format'; throw e; }
  // Kiểm LẶP trước kiểm chữ cái: người chơi gõ lại từ đã dùng thì câu "đã dùng trong lượt
  // này rồi" hữu ích hơn "phải bắt đầu bằng chữ T". (Format vẫn kiểm trước tiên.)
  if (usedWords(r).has(w)) { const e = new Error('Từ này đã dùng trong lượt này rồi'); e.code = 'repeat'; throw e; }
  if (w[0] !== r.letter) { const e = new Error(`Phải bắt đầu bằng chữ ${r.letter.toUpperCase()}`); e.code = 'letter'; throw e; }

  // Hạn đã được chốt tại THỜI ĐIỂM SERVER NHẬN từ (t0), trước khi gọi AI. AI chấm chậm
  // không làm mất lượt (sếp chốt 2026-12-12).
  let isWord = false;
  try {
    isWord = await english(w);
  } catch {
    const e = new Error('AI đang bận, thử lại sau vài giây. Bạn không mất lượt.');
    e.code = 'ai';
    throw e;
  }
  const t1 = now();
  if (!isWord) {
    // Sai từ thì được nhập lại NGAY trong cùng lượt. Giờ do client giữ nên server không
    // kiểm hạn ở đây nữa (sếp chốt 2026-12-12: bỏ server track time).
    const e = new Error('Không phải từ tiếng Anh'); e.code = 'notenglish'; throw e;
  }

  r.chain.push({ word: w, by: 'user' });
  rememberChain(state, w);
  r.userWords = num(r.userWords) + 1;
  r.letter = lastLetter(w);
  const lv = CHAIN_LEVELS[r.level] || CHAIN_LEVELS.easy;
  if (r.userWords >= r.goal) {
    c.run = null;
    return { ok: true, won: true, gained: lv.points, userWords: r.userWords, goal: r.goal, level: r.level, chain: wordList(r), letter: '', dueAi: false };
  }
  // Còn lượt: đến AI. Chưa chạy giờ user cho tới khi AI nối xong.
  r.turns = 'ai';
  return { ok: true, won: false, userWords: r.userWords, goal: r.goal, level: r.level, chain: wordList(r), letter: r.letter, dueAi: true };
}

// Một lượt của AI: `pickWord(letter, usedSet)` async trả một từ hoặc null khi bí.
// Trả {word} hoặc {stuck:true}. Ném lỗi `code:'ai'` khi AI hỏng (không mất lượt oan).
export async function aiTurn(state, pickWord, now = () => Date.now()) {
  const t0 = now();
  const c = chainOf(state, t0);
  const r = c.run;
  if (!r) { const e = new Error('Chưa có lượt nào đang chơi'); e.code = 'norun'; throw e; }
  if (r.turns !== 'ai') { const e = new Error('Chưa đến lượt AI'); e.code = 'notaiturn'; throw e; }
  const used = usedWords(r);
  let word = null;
  try {
    word = await pickWord(r.letter, used, new Set(histOf(state)));
  } catch {
    const e = new Error('AI đang bận, thử lại sau vài giây. Bạn không mất lượt.');
    e.code = 'ai';
    throw e;
  }
  const t1 = now();
  const lv = CHAIN_LEVELS[r.level] || CHAIN_LEVELS.easy;
  if (!word) {
    // AI chịu thua (sếp chốt cách A): kết thúc lượt NGAY, user thắng + đủ điểm mức.
    // Không trả lại 30 giây, không cho đi tiếp. Cùng cửa thắng với win thường.
    c.run = null;
    return { ok: true, aiGaveUp: true, won: true, gained: lv.points, level: r.level, chain: wordList(r), userWords: num(r.userWords), goal: r.goal, letter: '' };
  }
  const w = String(word).trim().toLowerCase();
  if (!/^[a-z]{2,20}$/.test(w) || w[0] !== r.letter || used.has(w)) {
    const e = new Error('AI trả từ không hợp lệ');
    e.code = 'ai';
    throw e;
  }
  r.chain.push({ word: w, by: 'ai' });
  rememberChain(state, w);
  r.letter = lastLetter(w);
  r.turns = 'user';
  r.seenAt = t1;
  return { ok: true, stuck: false, aiGaveUp: false, won: false, word: w, chain: wordList(r), letter: r.letter, userWords: r.userWords, goal: r.goal };
}

// Bản cho client: chỉ thứ cần để vẽ, không lộ recent/bonus thừa.
export function chainForClient(state, now = Date.now()) {
  const run = liveRun(state, now);
  return {
    turnsLeft: turnsLeft(state, now),
    daily: CHAIN_DAILY_TURNS,
    // Lượt vừa kết thúc: client hiện "dừng ở x/y từ" đúng, không phải 0/0.
    last: chainOf(state, now).last,
    levels: Object.entries(CHAIN_LEVELS).map(([id, v]) => ({ id, name: v.name, goal: v.goal, points: v.points, turnMs: CHAIN_LEVEL_MS[id] || CHAIN_TURN_MS })),
    turnMs: CHAIN_TURN_MS,
    run: run ? {
      id: run.id, level: run.level, goal: run.goal, turns: run.turns,
      chain: wordList(run), by: Array.isArray(run.chain) ? run.chain.map((x) => (typeof x === 'string' ? 'ai' : x.by)) : [],
      startWord: run.startWord, letter: run.letter, userWords: num(run.userWords),
      // Client tự đếm bằng performance.now(), pause khi chờ AI, resume khi kết quả về.
      // Server KHÔNG gửi mốc giờ nào (sếp chốt: clock ở client), chỉ gửi ngân sách của mức.
      turnMs: CHAIN_LEVEL_MS[run.level] || CHAIN_TURN_MS,
    } : null,
  };
}
