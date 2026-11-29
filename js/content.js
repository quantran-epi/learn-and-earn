// Tổng hợp nội dung. Mọi id cố định; chỉ thêm entry mới, không đổi id cũ.
import { MATH_STEPS } from './content-math.js';
import { PHYSICS_STEPS } from './content-physics.js';
import { ENGLISH_STEPS } from './content-english.js';
import { EXTRA_STEPS, EXTRA_EXAMS } from './content-extra.js';

export { EXTRA_EXAMS };

export const SUBJECTS = {
  math: { name: 'Toán', emoji: '🧮', color: '#6C5CE7' },
  physics: { name: 'Vật lý', emoji: '⚡', color: '#2EC4A6' },
  english: { name: 'Tiếng Anh', emoji: '🔤', color: '#FF7BA9' },
};

export const STEPS = {
  math: [...MATH_STEPS, ...EXTRA_STEPS.math],
  physics: [...PHYSICS_STEPS, ...EXTRA_STEPS.physics],
  english: [...ENGLISH_STEPS, ...EXTRA_STEPS.english],
};

export const REWARDS = [
  { id: 'sticker-star', icon: '⭐', name: 'Huy hiệu Ngôi sao', cost: 60 },
  { id: 'sticker-rocket', icon: '🚀', name: 'Huy hiệu Tên lửa', cost: 100 },
  { id: 'theme-sunset', icon: '🌅', name: 'Theme Hoàng hôn', cost: 150 },
  { id: 'theme-mint', icon: '🌿', name: 'Theme Bạc hà', cost: 150 },
  { id: 'crown', icon: '👑', name: 'Vương miện Thủ khoa', cost: 250 },
  { id: 'pet-dragon', icon: '🐲', name: 'Bạn đồng hành Rồng con', cost: 400 },
];
