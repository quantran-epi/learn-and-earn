// Cấp chăm chỉ: số ngày có học (hoặc streak) quyết định cấp và giá quà tối đa được mở.
// Dùng chung cho app (khoá hiển thị) và server local (chặn đổi quà) nên không lệch nhau.
// Mốc ngày trùng với mốc mở quà max của hộp bí ẩn (90 ngày) để hai hệ không đá nhau.
export const LEVELS = [
  { lv: 1, emoji: '🌱', name: 'Mầm xanh', days: 0, maxCost: 300 },
  { lv: 2, emoji: '🐣', name: 'Tập tành', days: 7, maxCost: 800 },
  { lv: 3, emoji: '⚡', name: 'Chăm chỉ', days: 21, maxCost: 2350 },
  { lv: 4, emoji: '🌟', name: 'Siêu sao', days: 45, maxCost: 5000 },
  { lv: 5, emoji: '🏅', name: 'Cao thủ', days: 60, maxCost: 6700 },
  { lv: 6, emoji: '🔥', name: 'Bứt phá', days: 75, maxCost: 8350 },
  { lv: 7, emoji: '👑', name: 'Huyền thoại', days: 90, maxCost: 16400 },
  { lv: 8, emoji: '💎', name: 'Bất bại', days: 100, maxCost: 20760 },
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

// Số "đề hợp lệ" (đúng ≥90%) tối thiểu mỗi ngày để giữ streak, theo cấp hiện tại.
// Cấp 1–3: 1 đề · cấp 4–6: 2 đề · cấp 7–8: 3 đề.
export const STREAK_REQ = [1, 1, 1, 2, 2, 2, 3, 3];
export function streakRequirement(levelOrLv = 1) {
  const lv = typeof levelOrLv === 'number' ? levelOrLv : Number(levelOrLv?.lv) || 1;
  return STREAK_REQ[Math.max(0, Math.min(STREAK_REQ.length - 1, lv - 1))];
}

// Quà từ mốc này trở lên phải đủ streak tối thiểu (ngoài cấp + minDays).
export const STREAK_GATE_MIN_COST = 5000;
// Bảng streak tối thiểu MẶC ĐỊNH theo tầng giá: [từ giá, streak].
// 5000→7 · 8350→14 · 9900→21 · 16400→45 · 19100→60 · 20760→70 · 50000→90.
export const STREAK_GATE_TIERS = [
  [5000, 7], [8350, 14], [9900, 21], [16400, 45], [19100, 60], [20760, 70], [50000, 90],
];
export function defaultMinStreak(cost = 0) {
  const c = Number(cost) || 0;
  if (c < STREAK_GATE_MIN_COST) return 0;
  let out = 0;
  for (const [minCost, streak] of STREAK_GATE_TIERS) if (c >= minCost) out = streak;
  return out;
}
// Streak tối thiểu của một món: admin đặt minStreak (0 = không cần) thắng bảng mặc định.
// Dùng giá gốc để khuyến mãi không vô tình hạ cổng.
export function rewardMinStreak(reward) {
  const cost = Number(reward?.originalCost ?? reward?.cost) || 0;
  if (cost < STREAK_GATE_MIN_COST) return 0;
  if (reward && reward.minStreak !== undefined && reward.minStreak !== null && reward.minStreak !== '') {
    const n = Math.round(Number(reward.minStreak));
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return defaultMinStreak(cost);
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
  if (rewardMinStreak(reward) > (Number(streak) || 0)) return false;
  return level.lv >= LEVELS.length || (Number(reward?.cost) || 0) <= level.maxCost;
}

// Món tierOnly luôn gắn cấp cao nhất; trả về mốc ngày + streak tối thiểu còn thiếu.
export function rewardGate(reward) {
  return { minDays: Number(reward?.minDays) || 0, level: levelForCost(reward?.cost), minStreak: rewardMinStreak(reward) };
}

// Ẩn danh quà: 3 món giá trị nhất + 3–4 món ngẫu nhiên ở các cấp khác nhau.
// Chỉ ẩn tên/icon — vẫn hiện giá và cấp cần. Cố định theo user nên tải lại app không đổi.
const hashStr = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

const baseCost = (r) => Number(r?.originalCost ?? r?.cost) || 0;

export function maskedRewardIds(rewards = [], userId = '') {
  const list = (rewards || []).filter((r) => r && !r.mystery);
  const ids = new Set();
  if (!list.length) return ids;
  // Quà bí mật (tierOnly) LUÔN nằm trong tập ẩn — không phụ thuộc top 3 hay random,
  // để mọi món bí mật đều bị server xoá tên/icon cho tới khi đủ điều kiện.
  list.forEach((r) => { if (r.tierOnly) ids.add(r.id); });
  // Quà tối thượng ẩn tới khi mở đủ 5 mảnh ghép (clientRewards tự xét riêng, đây là đánh dấu).
  // Giá gốc để mask không đổi khi khuyến mãi bật/tắt.
  [...list].sort((a, b) => baseCost(b) - baseCost(a)).slice(0, 3).forEach((r) => ids.add(r.id));
  const want = 3 + (hashStr(`${userId}|mask`) % 2); // 3 hoặc 4 món thêm
  const bands = new Map();
  for (const r of list) {
    if (ids.has(r.id)) continue;
    const lv = levelForCost(baseCost(r)).lv;
    if (!bands.has(lv)) bands.set(lv, []);
    bands.get(lv).push(r);
  }
  const order = [...bands.keys()].sort((a, b) => hashStr(`${userId}|${a}|o`) - hashStr(`${userId}|${b}|o`));
  for (const lv of order) {
    if (ids.size >= 3 + want) break;
    const pool = [...bands.get(lv)].sort((a, b) => hashStr(`${userId}|${a.id}`) - hashStr(`${userId}|${b.id}`));
    ids.add(pool[0].id);
  }
  return ids;
}
