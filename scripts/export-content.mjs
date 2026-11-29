// Xuất nội dung bundle hiện tại thành file JSON cho server local.
import { mkdirSync, writeFileSync } from 'node:fs';
import { STEPS } from '../js/content.js';

const out = new URL('../content/grade9/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const [subject, steps] of Object.entries(STEPS)) {
  writeFileSync(new URL(`${subject}.json`, out), JSON.stringify({
    grade: 'grade9', subject, version: '2026.11.29-5', steps,
  }, null, 2));
  console.log(`content/grade9/${subject}.json — ${steps.length} bài`);
}
