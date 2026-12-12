// Xuất nội dung bundle hiện tại thành file JSON cho server local.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STEPS } from '../js/content.js';

const out = new URL('../content/grade9/', import.meta.url);
mkdirSync(out, { recursive: true });

// Version = HASH NỘI DUNG từng môn. Trước đây là số viết tay: sửa nội dung mà quên bump
// thì app thấy version cũ, dùng cache IndexedDB cũ ⇒ user thấy bài đã bị gỡ (thật: 68 bài
// thay vì 57 sau khi ẩn step, vì version Toán vẫn là 2026.12.12-1).
// Hash tự đổi khi nội dung đổi; chỉ môn đổi nội dung mới bị tải lại.
const VERSION_OF = (steps) => createHash('sha256')
  .update(JSON.stringify(steps)).digest('hex').slice(0, 10);
// Không truyền tham số thì xuất cả 3 môn.
const only = process.argv.slice(2);
for (const [subject, steps] of Object.entries(STEPS)) {
  if (only.length && !only.includes(subject)) continue;
  writeFileSync(new URL(`${subject}.json`, out), JSON.stringify({
    grade: 'grade9', subject, version: VERSION_OF(steps), steps,
  }, null, 2));
  console.log(`content/grade9/${subject}.json — ${steps.length} bài`);
}
