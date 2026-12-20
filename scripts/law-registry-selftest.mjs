// Giữ "bộ luật đã chốt" (docs/review/law-registry.md) khớp với pool.
// Vì sao: 34 WHY chứa từ khoá điểm nóng là nơi LUẬT bị phát biểu — và cũng là nơi luật bị
// phát biểu SAI (3/8 lỗi tự gây phải chờ vòng sau, cả 3 đều thuộc dạng này). Registry làm
// "bộ luật đã chốt": agent vòng sau phát biểu lại luật mà khác registry là có mâu thuẫn.
// Test này chặn 2 chiều: registry trỏ id không tồn tại, và WHY điểm nóng chưa vào registry.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VISIBLE_STEPS } from '../js/content.js';

const HOT = /(luôn|lần lượt|theo luật|quy luật|không lùi|không đổi|luôn đúng|bắt buộc)/iu;
const registry = readFileSync(new URL('../docs/review/law-registry.md', import.meta.url), 'utf8');
const listed = [...registry.matchAll(/^\| ((?:math|physics|english|biology)\/[a-z0-9-]+) \|/gm)].map((m) => m[1]);

const ids = new Set();
const hot = new Set();
for (const [sub, steps] of Object.entries(VISIBLE_STEPS)) {
  for (const st of steps) {
    for (const q of st.questions) {
      const key = `${sub}/${q.id}`;
      ids.add(key);
      if (HOT.test(q.why || '')) hot.add(key);
    }
  }
}

const ghost = listed.filter((id) => !ids.has(id));
const missing = [...hot].filter((id) => !listed.includes(id));
assert.equal(ghost.length, 0, `registry trỏ câu không tồn tại: ${ghost.join(' ')}`);
assert.equal(missing.length, 0, `WHY điểm nóng chưa có luật trong registry: ${missing.join(' ')}`);
assert.equal(new Set(listed).size, listed.length, 'registry có id trùng');

console.log(`Bộ luật đã chốt: ${listed.length} câu, khớp ${hot.size} WHY điểm nóng · 0 id lạ — OK`);
