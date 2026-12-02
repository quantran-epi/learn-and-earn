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

// Độ hiếm thẻ suy ra trực tiếp từ số sao của bài — không cần lưu riêng.
export function cardRarity(stars = 0) {
  return stars >= 3 ? 'gold' : stars === 2 ? 'silver' : stars === 1 ? 'bronze' : null;
}

// Bộ thẻ theo chủ đề. Mỗi bài học ứng với một thẻ trong bộ (12 bài/bộ, bộ cuối lấy phần còn lại).
// Thẻ vẫn suy ra từ sao của bài (không lưu riêng); ở đây chỉ đặt tên + chủ đề cho từng thẻ.
export const SET_SIZE = 12;
export const SET_BONUS_PER_CARD = 12; // điểm thưởng mỗi thẻ khi sưu tầm đủ cả bộ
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

// Bộ thẻ của một môn: mỗi bộ gồm các bài liên tiếp, giữ đúng thứ tự bài học.
export function setsFor(subject, steps = []) {
  const list = Array.isArray(steps) ? steps : [];
  return SET_THEMES.map((theme, k) => {
    const slice = list.slice(k * SET_SIZE, (k + 1) * SET_SIZE);
    if (!slice.length) return null;
    if (!theme) return null; // quá 5 bộ: thêm chủ đề mới vào SET_THEMES trước khi mở rộng nội dung
    return {
      id: `${subject}:${theme.id}`,
      subject,
      title: theme.title,
      icon: theme.icon,
      bonus: slice.length * SET_BONUS_PER_CARD,
      cards: slice.map((st, i) => ({
        ...(theme.cards[i] || { name: `Thẻ ${i + 1}`, emoji: '🎴' }), // nội dung dài hơn 12 bài/bộ thì tạm đặt tên chung
        lessonId: st.id,
        index: k * SET_SIZE + i,
      })),
    };
  }).filter(Boolean);
}

// Nhiệm vụ ngày: mỗi ngày 1 dễ + 1 vừa + 1 khó, cố định theo user và ngày.
export const MISSION_POOL = [
  // Dễ — hoàn thành nhanh trong 1–2 lượt.
  { id: 'exam1', band: 'easy', metric: 'exams', target: 1, reward: 15, icon: '📝', text: 'Làm 1 đề thi thử' },
  { id: 'correct8', band: 'easy', metric: 'correct', target: 8, reward: 15, icon: '✅', text: 'Trả lời đúng 8 câu' },
  { id: 'minutes10', band: 'easy', metric: 'minutes', target: 10, reward: 15, icon: '⏱️', text: 'Học đủ 10 phút' },
  // Vừa — cần một buổi học đều tay.
  { id: 'lesson2', band: 'mid', metric: 'lessons', target: 2, reward: 20, icon: '📚', text: 'Hoàn thành 2 bài học mới' },
  { id: 'subject2', band: 'mid', metric: 'subjects', target: 2, reward: 20, icon: '🔀', text: 'Học 2 môn khác nhau' },
  { id: 'examHigh', band: 'mid', metric: 'examHigh', target: 1, reward: 25, icon: '🎯', text: 'Thi thử đạt từ 60%' },
  { id: 'perfect', band: 'mid', metric: 'perfect', target: 1, reward: 25, icon: '💯', text: 'Làm đúng hết một bài hoặc một đề' },
  { id: 'correct15', band: 'mid', metric: 'correct', target: 15, reward: 25, icon: '✏️', text: 'Trả lời đúng 15 câu' },
  // Khó — phải cày thật trong ngày.
  { id: 'streak5', band: 'hard', metric: 'bestStreak', target: 5, reward: 30, icon: '🔥', text: 'Đúng 5 câu liên tiếp trong một lượt' },
  { id: 'subject3', band: 'hard', metric: 'subjects', target: 3, reward: 30, icon: '🌈', text: 'Học đủ cả 3 môn' },
  { id: 'lesson4', band: 'hard', metric: 'lessons', target: 4, reward: 35, icon: '🏃', text: 'Hoàn thành 4 bài học mới' },
  { id: 'correct25', band: 'hard', metric: 'correct', target: 25, reward: 35, icon: '💪', text: 'Trả lời đúng 25 câu' },
  { id: 'boss1', band: 'hard', metric: 'bosses', target: 1, reward: 40, icon: '🐲', text: 'Hạ một boss chương' },
];

// Bảng thẻ: mỗi hạng ứng với ngưỡng đúng của một bài. Thi thử ngẫu nhiên không rơi thẻ
// (server không lưu % từng đề random) — thẻ luôn gắn với một bài học cố định.
export const RARITY_RULES = [
  { rarity: 'bronze', label: 'Đồng', icon: '🥉', pct: 1, need: 'đúng từ 1 câu' },
  { rarity: 'silver', label: 'Bạc', icon: '🥈', pct: 60, need: 'đúng từ 60%' },
  { rarity: 'gold', label: 'Vàng', icon: '🥇', pct: 90, need: 'đúng từ 90%' },
];

// Suy ra bảng đếm nhiệm vụ còn thiếu từ bộ đếm raw (server tự cộng). Dùng để hiển thị
// và để test; server tính độc lập bằng missionProgress.
export function matchMissions(missions, counters) {
  return missions.map((m) => ({ ...m, progress: missionProgress(m, counters) }));
}

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

export function missionsFor(dateKey = '', userId = '') {
  // Hash riêng từng bậc để 3 nhiệm vụ không tương quan (cùng seed + salt dễ ra cả 3 cùng chủ đề).
  const pickBand = (band) => {
    const list = MISSION_POOL.filter((m) => m.band === band);
    return list[hash(`${dateKey}|${userId}|${band}`) % list.length];
  };
  return ['easy', 'mid', 'hard'].map(pickBand);
}

export function missionProgress(mission, counters = {}) {
  const raw = mission.metric === 'subjects'
    ? (Array.isArray(counters.subjects) ? counters.subjects.length : 0)
    : Number(counters[mission.metric] || 0);
  return Math.min(mission.target, Math.max(0, raw));
}

export function emptyCounters() {
  return { lessons: 0, exams: 0, correct: 0, subjects: [], bestStreak: 0, examHigh: 0, minutes: 0, perfect: 0, bosses: 0 };
}
