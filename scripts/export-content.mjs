// Xuất nội dung bundle hiện tại thành file JSON cho server local.
import { mkdirSync, writeFileSync } from 'node:fs';
import { STEPS } from '../js/content.js';

const out = new URL('../content/grade9/', import.meta.url);
mkdirSync(out, { recursive: true });

// Version theo môn: app so version trong manifest để biết có cần tải lại nội dung.
// Chỉ bump môn vừa sửa — bump cả 3 làm máy user tải lại nội dung không đổi.
const VERSIONS = {
  math: '2026.12.12-1',
  english: '2026.12.12-1',
  physics: '2026.11.29-5',
};
// Không truyền tham số thì xuất cả 3 môn.
const only = process.argv.slice(2);
for (const [subject, steps] of Object.entries(STEPS)) {
  if (only.length && !only.includes(subject)) continue;
  writeFileSync(new URL(`${subject}.json`, out), JSON.stringify({
    grade: 'grade9', subject, version: VERSIONS[subject], steps,
  }, null, 2));
  console.log(`content/grade9/${subject}.json — ${steps.length} bài`);
}
