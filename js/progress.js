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

// Thẻ sưu tầm: bộ thẻ chia theo RANK (Dễ / Trung bình / Khó), không còn đồng-bạc-vàng.
// Mỗi bài làm đúng 100% sẽ mở NGẪU NHIÊN 1 thẻ thuộc rank của bài đó.
export const CARD_RANKS = {
  easy: { id: 'easy', label: 'Dễ', icon: '🌱', levels: ['Dễ'] },
  mid: { id: 'mid', label: 'Trung bình', icon: '⭐', levels: ['Trung bình'] },
  hard: { id: 'hard', label: 'Khó', icon: '🔥', levels: ['Khó'] },
};
export const CARD_RANK_ORDER = ['easy', 'mid', 'hard'];
export function rankOfLevel(level = '') {
  if (level === 'Khó') return 'hard';
  if (level === 'Trung bình') return 'mid';
  return 'easy';
}

// Bộ thẻ theo chủ đề. Mỗi bộ có rank quyết định: bài rank nào mới rơi thẻ bộ đó,
// và đủ bộ được thưởng bao nhiêu điểm.
export const SET_SIZE = 12;
export const SET_THEMES = [
  {
    id: 'zodiac', title: '12 con giáp', icon: '🐉', rank: 'easy', reward: 60,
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
    id: 'doraemon', title: 'Doraemon & bạn bè', icon: '🤖', rank: 'easy', reward: 60,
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
    id: 'ocean', title: 'Đại dương', icon: '🐳', rank: 'mid', reward: 100,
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
    id: 'sports', title: 'Thể thao', icon: '⚽', rank: 'mid', reward: 100,
    cards: [
      { name: 'Bóng đá', emoji: '⚽' }, { name: 'Bóng rổ', emoji: '🏀' },
      { name: 'Bóng chuyền', emoji: '🏐' }, { name: 'Cầu lông', emoji: '🏸' },
      { name: 'Bơi lội', emoji: '🏊' }, { name: 'Chạy bộ', emoji: '🏃' },
      { name: 'Xe đạp', emoji: '🚴' }, { name: 'Cờ vua', emoji: '♟️' },
      { name: 'Huy chương vàng', emoji: '🥇' }, { name: 'Cúp vô địch', emoji: '🏆' },
      { name: 'Sân vận động', emoji: '🏟️' }, { name: 'Trọng tài', emoji: '🟨' },
    ],
  },
  {
    id: 'dino', title: 'Khủng long', icon: '🦖', rank: 'hard', reward: 150,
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
    id: 'space', title: 'Vũ trụ', icon: '🪐', rank: 'hard', reward: 150,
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
// Đủ TẤT CẢ các bộ → mở Hộp đổi đời: một MÓN QUÀ THẬT (không phải cộng điểm),
// quay như hộp bí ẩn mức cao nhất. Mỗi người mở được một lần.
// Giá hộp lấy từ chính MYSTERY_BOXES để không lệch (từng lệch 2500 vs 1700).
import { MYSTERY_BOXES } from './mystery-box.js';
const LUXE = MYSTERY_BOXES.find((b) => b.id === 'mystery-box-luxe');
export const LIFE_BOX = { icon: '🎁', name: 'Hộp đổi đời', cost: LUXE.cost, boxId: LUXE.id };

export const setKeyOf = (themeId, slot) => `${themeId}:${slot}`;
export const themeById = (id) => SET_THEMES.find((t) => t.id === id) || null;

// Pool thẻ của một rank: mọi loại thẻ thuộc các bộ cùng rank.
export function cardsInRank(rank) {
  const out = [];
  for (const theme of SET_THEMES) {
    if (theme.rank !== rank) continue;
    theme.cards.forEach((card, slot) => out.push({ key: setKeyOf(theme.id, slot), theme, slot, card }));
  }
  return out;
}

// Bốc ngẫu nhiên thuần 1 thẻ trong rank — mọi thẻ cùng rank xác suất bằng nhau,
// KHÔNG ưu tiên thẻ chưa sở hữu (sếp chốt 951667310: random cho công bằng).
// `owned` giữ tham số cho tương thích chữ ký cũ, không dùng để lọc/trọng số.
// rand: hàm 0..1 (mặc định Math.random) — truyền vào để test được.
export function rollCard(rank, owned = {}, rand = Math.random) {
  const pool = cardsInRank(rank);
  if (!pool.length) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
}

// Trạng thái 1 bộ. owned: { 'theme:slot': số bản đã từng mở }.
// spent: { 'theme:slot': số bản đã tiêu khi đổi trước đó }.
export function setStatus(theme, owned = {}, spent = {}) {
  const slots = theme.cards.map((card, slot) => {
    const key = setKeyOf(theme.id, slot);
    const count = Number(owned[key]) || 0;
    // spent có thể > count nếu dữ liệu cũ: cắt về count để "còn lại" không âm.
    const used = Math.max(0, Math.min(Number(spent?.[key]) || 0, count));
    return { key, slot, card, count, used, available: Math.max(0, count - used) };
  });
  const have = slots.filter((s) => s.available > 0).length;
  return { theme, id: theme.id, title: theme.title, icon: theme.icon, rank: theme.rank, reward: theme.reward, slots, have, size: slots.length, ready: have === slots.length };
}

export function collectionOf(owned = {}, spent = {}) {
  return SET_THEMES.map((theme) => setStatus(theme, owned, spent));
}

// Đủ cả 5 bộ (mỗi loại còn ≥1 bản) → mở hộp đổi đời.
export function allSetsReady(owned = {}, spent = {}) {
  return collectionOf(owned, spent).every((x) => x.ready);
}

// Nhiệm vụ ngày: mỗi ngày 1 dễ + 1 vừa + 1 khó, cố định theo user và ngày.
export const MISSION_POOL = [
  // Dễ — hoàn thành nhanh trong 1–2 lượt.
  { id: 'exam1', band: 'easy', metric: 'exams', target: 1, reward: 15, icon: '📝', text: 'Làm 1 đề thi thử' },
  { id: 'correct8', band: 'easy', metric: 'correct', target: 8, reward: 15, icon: '✅', text: 'Trả lời đúng 8 câu' },
  { id: 'minutes10', band: 'easy', metric: 'minutes', target: 10, reward: 15, icon: '⏱️', text: 'Học đủ 10 phút' },
  { id: 'lesson1', band: 'easy', metric: 'lessons', target: 1, reward: 15, icon: '📖', text: 'Hoàn thành 1 bài học mới', freeze: true },
  { id: 'card1', band: 'easy', metric: 'cards', target: 1, reward: 15, icon: '🎴', text: 'Mở 1 thẻ mới' },
  { id: 'correct3', band: 'easy', metric: 'perfect', target: 1, reward: 15, icon: '🎯', text: 'Làm đúng hết một bài ngắn' },
  // Vừa — cần một buổi học đều tay.
  { id: 'lesson2', band: 'mid', metric: 'lessons', target: 2, reward: 20, icon: '📚', text: 'Hoàn thành 2 bài học mới' },
  { id: 'subject2', band: 'mid', metric: 'subjects', target: 2, reward: 20, icon: '🔀', text: 'Học 2 môn khác nhau' },
  { id: 'examHigh', band: 'mid', metric: 'examHigh', target: 1, reward: 25, icon: '🎯', text: 'Thi thử đạt từ 60%' },
  { id: 'perfect', band: 'mid', metric: 'perfect', target: 1, reward: 25, icon: '💯', text: 'Làm đúng hết một bài hoặc một đề', freeze: true },
  { id: 'correct15', band: 'mid', metric: 'correct', target: 15, reward: 25, icon: '✏️', text: 'Trả lời đúng 15 câu' },
  { id: 'minutes25', band: 'mid', metric: 'minutes', target: 25, reward: 25, icon: '🕰️', text: 'Học đủ 25 phút' },
  { id: 'gold1', band: 'mid', metric: 'hardCards', target: 1, reward: 25, icon: '🔥', text: 'Mở 1 thẻ Khó mới (làm đúng hết bài Khó)' },
  // Khó — phải cày thật trong ngày.
  { id: 'streak5', band: 'hard', metric: 'bestStreak', target: 5, reward: 30, icon: '🔥', text: 'Đúng 5 câu liên tiếp trong một lượt' },
  { id: 'subject3', band: 'hard', metric: 'subjects', target: 3, reward: 30, icon: '🌈', text: 'Học đủ cả 3 môn' },
  { id: 'lesson4', band: 'hard', metric: 'lessons', target: 4, reward: 35, icon: '🏃', text: 'Hoàn thành 4 bài học mới', freeze: true },
  { id: 'correct25', band: 'hard', metric: 'correct', target: 25, reward: 35, icon: '💪', text: 'Trả lời đúng 25 câu' },
  { id: 'boss1', band: 'hard', metric: 'bosses', target: 1, reward: 40, icon: '🐲', text: 'Hạ một boss chương' },
  { id: 'exam2', band: 'hard', metric: 'exams', target: 2, reward: 30, icon: '📄', text: 'Làm 2 đề thi thử' },
  { id: 'perfect2', band: 'hard', metric: 'perfect', target: 2, reward: 40, icon: '🌟', text: 'Làm đúng hết 2 bài hoặc 2 đề' },
  { id: 'card3', band: 'hard', metric: 'cards', target: 3, reward: 40, icon: '🎴', text: 'Mở 3 thẻ mới trong ngày' },
];

// Thẻ giữ streak: chỉ nhiệm vụ ngày có `freeze: true` (1 số nhiệm vụ, không phải mọi nhiệm vụ)
// mới có cơ hội rơi 1 thẻ khi nhận thưởng; tất định theo user+ngày+nhiệm vụ (50%), tối đa 1 thẻ/ngày.
export function dropsStreakCard(mission) {
  return !!mission && mission.freeze === true;
}
export function streakCardRoll(dateKey, userId, missionId) {
  return hash(`freeze|${dateKey}|${userId}|${missionId}`) % 2 === 0;
}

// Nhiệm vụ tuần: tính trên bộ đếm riêng, reset mỗi tuần (thứ 2, giờ VN).
// Bộ cũ — giữ NGUYÊN cho tuần 14–20/12/2026 đang hiển thị (sếp 951667340: không sửa nhiệm vụ đang hiển thị).
export const WEEKLY_POOL_V1 = [
  { id: 'w-lessons10', metric: 'lessons', target: 10, reward: 120, icon: '📚', text: 'Hoàn thành 10 bài học mới trong tuần' },
  { id: 'w-exams5', metric: 'exams', target: 5, reward: 120, icon: '📝', text: 'Làm 5 đề thi thử trong tuần' },
  { id: 'w-correct100', metric: 'correct', target: 100, reward: 130, icon: '✅', text: 'Trả lời đúng 100 câu trong tuần' },
  { id: 'w-boss2', metric: 'bosses', target: 2, reward: 140, icon: '🐲', text: 'Hạ 2 boss chương trong tuần' },
  { id: 'w-cards6', metric: 'cards', target: 6, reward: 140, icon: '🎴', text: 'Mở 6 thẻ mới trong tuần' },
  { id: 'w-minutes120', metric: 'minutes', target: 120, reward: 130, icon: '⏱️', text: 'Học đủ 120 phút trong tuần' },
  { id: 'w-subjects3', metric: 'subjects', target: 3, reward: 110, icon: '🌈', text: 'Học đủ cả 3 môn trong tuần' },
];
// Alias tương thích: bộ đang live tuần 14–20/12/2026.
export const WEEKLY_POOL = WEEKLY_POOL_V1;
// Bộ mới từ thứ Hai 21/12/2026 00:00 VN: giữ mục tiêu + tên, thưởng giảm ~15–20% (sếp 951667338/340).
// Giữ nguyên id để hash chọn nhiệm vụ (periodKey|userId|list.length) không đổi món giữa các tuần.
export const WEEKLY_ACTIVE_FROM = '2026-12-21';
export const WEEKLY_POOL_V2 = [
  { id: 'w-lessons10', metric: 'lessons', target: 10, reward: 100, icon: '📚', text: 'Hoàn thành 10 bài học mới trong tuần' },
  { id: 'w-exams5', metric: 'exams', target: 5, reward: 100, icon: '📝', text: 'Làm 5 đề thi thử trong tuần' },
  { id: 'w-correct100', metric: 'correct', target: 100, reward: 105, icon: '✅', text: 'Trả lời đúng 100 câu trong tuần' },
  { id: 'w-boss2', metric: 'bosses', target: 2, reward: 115, icon: '🐲', text: 'Hạ 2 boss chương trong tuần' },
  { id: 'w-cards6', metric: 'cards', target: 6, reward: 115, icon: '🎴', text: 'Mở 6 thẻ mới trong tuần' },
  { id: 'w-minutes120', metric: 'minutes', target: 120, reward: 105, icon: '⏱️', text: 'Học đủ 120 phút trong tuần' },
  { id: 'w-subjects3', metric: 'subjects', target: 3, reward: 90, icon: '🌈', text: 'Học đủ cả 3 môn trong tuần' },
];
// Chọn bộ tuần theo tuần VN (thứ Hai 'YYYY-MM-DD'): trước 21/12/2026 dùng bộ cũ y hệt, từ 00:00 21/12 dùng bộ mới.
export function weeklyPoolFor(week = weekKey()) {
  return String(week) >= WEEKLY_ACTIVE_FROM ? WEEKLY_POOL_V2 : WEEKLY_POOL_V1;
}

// Nhiệm vụ tháng: mục tiêu lớn, thưởng lớn.
// Bộ cũ — giữ NGUYÊN cho tháng 12/2026 đang hiển thị (sếp 951667334: không sửa nhiệm vụ đang hiển thị).
export const MONTHLY_POOL_V1 = [
  { id: 'mo-lessons30', metric: 'lessons', target: 30, reward: 400, icon: '🏆', text: 'Hoàn thành 30 bài học mới trong tháng' },
  { id: 'mo-correct300', metric: 'correct', target: 300, reward: 420, icon: '💎', text: 'Trả lời đúng 300 câu trong tháng' },
  { id: 'mo-boss6', metric: 'bosses', target: 6, reward: 450, icon: '👑', text: 'Hạ 6 boss chương trong tháng' },
  { id: 'mo-cards20', metric: 'cards', target: 20, reward: 450, icon: '🎴', text: 'Mở 20 thẻ mới trong tháng' },
  { id: 'mo-minutes600', metric: 'minutes', target: 600, reward: 400, icon: '⌛', text: 'Học đủ 600 phút trong tháng' },
  { id: 'mo-exams15', metric: 'exams', target: 15, reward: 400, icon: '📊', text: 'Làm 15 đề thi thử trong tháng' },
];
// Alias tương thích: bộ đang live (tháng 12/2026).
export const MONTHLY_POOL = MONTHLY_POOL_V1;
// Bộ mới từ tháng 1/2027: mục tiêu khó hơn + thưởng giảm (sếp 951667336/337).
export const MONTHLY_ACTIVE_FROM = '2027-01';
export const MONTHLY_POOL_V2 = [
  { id: 'mo2-lessons45', metric: 'lessons', target: 45, reward: 240, icon: '🏆', text: 'Hoàn thành 45 bài học mới trong tháng' },
  { id: 'mo2-correct450', metric: 'correct', target: 450, reward: 260, icon: '💎', text: 'Trả lời đúng 450 câu trong tháng' },
  { id: 'mo2-boss10', metric: 'bosses', target: 10, reward: 280, icon: '👑', text: 'Hạ 10 boss chương trong tháng' },
  { id: 'mo2-cards35', metric: 'cards', target: 35, reward: 280, icon: '🎴', text: 'Mở 35 thẻ mới trong tháng' },
  { id: 'mo2-minutes900', metric: 'minutes', target: 900, reward: 240, icon: '⌛', text: 'Học đủ 900 phút trong tháng' },
  { id: 'mo2-exams30', metric: 'exams', target: 30, reward: 240, icon: '📊', text: 'Làm 30 đề thi thử trong tháng' },
];
// Chọn bộ nhiệm vụ tháng theo tháng VN 'YYYY-MM': trước 2027-01 dùng bộ cũ y hệt, từ 00:00 01/01/2027 VN dùng bộ mới.
export function monthlyPoolFor(month = monthKey()) {
  return String(month) >= MONTHLY_ACTIVE_FROM ? MONTHLY_POOL_V2 : MONTHLY_POOL_V1;
}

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
  // Bậc sau loại các metric bậc trước đã dùng: đúng 25 câu / đúng 15 câu cùng lúc thì một
  // nhiệm vụ thành vô nghĩa. Vẫn tất định theo user+ngày.
  const used = new Set();
  const pickBand = (band) => {
    const all = MISSION_POOL.filter((m) => m.band === band);
    const free = all.filter((m) => !used.has(m.metric));
    const list = free.length ? free : all;
    return list[hash(`${dateKey}|${userId}|${band}`) % list.length];
  };
  return ['easy', 'mid', 'hard'].map((band) => {
    const m = pickBand(band);
    used.add(m.metric);
    return m;
  });
}
export function periodMissions(userId = '', now = Date.now()) {
  return [
    { ...pickFor(weeklyPoolFor(weekKey(now)), weekKey(now), userId), period: 'week', label: 'Tuần này' },
    { ...pickFor(monthlyPoolFor(monthKey(now)), monthKey(now), userId), period: 'month', label: 'Tháng này' },
  ];
}

export function missionProgress(mission, counters = {}) {
  const raw = mission.metric === 'subjects'
    ? (Array.isArray(counters.subjects) ? counters.subjects.length : 0)
    : Number(counters[mission.metric] || 0);
  return Math.min(mission.target, Math.max(0, raw));
}

export function emptyCounters() {
  return { lessons: 0, exams: 0, correct: 0, subjects: [], bestStreak: 0, examHigh: 0, minutes: 0, perfect: 0, bosses: 0, cards: 0, hardCards: 0 };
}
