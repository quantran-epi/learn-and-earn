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

// Vòng 12: cùng bản chất với "Loại A" nhưng chỉ vào CẢ TẬP vị trí — "ba phương án còn lại
// đều có hệ số góc 2". Xáo phương án không làm câu SAI, nhưng người đọc phải tự dò 3 chỗ;
// đổi sang nêu nội dung ("ba đường còn lại") là rõ hơn. Đã sửa 7 câu, chặn tái diễn.
// Mở rộng vòng 13: chỉ bắt danh từ "phương án" là thiếu — tôi đã "sửa" thành
// "ba đường còn lại" (v12) và nó vẫn là tham chiếu tập, agent v13 bắt lại. Bắt mọi
// danh từ chỉ tập phương án, VÀ "cả ba/tất cả ba".
const SET_REF = new RegExp(
  '(?:ba|3|hai|2|bốn|4|các|những)\\s+(?:phương\\s*án|đáp\\s*án|lựa\\s*chọn|option|câu|' +
  'khẳng\\s*định|biểu\\s*thức|đường\\s*thẳng|đường|đáp\\s*số)\\s+còn\\s+lại' +
  '|(?:cả|tất\\s*cả)\\s+(?:ba|3)(?![\\p{L}\\p{N}])', 'giu');

// WHY có "nêu tên" phương án không? So theo TOKEN ≥4 ký tự, không so chuỗi con:
// "10" nằm trong "10/√3" gây khớp giả, còn tiếng Anh "take"/"have" thì cần khớp từ.
// Đủ 3/4 phương án coi là đã nêu tên (1 phương án là đáp án đúng, chỉ cần 3 nhiễu).
const norm = (s) => String(s).toLowerCase().normalize('NFC');
function namesMostOptions(why, options) {
  const w = norm(why);
  const named = options.filter((o) => {
    const toks = norm(o).split(/[^\p{L}\p{N}]+/u).filter((t) => t.length >= 4);
    if (!toks.length) return w.includes(norm(o).trim());
    return toks.filter((t) => w.includes(t)).length >= Math.ceil(toks.length / 2);
  }).length;
  return named >= Math.min(3, options.length - 1);
}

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
      SET_REF.lastIndex = 0;
      const sm = SET_REF.exec(why);
      // Chỉ báo khi WHY KHÔNG nêu tên từng phương án nhiễu. Đây là điều kiện cốt lõi:
      // "cả ba" / "ba câu còn lại" mà đã liệt kê đủ tên (m66-q5, e75-q1, e62-q4) thì
      // người đọc không phải dò vị trí — báo nhầm loại này là tự tạo nhiễu.
      if (sm && !namesMostOptions(why, q.options)) {
        hits.push(`${subject}/${q.id}: "${sm[0].trim()}" (trỏ cả tập vị trí, không nêu tên) — ${why.slice(Math.max(0, sm.index - 20), sm.index + 50)}`);
      }
    }
  }
}

if (hits.length) console.log('WHY trỏ phương án theo VỊ TRÍ (sẽ trỏ nhầm sau khi xáo):\n' + hits.join('\n'));
assert.equal(hits.length, 0, `${hits.length} câu WHY dùng chữ cái phương án`);

const n = Object.values(VISIBLE_STEPS).reduce((a, s) => a + s.reduce((b, x) => b + x.questions.length, 0), 0);
console.log(`WHY dùng chữ cái phương án: ${n} câu · 0 hit — OK (WHY nêu tên nội dung như "loại Because" được chấp nhận)`);

// Tự kiểm 2 bộ bắt: câu giả phải ra hit, câu nêu nội dung phải KHÔNG bị bắt.
POSITIONAL[0].lastIndex = 0;
assert.ok(POSITIONAL[0].test('Loại A vì sai đơn vị'), 'không bắt được "Loại A"');
assert.ok(!/góc/.test('Loại A vì sai đơn vị'), 'giả định nền sai');
SET_REF.lastIndex = 0;
assert.ok(SET_REF.test('Ba phương án còn lại đều có hệ số góc 2'), 'không bắt được "Ba phương án còn lại"');
assert.ok(!SET_REF.test('Ba đường còn lại có hệ số góc 2'), 'bắt nhầm câu đã sửa đúng');
SET_REF.lastIndex = 0;
assert.ok(!SET_REF.test('Một phương án còn lại sai'), 'bắt nhầm số ít — chỉ chặn tham chiếu CẢ TẬP');
SET_REF.lastIndex = 0;
assert.ok(SET_REF.test('Ba đường còn lại có hệ số góc 2'), 'v12 regression: "ba đường còn lại" phải bị bắt');
SET_REF.lastIndex = 0;
assert.ok(!SET_REF.test('Cả hai tiếp tuyến MA, MB đều bằng nhau'), 'bắt nhầm "cả hai" (số ít đối tượng, không phải tập phương án)');
// "cả ba" chỉ báo khi KHÔNG nêu tên từng nhiễu — m66-q5 nêu đủ 3 tên nên an toàn,
// e75-q1 cũng nêu đủ. Kiểm bằng namesMostOptions, không kiểm regex đơn thuần.
SET_REF.lastIndex = 0;
assert.ok(SET_REF.test('cả ba đều sai'), 'không bắt được "cả ba"');
assert.ok(
  namesMostOptions('Loại MA > MB, MA < MB, MA = 2·MB: cả ba đều sai', ['MA > MB', 'MA = MB', 'MA < MB', 'MA = 2·MB']),
  'e75/m66 regression: đã nêu tên đủ 3 nhiễu thì phải coi là an toàn',
);
assert.ok(
  !namesMostOptions('Ba lựa chọn còn lại là nơi làm việc', ['a hospital', 'a factory', 'high school', 'a newsroom']),
  'không nêu tên thì phải bị coi là nguy hiểm',
);
