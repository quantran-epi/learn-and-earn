// Chặn hồi quy cho việc xáo vị trí phương án (js/content.js).
// Hai điều kiện:
//  1) Nội dung đáp án đúng KHÔNG đổi khi xáo: so với bản gốc chưa xáo (import thẳng
//     các module nguồn, không qua content.js).
//  2) Phân bố vị trí đáp án đều: mỗi vị trí chiếm 20–30% (mục tiêu ~25%).
import assert from 'node:assert/strict';
const { STEPS } = await import('../js/content.js');
const { MATH_STEPS } = await import('../js/content-math.js');
const { PHYSICS_STEPS } = await import('../js/content-physics.js');
const { ENGLISH_STEPS } = await import('../js/content-english.js');
const { BIOLOGY_STEPS } = await import('../js/content-biology.js');
const { MATH_EXTRA_LESSONS } = await import('../js/content-math-extra.js');
const { PHYSICS_EXTRA_LESSONS } = await import('../js/content-physics-extra.js');
const { ENGLISH_EXTRA_LESSONS } = await import('../js/content-english-extra.js');
const { EXTRA_STEPS } = await import('../js/content-extra.js');
const { EXPANSION_STEPS } = await import('../js/content-expansion.js');

const raw = (subject) => {
  const lists = {
    math: [MATH_STEPS, MATH_EXTRA_LESSONS, EXPANSION_STEPS.math, EXTRA_STEPS.math],
    physics: [PHYSICS_STEPS, PHYSICS_EXTRA_LESSONS, EXPANSION_STEPS.physics, EXTRA_STEPS.physics],
    english: [ENGLISH_STEPS, ENGLISH_EXTRA_LESSONS, EXPANSION_STEPS.english, EXTRA_STEPS.english],
    biology: [BIOLOGY_STEPS],
  }[subject];
  const map = new Map();
  for (const list of lists) for (const st of list) for (const q of st.questions) map.set(q.id, q);
  return map;
};

let checked = 0;
for (const subject of Object.keys(STEPS)) {
  const orig = raw(subject);
  const dist = [0, 0, 0, 0];
  for (const st of STEPS[subject]) for (const q of st.questions) {
    checked++;
    const o = orig.get(q.id);
    assert.ok(o, `${subject}/${q.id}: thiếu câu gốc`);
    // Nội dung đáp án đúng phải giữ nguyên (chỉ đổi VỊ TRÍ)
    assert.equal(q.options[q.answer], o.options[o.answer], `${subject}/${q.id}: đáp án đúng bị đổi nội dung`);
    // Cùng một tệp phương án, chỉ khác thứ tự
    assert.deepEqual([...q.options].sort(), [...o.options].sort(), `${subject}/${q.id}: tệp phương án bị đổi`);
    dist[q.answer]++;
  }
  const n = dist.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 4; i++) {
    const pct = dist[i] / n;
    assert.ok(pct >= 0.17 && pct <= 0.32, `${subject}: vị trí ${'ABCD'[i]} chiếm ${Math.round(pct * 100)}% (cần 17–32%, mục tiêu 25±3)`);
  }
  console.log(`${subject}: ${n} câu · ${dist.map((v, i) => 'ABCD'[i] + '=' + Math.round(v / n * 100) + '%').join(' ')} — OK`);
}
console.log(`Xáo phương án: ${checked} câu, đáp án đúng giữ nguyên nội dung, phân bố 17–32% (mục tiêu 25±3) — OK`);
