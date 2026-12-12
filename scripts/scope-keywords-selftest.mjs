// Quét TỪ KHOÁ kiến thức ngoài lớp 9 trên nội dung ĐANG HIỂN THỊ.
// Vì sao có file này: 2 lần liền câu ngoài chương trình bị bỏ sót khi đọc bằng mắt
// (p7-q2/p54-q4, rồi p47-q1). Grep rẻ hơn và không bỏ sót.
// Hit nào > 0 thì in ra kèm id câu để người rà quyết giữ/sửa/bỏ — KHÔNG tự fail,
// vì có thuật ngữ trùng chữ nhưng đúng lớp 9 (xem ALLOW bên dưới).
import assert from 'node:assert/strict';
import { VISIBLE_STEPS } from '../js/content.js';

// Từ khoá chỉ thuộc lớp 10+ (Toán) / lớp 11+ (Lý).
const MATH = ['đạo hàm', 'tích phân', 'logarit', 'ma trận', 'số phức', 'nghiệm phức',
  'đường tiệm cận', 'nguyên hàm', 'cực trị', 'vectơ', 'cấp số', 'tổ hợp', 'chỉnh hợp', 'hoán vị',
  // lớp 10–11, đã lọt vào bank 2 lần (m46-q3 phương tích, m18-q4 quy tắc nhân) — vòng 6
  'phương tích', 'định thức', 'xác suất có điều kiện', 'độc lập', 'quy tắc cộng xác suất'];
const PHYS = ['phản xạ toàn phần', 'góc tới hạn', 'chiết suất tuyệt đối', 'suất điện động',
  'điện trở trong', 'định luật ôm cho toàn mạch', 'sóng dừng', 'giao thoa', 'nhiệt động lực học'];

// Thuật ngữ trùng chữ nhưng ĐÚNG lớp 9 — đã đọc tay từng câu (xem knowledge-review-log.md).
const ALLOW = new Map([
  ['math/m58', 'giới hạn nghiệm (tiếng Việt thường), không phải giới hạn hàm số'],
]);

const hits = [];
for (const [subject, steps] of Object.entries(VISIBLE_STEPS)) {
  const keys = subject === 'math' ? MATH : subject === 'physics' ? PHYS : [];
  for (const step of steps) {
    for (const q of step.questions) {
      const blob = [q.q, q.why || '', ...q.options].join(' ').toLowerCase();
      for (const k of keys) {
        if (!blob.includes(k)) continue;
        if (ALLOW.has(`${subject}/${step.id}`) || ALLOW.has(`${subject}/${q.id}`)) continue;
        hits.push(`${subject}/${q.id}: "${k}" — ${q.q.slice(0, 70)}`);
      }
    }
  }
}

if (hits.length) console.log('NGHI VẤN ngoài lớp 9:\n' + hits.join('\n'));
assert.equal(hits.length, 0, `${hits.length} câu chứa từ khoá ngoài chương trình lớp 9`);
const n = Object.values(VISIBLE_STEPS).reduce((a, s) => a + s.reduce((b, x) => b + x.questions.length, 0), 0);
console.log(`Quét từ khoá ngoài lớp 9: ${n} câu hiển thị · 0 hit (Toán ${MATH.length} từ khoá, Lý ${PHYS.length}) — OK`);
