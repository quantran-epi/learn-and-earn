// Kiểm BẰNG CÁCH GIẢI LẠI: thay từng phương án vào đề, câu nào chỉ đúng một phương án mới qua.
//
// Vì sao cần: m39-q4 từng có đề √(x + 5) = 3 mà đáp án đúng (x = 4) không nằm trong 4
// phương án — answer trỏ "x = 25" (√30 ≠ 3). Mọi test khác đều qua: đủ 4 phương án, answer
// trong khoảng 0..3, snapshot khớp. Chỉ có GIẢI LẠI mới bắt được.
//
// Cách làm: đọc biểu thức từ đề, đổi sang JS, quét x trên lưới để lấy tập nghiệm thật,
// rồi so với từng phương án. Đúng yêu cầu "đáp án đúng phải nằm trong phương án VÀ đúng
// về mặt toán". Câu nào không parse được thì in ra để đọc tay (không fail).
import assert from 'node:assert/strict';
import { STEPS } from '../js/content.js';

const uniq = (s) => String(s).replace(/[−–]/g, '-').replace(/\s+/g, ' ').trim();

// Đổi một biểu thức tiếng Việt sang JS: x² → x**2, √(...) → Math.sqrt(...), 2x → 2*x.
const toJs = (raw) => {
  let t = uniq(raw);
  t = t.replace(/√\s*\(([^()]*)\)/g, 'Math.sqrt($1)').replace(/√\s*([a-z0-9.]+)/g, 'Math.sqrt($1)');
  t = t.replace(/x²/g, 'x**2').replace(/²/g, '**2');
  t = t.replace(/·/g, '*').replace(/\//g, '/');
  t = t.replace(/(\d)\s*x/g, '$1*x').replace(/(\d)\s*\(/g, '$1*(');
  t = t.replace(/\)\s*\(/g, ')*(').replace(/x\s*\(/g, 'x*(').replace(/\)\s*x/g, ')*x');
  t = t.replace(/(\d)\s*([a-z])/g, '$1*$2');
  return t;
};

const compile = (src) => {
  const cleaned = String(src).replace(/[.,;:]\s*$/, '').trim();
  try { return new Function('x', 'y', `"use strict"; return (${cleaned});`); } catch { return null; }
};

// Tách đề thành "vế trái  OP  vế phải". Trả null nếu không nhận dạng được.
function parseRelation(stem) {
  let s = uniq(stem)
    .replace(/^Giải (bất )?phương trình\s*/i, '')
    .replace(/^Giải\s*/i, '')
    .replace(/\s*\(căn chỉ trên x\)\s*/i, '')
    .replace(/[.?…]+\s*$/, '')
    .trim();
  const m = s.match(/^(.+?)\s*(≤|≥|<=|>=|<|>|=)\s*(.+)$/);
  if (!m) return null;
  return { lhs: m[1], op: m[2], rhs: m[3] };
}

const OPS = {
  '=': (a, b) => Math.abs(a - b) < 1e-6,
  '<': (a, b) => a < b - 1e-9, '>': (a, b) => a > b + 1e-9,
  '≤': (a, b) => a <= b + 1e-9, '>=': (a, b) => a >= b - 1e-9,
  '>=': (a, b) => a >= b - 1e-9, '<=': (a, b) => a <= b + 1e-9,
  '≥': (a, b) => a >= b - 1e-9, '<=': (a, b) => a <= b + 1e-9,
};

// Tập nghiệm thật trên lưới; bỏ qua x làm biểu thức không xác định (chia 0, căn âm).
const GRID = [];
for (let i = -10000; i <= 10000; i += 5) GRID.push(i / 100);   // -100 .. 100, bước 0,05

function truthSet(lhs, op, rhs) {
  const L = compile(toJs(lhs)); const R = compile(toJs(rhs));
  if (!L || !R) return null;
  const f = OPS[op];
  const set = new Map();
  let evaluated = 0;
  for (const x of GRID) {
    let v;
    try { v = f(L(x), R(x)); evaluated++; } catch { continue; }
    if (v === true) set.set(x, true);
  }
  // Không xác định ở đâu cả, hoặc nghiệm thoả ở hầu hết lưới mà vế bị lỗi ở phần còn lại
  // ⇒ coi như không giải được, KHÔNG kết luận "mọi phương án đúng".
  if (!evaluated) return null;
  // Tập thoả rỗng có thể là "vô nghiệm" thật (hợp lệ) — vẫn trả về map rỗng, nhưng
  // KHÔNG được dùng để kết luận "mọi phương án đúng"; sameSet lo phần đó.
  if (!set.size && op !== '=') return null;
  if (evaluated < GRID.length * 0.5) return null;
  return set;
}

// Phương án → tập nghiệm. Hỗ trợ "x = a", "a", "a < x < b", "x < a hoặc x > b", "mọi x", "vô nghiệm".
function optionSet(opt) {
  const t = uniq(opt).replace(/^x\s*=\s*/, '');
  const out = new Map();
  const fill = (pred) => { for (const x of GRID) { try { if (pred(x)) out.set(x, true); } catch { /* bỏ */ } } };
  if (/^mọi x$/i.test(t)) { fill(() => true); return out; }
  if (/^vô nghiệm$/i.test(t)) return out;
  if (/^vô số nghiệm$/i.test(t)) { fill(() => true); return out; }
  // nhiều mệnh đề nối bằng "hoặc"
  const parts = t.split(/\s+hoặc\s+/).map((p) => p.trim()).filter(Boolean);
  for (const p of parts) {
    // dạng kẹp: a < x < b
    let m = p.match(/^(-?[\d.,]+)\s*(<|≤|<=)\s*x\s*(<|≤|<=)\s*(-?[\d.,]+)$/);
    if (m) {
      const lo = Number(m[1].replace(',', '.')), hi = Number(m[4].replace(',', '.'));
      fill((x) => x > lo && x < hi); continue;
    }
    m = p.match(/^(-?[\d.,]+)\s*(<|≤|<=|>|≥|>=)\s*(-?[\d.,]+)$/);
    if (m) { // so sánh số với số: không phải phương án theo x → bỏ qua
      continue;
    }
    m = p.match(/^x\s*(<|≤|<=|>|≥|>=)\s*(-?[\d.,]+)$/);
    if (m) {
      const v = Number(m[2].replace(',', '.'));
      const op = m[1];
      const pred = (x) => (op === '<' || op === '≤' || op === '<=' ? (op === '<' ? x < v : x <= v) : (op === '>' ? x > v : x >= v));
      fill(pred); continue;
    }
    const n = Number(t.replace(',', '.'));
    if (Number.isFinite(n)) { fill((x) => Math.abs(x - n) < 1e-6); continue; }
    // phân số dạng a/b
    const fr = t.match(/^(-?\d+)\s*\/\s*(\d+)$/);
    if (fr) { const v = Number(fr[1]) / Number(fr[2]); fill((x) => Math.abs(x - v) < 1e-6); continue; }
    return null;   // không parse được phương án
  }
  return out;
}

const sameSet = (a, b) => {
  if (!a || !b) return false;
  if (!a.size && !b.size) return false;   // hai tập rỗng: không kết luận
  for (const x of GRID) if (!!a.get(x) !== !!b.get(x)) return false;
  return true;
};

const failures = [];
let solved = 0, skipped = [];

for (const step of STEPS.math) {
  for (const q of step.questions) {
    const rel = parseRelation(q.q);
    if (!rel) { continue; }
    if (/[{;]/.test(rel.lhs) || /[{;]/.test(rel.rhs)) { skipped.push(`${q.id} (hệ phương trình)`); continue; }
    const truth = truthSet(rel.lhs, rel.op, rel.rhs);
    if (!truth) { skipped.push(`${q.id} (không parse)`); continue; }
    const sets = q.options.map(optionSet);
    if (sets.some((s) => s === null)) { skipped.push(`${q.id} (phương án lạ)`); continue; }
    const match = sets.map((s) => sameSet(s, truth).valueOf());
    const hits = match.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
    if (hits.length !== 1) { failures.push(`${q.id}: ${hits.length} phương án đúng về mặt toán — "${q.q}" [${q.options.join(' | ')}]`); continue; }
    if (hits[0] !== q.answer) { failures.push(`${q.id}: đáp án ghi "${q.options[q.answer]}" nhưng giải ra "${q.options[hits[0]]}" — "${q.q}"`); continue; }
    solved++;
  }
}

// Hệ phương trình: thử cạn (x, y) nguyên trong [-50, 50] rồi so với phương án.
const gcdSafe = (s) => uniq(s).replace(/^\{|\}$/g, '').split(';').map((p) => p.trim()).filter(Boolean);
for (const step of STEPS.math) {
  for (const q of step.questions) {
    const m = uniq(q.q).match(/^Giải hệ\s*\{(.+?)\}\.\s*Tìm\s*([xy])/i);
    if (!m) continue;
    const eqs = gcdSafe(m[1]).map((e) => {
      const r = e.match(/^(.+?)\s*=\s*(.+)$/);
      return r ? { lhs: compile(toJs(r[1])), rhs: compile(toJs(r[2])) } : null;
    });
    if (eqs.some((e) => !e || !e.lhs || !e.rhs)) { skipped.push(`${q.id} (hệ không parse)`); continue; }
    const sols = [];
    for (let xi = -100; xi <= 100; xi++) {
      for (let yi = -100; yi <= 100; yi++) {
        const x = xi / 4, y = yi / 4;   // lưới 0,25 để bắt được nghiệm phân số
        try {
          // lhs/rhs nhận (x, y) nếu biểu thức có y; hàm chỉ-x thì gọi với x.
          const call = (fn, X, Y) => { try { return fn(X, Y); } catch { return fn(X); } };
          if (eqs.every((e) => Math.abs(call(e.lhs, x, y) - call(e.rhs, x, y)) < 1e-9)) sols.push(Math.round((m[2].toLowerCase() === 'x' ? x : y) * 1000) / 1000);
        } catch { /* bỏ */ }
      }
    }
    const uniqSols = [...new Set(sols)];
    if (uniqSols.length !== 1) { failures.push(`${q.id}: hệ có ${uniqSols.length} nghiệm — "${q.q}"`); continue; }
    const want = uniqSols[0];
    const hits = q.options.map((o, i) => (Number(uniq(o).replace(',', '.')) === want ? i : -1)).filter((i) => i >= 0);
    if (hits.length !== 1) { failures.push(`${q.id}: ${hits.length} phương án khớp nghiệm ${want} — "${q.q}"`); continue; }
    if (hits[0] !== q.answer) { failures.push(`${q.id}: đáp án ghi "${q.options[q.answer]}" nhưng hệ cho ${m[2]} = ${want}`); continue; }
    solved++;
  }
}

for (const f of failures) console.log('LỖI ' + f);
console.log(`Giải lại: ${solved} câu khớp · ${failures.length} lỗi · bỏ qua ${skipped.length} (${skipped.slice(0, 6).join(', ')}${skipped.length > 6 ? '…' : ''})`);
assert.equal(failures.length, 0, `${failures.length} câu có đáp án sai về mặt toán`);
