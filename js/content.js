// Tổng hợp nội dung. Mọi id cố định; chỉ thêm entry mới, không đổi id cũ.
import { MATH_STEPS } from './content-math.js';
import { PHYSICS_STEPS } from './content-physics.js';
import { ENGLISH_STEPS } from './content-english.js';
import { BIOLOGY_STEPS } from './content-biology.js';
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
  biology: { name: 'Sinh học', emoji: '🧬', color: '#3FA34D' },
};

const LEVEL_ORDER = { 'Dễ': 0, 'Trung bình': 1, 'Khó': 2 };
const path = (...lists) => lists.flat().sort((a, b) => (LEVEL_ORDER[a.level] ?? 3) - (LEVEL_ORDER[b.level] ?? 3));

export const STEPS = {
  math: path(MATH_STEPS, MATH_EXTRA_LESSONS, EXPANSION_STEPS.math, EXTRA_STEPS.math),
  physics: path(PHYSICS_STEPS, PHYSICS_EXTRA_LESSONS, EXPANSION_STEPS.physics, EXTRA_STEPS.physics),
  english: path(ENGLISH_STEPS, ENGLISH_EXTRA_LESSONS, EXPANSION_STEPS.english, EXTRA_STEPS.english),
  biology: path(BIOLOGY_STEPS),
};

// Step NGOÀI CHƯƠNG TRÌNH LỚP 9 đã gỡ khỏi lộ trình (sếp chốt 2026-12-12).
// GIỮ trong mảng STEPS để chaptersOf không xáo chương / boss chương không đổi nội dung;
// chỉ ẩn khỏi UI, không phát vào đề mới. Câu của chúng vẫn nằm trong QUESTION_INDEX nên
// đề đã phát trước đó vẫn nộp được. Xoá hẳn khỏi mảng là xáo toàn bộ chương phía sau.
export const HIDDEN_STEP_IDS = new Set([
  'm15', 'm21', 'm22', 'm23', 'm24', 'm29', 'm40', 'm41',
  // p48 TỪNG bị ẩn với lý do "cảm ứng điện từ ngoài lớp 9" — SAI: SGK Vật lý 9 có bài
  // hiện tượng cảm ứng điện từ + máy phát điện + động cơ điện (cùng chủ đề p9/p27 đang
  // hiển thị). Đã hiện lại (2026-12-12). Chỉ bỏ câu p48-q5 (máy biến áp) vì thuộc phần
  // truyền tải điện năng, đã nằm trong RETIRED_QUESTIONS.
]);
for (const subject of Object.keys(STEPS)) {
  for (const step of STEPS[subject]) if (HIDDEN_STEP_IDS.has(step.id)) step.hidden = true;
}
// Danh sách hiển thị + dùng để SINH ĐỀ MỚI (đề không được rút câu ngoài chương trình).
export const VISIBLE_STEPS = Object.fromEntries(
  Object.entries(STEPS).map(([subject, steps]) => [subject, steps.filter((s) => !s.hidden)]),
);

// Câu ĐÃ GỠ khỏi bank nhưng vẫn phải chấm được đề đã phát trước đó.
// issuedExams/lastExamIds chỉ lưu id; nếu xoá hẳn khỏi QUESTION_INDEX thì user mở lại đề
// cũ sẽ bị "Đáp án không hợp lệ" và mất lượt. Nên câu gỡ ra được giữ ở đây (không hiển thị,
// không vào đề mới), server vẫn tra được để chấm. Không sửa data của user nào.
// Thêm câu vào đây theo đúng id cũ, giữ nguyên đề + phương án + đáp án tại thời điểm gỡ.
export const RETIRED_QUESTIONS = {
  math: [
    { id: 'm26-q3', q: "Tam giác ABC có b = c = 5 và góc A = 60°. Cạnh a bằng?", options: ["5", "6", "8", "10"], answer: 0, why: "a² = 25 + 25 − 2·5·5·0,5 = 25 → a = 5." },
    { id: 'm27-q3', q: "Tiếp tuyến MA = 6, cát tuyến qua M cắt đường tròn tại B, C với MB = 4. Tính MC.", options: ["9", "8", "12", "10"], answer: 0, why: "MA² = MB·MC → 36 = 4·MC → MC = 9." },
    { id: 'm28-q1', q: "Lăng trụ có đáy diện tích 12 và chiều cao 5. Thể tích là?", options: ["17", "60", "120", "24"], answer: 1, why: "Thể tích lăng trụ bằng diện tích đáy nhân chiều cao: V = 12·5 = 60." },
    { id: 'm28-q2', q: "Chóp có đáy hình chữ nhật 4 × 6 và chiều cao 3. Thể tích là?", options: ["12", "24", "48", "72"], answer: 1, why: "V = (1/3)·24·3 = 24." },
  ],
  physics: [
    { id: 'p14-q1', q: "(Nâng cao) Nguồn có E = 12 V, r = 1 Ω mắc với R = 5 Ω. Dòng điện là?", options: ["2 A", "3 A", "2,4 A", "1 A"], answer: 0, why: "I = E/(R + r) = 12/(5 + 1) = 2 A." },
    { id: 'p14-q2', q: "(Nâng cao) Khi nguồn cấp điện, hiệu điện thế ở hai đầu nguồn U bằng?", options: ["E + I·r", "E − I·r", "I·r", "E/R"], answer: 1, why: "Một phần điện thế mất trên điện trở trong: U = E − I·r." },
    { id: 'p14-q3', q: "Acquy ô tô cung cấp dòng điện gì?", options: ["Một chiều", "Không có chiều", "Xoay chiều", "Tần số 50 Hz"], answer: 0, why: "Acquy là nguồn một chiều, có cực dương và cực âm cố định." },
    { id: 'p14-q4', q: "(Nâng cao) Điện trở trong r càng lớn thì với cùng E và R, dòng điện?", options: ["Càng lớn", "Càng nhỏ", "Không đổi", "Bằng không"], answer: 1, why: "Tổng điện trở R + r tăng nên I giảm." },
    { id: 'p7-q2', q: "Công thức chiết suất n = c/v cho biết gì?", options: ["Độ to của âm", "Khối lượng vật", "Nhiệt độ môi trường", "Tỉ số tốc độ ánh sáng trong chân không và môi trường"], answer: 3, why: "n là tỉ số giữa tốc độ ánh sáng trong chân không và trong môi trường." },
    { id: 'p48-q5', q: "Máy biến áp chỉ hoạt động với loại dòng điện nào?", options: ["Dòng không có cường độ", "Dòng xoay chiều", "Dòng một chiều", "Dòng không đổi chiều"], answer: 1, why: "Cần từ thông biến thiên nên máy biến áp dùng dòng xoay chiều." },
    { id: 'p54-q1', q: "Chiết suất của chân không bằng?", options: ["1", "0", "Vô cực", "1,33"], answer: 0, why: "Chiết suất chân không quy ước bằng 1." },
    { id: 'p54-q4', q: "Chiết suất môi trường bằng 1,5. Tốc độ ánh sáng trong môi trường đó bằng bao nhiêu lần tốc độ trong chân không?", options: ["1,5 lần", "Bằng nhau", "2/3 lần", "1/2 lần"], answer: 2, why: "n = c/v = 1,5 nên v = c/1,5 = 2c/3." },
    { id: 'p7-q4', q: "(Nâng cao) Điều kiện để có phản xạ toàn phần là ánh sáng đi từ?", options: ["n nhỏ sang n lớn", "n lớn sang n nhỏ", "Chân không sang nước", "Khí sang chất rắn"], answer: 1, why: "Cần đi từ môi trường chiết suất lớn sang nhỏ và góc tới đủ lớn." },
  ],
  english: [],
  biology: [],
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
  // Câu đã gỡ cũng phải xáo CÙNG seed: đề phát ra trước khi gỡ dùng thứ tự này, chấm lại
  // phải khớp từng chỉ số, nếu không user nộp đề cũ sẽ bị chấm sai.
  RETIRED_QUESTIONS[subject] = RETIRED_QUESTIONS[subject].map(shuffleOptions);
}
