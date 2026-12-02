// Luật chơi dùng chung cho app và server local. Hàm thuần, không đụng DOM.
// Combo, nhiệm vụ ngày, chương/boss, thẻ sưu tầm đều tính ở đây để hai phía không lệch.

export const CHAPTER_SIZE = 6;

export function chaptersOf(steps) {
  const out = [];
  for (let i = 0; i < steps.length; i += CHAPTER_SIZE) out.push({ idx: i / CHAPTER_SIZE, steps: steps.slice(i, i + CHAPTER_SIZE) });
  return out;
}

export const chapterKey = (subject, idx) => `${subject}:c${idx}`;

// Combo: chuỗi đúng liên tiếp dài nhất trong một lượt (server xếp thứ tự câu).
// Thưởng khiêm tốn để không thành kênh cày điểm nhanh.
export function comboFactor(maxStreak = 0, total = 0, correct = 0) {
  if (total >= 4 && correct === total) return 1.25;
  if (maxStreak >= 5) return 1.2;
  if (maxStreak >= 3) return 1.1;
  return 1;
}

// Thẻ chỉ mở khi làm đúng 100% câu của bài. Bậc thẻ = độ khó bài học,
// và bậc quyết định thưởng khi sưu tầm đủ bộ — nên bậc có tác dụng thật.
export const CARD_TIERS = {
  bronze: { label: 'Đồng', icon: '🥉', level: 'Dễ', value: 5 },
  silver: { label: 'Bạc', icon: '🥈', level: 'Trung bình', value: 10 },
  gold: { label: 'Vàng', icon: '🥇', level: 'Khó', value: 15 },
};
export const RARITY_RULES = [
  { rarity: 'bronze', label: 'Đồng', icon: '🥉', need: 'Dễ', value: 5 },
  { rarity: 'silver', label: 'Bạc', icon: '🥈', need: 'Trung bình', value: 10 },
  { rarity: 'gold', label: 'Vàng', icon: '🥇', need: 'Khó', value: 15 },
];
export function cardTier(level = '') {
  if (level === 'Khó') return 'gold';
  if (level === 'Trung bình') return 'silver';
  return 'bronze';
}
// Giữ tên cũ cho nơi khác dùng; nay nhận độ khó bài thay vì số sao.
export const cardRarity = cardTier;

// Bộ thẻ theo chủ đề. Mỗi bài học ứng với một thẻ trong bộ (12 bài/bộ, bộ cuối lấy phần còn lại).
// Thẻ mở khi đúng 100% bài; bậc thẻ lấy từ độ khó bài nên không cần lưu trạng thái thẻ.
export const SET_SIZE = 12;
export const SET_THEMES = [
  {
    id: 'zodiac', title: '12 con giáp', icon: '🐉',
    cards: [
      { name: 'Tý — Chuột', emoji: '🐭' }, { name: 'Sửu — Trâu', emoji: '🐮' },
      { name: 'Dần — Hổ', emoji: '🐯' }, { name: 'Mão — Mèo', emoji: '🐱' },
      { name: 'Thìn — Rồng', emoji: '🐲' }, { name: 'Tỵ — Rắn', emoji: '🐍' },
      { name: 'Ngọ — Ngựa', emoji: '🐴' }, { name: 'Mùi — Dê', emoji: '🐐' },
      { name: 'Thân — Khỉ', emoji: '🐵' }, { name: 'Dậu — Gà', emoji: '🐔' },
      { name: 'Tuất — Chó', emoji: '🐶' }, { name: 'Hợi — Lợn', emoji: '🐷' },
    ],
  },
  {
    id: 'doraemon', title: 'Doraemon & bạn bè', icon: '🤖',
    cards: [
      { name: 'Doraemon', emoji: '🤖' }, { name: 'Nobita', emoji: '👦' },
      { name: 'Shizuka', emoji: '👧' }, { name: 'Gian', emoji: '💪' },
      { name: 'Suneo', emoji: '🦊' }, { name: 'Dorami', emoji: '🎀' },
      { name: 'Dekisugi', emoji: '📚' }, { name: 'Túi thần kỳ', emoji: '🎒' },
      { name: 'Cửa thần kỳ', emoji: '🚪' }, { name: 'Chong chóng tre', emoji: '🚁' },
      { name: 'Bánh rán', emoji: '🥞' }, { name: 'Cỗ máy thời gian', emoji: '⏳' },
    ],
  },
  {
    id: 'ocean', title: 'Đại dương', icon: '🐳',
    cards: [
      { name: 'Cá heo', emoji: '🐬' }, { name: 'Cá voi xanh', emoji: '🐋' },
      { name: 'Cá mập', emoji: '🦈' }, { name: 'Bạch tuộc', emoji: '🐙' },
      { name: 'Rùa biển', emoji: '🐢' }, { name: 'Sao biển', emoji: '⭐' },
      { name: 'Sứa', emoji: '🪼' }, { name: 'Cua', emoji: '🦀' },
      { name: 'Tôm hùm', emoji: '🦞' }, { name: 'San hô', emoji: '🪸' },
      { name: 'Hải mã', emoji: '🦭' }, { name: 'Cá ngựa', emoji: '🐠' },
    ],
  },
  {
    id: 'dino', title: 'Khủng long', icon: '🦖',
    cards: [
      { name: 'T-Rex', emoji: '🦖' }, { name: 'Cổ dài', emoji: '🦕' },
      { name: 'Stegosaurus', emoji: '🦎' }, { name: 'Triceratops', emoji: '🦏' },
      { name: 'Pterodactyl', emoji: '🦅' }, { name: 'Khủng long bọc giáp', emoji: '🛡️' },
      { name: 'Raptor', emoji: '🗡️' }, { name: 'Hóa thạch', emoji: '🦴' },
      { name: 'Trứng khủng long', emoji: '🥚' }, { name: 'Ốc anh vũ', emoji: '🐚' },
      { name: 'Núi lửa', emoji: '🌋' }, { name: 'Thảo nguyên tiền sử', emoji: '🌿' },
    ],
  },
  {
    id: 'space', title: 'Vũ trụ', icon: '🪐',
    cards: [
      { name: 'Mặt trời', emoji: '☀️' }, { name: 'Mặt trăng', emoji: '🌙' },
      { name: 'Sao Thủy', emoji: '🪨' }, { name: 'Sao Kim', emoji: '🌕' },
      { name: 'Sao Hỏa', emoji: '🔴' }, { name: 'Sao Mộc', emoji: '🟠' },
      { name: 'Sao Thổ', emoji: '🪐' }, { name: 'Sao Thiên Vương', emoji: '🔵' },
      { name: 'Sao Hải Vương', emoji: '🔷' }, { name: 'Sao chổi', emoji: '☄️' },
      { name: 'Thiên hà', emoji: '🌌' }, { name: 'Vệ tinh', emoji: '🛰️' },
    ],
  },
];

// Mỗi bộ thẻ gồm 12 LOẠI thẻ, dùng chung cho cả 3 môn: bài thứ i của mỗi môn
// ứng với đúng 1 loại thẻ. Vì vậy cùng một loại thẻ có thể nhặt được ở nhiều môn
// → người chơi có thể giữ NHIỀU BẢN của cùng một loại.
export function cardTypeAt(index) {
  const themeIdx = Math.floor(index / SET_SIZE);
  const slot = index % SET_SIZE;
  const theme = SET_THEMES[themeIdx];
  if (!theme || slot >= theme.cards.length) return null;
  return { theme, themeIdx, slot, card: theme.cards[slot], key: `${theme.id}:${slot}` };
}

// Gom mọi bản thẻ người chơi đang sở hữu. Mỗi bài đúng 100% cho 1 bản thẻ của loại
// ứng với vị trí bài trong môn đó. Không lưu trạng thái thẻ — suy ra từ progress.perfect.
// stepsBySubject: { math: [step,...], physics: [...], english: [...] }
export function ownedCards(progress = {}, stepsBySubject = {}) {
  const out = {}; // 'theme:slot' -> [{ subject, lessonId, tier }, ...]
  for (const [subject, steps] of Object.entries(stepsBySubject)) {
    (steps || []).forEach((st, i) => {
      if (!progress?.[`${subject}:${st.id}`]?.perfect) return;
      const at = cardTypeAt(i);
      if (!at) return;
      (out[at.key] ||= []).push({ subject, lessonId: st.id, tier: cardTier(st.level) });
    });
  }
  return out;
}

// Trạng thái một bộ: các bản còn dùng được (đã trừ số bản đã tiêu khi đổi trước đó).
// spent: { 'theme:slot': số bản đã tiêu }. Đổi thưởng tiêu bản bậc thấp nhất trước.
export function themeStatus(theme, copies = {}, spent = {}) {
  const valueOf = (tier) => CARD_TIERS[tier]?.value || 0;
  const slots = theme.cards.map((card, slot) => {
    const key = `${theme.id}:${slot}`;
    const all = [...(copies[key] || [])].sort((a, b) => valueOf(a.tier) - valueOf(b.tier));
    const used = Math.max(0, Number(spent?.[key]) || 0);
    const available = all.slice(Math.min(used, all.length));
    return { slot, key, card, total: all.length, used, available, best: all[all.length - 1]?.tier || null };
  });
  const have = slots.filter((s) => s.available.length > 0).length;
  const ready = have === slots.length;
  // Thưởng = tổng giá trị các bản sẽ tiêu (mỗi loại 1 bản, chọn bản thấp nhất trước).
  const bonus = ready ? slots.reduce((n, s) => n + valueOf(s.available[0].tier), 0) : 0;
  // Giá trị lần đổi KẾ TIẾP nếu đủ bộ: mỗi loại lấy bản còn lại thấp nhất (loại đang thiếu = 0).
  const nextBonus = slots.reduce((n, s) => n + (s.available[0] ? valueOf(s.available[0].tier) : 0), 0);
  return { slots, have, ready, bonus, size: slots.length, nextBonus };
}

// Toàn bộ bộ thẻ cho một cấp học: [{ theme, icon, title, id, ...themeStatus }]
export function collectionOf(progress = {}, stepsBySubject = {}, spent = {}) {
  const copies = ownedCards(progress, stepsBySubject);
  return SET_THEMES.map((theme) => ({ theme, icon: theme.icon, title: theme.title, id: theme.id, ...themeStatus(theme, copies, spent) }));
}

// Nhiệm vụ ngày: mỗi ngày 1 dễ + 1 vừa + 1 khó, cố định theo user và ngày.
export const MISSION_POOL = [
  // Dễ — hoàn thành nhanh trong 1–2 lượt.
  { id: 'exam1', band: 'easy', metric: 'exams', target: 1, reward: 15, icon: '📝', text: 'Làm 1 đề thi thử' },
  { id: 'correct8', band: 'easy', metric: 'correct', target: 8, reward: 15, icon: '✅', text: 'Trả lời đúng 8 câu' },
  { id: 'minutes10', band: 'easy', metric: 'minutes', target: 10, reward: 15, icon: '⏱️', text: 'Học đủ 10 phút' },
  { id: 'lesson1', band: 'easy', metric: 'lessons', target: 1, reward: 15, icon: '📖', text: 'Hoàn thành 1 bài học mới' },
  // Vừa — cần một buổi học đều tay.
  { id: 'lesson2', band: 'mid', metric: 'lessons', target: 2, reward: 20, icon: '📚', text: 'Hoàn thành 2 bài học mới' },
  { id: 'subject2', band: 'mid', metric: 'subjects', target: 2, reward: 20, icon: '🔀', text: 'Học 2 môn khác nhau' },
  { id: 'examHigh', band: 'mid', metric: 'examHigh', target: 1, reward: 25, icon: '🎯', text: 'Thi thử đạt từ 60%' },
  { id: 'perfect', band: 'mid', metric: 'perfect', target: 1, reward: 25, icon: '💯', text: 'Làm đúng hết một bài hoặc một đề' },
  { id: 'correct15', band: 'mid', metric: 'correct', target: 15, reward: 25, icon: '✏️', text: 'Trả lời đúng 15 câu' },
  { id: 'minutes25', band: 'mid', metric: 'minutes', target: 25, reward: 25, icon: '🕰️', text: 'Học đủ 25 phút' },
  { id: 'gold1', band: 'mid', metric: 'goldCards', target: 1, reward: 25, icon: '🥇', text: 'Mở 1 thẻ Vàng mới (bài Khó đúng hết)' },
  // Khó — phải cày thật trong ngày.
  { id: 'streak5', band: 'hard', metric: 'bestStreak', target: 5, reward: 30, icon: '🔥', text: 'Đúng 5 câu liên tiếp trong một lượt' },
  { id: 'subject3', band: 'hard', metric: 'subjects', target: 3, reward: 30, icon: '🌈', text: 'Học đủ cả 3 môn' },
  { id: 'lesson4', band: 'hard', metric: 'lessons', target: 4, reward: 35, icon: '🏃', text: 'Hoàn thành 4 bài học mới' },
  { id: 'correct25', band: 'hard', metric: 'correct', target: 25, reward: 35, icon: '💪', text: 'Trả lời đúng 25 câu' },
  { id: 'boss1', band: 'hard', metric: 'bosses', target: 1, reward: 40, icon: '🐲', text: 'Hạ một boss chương' },
  { id: 'exam2', band: 'hard', metric: 'exams', target: 2, reward: 30, icon: '📄', text: 'Làm 2 đề thi thử' },
  { id: 'perfect2', band: 'hard', metric: 'perfect', target: 2, reward: 40, icon: '🌟', text: 'Làm đúng hết 2 bài hoặc 2 đề' },
  { id: 'card3', band: 'hard', metric: 'cards', target: 3, reward: 40, icon: '🎴', text: 'Mở 3 thẻ mới trong ngày' },
];

// Nhiệm vụ tuần: tính trên bộ đếm riêng, reset mỗi tuần (thứ 2, giờ VN).
export const WEEKLY_POOL = [
  { id: 'w-lessons10', metric: 'lessons', target: 10, reward: 120, icon: '📚', text: 'Hoàn thành 10 bài học mới trong tuần' },
  { id: 'w-exams5', metric: 'exams', target: 5, reward: 120, icon: '📝', text: 'Làm 5 đề thi thử trong tuần' },
  { id: 'w-correct100', metric: 'correct', target: 100, reward: 130, icon: '✅', text: 'Trả lời đúng 100 câu trong tuần' },
  { id: 'w-boss2', metric: 'bosses', target: 2, reward: 140, icon: '🐲', text: 'Hạ 2 boss chương trong tuần' },
  { id: 'w-cards6', metric: 'cards', target: 6, reward: 140, icon: '🎴', text: 'Mở 6 thẻ mới trong tuần' },
  { id: 'w-minutes120', metric: 'minutes', target: 120, reward: 130, icon: '⏱️', text: 'Học đủ 120 phút trong tuần' },
  { id: 'w-subjects3', metric: 'subjects', target: 3, reward: 110, icon: '🌈', text: 'Học đủ cả 3 môn trong tuần' },
];

// Nhiệm vụ tháng: mục tiêu lớn, thưởng lớn.
export const MONTHLY_POOL = [
  { id: 'mo-lessons30', metric: 'lessons', target: 30, reward: 400, icon: '🏆', text: 'Hoàn thành 30 bài học mới trong tháng' },
  { id: 'mo-correct300', metric: 'correct', target: 300, reward: 420, icon: '💎', text: 'Trả lời đúng 300 câu trong tháng' },
  { id: 'mo-boss6', metric: 'bosses', target: 6, reward: 450, icon: '👑', text: 'Hạ 6 boss chương trong tháng' },
  { id: 'mo-cards20', metric: 'cards', target: 20, reward: 450, icon: '🎴', text: 'Mở 20 thẻ mới trong tháng' },
  { id: 'mo-minutes600', metric: 'minutes', target: 600, reward: 400, icon: '⌛', text: 'Học đủ 600 phút trong tháng' },
  { id: 'mo-exams15', metric: 'exams', target: 15, reward: 400, icon: '📊', text: 'Làm 15 đề thi thử trong tháng' },
];

// Khoảng thời gian: tuần bắt đầu thứ 2, tháng bắt đầu ngày 1 — theo giờ Việt Nam.
const VN = { timeZone: 'Asia/Ho_Chi_Minh' };
const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};
export function weekKey(now = Date.now()) {
  const d = new Date(now);
  const ymd = d.toLocaleDateString('en-CA', VN); // YYYY-MM-DD
  const [y, m, dd] = ymd.split('-').map(Number);
  const local = new Date(Date.UTC(y, m - 1, dd));
  const dow = (local.getUTCDay() + 6) % 7; // thứ 2 = 0
  local.setUTCDate(local.getUTCDate() - dow);
  return local.toISOString().slice(0, 10);
}
export function monthKey(now = Date.now()) {
  return new Date(now).toLocaleDateString('en-CA', VN).slice(0, 7);
}

// Chọn nhiệm vụ theo kỳ: mỗi kỳ lấy 1 nhiệm vụ/khoảng thời gian mà hash của user+ngày chọn ra.
// Ngày đổi thì bộ ngày đổi; tuần/tháng đổi thì bộ tuần/tháng đổi.
function pickFor(list, periodKey, userId) {
  return list[hash(`${periodKey}|${userId}|${list.length}`) % list.length];
}
export function missionsFor(dateKey = '', userId = '') {
  // Hash riêng từng bậc để 3 nhiệm vụ không tương quan (cùng seed + salt dễ ra cả 3 cùng chủ đề).
  const pickBand = (band) => {
    const list = MISSION_POOL.filter((m) => m.band === band);
    return list[hash(`${dateKey}|${userId}|${band}`) % list.length];
  };
  return ['easy', 'mid', 'hard'].map(pickBand);
}
export function periodMissions(userId = '', now = Date.now()) {
  return [
    { ...pickFor(WEEKLY_POOL, weekKey(now), userId), period: 'week', label: 'Tuần này' },
    { ...pickFor(MONTHLY_POOL, monthKey(now), userId), period: 'month', label: 'Tháng này' },
  ];
}

export function missionProgress(mission, counters = {}) {
  const raw = mission.metric === 'subjects'
    ? (Array.isArray(counters.subjects) ? counters.subjects.length : 0)
    : Number(counters[mission.metric] || 0);
  return Math.min(mission.target, Math.max(0, raw));
}

export function emptyCounters() {
  return { lessons: 0, exams: 0, correct: 0, subjects: [], bestStreak: 0, examHigh: 0, minutes: 0, perfect: 0, bosses: 0, cards: 0, goldCards: 0 };
}
