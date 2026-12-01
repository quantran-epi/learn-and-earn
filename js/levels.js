// Cấp chăm chỉ: số ngày có học (hoặc streak) quyết định cấp và giá quà tối đa được mở.
// Dùng chung cho app (khoá hiển thị) và server local (chặn đổi quà) nên không lệch nhau.
// Mốc ngày trùng với mốc mở quà max của hộp bí ẩn (90 ngày) để hai hệ không đá nhau.
export const LEVELS = [
  { lv: 1, emoji: '🌱', name: 'Mầm xanh', days: 0, maxCost: 300 },
  { lv: 2, emoji: '🐣', name: 'Tập tành', days: 7, maxCost: 800 },
  { lv: 3, emoji: '⚡', name: 'Chăm chỉ', days: 21, maxCost: 1500 },
  { lv: 4, emoji: '🌟', name: 'Siêu sao', days: 45, maxCost: 3000 },
  { lv: 5, emoji: '🏅', name: 'Cao thủ', days: 60, maxCost: 5000 },
  { lv: 6, emoji: '👑', name: 'Huyền thoại', days: 90, maxCost: 9000 },
];

export function levelFor(activeDays = 0, streak = 0) {
  const days = Math.max(Number(activeDays) || 0, Number(streak) || 0);
  let out = LEVELS[0];
  for (const l of LEVELS) if (days >= l.days) out = l;
  return out;
}

export function nextLevel(level) {
  return LEVELS.find((l) => l.lv === level.lv + 1) || null;
}

// Cấp cần đạt để mở một món giá `cost`; quà admin đặt giá trên mọi trần vẫn về cấp cuối.
export function levelForCost(cost = 0) {
  return LEVELS.find((l) => l.maxCost >= (Number(cost) || 0)) || LEVELS.at(-1);
}

// Cấp cuối mở mọi thứ, kể cả quà admin đặt giá cao hơn trần.
// Quà "tierOnly" (top 3) còn cần thêm mốc ngày minDays — cày điểm thật, không hên xui.
export function daysFor(activeDays = 0, streak = 0) {
  return Math.max(Number(activeDays) || 0, Number(streak) || 0);
}

export function isRewardUnlocked(reward, level, activeDays = 0, streak = 0) {
  const minDays = Number(reward?.minDays) || 0;
  if (minDays > daysFor(activeDays, streak)) return false;
  return level.lv >= LEVELS.length || (Number(reward?.cost) || 0) <= level.maxCost;
}

// Món tierOnly luôn gắn cấp cao nhất; trả về mốc ngày còn thiếu.
export function rewardGate(reward) {
  return { minDays: Number(reward?.minDays) || 0, level: levelForCost(reward?.cost) };
}
