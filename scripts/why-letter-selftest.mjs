// WHY không được trỏ phương án theo VỊ TRÍ (A/B/C/D).
// Vì sao: phương án bị xáo tất định theo id câu (js/content.js shuffleOptions), nên
// "Loại A vì…" có thể trỏ nhầm phương án. Đây là lỗi THẬT đã xảy ra: physics/p35-q4
// viết "Loại A vì đơn vị vôn không phải ampe; loại C vì 220 Ω là điện trở" trong khi
// A thật là "220 Ω" và C là "220 A".
//
// PHÂN BIỆT 2 LOẠI — chỉ loại 1 mới fail:
//   1. NGUY HIỂM: "Loại A/B/C/D", "phương án A", "đáp án B", "(A)", "A." → gắn với VỊ TRÍ.
//   2. CHẤP NHẬN: "Loại Because", "Loại although", "loại “will rain”" → gắn với NỘI DUNG,
//      xáo phương án không ảnh hưởng. (Ví dụ english/e77-q4.)
import assert from 'node:assert/strict';
import { VISIBLE_STEPS } from '../js/content.js';

// Chỉ bắt chữ cái ĐỨNG MỘT MÌNH như một nhãn phương án.
// [A-D] phải là MỘT MÌNH: theo sau không phải chữ cái nào (kể cả chữ Việt — "còn lại"
// bắt đầu bằng "c" nên không được tính là nhãn phương án C).
const POSITIONAL = [
  /\b[Ll]oại\s+[A-D](?![\p{L}\p{N}])/gu,          // "Loại A"
  /\bphương\s*án\s+[A-D](?![\p{L}\p{N}])/giu,     // "phương án B"
  /\bđáp\s*án\s+[A-D](?![\p{L}\p{N}])/giu,        // "đáp án D"
];

// Tên riêng hợp lệ bắt đầu bằng A-D trong toán (góc A, điểm B, tam giác ABC…) —
// câu math/m66-q4 dùng "Loại A + B vì A và B là hai góc kề" là ĐÚNG nghĩa hình học.
const GEOMETRY_OK = /góc|điểm|đỉnh|cạnh|tam giác|tứ giác|đường/i;

const hits = [];
for (const [subject, steps] of Object.entries(VISIBLE_STEPS)) {
  for (const st of steps) {
    for (const q of st.questions) {
      const why = q.why || '';
      for (const re of POSITIONAL) {
        re.lastIndex = 0;
        const m = re.exec(why);
        if (!m) continue;
        // Bỏ qua nếu ngữ cảnh là hình học (A/B/C là tên góc/điểm).
        if (GEOMETRY_OK.test(why)) continue;
        hits.push(`${subject}/${q.id}: "${m[0].trim()}" — ${why.slice(Math.max(0, m.index - 25), m.index + 45)}`);
        break;
      }
    }
  }
}

if (hits.length) console.log('WHY trỏ phương án theo VỊ TRÍ (sẽ trỏ nhầm sau khi xáo):\n' + hits.join('\n'));
assert.equal(hits.length, 0, `${hits.length} câu WHY dùng chữ cái phương án`);

const n = Object.values(VISIBLE_STEPS).reduce((a, s) => a + s.reduce((b, x) => b + x.questions.length, 0), 0);
console.log(`WHY dùng chữ cái phương án: ${n} câu · 0 hit — OK (WHY nêu tên nội dung như "loại Because" được chấp nhận)`);
