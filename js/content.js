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

// ---- Xáo vị trí phương án (deterministic theo id câu) ----
// Lý do: đáp án đúng tập trung ở B (Toán 49%, Lý 55%, Anh 53%) nên đoán "B" được >50%.
// Xáo bằng seed = id câu ⇒ mỗi lần chạy ra CÙNG một thứ tự (không random), nên:
// đề đã phát (issuedExams chỉ lưu id), lịch sử bài làm (lưu id + đúng/sai, KHÔNG lưu
// chỉ số phương án), snapshot test và vở bài tập đều ổn định.
const seedOf = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};
const mulberry = (a) => () => {
  a |= 0; a = (a + 0x6D2B79F5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffleOptions = (q) => {
  if (!Array.isArray(q.options) || q.options.length < 2 || !Number.isInteger(q.answer)) return q;
  const rnd = mulberry(seedOf(String(q.id || q.q)));
  const idx = q.options.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return {
    ...q,
    options: idx.map((i) => q.options[i]),
    answer: idx.indexOf(q.answer),
  };
};
for (const subject of Object.keys(STEPS)) {
  for (const step of STEPS[subject]) {
    step.questions = step.questions.map(shuffleOptions);
  }
}
