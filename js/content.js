// Tổng hợp nội dung. Mọi id cố định; chỉ thêm entry mới, không đổi id cũ.
import { MATH_STEPS } from './content-math.js';
import { PHYSICS_STEPS } from './content-physics.js';
import { ENGLISH_STEPS } from './content-english.js';
import { MATH_EXTRA_LESSONS, MATH_EXTRA_EXAMS } from './content-math-extra.js';
import { PHYSICS_EXTRA_LESSONS, PHYSICS_EXTRA_EXAMS } from './content-physics-extra.js';
import { ENGLISH_EXTRA_LESSONS, ENGLISH_EXTRA_EXAMS } from './content-english-extra.js';
import { EXTRA_STEPS, EXTRA_EXAMS as USER_EXTRA_EXAMS } from './content-extra.js';
import { EXPANSION_STEPS, EXPANSION_EXAMS } from './content-expansion.js';

export const EXTRA_EXAMS = [...MATH_EXTRA_EXAMS, ...PHYSICS_EXTRA_EXAMS, ...ENGLISH_EXTRA_EXAMS, ...EXPANSION_EXAMS, ...USER_EXTRA_EXAMS];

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
