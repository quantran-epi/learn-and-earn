// Review LƯỢT 1 (máy) cho ngân hàng câu hỏi. Kiểm mọi bất biến cấu trúc mà một
// lỗi ở đó là nguy hiểm cho người học: đáp án trùng nhau, chỉ số đáp án sai,
// câu trùng lặp, thiếu giải thích, id trùng, đáp án đúng bị lặp trong phương án nhiễu.
// Không kiểm nội dung toán học — đó là lượt 2 và lượt 3 (đọc tay + agent độc lập).
// Chạy: node scripts/review-questions.mjs [đường_dẫn_file_export]...
// Mặc định kiểm cả ngân hàng chính (js/content.js) và đợt mùa đông (js/content-winter.js).
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const norm = (s) => String(s).toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

// Trả {count, errors, warnings} của RIÊNG lần gọi này (mảng cục bộ), đồng thời gộp vào
// mảng toàn cục để chạy CLI in tất cả. Gọi riêng một bộ mới kiểm được đúng bộ đó.
export function reviewLessons(label, lessons) {
  const local = { count: 0, errors: [], warnings: [] };
  const seenIds = new Set();
  const seenStems = new Map();
  let qCount = 0;
  const errors = local.errors;
  const warnings = local.warnings;
  for (const step of lessons) {
    if (!step.id) errors.push(`${label}: bài không có id`);
    if (seenIds.has(step.id)) errors.push(`${label}: id bài trùng ${step.id}`);
    seenIds.add(step.id);
    if (!Array.isArray(step.questions) || !step.questions.length) {
      errors.push(`${label}/${step.id}: không có câu hỏi`);
      continue;
    }
    for (const q of step.questions) {
      qCount++;
      const at = `${label}/${step.id}/${q.id || '(no id)'}`;
      if (!q.id) errors.push(`${at}: thiếu id câu`);
      if (seenIds.has(q.id)) errors.push(`${at}: id câu trùng`);
      seenIds.add(q.id);
      if (!q.q || q.q.length < 8) errors.push(`${at}: đề bài quá ngắn/trống`);
      if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 4) {
        errors.push(`${at}: phải có 3–4 phương án, đang có ${q.options?.length}`);
        continue;
      }
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
        errors.push(`${at}: chỉ số đáp án ${q.answer} nằm ngoài 0..${q.options.length - 1}`);
      }
      const normOpts = q.options.map(norm);
      if (new Set(normOpts).size !== normOpts.length) errors.push(`${at}: có hai phương án trùng nhau`);
      if (q.options.some((o) => !String(o).trim())) errors.push(`${at}: có phương án rỗng`);
      if (!q.why || q.why.length < 20) errors.push(`${at}: thiếu/ngắn giải thích (why)`);
      // Đáp án đúng phải xuất hiện đúng một lần trong danh sách phương án.
      if (Number.isInteger(q.answer) && q.options[q.answer] !== undefined) {
        const right = normOpts[q.answer];
        const occurrences = normOpts.filter((o) => o === right).length;
        if (occurrences !== 1) errors.push(`${at}: đáp án đúng xuất hiện ${occurrences} lần`);
      }
      const key = norm(q.q);
      if (seenStems.has(key)) local.warnings.push(`${at}: đề trùng với ${seenStems.get(key)}`);
      else seenStems.set(key, q.id);
    }
  }
  local.count = qCount;
  return local;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { STEPS } = await import(`${root}js/content.js`);
  const winter = await import(`${root}js/content-winter.js`);
  const sets = [];
  for (const [subject, steps] of Object.entries(STEPS)) sets.push([`main/${subject}`, steps]);
  sets.push(['winter/math', winter.MATH_WINTER_LESSONS]);
  sets.push(['winter/english', winter.ENGLISH_WINTER_LESSONS]);

  let total = 0, bad = 0;
  for (const [label, lessons] of sets) {
    const r = reviewLessons(label, lessons);
    total += r.count; bad += r.errors.length;
    console.log(`${label}: ${r.count} câu · lỗi ${r.errors.length} · cảnh báo ${r.warnings.length}`);
    for (const e of r.errors) console.log('  LỖI  ' + e);
    for (const w of r.warnings) console.log('  CẢNH ' + w);
  }
  console.log(`\nReview lượt 1 (máy): ${total} câu đã kiểm, ${bad} lỗi.`);
  process.exit(bad ? 1 : 0);
}
