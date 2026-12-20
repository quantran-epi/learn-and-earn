// Test chống tái diễn cho các lỗi kiến thức đã sửa (rule sếp 2026-12-12:
// "câu hỏi sai là ưu tiên cao nhất"). Mỗi nhóm lỗi có một phép kiểm cấu trúc quét
// TOÀN BỘ pool, cộng thêm danh sách đen chuỗi cụ thể đã từng sai.
// Chạy: node scripts/knowledge-regression-selftest.mjs
import assert from 'node:assert/strict';

const { STEPS } = await import('../js/content.js');

// ---- gom toàn bộ câu của mọi pool ----
// STEPS đã là bản GỘP (content.js merge EXTRA_STEPS vào rồi), nên chỉ duyệt STEPS;
// duyệt thêm EXTRA_STEPS nữa là đếm trùng 150 câu và làm hỏng phép kiểm trùng đề.
const sets = [];
for (const [k, v] of Object.entries(STEPS)) sets.push([`main/${k}`, v]);
const all = [];
for (const [label, steps] of sets) for (const st of steps) for (const q of st.questions) all.push({ label, ...q });

const norm = (s) => String(s).toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').replace(/[.,;:!?]$/, '').trim();
// Sinh học: kiểu gen phân biệt hoa/thường (AA ≠ Aa) nên KHÔNG hạ chữ thường; chỉ gom khoảng trắng quanh dấu ×.
const normGeno = (s) => String(s).replace(/[’']/g, "'").replace(/\s*×\s*/g, ' × ').replace(/\s+/g, ' ').replace(/[.,;:!?]$/, '').trim();
let bad = 0;
const fail = (m) => { bad++; console.log('LỖI ' + m); };

// ---- 1) Diễn đạt lại thì phải khác nhau: hai phương án chỉ khác dấu câu/khoảng trắng = trùng ----
for (const q of all) {
  const ns = q.options.map(q.label === 'main/biology' ? normGeno : norm);
  if (new Set(ns).size !== ns.length) fail(`${q.label}/${q.id}: hai phương án trùng nghĩa sau chuẩn hoá`);
  // Phương án rỗng / cụt (distractor vô nghĩa)
  // Phương án số/đơn thức 1 ký tự ("1", "x") là hợp lệ — chỉ chặn rỗng.
  for (const o of q.options) if (!String(o).trim()) fail(`${q.label}/${q.id}: phương án rỗng`);
}

// ---- 2b) Hai câu KHÁC step không được trùng đề (câu trùng = học lặp, phí lượt) ----
for (const [, steps] of sets) {
  const seen = new Map();
  for (const st of steps) for (const q of st.questions) {
    const k = norm(q.q);
    const prev = seen.get(k);
    if (prev && prev !== q.id) fail(`${q.id}: đề trùng với ${prev} ("${q.q.slice(0, 50)}")`);
    else seen.set(k, q.id);
  }
}

// ---- 2) Chuỗi từng bị sai (danh sách đen) không được quay lại ----
// Mỗi mục: [id, chuỗi cấm, lý do]. Sửa câu → chuỗi cấm phải BIẾN MẤT khỏi chính câu đó.
const BANNED = [
  ['e10-q3', 'am going to', 'cũng đúng nghĩa với "will" (2 đáp án)'],
  ['e10-q4', 'will leave', 'cũng đúng với lịch trình'],
  ['e20-q4', 'schedule', 'cũng đúng: "a good schedule"'],
  ['e31-q1', 'will fly', 'cũng đúng khi đã đặt vé'],
  ['e31-q4', 'will start', 'cũng đúng với chương trình'],
  ['e31-q4', 'is starting', 'cũng đúng cho kế hoạch'],
  ['e32-q5', "shouldn't", 'cũng đúng nghĩa khuyên bảo'],
  ['e46-q1', 'was', 'If I was you được chấp nhận rộng rãi'],
  ['e52-q1', 'am going to', 'cũng đúng cho ý định'],
  ['e75-q4', 'make', 'make breakfast cũng đúng'],
  ['p5-q2', 'vô trạng', 'cụm vô nghĩa, trùng nghĩa "chân không"'],
  ['p23-q4', 'hóa nhiệt', 'thuật ngữ không tồn tại'],
  ['p33-q2', 'Vội tăng', 'typo'],
  ['p37-q1', 'dẫn thể thuần trở', 'thuật ngữ không chuẩn'],
  ['p37-q2', 'dẫn thể thuần trở', 'thuật ngữ không chuẩn'],
  ['p37-q5', 'dẫn thể thuần trở', 'thuật ngữ không chuẩn'],
  ['p50-q4', '0°C', 'thiếu khoảng trắng theo style file'],
  ['p21-q1', 'pa (Pa)', 'viết sai tên đơn vị'],
  ['e69-q4', 'laboratory school', 'distractor vô nghĩa'],
  ['m67-q1', 'số lớn thứ ba', 'sai: 8 là số lớn thứ hai trong 4,6,8,10'],
  ['m53-q2', 'Dữ liệu trên', 'đề mồ côi, không nêu lại dữ liệu'],
  ['m53-q3', 'Dữ liệu trên', 'đề mồ côi, không nêu lại dữ liệu'],
  ['m54-q2', 'hàm trên', 'đề mồ côi, phụ thuộc câu trước'],
  ['m57-q4', 'Rút 1 bi rồi hoàn lại, rút thêm 1 bi. Xác suất cả hai lần đỏ là?', 'đề mồ côi, không nêu thành phần túi'],
  ['m1-q5', 'không nghiệm', 'thuật ngữ sai, phải là "vô nghiệm"'],
  ['m4-q4', 'cạnh chân', 'tối nghĩa, phải là "cạnh góc vuông"'],
  ['m36-q1', 'trên R?', 'dùng ℝ cho nhất quán'],
  ['m25-q4', 'trên R?', 'dùng ℝ cho nhất quán'],
];
for (const [id, str, why] of BANNED) {
  const q = all.find((x) => x.id === id);
  if (!q) { fail(`thiếu câu ${id} (danh sách đen)`); continue; }
  const hay = [q.q, ...q.options, q.why].join(' ');
  // "was" là từ quá phổ biến: chỉ cấm trong đúng vị trí phương án của e46-q1
  if (id === 'e46-q1' && str === 'was') {
    if (q.options.some((o) => norm(o) === 'was')) fail(`${id}: phương án "was" quay lại (${why})`);
    continue;
  }
  if (hay.toLowerCase().includes(str.toLowerCase())) fail(`${id}: chuỗi cấm "${str}" quay lại (${why})`);
}

// ---- 3) Số tiền/nhiệt lượng trong PHƯƠNG ÁN phải có dấu ngăn cách nghìn ----
// Chỉ xét phương án (không xét đề/lời giải: đề chứa hằng số vật lí như c = 4200 J/(kg·K)).
for (const q of all) {
  for (const o of q.options) {
    if (!/(J|Pa|đ|₫)\s*$/.test(String(o).trim())) continue;
    for (const m of String(o).matchAll(/(?<![\d.])(\d{4,7})(?=[\s\u00a0]*(?:J|Pa|đ|₫))/g)) {
      fail(`${q.label}/${q.id}: phương án "${o}" chưa ngăn cách nghìn`);
    }
  }
}

// ---- 5) Mọi câu phải có ≥3 phương án, đúng 1 đáp án trong phạm vi ----
for (const q of all) {
  if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 4) fail(`${q.label}/${q.id}: ${q.options && q.options.length} phương án`);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options || []).length) fail(`${q.label}/${q.id}: chỉ số đáp án ngoài phạm vi`);
}

console.log(`Đã quét ${all.length} câu · lỗi: ${bad}`);
process.exit(bad ? 1 : 0);
