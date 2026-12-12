// Sinh bộ câu hỏi xoay vòng cho event "Vùng đất báu vật", 2 đầu ra từ CÙNG một nguồn:
//   js/vung1-pool.js       — script thường, gán window.VUNG1_POOL + window.VUNG1_PICK (bản 3D & 2D)
//   scripts/vung1-pool.mjs — module cho server (chấm điểm, không tin client)
// Bộ câu mỗi lượt chơi do seed (userId|địa danh|lần thử) quyết định; client và server rút
// ra ĐÚNG một bộ nên client không thể tự chọn câu dễ.
// Chạy lại sau khi thêm nội dung: node scripts/gen-vung1-pool.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { STEPS } = await import(new URL('../js/content.js', import.meta.url));

// Giữ đúng khoá + số câu với REGION_PIECES trong scripts/local-state.mjs.
// Địa danh của vùng 2 có tiền tố v2 để state.regions (khoá phẳng) không đụng vùng 1.
const PLAN = {
  sondoong: { sub: 'math', pieces: 8 },
  sapa: { sub: 'physics', pieces: 7 },
  thanhho: { sub: 'math', pieces: 6 },
  ghenh: { sub: 'physics', pieces: 5 },
  babie: { sub: 'english', pieces: 6 },
  bautrang: { sub: 'math', pieces: 5 },
  v2dongvan: { sub: 'math', pieces: 7 },
  v2mapileng: { sub: 'physics', pieces: 6 },
  v2lungcu: { sub: 'math', pieces: 5 },
  v2vuong: { sub: 'physics', pieces: 6 },
  v2saphin: { sub: 'english', pieces: 5 },
  v3cuchi: { sub: 'math', pieces: 6 },
  v3quangtri: { sub: 'physics', pieces: 5 },
  v3dongloc: { sub: 'english', pieces: 5 },
  v3longbien: { sub: 'physics', pieces: 6 },
  v3pacbo: { sub: 'math', pieces: 5 },
  v4culaocham: { sub: 'math', pieces: 6 },
  v4condao: { sub: 'physics', pieces: 5 },
  v4lyson: { sub: 'math', pieces: 5 },
  v4phuquoc: { sub: 'physics', pieces: 6 },
  v4nhathang: { sub: 'english', pieces: 5 },
  v5hue: { sub: 'math', pieces: 6 },
  v5hoian: { sub: 'physics', pieces: 5 },
  v5myson: { sub: 'math', pieces: 5 },
  v5baidinh: { sub: 'english', pieces: 6 },
  v5ponagar: { sub: 'physics', pieces: 5 },
  v6wall: { sub: 'math', pieces: 6 },
  v6colosseum: { sub: 'physics', pieces: 5 },
  v6machu: { sub: 'math', pieces: 6 },
  v6giza: { sub: 'physics', pieces: 5 },
  v6eiffel: { sub: 'english', pieces: 6 },
};
const POOL_SIZE = 24;   // 3–5 bộ khác nhau mỗi địa danh: chơi lại không gặp lại bộ cũ

// Câu đang dùng trong js/vung-data.js — ưu tiên giữ để không mất bộ đố đã duyệt tay.
const legacy = new Set();
const dataSrc = readFileSync(new URL('../js/vung-data.js', import.meta.url), 'utf8');
for (const m of dataSrc.matchAll(/\{q:'((?:[^'\\]|\\.)*)'/g)) legacy.add(m[1].replace(/\\'/g, "'"));

const ok = (q) => {
  if (!q.q || !q.why) return false;
  if (q.q.length < 12 || q.q.length > 170) return false;
  if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 4) return false;
  if (/passage/i.test(q.q) || /^\[/.test(q.q)) return false;
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) return false;
  return true;
};

const usedText = new Set();
const usedId = new Set();
const out = {};
for (const [id, p] of Object.entries(PLAN)) {
  const candidates = [];
  for (const step of STEPS[p.sub]) for (const q of step.questions || []) if (!step.hidden && ok(q) && !usedId.has(q.id)) candidates.push(q);
  const fresh = candidates.filter((q) => !usedText.has(q.q.toLowerCase()));
  const picked = [];
  const take = (q) => { picked.push(q); usedId.add(q.id); usedText.add(q.q.toLowerCase()); };
  for (const q of fresh) if (legacy.has(q.q) && picked.length < POOL_SIZE) take(q);
  const rest = fresh.filter((q) => !picked.includes(q));
  for (let i = 0; picked.length < POOL_SIZE && i < rest.length; i++) {
    const q = rest[Math.floor(i * rest.length / POOL_SIZE)];
    if (q && !picked.includes(q)) take(q);
  }
  for (const q of rest) { if (picked.length >= POOL_SIZE) break; if (!picked.includes(q)) take(q); }
  // Cạn câu của môn (vùng thêm sau, ngân hàng câu có hạn): lấy lại câu đã dùng ở địa danh
  // khác thay vì vỡ build. Chỉ chạy khi thiếu `pieces`, nên bộ câu vùng cũ giữ nguyên.
  if (picked.length < p.pieces) {
    const any = [];
    for (const step of STEPS[p.sub]) for (const q of step.questions || []) if (!step.hidden && ok(q)) any.push(q);
    for (const q of any) { if (picked.length >= POOL_SIZE) break; if (!picked.includes(q)) picked.push(q); }
    if (picked.length < p.pieces) throw new Error(`${id}: chỉ có ${picked.length} câu, cần ${p.pieces}`);
  }
  out[id] = { sub: p.sub, pieces: p.pieces, qs: picked };
}

// Ngân hàng Vật lý không đủ cho 12 địa danh nên cùng một câu có thể nằm ở nhiều địa danh.
// Điều đó chấp nhận được; điều KHÔNG chấp nhận được là cùng một id mà nội dung khác nhau:
// scripts/local-state.mjs tra đáp án qua QUESTION_INDEX (Map theo id, bản sau đè bản trước),
// nên lệch một chữ là địa danh kia bị chấm bằng đáp án của bản còn lại.
const byId = new Map();
for (const [region, v] of Object.entries(out)) for (const q of v.qs) {
  const sig = JSON.stringify([q.q, q.options, q.answer, q.why]);
  const prev = byId.get(q.id);
  if (!prev) byId.set(q.id, { region, sig });
  else if (prev.sig !== sig) throw new Error(`id ${q.id} xuất hiện ở ${prev.region} và ${region} với nội dung khác nhau`);
}

const qLine = (x) => `  {id:${JSON.stringify(x.id)},q:${JSON.stringify(x.q)},a:${JSON.stringify(x.options)},i:${x.answer},why:${JSON.stringify(x.why)}}`;
const body = (indent) => Object.entries(out).map(([id, v]) =>
  `${indent}${id}: {\n${indent}  sub: '${v.sub}', pieces: ${v.pieces},\n${indent}  qs: [\n${v.qs.map((x) => indent + '  ' + qLine(x).trim()).join(',\n')}\n${indent}  ]\n${indent}}`).join(',\n');

// Cùng một thuật toán ở cả 2 đầu: đổi là đổi cả 2, nếu không server chấm sai bộ.
const PICKER = `
// Rút bộ câu chơi được: seed = userId + '|' + địa danh + '|' + số lần đã thử.
// PHẢI khớp từng dòng với scripts/vung1-pool.mjs (server chấm bằng đúng bộ này).
function vung1seed(s) {
  var h = 2166136261 >>> 0;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function vung1shuffle(ids, seed) {
  var a = vung1seed(seed), out = ids.slice();
  function rnd() {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var tmp = out[i]; out[i] = out[j]; out[j] = tmp; }
  return out;
}
function vung1pick(pool, count, seed) { return vung1shuffle(pool, seed).slice(0, count); }
`;

const client = `// SINH TỰ ĐỘNG bởi scripts/gen-vung1-pool.mjs — đừng sửa tay.
// Bộ câu hỏi xoay vòng của event "Vùng đất báu vật", lấy từ ngân hàng câu hỏi của app.
// Mỗi lượt chơi rút "pieces" câu theo seed; server chấm lại bằng id (scripts/local-state.mjs).
// Sửa nội dung thì chạy lại: node scripts/gen-vung1-pool.mjs
window.VUNG1_POOL = {
${body('  ')}
};
${PICKER}
window.VUNG1_PICK = function (ids, count, seed) { return vung1pick(ids, count, seed); };
`;
writeFileSync(new URL('../js/vung1-pool.js', import.meta.url), client);

const server = `// SINH TỰ ĐỘNG bởi scripts/gen-vung1-pool.mjs — đừng sửa tay.
// Bản server của js/vung1-pool.js: chấm điểm vùng đất, không tin bộ câu client gửi.
export const VUNG1_POOL = {
${body('  ')}
};
${PICKER}
export const regionOf = (id) => { const m = /^v(\\d)/.exec(String(id)); return VUNG1_POOL[id] ? (m ? 'v' + m[1] : 'v1') : ''; };
export const regionSeed = (userId, id, tries) => \`\${userId}|\${id}|\${Math.max(0, Math.floor(Number(tries) || 0))}\`;
export const regionSet = (userId, id, tries) => {
  const pool = VUNG1_POOL[id];
  if (!pool) return [];
  return vung1pick(pool.qs.map((q) => q.id), pool.pieces, regionSeed(userId, id, tries));
};
export const REGION_PASS = 0.7;
export const passMark = (total) => Math.ceil(total * REGION_PASS);
`;
writeFileSync(new URL('./vung1-pool.mjs', import.meta.url), server);

const total = Object.values(out).reduce((n, v) => n + v.qs.length, 0);
console.log(`vung1-pool: ${total} câu`, Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.qs.length])));
