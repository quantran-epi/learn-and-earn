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

// Nhiệm vụ ngày: mỗi ngày 1 dễ + 1 vừa + 1 khó, cố định theo user và ngày.
export const MISSION_POOL = [
  { id: 'lesson2', band: 'easy', metric: 'lessons', target: 2, reward: 15, text: 'Hoàn thành 2 bài học mới' },
  { id: 'exam1', band: 'easy', metric: 'exams', target: 1, reward: 15, text: 'Làm 1 đề thi thử' },
  { id: 'correct8', band: 'easy', metric: 'correct', target: 8, reward: 15, text: 'Trả lời đúng 8 câu' },
  { id: 'subject2', band: 'mid', metric: 'subjects', target: 2, reward: 20, text: 'Học 2 môn khác nhau' },
  { id: 'lesson4', band: 'mid', metric: 'lessons', target: 4, reward: 25, text: 'Hoàn thành 4 bài học mới' },
  { id: 'correct15', band: 'mid', metric: 'correct', target: 15, reward: 25, text: 'Trả lời đúng 15 câu' },
  { id: 'examHigh', band: 'mid', metric: 'examHigh', target: 1, reward: 25, text: 'Thi thử đạt từ 60%' },
  { id: 'streak5', band: 'hard', metric: 'bestStreak', target: 5, reward: 30, text: 'Đúng 5 câu liên tiếp trong một lượt' },
  { id: 'subject3', band: 'hard', metric: 'subjects', target: 3, reward: 30, text: 'Học đủ cả 3 môn' },
  { id: 'correct25', band: 'hard', metric: 'correct', target: 25, reward: 35, text: 'Trả lời đúng 25 câu' },
];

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
  return { lessons: 0, exams: 0, correct: 0, subjects: [], bestStreak: 0, examHigh: 0 };
}
