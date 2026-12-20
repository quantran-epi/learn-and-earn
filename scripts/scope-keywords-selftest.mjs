// Quét TỪ KHOÁ kiến thức ngoài lớp 9 trên nội dung ĐANG HIỂN THỊ.
// Vì sao có file này: 2 lần liền câu ngoài chương trình bị bỏ sót khi đọc bằng mắt
// (p7-q2/p54-q4, rồi p47-q1). Grep rẻ hơn và không bỏ sót.
// QUÉT CẢ idea/facts/formula, không chỉ câu hỏi: 3 lần liền kiến thức ngoài lớp 9 nằm ở
// phần mô tả của step chứ không ở câu hỏi (p48 facts "máy biến áp", m57 "quy tắc nhân",
// m18 "độc lập") — quét chỉ câu hỏi thì lọt sạch.
import assert from 'node:assert/strict';
import { STEPS, VISIBLE_STEPS } from '../js/content.js';

// Từ khoá chỉ thuộc lớp 10+ (Toán) / lớp 11+ (Lý).
const MATH = ['đạo hàm', 'tích phân', 'logarit', 'ma trận', 'số phức', 'nghiệm phức',
  'đường tiệm cận', 'nguyên hàm', 'cực trị', 'vectơ', 'cấp số', 'tổ hợp', 'chỉnh hợp', 'hoán vị',
  // lớp 10–11, đã lọt vào bank 2 lần (m46-q3 phương tích, m18-q4 quy tắc nhân) — vòng 6
  'phương tích', 'định thức', 'xác suất có điều kiện', 'độc lập', 'quy tắc cộng xác suất',
  // vòng 7: m57 còn nguyên bản copy của m18 → thêm cụm cụ thể, không chỉ từ đơn
  'quy tắc nhân', 'nhân xác suất', 'biến cố độc lập', 'cộng xác suất', 'cosec', 'tích hệ số góc', 'a·a′ = −1', 'pythagoras', 'vận tốc tương đối',
  // vòng 13: quét cả pool chứ không chỉ diff — 3 lần liền kiến thức lớp 10+ lọt qua
  // vì vòng trước chỉ rà câu vừa sửa. Giữ trong mảng này, KHÔNG tạo mảng thứ 2.
  'tích vô hướng', 'bất phương trình bậc hai', 'dấu tam thức'];
const PHYS = ['phản xạ toàn phần', 'góc tới hạn', 'chiết suất tuyệt đối', 'suất điện động',
  'điện trở trong', 'định luật ôm cho toàn mạch', 'sóng dừng', 'giao thoa', 'nhiệt động lực học',
  // vòng 6: các cụm phải bỏ khỏi Lý 9
  'máy biến áp', 'sin i / sin r', 'sin i/sin r', '1/f = 1/d', 'từ thông', 'cosα',
  'f = k·Δl', 'u = a/q', 'u = a / q',
  // vòng 7: thuật ngữ lớp 10–11 còn sót ở Lý 9
  'chiết suất', 'phản lực pháp tuyến', 'thuần trở', 'mạng tinh thể', 'tiêu cự dương',
  'độ phóng đại', 'cường độ âm', 'điện trường', 'quang phổ', 'độ dẫn', 'i = q / t',
  // vòng 13: 4 lần liền (p7-q2, p54-q4, p47-q1, p43-q2) định luật/công thức lớp 10 còn
  // sót vì chỉ rà diff. Cùng mảng, không tách.
  'rơi tự do', 'f = ma', 'f=ma', '½mv²', 'mv²', 'mgh', 'gia tốc', 'm/s²', 'm/s2',
  'độ giảm điện thế',
  // vòng 13: TÔI tự nhét 2 công thức lớp 11 vào lúc "dọn formula" (I = Q/t, F_AB = −F_BA).
  // Mẫu chữ khác hẳn từ khoá cũ nên phải thêm đúng dạng ký hiệu.
  'i = q/t', 'i=q/t', 'q/t', 'f_ab', '−f_ba', 'f_ba'];

// Tiếng Anh lớp 10+. KHÔNG đưa 'đảo ngữ' vào: e73 dạy tường thuật câu hỏi và dùng
// đúng cụm "không đảo ngữ" ở lớp 9. Chỉ chặn dạng BÀI của lớp trên.
const ENG = ['rút gọn mệnh đề quan hệ', 'mệnh đề quan hệ rút gọn', 'câu điều kiện hỗn hợp',
  'điều kiện hỗn hợp', 'câu chẻ', 'mệnh đề danh ngữ', 'câu giả định'];

// Sinh học lớp 10+. Chỉ từ khoá chắc chắn ngoài chương trình Sinh học 9.
const BIO = ['hoán vị gen', 'tương tác gen', 'gen đa hiệu', 'thể một nhiễm kép', 'lai xa', 'đột biến dịch khung',
  'đột biến vô nghĩa', 'phiên mã ngược', 'enzym restrictaza', 'pôlixôm', 'ôperon'];

// Thuật ngữ trùng chữ nhưng ĐÚNG lớp 9 — đã đọc tay từng câu (xem knowledge-review-log.md).
const ALLOW = new Map([
  ['math/m58', 'giới hạn nghiệm (tiếng Việt thường), không phải giới hạn hàm số'],
]);

const hits = [];
for (const [subject, steps] of Object.entries(VISIBLE_STEPS)) {
  const keys = subject === 'math' ? MATH : subject === 'physics' ? PHYS : subject === 'biology' ? BIO : ENG;
  for (const step of steps) {
    if (ALLOW.has(`${subject}/${step.id}`)) continue;
    // Phần MÔ TẢ của step (idea/facts/formula/title) — đây là chỗ 3 lần liền bị lọt.
    const meta = [step.title, step.idea, step.formula, ...(step.facts || [])].join(' ').toLowerCase();
    for (const k of keys) {
      if (meta.includes(k)) hits.push(`${subject}/${step.id} META: "${k}" — ${String(step.title).slice(0, 50)}`);
    }
    for (const q of step.questions) {
      const blob = [q.q, q.why || '', ...q.options].join(' ').toLowerCase();
      for (const k of keys) {
        if (!blob.includes(k)) continue;
        if (ALLOW.has(`${subject}/${q.id}`)) continue;
        hits.push(`${subject}/${q.id}: "${k}" — ${q.q.slice(0, 70)}`);
      }
    }
  }
}

if (hits.length) console.log('NGHI VẤN ngoài lớp 9:\n' + hits.join('\n'));
assert.equal(hits.length, 0, `${hits.length} câu chứa từ khoá ngoài chương trình lớp 9`);
const n = Object.values(VISIBLE_STEPS).reduce((a, s) => a + s.reduce((b, x) => b + x.questions.length, 0), 0);

// Step ĐANG ẨN vẫn được export vào content/grade9/*.json (kèm cờ hidden) — client lọc cờ
// đó ra nên user không thấy, NHƯNG nội dung vẫn nằm trong file phát xuống trình duyệt.
// Ẩn là để gỡ khỏi chương trình, nên step ẩn còn kiến thức lớp 10+ là nợ kỹ thuật: in ra
// nhưng không fail (nội dung đã ẩn, không dạy ai).
const hiddenHits = [];
for (const [subject, steps] of Object.entries(STEPS)) {
  const keys = subject === 'math' ? MATH : subject === 'physics' ? PHYS : subject === 'biology' ? BIO : ENG;
  for (const step of steps) {
    if (!step.hidden) continue;
    const meta = [step.title, step.idea, step.formula, ...(step.facts || [])].join(' ').toLowerCase();
    for (const k of keys) if (meta.includes(k)) hiddenHits.push(`${subject}/${step.id} (ẩn): "${k}"`);
  }
}
if (hiddenHits.length) console.log(`Step ĐANG ẨN còn từ khoá lớp 10+ (không fail, chỉ để dọn dần):\n  ${hiddenHits.join('\n  ')}`);

console.log(`Quét từ khoá ngoài lớp 9: ${n} câu hiển thị · 0 hit (Toán ${MATH.length}, Lý ${PHYS.length}, Anh ${ENG.length}, Sinh ${BIO.length} từ khoá) · ${hiddenHits.length} chỗ ở step ẩn — OK`);

// Tự kiểm bộ quét không bị "nuôi câm": nhét câu giả có từ khoá, phải ra hit.
// Vòng 13 thêm Toán/Lý/Anh vào cùng 1 lượt — không có test này thì 1 lần gõ sai
// chữ trong mảng là bộ quét im lặng bỏ qua cả 3 môn mà vẫn báo OK.
for (const [keys, probe] of [[MATH, 'tích vô hướng'], [PHYS, 'rơi tự do'], [ENG, 'câu chẻ'], [BIO, 'hoán vị gen']]) {
  const blob = `câu giả: ${probe}`.toLowerCase();
  assert.ok(keys.some((k) => blob.includes(k)), `bộ quét bỏ sót "${probe}"`);
}
