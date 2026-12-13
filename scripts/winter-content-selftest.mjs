// Chặn 2 lỗi thật đã xảy ra với js/content-winter.js (vòng W, 2026-12-13):
//   1. 100 id trùng y hệt js/content-extra.js ⇒ bật live là đè tiến trình user.
//   2. 13 câu trùng nguyên văn với ngân hàng chính ⇒ học viên gặp lại y hệt.
// File này CHƯA nằm trong STEPS nhưng có đường bật live (sw.js precache), nên phải
// sạch TRƯỚC khi wire. Test chỉ đọc, không sửa.
import assert from 'node:assert/strict';
import * as W from '../js/content-winter.js';
import { STEPS } from '../js/content.js';

const lessons = [...W.MATH_WINTER_LESSONS, ...W.ENGLISH_WINTER_LESSONS];

// ── 1. Không câu/bài nào được dùng id đã có trong ngân hàng chính ──────────────
const coreIds = new Set();
for (const steps of Object.values(STEPS)) {
  for (const st of steps) {
    coreIds.add(st.id);
    for (const q of st.questions) coreIds.add(q.id);
  }
}
const clash = [];
for (const st of lessons) {
  if (coreIds.has(st.id)) clash.push(`bài ${st.id}`);
  for (const q of st.questions) if (coreIds.has(q.id)) clash.push(`câu ${q.id}`);
}
assert.equal(clash.length, 0, `id trùng ngân hàng chính: ${clash.slice(0, 8).join(', ')}`);

// ── 2. Không trùng nguyên văn đề bài ───────────────────────────────────────────
const normText = (s) => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
const coreStems = new Set();
for (const steps of Object.values(STEPS)) for (const st of steps) for (const q of st.questions) coreStems.add(normText(q.q));
const dupStem = lessons.flatMap((st) => st.questions).filter((q) => coreStems.has(normText(q.q)));
assert.equal(dupStem.length, 0, `trùng đề với ngân hàng chính: ${dupStem.map((q) => q.id).join(', ')}`);

// ── 3. Không id trùng trong chính file ─────────────────────────────────────────
const ownIds = lessons.flatMap((st) => [st.id, ...st.questions.map((q) => q.id)]);
assert.equal(ownIds.length, new Set(ownIds).size, 'id trùng trong chính content-winter.js');

// ── 4. Mỗi câu đủ 4 phương án và answer nằm trong range ───────────────────────
for (const st of lessons) {
  for (const q of st.questions) {
    assert.equal(q.options.length, 4, `${q.id}: không đủ 4 phương án`);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, `${q.id}: answer ngoài range`);
    assert.ok(String(q.options[q.answer]).trim(), `${q.id}: đáp án rỗng`);
  }
}

console.log(`winter-content-selftest: OK — ${lessons.length} bài / ${ownIds.length - lessons.length} câu, 0 id trùng ngoài, 0 trùng đề, đủ 4 phương án`);
