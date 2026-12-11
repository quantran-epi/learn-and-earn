// Kiểm máy cho các bài bổ sung trong js/content-extra.js (mọi đợt, không riêng lần nào).
// Lượt 1: bất biến cấu trúc + trùng id/đề với ngân hàng cũ. Lượt 3: ký hiệu/đơn vị/chính tả.
// Chạy: node scripts/review-extra-questions.mjs
const root = new URL('..', import.meta.url);
const { EXTRA_STEPS } = await import(new URL('../js/content-extra.js', import.meta.url));
const { STEPS } = await import(new URL('../js/content.js', import.meta.url));

const norm = (s) => String(s).toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
const all = [];
for (const [sub, steps] of Object.entries(EXTRA_STEPS)) for (const st of steps) for (const q of st.questions) all.push({ sub, step: st.id, ...q });

// Đối chiếu với ngân hàng CŨ (STEPS trừ đi chính đợt này, vì content.js đã gộp Extra).
const ownIds = new Set(all.map((q) => q.id));
const oldIds = new Set(), oldTexts = new Set();
for (const [sub, steps] of Object.entries(STEPS)) for (const st of steps) {
  if (ownIds.has(st.id)) continue;
  oldIds.add(st.id);
  for (const q of st.questions) { if (ownIds.has(q.id)) continue; oldIds.add(q.id); oldTexts.add(norm(q.q)); }
}
const newIds = new Set(), newTexts = new Map();
const errors = [], warns = [];
const bad = (m) => errors.push(m);

for (const q of all) {
  const at = `${q.sub}/${q.step}/${q.id}`;
  if (!/^[me]\d+-q\d+$/.test(q.id)) bad(`${at}: id sai pattern`);
  if (!q.id.startsWith(q.sub === 'math' ? 'm' : 'e')) bad(`${at}: tiền tố id không khớp môn`);
  if (oldIds.has(q.id)) bad(`${at}: id đè id cũ`);
  if (newIds.has(q.id)) bad(`${at}: id trùng trong đợt mới`);
  newIds.add(q.id);
  if (oldTexts.has(norm(q.q))) bad(`${at}: đề trùng ngân hàng cũ`);
  if (newTexts.has(norm(q.q))) bad(`${at}: đề trùng ${newTexts.get(norm(q.q))}`);
  newTexts.set(norm(q.q), q.id);
  if (!q.q || q.q.length < 12 || q.q.length > 170) bad(`${at}: độ dài đề ${q.q?.length}`);
  if (!Array.isArray(q.options) || q.options.length !== 4) { bad(`${at}: phải có đúng 4 phương án`); continue; }
  if (new Set(q.options.map(norm)).size !== 4) bad(`${at}: phương án trùng nhau`);
  if (q.options.some((o) => !String(o).trim())) bad(`${at}: có phương án rỗng`);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad(`${at}: chỉ số đáp án sai`);
  if (!q.why || q.why.length < 40) bad(`${at}: why quá ngắn (${q.why?.length})`);
  // Lượt 3: why phải nêu lý do các phương án sai, không chỉ khẳng định đáp án đúng.
  if (q.why && !/Loại|loại|Ba phương án|ba phương án|Ba câu|Ba từ|sai|còn lại/.test(q.why)) bad(`${at}: why không giải thích phương án nhiễu`);
  // Lượt 3: ký hiệu thống nhất. Cấm dấu thay thế kiểu ASCII khi đã dùng Unicode.
  const text = [q.q, ...q.options, q.why].join(' ');
  if (/\*|>=|<=|\bx\^2|\b2\^|sqrt/i.test(text)) warns.push(`${at}: ký hiệu ASCII lẫn (${(text.match(/\*\*|>=|<=|\bx\^2|\b2\^|sqrt/i) || [])[0]})`);
  if (/[×÷]/.test(text) && !/[×÷]/.test(text)) warns.push(`${at}: dùng × ÷`);
  // Lượt 3: ký tự lạ / dấu câu lỗi.
  if (/[“”]\s*[“”]|\.\s*\.|,,|;;/.test(text)) bad(`${at}: dấu câu lỗi`);
  if (/\s{2,}/.test(text)) warns.push(`${at}: khoảng trắng kép`);
  if (/[?？]\s*[A-Za-z]/.test(q.q)) warns.push(`${at}: dấu hỏi giữa đề`);
  // Placeholder sót lại.
  if (/sẽ sửa|lỗi —|TODO|FIXME|có đáp án đúng nên không dùng/.test(text)) bad(`${at}: còn chữ nháp/placeholder`);
}

console.log(`Đợt mới: ${all.length} câu (${EXTRA_STEPS.math.reduce((n, s) => n + s.questions.length, 0)} Toán, ${EXTRA_STEPS.english.reduce((n, s) => n + s.questions.length, 0)} Anh)`);
console.log(`Lỗi: ${errors.length} · Cảnh báo: ${warns.length}`);
for (const e of errors) console.log('  LỖI  ' + e);
for (const w of warns) console.log('  CẢNH ' + w);
if (errors.length) process.exit(1);
