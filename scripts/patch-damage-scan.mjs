// Rà dấu vết patch chuỗi tự động làm hỏng câu. Hai ca thật đã xảy ra trong project:
//   "Đoạn dây dẫn có R = 20 Ω" → "Dẫn thể có R = 20 Ω"   (p37-q4)
//   "bằng một nửa chu kỳ âm 256 Hz" → "bằng một phần tư" (p55-q1, cụt)
// Nên kiểm: phương án cụt nghĩa, phương án là tiền tố của phương án khác, câu bắt đầu
// bằng cụm vô nghĩa, chữ dính, phương án kết thúc bằng hư từ.
// Chạy: node scripts/patch-damage-scan.mjs [--strict]  (--strict: exit 1 nếu có cảnh báo)
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const { STEPS } = await import(`${root}js/content.js`);

const TAIL = /(?:^|\s)(và|hoặc|của|với|trong|thành|bằng|bởi|để|vì|là|the|of|to|and|or|in|by)$/i;
const blacklist = ['Dẫn thể', 'điện trở thuần', 'Không gian vô trạng', 'hóa nhiệt', 'Vội tăng'];
// Đã soát tay từng mục: đây là nhiễu/hợp lệ, không phải hậu quả của patch.
const KNOWN_OK = new Set([
  'math/m15-q4:x < −2', 'math/m40-q5:m', 'math/m41-q1:x < −2', 'math/m41-q5:x < −4',
  'math/m22-q4:Phép phóng to',
  // Đáp án MỘT PHẦN là nhiễu hợp lệ: đề hỏi tập nghiệm đầy đủ nên "x = 2" một mình
  // vẫn sai nhưng có nghĩa, không phải phương án bị cắt cụt.
  'math/m8-q1:x = 2', 'math/m39-q3:x = 5', 'math/m15-q2:x ≤ −3',
  // "nằm trong" là đáp án trọn nghĩa (đường thẳng nằm trong đường tròn), không phải hư từ cụt.
  'math/m5-q5:nằm trong',
]);
let warn = 0;
const note = (m) => { warn++; console.log('CẢNH BÁO ' + m); };

for (const [subj, steps] of Object.entries(STEPS)) {
  const fam = [];
  for (const st of steps) for (const q of st.questions) fam.push(q);

  for (const q of fam) {
    const opts = q.options.map(String);
    // 1) phương án là tiền tố của phương án khác → thường do cắt chuỗi.
    //    Chỉ áp cho Toán/Lí: tiếng Anh có cặp hợp lệ must/must not, had/had had, her/herself.
    for (const a of (subj === 'english' ? [] : opts)) for (const b of opts) {
      if (a === b) continue;
      if (/^[a-z]/i.test(a) && !/^[xm]s*[<>=≤≥]|^\(?[−-]?\d/.test(a) && b.length > a.length + 3 && b.toLowerCase().startsWith(a.toLowerCase())) {
        if (!KNOWN_OK.has(`${subj}/${q.id}:${a}`)) note(`${subj}/${q.id}: phương án "${a}" là tiền tố của "${b}" — nghi bị cắt`);
      }
    }
    // 2) phương án kết thúc bằng hư từ
    for (const o of (subj === 'english' ? [] : opts)) {
      const t = o.trim();
      if (t.length > 8 && !KNOWN_OK.has(`${subj}/${q.id}:${t}`) && !/[àáảãạăâđêôơưýỳỷỹỵ]/i.test(t.split(/\s+/).slice(-1)[0]) && TAIL.test(t)) note(`${subj}/${q.id}: phương án kết thúc bằng hư từ: "${t}"`);
    }
    // 3) chuỗi vô nghĩa đã từng gây lỗi
    const hay = [q.q, ...opts, q.why || ''].join(' ');
    for (const b of blacklist) if (hay.includes(b)) note(`${subj}/${q.id}: còn chuỗi hỏng "${b}"`);
    // 4) chữ dính bất thường (3+ chữ hoa liền trong từ, hoặc chữ-số dính)
    // 5) đề/quan hệ: WHYYYY có "loại" mà không liệt kê được phương án nào
    if (q.why && /Loại\s*$/.test(q.why.trim())) note(`${subj}/${q.id}: WHY kết thúc bằng "Loại"`);
  }
}
console.log(`Rà dấu vết patch: ${Object.values(STEPS).reduce((n, s) => n + s.reduce((m, x) => m + x.questions.length, 0), 0)} câu · ${warn} cảnh báo`);
if (process.argv.includes('--strict') && warn) process.exit(1);
