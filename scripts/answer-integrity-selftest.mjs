// Ba lớp chặn cho đúng loại lỗi đã thật sự xảy ra trong project.
//
// Bài học: vòng 4 đổi ĐỀ của m39-q4 mà quên PHƯƠNG ÁN và WHY ⇒ đáp án đúng (x = 4)
// không tồn tại trong 4 phương án, không học sinh nào chọn đúng được. Snapshot test
// không bắt (nó chỉ bắt ĐỔI, không biết đúng/sai); test "4 phương án" cũng không bắt.
// Ba test dưới đây nhắm đúng ba kiểu hỏng đó.
import assert from 'node:assert/strict';
import { STEPS, VISIBLE_STEPS } from '../js/content.js';

const all = Object.entries(STEPS).flatMap(([sub, steps]) => steps.flatMap((st) => st.questions.map((q) => ({ sub, step: st.id, q }))));
const fail = (msg) => { failures.push(msg); };
const failures = [];

// ── 1. Đáp án trỏ vào phương án CÓ THẬT và không rỗng ────────────────────────────
// Bắt "answer lệch chỉ số" — kiểu hỏng nặng nhất vì không ai chọn đúng được.
for (const { sub, q } of all) {
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
    fail(`${sub}/${q.id}: answer=${q.answer} nằm ngoài ${q.options.length} phương án`);
    continue;
  }
  if (!String(q.options[q.answer] ?? '').trim()) fail(`${sub}/${q.id}: đáp án trỏ vào phương án rỗng`);
}

// ── 2. Phương án chứa giá trị TRÙNG NHAU sau khi rút gọn ────────────────────────
// Bắt ca m31-q5: "với x ≥ 0" làm "4x" và "4|x|" cùng một giá trị ⇒ hai đáp án đúng.
// So theo giá trị số đã rút gọn, không so chuỗi (4|x| và 4x khác chuỗi, cùng giá trị).
const norm = (s, keepCase = false) => {
  const t = String(s)
    .replace(/[−–]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/\s*([+\-*/=<>≤≥^()×])\s*/g, '$1')
    .trim();
  return keepCase ? t : t.toLowerCase();
};
for (const { sub, q } of all) {
  const seen = new Map();
  for (const [i, o] of q.options.entries()) {
    const k = norm(o, sub === 'biology'); // kiểu gen phân biệt hoa/thường: AA ≠ Aa
    if (seen.has(k)) fail(`${sub}/${q.id}: phương án ${seen.get(k)} và ${i} giống nhau sau chuẩn hoá ("${o}")`);
    else seen.set(k, i);
  }
  // |x| và x cùng giá trị khi đề ép dấu của x (x ≥ 0 / x ≤ 0). Đây là nguồn lỗi thật.
  const hasAbs = q.options.some((o) => /\|.*\|/.test(String(o)));
  if (hasAbs) {
    const cond = /x\s*[≥>]\s*0|x\s*[≤<]\s*0|x\s*dương|x\s*âm/.test(q.q);
    if (cond) fail(`${sub}/${q.id}: đề ép dấu của x nhưng phương án dùng |x| ⇒ có thể trùng giá trị ("${q.q}")`);
  }
}

// ── 3. WHY nhắc một GIÁ TRỊ LÀ PHƯƠNG ÁN nhưng KHÔNG phải đáp án ────────────────
// Bắt "why còn câu chữ của đề cũ": WHY kết luận x = 3 trong khi đáp án là x = 5 và 3
// nằm trong 4 phương án — dấu hiệu WHY viết cho phiên bản đề khác.
//
// KHÔNG báo mọi "x = N" ngoài đề: phần lớn là bước trung gian hợp lệ (đề tìm y,
// WHY giải ra x = 6 rồi mới suy y; x là biến của công thức C(x); ẩn của tỉ lệ 6/x).
// Bản đầu báo mọi "x = N" ⇒ 11 cảnh báo toàn nhiễu, che lỗi thật.
const exprOf = (s) => {
  const out = new Set();
  const t = String(s).replace(/[−–]/g, '-');
  for (const m of t.matchAll(/\bx\s*=\s*(-?\d+(?:[.,]\d+)?)/g)) out.add(m[1].replace(',', '.'));
  return out;
};
const whyWarnings = (q) => {
  const out = [];
  const why = String(q.why || '');
  const answerNums = (String(q.options[q.answer] ?? '').match(/-?\d+(?:[.,]\d+)?/g) || []).map((x) => x.replace(',', '.'));
  const optionNums = new Set(q.options.flatMap((o) => (String(o).match(/-?\d+(?:[.,]\d+)?/g) || []).map((x) => x.replace(',', '.'))));
  // WHY có nêu giá trị đáp án không (bất kỳ dạng "k = 3", "y = 3", "hoặc 6")? Có ⇒ WHY
  // đang giải đúng đề: các "x = N" khác là nghiệm ngoại lai / bước trung gian, hợp lệ.
  const confirmsAnswer = answerNums.some((n) => new RegExp(`(^|[^\\d.,-])${n.replace('.', '\\.')}([^\\d]|$)`).test(why));
  if (confirmsAnswer) return out;
  for (const val of exprOf(why)) {
    if (!optionNums.has(val)) continue; // không phải phương án: giá trị trung gian
    out.push(`WHY nêu "x = ${val}" (là một phương án, không phải đáp án) mà không nêu giá trị đáp án — nghi WHY viết cho đề cũ`);
  }
  return out;
};
const warnings = [];
for (const { sub, q } of all) for (const w of whyWarnings(q)) warnings.push(`${sub}/${q.id}: ${w}`);

// Tự kiểm chính bộ dò: nới regex sai thì test này gãy, không đợi tới khi nội dung hỏng.
const SYNTH = [
  // WHY viết cho đề cũ: nêu x = 6 (phương án nhiễu) mà không nêu đáp án 3 → phải bắt
  { options: ['3', '12', '9', '6'], answer: 0, why: 'Giải ra x = 6.', want: 1 },
  // nghiệm ngoại lai bị loại: có nêu đáp án 6 → không báo
  { options: ['2', '6', '3', '4'], answer: 1, why: 'Bình phương cho x = 2 hoặc 6; x = 2 bị loại.', want: 0 },
  // bước trung gian rồi suy đáp án: có nêu đáp án 3 → không báo
  { options: ['3', '12', '9', '6'], answer: 0, why: 'Cộng hai phương trình: x = 6, suy ra y = 3.', want: 0 },
  // giá trị trung gian không phải phương án nào → không báo
  { options: ['3', '12', '9', '6'], answer: 0, why: 'Tính được x = 6 rồi thay vào ra y = 3 và z = 7.', want: 0 },
];
for (const [i, c] of SYNTH.entries()) {
  const got = whyWarnings(c).length;
  if (got !== c.want) failures.push(`tự kiểm bộ dò WHY #${i + 1}: mong ${c.want} cảnh báo, nhận ${got}`);
}

// ── 4. Mạo từ "a/an" trước chỗ trống phải khớp đáp án ──────────────────────────
// Bắt ca e42-q3: stem "He works as a ___", đáp án "employee" (nguyên âm) ⇒
// "a employee" sai ngữ pháp, không ai chọn đáp án đúng được.
const VOWEL_LETTER = /^[aeiou]/i;
const VOWEL_SOUND = /^(hour|honest|honou?r|heir)/i;
const CONSONANT_SOUND = /^(university|unit|union|unique|uniform|user|usual|useful|european|one|once)/i;
const startsWithVowelSound = (w) => {
  const first = String(w).replace(/^["'“(]/, '').split(/\s+/)[0];
  if (VOWEL_SOUND.test(first)) return true;
  if (CONSONANT_SOUND.test(first)) return false;
  return VOWEL_LETTER.test(first);
};
for (const { sub, q } of all) {
  const m = String(q.q).match(/\b(a|an)\s+_{2,}/i);
  if (!m) continue;
  const art = m[1].toLowerCase();
  const ans = String(q.options[q.answer] ?? '');
  if (!ans.trim()) continue;
  const vowel = startsWithVowelSound(ans);
  if (art === 'a' && vowel) fail(`${sub}/${q.id}: đề dùng "a" nhưng đáp án "${ans}" bắt đầu bằng nguyên âm ⇒ phải là "an"`);
  if (art === 'an' && !vowel) fail(`${sub}/${q.id}: đề dùng "an" nhưng đáp án "${ans}" bắt đầu bằng phụ âm ⇒ phải là "a"`);
}

// ── 5. Mạo từ "a/an" đứng trước MỘT TỪ có sẵn trong đề cũng phải khớp âm ─────────
// Peer chỉ ra: test mục 4 chỉ soát mạo từ ngay trước chỗ trống. Đề có thể sai ở chỗ
// khác, ví dụ "He works as a employee" nếu ai đó sửa stem mà không sửa mạo từ.
// Bỏ qua: chỗ trống, từ viết hoa toàn bộ/viết tắt (an MBA), từ có số (a 5-year-old).
const ARTICLES = /\b(a|an)\s+([A-Za-z][\w'-]*)/gi;
for (const { sub, q } of all) {
  if (!/english/i.test(sub)) continue;
  const stem = String(q.q);
  for (const m of stem.matchAll(ARTICLES)) {
    const art = m[1].toLowerCase();
    const word = m[2];
    if (word.startsWith('_')) continue;               // đã soát ở mục 4
    if (/^[A-Z0-9]+$/.test(word)) continue;           // viết tắt / toàn hoa: bỏ qua
    if (/\d/.test(word)) continue;                    // a 5-year-old
    if (/^(one|once|ubiquitous)$/i.test(word)) continue;
    const vowel = startsWithVowelSound(word);
    if (art === 'a' && vowel) fail(`${sub}/${q.id}: đề viết "a ${word}" nhưng từ bắt đầu bằng nguyên âm ⇒ phải là "an"`);
    if (art === 'an' && !vowel) fail(`${sub}/${q.id}: đề viết "an ${word}" nhưng từ bắt đầu bằng phụ âm ⇒ phải là "a"`);
  }
}

// ── 6. Hai câu khác step dùng cùng một bộ 4 phương án ─────────────────────────
// Vòng 11 có 4 cặp như vậy (e49/e59, e50/e60, e55/e38, e56/e40): học viên gặp lại
// y hệt ở 2 bài. Máy bắt được vì chỉ cần so sánh giữa các câu.
//
// Hai mức, vì fail cứng sẽ chặn nhầm câu hợp lệ:
//   - GIỐNG HỆT cả thứ tự + cùng đáp án ⇒ chắc chắn trùng câu ⇒ FAIL.
//   - Cùng tập phương án nhưng khác thứ tự hoặc khác đáp án ⇒ CẢNH BÁO đọc tay
//     (cặp đối chiếu because/because of ở e40/e56 là cố ý, cùng bộ nhưng khác đáp án).
const visibleAll = Object.entries(VISIBLE_STEPS).flatMap(([sub, steps]) => steps.flatMap((st) => st.questions.map((q) => ({ sub, step: st.id, q }))));
const exactSeen = new Map();  // chuỗi options theo đúng thứ tự + đáp án → câu đầu tiên
const setSeen = new Map();    // tập options đã sắp xếp → câu đầu tiên
const dupWarn = [];
for (const { sub, q } of visibleAll) {
  if (q.options.length !== 4) continue;
  const exactKey = `${sub}|${q.options.join('\u0001')}|${q.answer}`;
  const setKey = `${sub}|${[...q.options].sort().join('\u0001')}`;
  // Bộ phương án NGẮN (trung bình < 10 ký tự như [since, for, from, during]) hay trùng
  // tình cờ giữa các chủ đề ngữ pháp khác nhau ⇒ chỉ lọc bớt phần CẢNH BÁO.
  // Nhánh FAIL thì không lọc: giống hệt cả thứ tự + cùng đáp án là trùng thật, kể cả
  // bộ ngắn (ca thật: e8-q2 vs e63-q2 cả hai là who/whose/which/where).
  const avgLen = q.options.reduce((a, o) => a + String(o).length, 0) / 4;
  const exact = exactSeen.get(exactKey);
  if (exact) {
    fail(`${sub}/${q.id} trùng y hệt câu ${exact.id}: cùng thứ tự 4 phương án và cùng đáp án`);
  } else exactSeen.set(exactKey, q);

  const prev = setSeen.get(setKey);
  if (prev && prev.id !== q.id && prev.answer !== q.answer && avgLen >= 10) {
    dupWarn.push(`${sub}/${q.id} và ${prev.id} dùng cùng bộ phương án dài nhưng khác đáp án — đọc tay xem có cố ý không`);
  } else if (!prev) setSeen.set(setKey, q);
}

// WHY tự thừa nhận một nhiễu "cũng đúng" là dấu hiệu đỏ tuyệt đối: câu đó có 2 đáp án.
// Ca thật v15: e25-q2 viết "(whether cũng đúng nghĩa, nhưng đề chọn if…)" — tôi đã đổi
// nhiễu để né trùng mà không chạy lại check này, sinh HIGH. Từ giờ chặn tự động.
const admit = [];
for (const { sub, q } of all) {
  const why = q.why || '';
  // Chỉ bắt các cụm thừa nhận rõ ràng; "cũng đúng thì" kiểu điều kiện (vd 0x=0) là hợp lệ.
  const m = /(cũng\s+đúng(?!\s*(?:thì|khi|với|nếu))|đều\s+đúng(?!\s*(?:thì|khi|với|nếu)))/u.exec(why);
  if (m) admit.push(`${sub}/${q.id}: WHY thừa nhận "${why.slice(Math.max(0, m.index - 30), m.index + 40).trim()}"`);
}
if (admit.length) { console.log('LỖI WHY thừa nhận nhiễu cũng đúng:\n  ' + admit.join('\n  ')); failures.push(...admit); }

// WHY tự thừa nhận ĐÁP ÁN ĐÚNG CHUẨN KHÔNG CÓ trong 4 phương án — kiểu "x là đáp án duy
// nhất đúng trong 4 lựa chọn" hoặc "không có phương án đúng". Ca thật v18 e45-q3: đề tường
// thuật quá khứ đơn đáng lẽ had been, options thiếu had been, WHY viết "was ... là đáp án duy
// nhất đúng trong 4 lựa chọn" ⇒ tự khai bộ phương án hỏng. Chặn tự động.
const deficient = /(duy\s+nhất\s+(?:có\s+thể\s+)?đúng\s+trong\s+\d+\s+lựa\s+chọn|không\s+có\s+(?:phương\s+án|đáp\s+án)\s+(?:nào\s+)?đúng|đáp\s+án\s+đúng\s+không\s+(?:có|nằm)\s+trong)/iu;
const bad = [];
for (const { sub, q } of all) {
  const why = q.why || '';
  if (deficient.test(why)) bad.push(`${sub}/${q.id}: WHY thừa nhận bộ phương án thiếu đáp án đúng chuẩn`);
}
// Tự kiểm bộ dò: câu mẫu phải bắt, câu thường không bắt.
const DEFICIT_SYNTH = [
  { why: 'was là đáp án duy nhất đúng trong 4 lựa chọn.', want: 1 },
  { why: 'Không có phương án nào đúng, đành chọn was.', want: 1 },
  { why: 'Đáp án đúng không có trong bốn phương án.', want: 1 },
  { why: 'Quá khứ đơn lùi thành had been; loại is và has been vì sai thì.', want: 0 },
];
for (const [i, c] of DEFICIT_SYNTH.entries()) {
  const got = deficient.test(c.why) ? 1 : 0;
  if (got !== c.want) failures.push(`tự kiểm bộ dò thiếu-đáp-án #${i + 1}: mong ${c.want}, nhận ${got}`);
}
if (bad.length) { console.log('LỖI WHY thừa nhận thiếu đáp án:\n  ' + bad.join('\n  ')); failures.push(...bad); }

for (const w of warnings) console.log('CẢNH BÁO ' + w);
for (const w of dupWarn) console.log('CẢNH BÁO ' + w);
const checked = all.filter(({ q }) => Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length).length;
console.log(`Chặn đáp án/phương án: ${checked} câu · lỗi ${failures.length} · WHY-nghi-vấn ${warnings.length}`);
for (const f of failures) console.log('LỖI ' + f);
assert.equal(failures.length, 0, `${failures.length} câu hỏng đáp án/phương án`);
