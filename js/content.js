// Tổng hợp nội dung. Mọi id cố định; chỉ thêm entry mới, không đổi id cũ.
import { MATH_STEPS } from './content-math.js';
import { PHYSICS_STEPS } from './content-physics.js';
import { ENGLISH_STEPS } from './content-english.js';
import { MATH_EXTRA_LESSONS } from './content-math-extra.js';
import { PHYSICS_EXTRA_LESSONS } from './content-physics-extra.js';
import { ENGLISH_EXTRA_LESSONS } from './content-english-extra.js';
import { EXTRA_STEPS } from './content-extra.js';
import { EXPANSION_STEPS } from './content-expansion.js';

// Đề thi thử CHỈ dùng đề trộn ngẫu nhiên (sếp chốt 2026-12-11) — không còn đề fix cứng.

export const SUBJECTS = {
  math: { name: 'Toán', emoji: '🧮', color: '#6C5CE7' },
  physics: { name: 'Vật lý', emoji: '⚡', color: '#2EC4A6' },
  english: { name: 'Tiếng Anh', emoji: '🔤', color: '#FF7BA9' },
};

const LEVEL_ORDER = { 'Dễ': 0, 'Trung bình': 1, 'Khó': 2 };
const path = (...lists) => lists.flat().sort((a, b) => (LEVEL_ORDER[a.level] ?? 3) - (LEVEL_ORDER[b.level] ?? 3));

export const STEPS = {
  math: path(MATH_STEPS, MATH_EXTRA_LESSONS, EXPANSION_STEPS.math, EXTRA_STEPS.math),
  physics: path(PHYSICS_STEPS, PHYSICS_EXTRA_LESSONS, EXPANSION_STEPS.physics, EXTRA_STEPS.physics),
  english: path(ENGLISH_STEPS, ENGLISH_EXTRA_LESSONS, EXPANSION_STEPS.english, EXTRA_STEPS.english),
};

export { DEFAULT_REWARDS as REWARDS } from './rewards.js';
