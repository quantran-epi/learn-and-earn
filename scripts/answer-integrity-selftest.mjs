// Ba lớp chặn cho đúng loại lỗi đã thật sự xảy ra trong project.
//
// Bài học: vòng 4 đổi ĐỀ của m39-q4 mà quên PHƯƠNG ÁN và WHY ⇒ đáp án đúng (x = 4)
// không tồn tại trong 4 phương án, không học sinh nào chọn đúng được. Snapshot test
// không bắt (nó chỉ bắt ĐỔI, không biết đúng/sai); test "4 phương án" cũng không bắt.
// Ba test dưới đây nhắm đúng ba kiểu hỏng đó.
import assert from 'node:assert/strict';
import { STEPS } from '../js/content.js';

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
const norm = (s) => String(s)
  .replace(/[−–]/g, '-')
  .replace(/\s+/g, ' ')
  .replace(/\s*([+\-*/=<>≤≥^()])\s*/g, '$1')
  .trim()
  .toLowerCase();
for (const { sub, q } of all) {
  const seen = new Map();
  for (const [i, o] of q.options.entries()) {
    const k = norm(o);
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

// ── 3. WHY nhắc BIỂU THỨC THEO ẨN không có trong đề ───────────────────────────
// Bắt "why còn câu chữ của đề cũ". Chỉ xét biểu thức có ẩn (x = 25, √x, x² − 7x…),
// KHÔNG xét con số trần: số trung gian trong phép tính là hợp lệ nên xét số sẽ nhiễu
// (bản đầu xét số cho 89 cảnh báo, gần hết là nhiễu).
const numsOf = (s) => (String(s).match(/\d+(?:[,.−-]\d+)?/g) || []).map((x) => x.replace(/[−–]/g, '-').replace(',', '.'));
const exprOf = (s) => {
  const out = new Set();
  const t = String(s).replace(/[−–]/g, '-');
  // "x = 25", "x = 4", "x = 5 hoặc x = −1"
  for (const m of t.matchAll(/\bx\s*=\s*(-?\d+(?:[.,]\d+)?)/g)) out.add(`x=${m[1].replace(',', '.')}`);
  // "√(x + 5)", "√x", "x² − 7x"
  for (const m of t.matchAll(/√\s*\(?\s*[x]\s*([-+]\s*\d+)?/g)) out.add(`√x${(m[1] || '').replace(/\s+/g, '')}`);
  return out;
};
const warnings = [];
for (const { sub, q } of all) {
  const inStem = exprOf([q.q, ...q.options].join(' '));
  // Giá trị của ĐÁP ÁN ĐÚNG: WHY nêu "x = 9" khi 9 là đáp án là bước tính bình thường,
  // không phải dấu hiệu đề cũ. Chỉ cảnh báo khi WHY nêu giá trị KHÁC đáp án.
  const answerNums = new Set([...numsOf(String(q.options[q.answer] ?? ''))].map((x) => x.replace(',', '.')));
  for (const e of exprOf(q.why || '')) {
    if (inStem.has(e)) continue;
    const val = e.startsWith('x=') ? e.slice(2) : null;
    if (val && answerNums.has(val)) continue;
    warnings.push(`${sub}/${q.id}: WHY nhắc "${e}" nhưng đề/phương án không có`);
  }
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

for (const w of warnings) console.log('CẢNH BÁO ' + w);
const checked = all.filter(({ q }) => Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length).length;
console.log(`Chặn đáp án/phương án: ${checked} câu · lỗi ${failures.length} · WHY-nghi-vấn ${warnings.length}`);
for (const f of failures) console.log('LỖI ' + f);
assert.equal(failures.length, 0, `${failures.length} câu hỏng đáp án/phương án`);
