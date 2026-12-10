// Bộ câu của 2 sự kiện mới (12 Đêm, Ngôi Đền Không Tên).
// Server (scripts/local-state.mjs) và trang chơi cùng import file này nên client không
// chọn được câu dễ: bộ câu cố định, tính từ js/content.js chứ không phải từ request.
// Thuần dữ liệu, không đụng DOM; giữ cú pháp cũ để bundle WebView cũ dùng được.
import { STEPS } from './content.js';

/* ---------------- 12 Đêm Giáng Sinh ---------------- */
export const WINTER12_COUNT = [5, 5, 5, 5, 5, 5, 10, 10, 10, 10, 15, 15];
// Tên đêm CÓ địa danh — đây là phần TIẾN TRÌNH, sếp chốt 2026-12-10 là giữ địa danh.
// Chỉ banner + modal mới bỏ địa danh; đừng sửa chỗ này thành tên trung tính.
export const WINTER12_LANDMARKS = { 3: 'Vịnh Lituya — Alaska', 6: 'Dãy Kailash — Tây Tạng', 9: 'Hồ Baikal — Siberia' };
export const WINTER12_PASS = 0.7;
export const winter12Points = (n) => (n === 12 ? 300 : WINTER12_LANDMARKS[n] ? 70 : 30);
export const winter12PassMark = (count) => Math.ceil(count * WINTER12_PASS);

// Kho câu: xen kẽ Toán / Vật lý / Tiếng Anh theo đúng thứ tự bài trong content.js.
// Đổi cách dựng kho là đổi luôn bộ câu server chấm — sửa ở đây, cả 2 đầu theo.
const NIGHT_POOL = [];
for (let i = 0; ; i++) {
  const m = STEPS.math[i], p = STEPS.physics[i], e = STEPS.english[i];
  if (!m && !p && !e) break;
  for (const s of [m, p, e]) if (s) for (const q of s.questions) NIGHT_POOL.push(q);
}

export const WINTER12_NIGHTS = (() => {
  const nights = [];
  let cursor = 0;
  WINTER12_COUNT.forEach((count, i) => {
    const n = i + 1;
    const qs = [];
    for (let k = 0; k < count; k++) {
      if (!NIGHT_POOL.length) break;
      qs.push(NIGHT_POOL[cursor % NIGHT_POOL.length]);
      cursor++;
    }
    nights.push({
      n, count, qs,
      pts: winter12Points(n),
      mark: !!WINTER12_LANDMARKS[n] || n === 12,
      name: n === 12 ? 'Đêm 12 — về đỉnh Mẫu Sơn'
        : WINTER12_LANDMARKS[n] ? `Đêm ${n} — ${WINTER12_LANDMARKS[n]}` : `Đêm ${n}`,
    });
  });
  return nights;
})();

export const winterNight = (n) => WINTER12_NIGHTS[(Number(n) || 0) - 1] || null;

// Đêm kế tiếp chưa xong, dựa trên tiến trình server trả về (state.winter12.done).
// Dùng chung để nút trong app và trang chơi không lệch nhau.
export const winter12Next = (done) => {
  const d = done && typeof done === 'object' ? done : {};
  for (const night of WINTER12_NIGHTS) if (!d[night.n]) return night;
  return null;
};

/* ---------------- Ngôi Đền Không Tên ---------------- */
// Thứ tự id là thứ tự vật, cũng là chỉ số chọn bài trong kho câu — đừng đổi.
export const SPONZA_ITEMS = ['lantern', 'bell', 'brass', 'ledger'];
export const SPONZA_PASS = 3;     // đúng 3/5 là mở mảnh
export const SPONZA_PIECE = 30;   // mỗi mảnh
export const SPONZA_FINAL = 200;  // đủ 4 mảnh
// CHỈ Toán + Tiếng Anh (sếp chốt 2026-12-10). Không thêm STEPS.physics vào đây.
const SPONZA_POOL = STEPS.math.concat(STEPS.english);

// Mỗi vật một bài 5 câu; bài nào ít hơn 5 câu thì nhảy sang bài kế (vài bài chỉ có 4).
const SPONZA_FULL = SPONZA_POOL.filter((s) => (s.questions || []).length >= 5);
export const sponzaSet = (itemId) => {
  const i = SPONZA_ITEMS.indexOf(String(itemId || ''));
  if (i < 0) return [];
  // Bước 30 để 4 vật rải đều cả Toán lẫn Tiếng Anh, không dồn hết vào Toán.
  const lesson = SPONZA_FULL[(i * 30 + 3) % SPONZA_FULL.length];
  return lesson.questions.slice(0, 5);
};

// Bộ câu dạng gọn cho UI: {id, q, options, answer, why}. Sinh từ cùng bộ server chấm,
// nên màn chơi không thể hiện câu khác câu server đang đợi.
export const sponzaQuiz = (itemId) => sponzaSet(itemId).map((q) => ({
  id: q.id, q: q.q, options: q.options, answer: q.answer, why: q.why,
}));
