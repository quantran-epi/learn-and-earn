// Lượt 2 (máy) cho các câu Toán trong js/content-extra.js: tự tính lại đáp án bằng số học
// rồi khẳng định chỉ một phương án đúng. Câu chưa có trong CASES thì in ra để đọc tay —
// thêm câu mới vào đợt sau thì thêm một dòng CASES, không cần sửa chỗ khác.
// Chạy: node scripts/verify-math-answers.mjs
const { EXTRA_STEPS } = await import(new URL('../js/content-extra.js', import.meta.url));
const qs = Object.fromEntries(EXTRA_STEPS.math.flatMap((s) => s.questions.map((q) => [q.id, q])));
const checked = [], manual = [];
const eq = (a, b) => Math.abs(a - b) < 1e-9;
// Phương án dùng dấu trừ Unicode (−) nên chuẩn hoá trước khi đọc số.
const num = (o) => { const n = Number(String(o).replace(/−/g, '-')); return Number.isFinite(n) ? n : null; };

// [id, hàm tính giá trị đúng, hàm đọc phương án -> số | null]
const CASES = [
  ['m59-q1', () => [3, 5], (o) => o === '3 và 5' ? [3, 5] : null],
  ['m59-q2', () => -2, (o) => o === 'Nghiệm kép x = −2' ? -2 : null],
  ['m59-q3', () => -8, (o) => num(o)],
  ['m59-q4', () => [3, -1], (o) => o === '3 và −1' ? [3, -1] : null],
  ['m59-q5', () => 0, (o) => num(o)],
  ['m60-q1', () => 7, (o) => num(o)],
  ['m60-q2', () => -4, (o) => num(o)],
  ['m60-q3', () => 'x² − 7x + 10 = 0', (o) => o, true],
  ['m60-q4', () => 26, (o) => num(o)],
  ['m60-q5', () => 1, (o) => num(o)],
  ['m61-q1', () => 6 * Math.SQRT2, (o) => ({ '2√6': 2 * Math.sqrt(6), '8√3': 8 * Math.sqrt(3), '6√2': 6 * Math.SQRT2, '36√2': 36 * Math.SQRT2 })[o] ?? null],
  ['m61-q2', () => Math.sqrt(3) / 2, (o) => ({ '3/2': 1.5, '√3/2': Math.sqrt(3) / 2, '√3/4': Math.sqrt(3) / 4, '2√3': 2 * Math.sqrt(3) })[o] ?? null],
  ['m61-q3', () => Math.SQRT2 / 2, (o) => ({ '√2': Math.SQRT2, '1/2': 0.5, '2√2': 2 * Math.SQRT2, '√2/2': Math.SQRT2 / 2 })[o] ?? null],
  ['m61-q4', () => 6, (o) => { const n = Number(o); return Number.isFinite(n) ? n : o === '√15' ? Math.sqrt(15) : null; }],
  ['m61-q5', () => 2 * Math.SQRT2, (o) => ({ '8√2': 8 * Math.SQRT2, '4√2': 4 * Math.SQRT2, '2√2': 2 * Math.SQRT2, '2': 2 })[o] ?? null],
  ['m62-q1', () => [2, 1], (o) => o === '(2; 1)' ? [2, 1] : null],
  ['m62-q2', () => [3, 2], (o) => o === '(3; 2)' ? [3, 2] : null],
  ['m62-q3', () => [2, 3], (o) => o === '(2; 3)' ? [2, 3] : null],
  ['m62-q4', () => 0, (o) => num(o)],
  ['m62-q5', () => [3, -1], (o) => o === '(3; −1)' ? [3, -1] : null],
  ['m67-q1', () => 7, (o) => num(o)],
  ['m67-q2', () => 7, (o) => num(o)],
  ['m67-q3', () => 9, (o) => num(o)],
  ['m67-q4', () => 4, (o) => num(o)],
  ['m68-q1', () => 5000, (o) => Number(o.replace(/\D/g, ''))],
  ['m68-q2', () => 16, (o) => num(o)],
  ['m68-q3', () => 54, (o) => Number(o.replace(/[^\d]/g, ''))],
  ['m68-q4', () => 8, (o) => Number(o.replace(/[^\d]/g, ''))],
  ['m68-q5', () => 15, (o) => num(o)],
  // v20 nợ nội dung: parabol (m69) + khối tròn xoay (m70). Đáp án kiểm bằng giá trị số.
  // m69-q1: điểm thuộc y = 2x². Đọc cặp (x; y), kiểm y = 2x².
  ['m69-q1', () => true, (o) => { const m = String(o).replace(/−/g, '-').match(/\(\s*(-?\d+)\s*;\s*(-?\d+)\s*\)/); return m ? Number(m[2]) === 2 * Number(m[1]) ** 2 : null; }],
  ['m69-q2', () => [-2, 2], (o) => { const m = o.match(/-?\d+/g); return o === '−2 và 2' ? [-2, 2] : null; }],
  ['m69-q3', () => 0, (o) => num(o)],
  ['m69-q4', () => [4, 8], (o) => o === '(4; 8)' ? [4, 8] : null],
  ['m69-q5', () => 2, (o) => num(o)],
  ['m70-q1', () => 24, (o) => o === '24π' ? 24 : null],
  ['m70-q2', () => 15, (o) => o === '15π' ? 15 : null],
  ['m70-q3', () => 36, (o) => o === '36π' ? 36 : null],
  ['m70-q4', () => 1570, (o) => Number(o.replace(/\D/g, ''))],
  ['m70-q5', () => 28, (o) => o === '28π' ? 28 : null],
];

let bad = 0;
for (const [id, truth, parse, isText] of CASES) {
  const q = qs[id];
  if (!q) { console.log(`THIẾU ${id}`); bad++; continue; }
  const t = truth();
  const vals = q.options.map(parse);
  const equal = vals.map((v, i) => v !== null && (isText || Array.isArray(t) ? JSON.stringify(v) === JSON.stringify(t) : eq(v, t)));
  const hits = equal.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
  if (hits.length !== 1) { console.log(`LỖI ${id}: ${hits.length} phương án khớp đáp án đúng [${t}]`); bad++; }
  else if (hits[0] !== q.answer) { console.log(`LỖI ${id}: đáp án ghi ${q.answer} nhưng đúng là ${hits[0]}`); bad++; }
  else checked.push(id);
}
const covered = new Set(CASES.map((c) => c[0]));
for (const id of Object.keys(qs)) if (!covered.has(id)) manual.push(id);
console.log(`Kiểm máy: ${checked.length} câu OK · ${bad} lỗi · ${manual.length} câu đọc tay: ${manual.join(' ')}`);
process.exit(bad ? 1 : 0);
