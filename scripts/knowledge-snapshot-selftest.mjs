// Chốt nội dung từng câu: hash (đề + phương án + đáp án + lời giải) của cả pool.
// Mục đích: patch một câu KHÔNG được âm thầm làm hỏng câu khác. Đây là bài học thật —
// patch thuật ngữ vòng 1 đã biến "đoạn dây dẫn có R" thành "Dẫn thể có R" mà test cũ
// không bắt được (câu vẫn đủ 4 phương án, đáp án vẫn khớp số).
//
// Cách dùng:
//   node scripts/knowledge-snapshot-selftest.mjs           → kiểm, exit 1 nếu có câu đổi
//   node scripts/knowledge-snapshot-selftest.mjs --update  → ghi lại snapshot (chủ ý sửa)
// Khi --update, script in ra danh sách id đã đổi để người sửa tự soát.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const snapFile = `${root}scripts/knowledge-snapshot.json`;
const { STEPS } = await import(`${root}js/content.js`);

// Băm dạng CHUẨN: phương án sắp xếp theo chữ cái + nội dung đáp án đúng.
// Nhờ vậy xáo vị trí phương án (deterministic theo id) không làm snapshot đỏ,
// nhưng sửa đề / sửa phương án / đổi đáp án đúng thì vẫn đỏ ngay.
const hashOf = (q) => createHash('sha256')
  .update(JSON.stringify([q.q, [...q.options].sort(), q.options[q.answer], q.why]))
  .digest('hex').slice(0, 16);

const now = {};
for (const [subj, steps] of Object.entries(STEPS)) {
  for (const st of steps) for (const q of st.questions) now[`${subj}/${q.id}`] = hashOf(q);
}

if (process.argv.includes('--update')) {
  const prev = existsSync(snapFile) ? JSON.parse(readFileSync(snapFile, 'utf8')) : {};
  const changed = Object.keys(now).filter((k) => prev[k] && prev[k] !== now[k]);
  const added = Object.keys(now).filter((k) => !prev[k]);
  const removed = Object.keys(prev).filter((k) => !now[k]);
  writeFileSync(snapFile, JSON.stringify(now, null, 0) + '\n');
  console.log(`Snapshot: ${Object.keys(now).length} câu · đổi ${changed.length} · thêm ${added.length} · bỏ ${removed.length}`);
  const brief = (arr) => arr.slice(0, 12).join(' ') + (arr.length > 12 ? ` … (+${arr.length - 12})` : '');
  if (changed.length) console.log('ĐỔI: ' + brief(changed));
  if (added.length) console.log('THÊM: ' + brief(added));
  if (removed.length) console.log('BỎ: ' + brief(removed));
  process.exit(0);
}

if (!existsSync(snapFile)) { console.log('Chưa có snapshot — chạy: node scripts/knowledge-snapshot-selftest.mjs --update'); process.exit(1); }
const snap = JSON.parse(readFileSync(snapFile, 'utf8'));
const changed = Object.keys(now).filter((k) => snap[k] && snap[k] !== now[k]);
const added = Object.keys(now).filter((k) => !snap[k]);
const removed = Object.keys(snap).filter((k) => !now[k]);
if (changed.length || added.length || removed.length) {
  if (changed.length) console.log('LỖI câu bị đổi nội dung: ' + changed.join(' '));
  if (added.length) console.log('LỖI câu mới chưa chốt: ' + added.join(' '));
  if (removed.length) console.log('LỖI câu bị xoá: ' + removed.join(' '));
  console.log('Nếu cố ý sửa: soát lại từng câu rồi chạy --update.');
  process.exit(1);
}
console.log(`Chốt nội dung: ${Object.keys(now).length} câu khớp snapshot — OK`);
