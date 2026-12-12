// "Đại số tương tác" — sinh đề + chấm điểm phía server, lớp 9 GDPT 2018.
//
// Nguyên tắc:
// - Đề sinh TẤT ĐỊNH theo seed (userId + ngày + lượt): cùng seed = cùng đề, reload không đổi.
// - Đáp án + lời giải NẰM Ở SERVER. Client chỉ nhận đề + thanh kéo/phương án.
// - Mỗi câu một DẠNG; mỗi lượt ≥ 3 dạng khác nhau (sếp chốt).
// - Dung sai khai báo theo dạng ở TYPE_TOL; test biên ±dung sai nằm trong selftest.
// - 30 chữ ký đề gần nhất của user bị né (state.mathAlgebra.recent).

// Thời gian mỗi câu (ms) — dài hơn game chữ vì phải đọc đề tiếng Việt + nhìn đồ thị +
// kéo slider dò giá trị; dạng hệ PT còn phải khớp 2 thanh cùng lúc (sếp chốt 2026-12-12).
export const LEVELS = {
  easy: { name: 'Dễ', rounds: 5, ms: 75000, points: 15 },
  medium: { name: 'Trung bình', rounds: 5, ms: 45000, points: 20 },
  hard: { name: 'Khó', rounds: 5, ms: 30000, points: 30 },
  super: { name: 'Siêu cấp', rounds: 5, ms: 25000, points: 50 },
};

// Dạng cần thêm thời gian: hệ 2 phương trình phải khớp HAI thanh kéo cùng lúc.
// Một hằng số duy nhất — không rải if-else theo từng câu.
export const TYPE_EXTRA_MS = { system: 30000 };
export const msFor = (level, type) => LEVELS[level].ms + (TYPE_EXTRA_MS[type] || 0);

export const TYPES = ['parabola', 'vertex', 'system', 'roots', 'graph'];

// Dung sai chấm theo dạng. Câu trả lời bằng thanh kéo có bước rời rạc:
// - parabola: bước 0,05 ⇒ dung sai 0,024 (nhỏ hơn NỬA bước) để giá trị kề bên LUÔN sai.
//   Chỉ để bù sai số dấu phẩy động khi browser trả 0,2500000000000001.
// - các dạng còn lại dùng bước nguyên/1000 nên dung sai 0.
export const TYPE_TOL = { parabola: 0.024, vertex: 0, system: 0, roots: 0, graph: 0 };
export const RECENT_MAX = 30;
const ROUNDS_DISTINCT_MIN = 3;   // số dạng tối thiểu trong một lượt

// ---------- PRNG tất định ----------
export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const intIn = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1));
const pickOf = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
const shuffle = (rnd, arr) => arr.map((v) => [rnd(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);

// ---------- Định dạng số kiểu Việt Nam ----------
const vn = (n) => {
  const r = Math.round(n * 100) / 100;
  return String(r).replace('.', ',').replace(/^-/, '−');
};
// "x² + 3x − 4": bỏ hạng tử bằng 0 để đề không hiện "+ 0".
const poly2 = (b, c) => `x²${b ? ` ${signed(b)}x` : ''}${c ? ` ${signed(c)}` : ''}`;
const polyFn = (a, b, c) => {
  const aTxt = a === 1 ? '' : a === -1 ? '−' : vn(a);
  return `y = ${aTxt}x²${b ? ` ${signed(b)}x` : ''}${c ? ` ${signed(c)}` : ''}`;
};
const vnd = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';
const signed = (n) => (n < 0 ? `− ${vn(-n)}` : `+ ${vn(n)}`);

// ---------- Sinh từng dạng ----------
// ① Parabol qua điểm: y = ax², tìm a để đồ thị qua B(x0; y0), y0 = a·x0².
// Chọn a trên lưới 0,05 và y0 phải gọn (≤2 chữ số thập phân) để đề đẹp.
function genParabola(rnd) {
  const cands = [];
  for (let k = 1; k <= 40; k++) {                       // a = k/20 ⇒ 0,05 … 2
    const a = k / 20;
    for (const x0 of [2, 3]) {                          // x0 = 1 thì a = y0 luôn — quá dễ, bỏ
      for (const sgn of [1, -1]) {
        const y0 = sgn * a * x0 * x0;
        if (Math.abs(y0) > 6 || Math.abs(y0) < 0.5) continue;
        if (Math.round(y0 * 100) !== y0 * 100) continue;  // tránh số lẻ quá 2 chữ số
        cands.push({ a: sgn * a, x0, y0 });
      }
    }
  }
  const c = pickOf(rnd, cands);
  // Giá trị khởi tạo của thanh kéo KHÔNG được trùng đáp án (tránh "mở ra đã đúng").
  const init = Math.abs(c.a - 1) < 1e-9 ? -1 : 1;
  return {
    type: 'parabola',
    prompt: `Cần đi qua điểm **B(${c.x0}; ${vn(c.y0)})** — tìm hệ số a của **y = ax²**.`,
    control: { kind: 'slider', id: 'a', label: 'a =', min: -2, max: 2, step: 0.05, value: init },
    figure: { kind: 'parabola', x0: c.x0, y0: c.y0, span: Math.max(2.5, Math.ceil(Math.max(Math.abs(c.x0), Math.abs(c.y0)) * 2) / 2) },
    answer: c.a,
    answerText: `a = ${vn(c.a)}`,
    why: `Thay B(${c.x0}; ${vn(c.y0)}) vào y = ax²: ${vn(c.y0)} = a·${c.x0}² = ${c.x0 * c.x0}a, nên a = ${vn(c.a)}.`,
    sig: `parabola:${c.x0}:${vn(c.y0)}:${vn(c.a)}`,
  };
}

// ② Đỉnh & trục đối xứng: y = ax² + bx + c có đỉnh trên đường x = m ⇒ b = −2am.
function genVertex(rnd) {
  const a = pickOf(rnd, [1, 1, 2, -1]);                 // a = 1 là ca chuẩn lớp 9; 2/-1 để đa dạng
  const m = pickOf(rnd, [-4, -3, -2, -1, 1, 2, 3, 4]);
  const c = intIn(rnd, 0, 3);
  const b = -2 * a * m;
  if (Math.abs(b) > 8) return genVertex(rnd);
  // KHÔNG in b ra đề — in b ra là lộ đáp án. Giữ b dưới dạng ký hiệu "bx".
  const aTxt = a === 1 ? '' : a === -1 ? '−' : vn(a);
  const eq = `y = ${aTxt}x² + bx${c ? ` ${signed(c)}` : ''}`;
  // Thanh kéo khởi tạo khác đáp án.
  const initB = b === 0 ? 2 : 0;
  return {
    type: 'vertex',
    prompt: `Parabol **${eq}** có đỉnh nằm trên đường thẳng **x = ${vn(m)}**. Tìm hệ số b.`,
    control: { kind: 'slider', id: 'b', label: 'b =', min: -8, max: 8, step: 1, value: initB },
    figure: { kind: 'vertex', a, c, m, span: Math.max(3, Math.ceil(Math.max(Math.abs(m), Math.abs(b) / 2) * 2) / 2) },
    answer: b,
    answerText: `b = ${vn(b)}`,
    why: `Đỉnh của y = ax² + bx + c có hoành độ −b/(2a). Với a = ${vn(a)} và đỉnh trên x = ${vn(m)}: −b/(2·${vn(a)}) = ${vn(m)} ⇒ b = ${vn(b)}.`,
    sig: `vertex:${a}:${m}:${c}`,
  };
}

// ③ Hệ hai phương trình bậc nhất (bài toán mua bút & vở). Giá đều là bội 1 000đ.
function genSystem(rnd) {
  const coefs = [[3, 2, 2, 3], [2, 3, 3, 2], [4, 1, 1, 3], [5, 2, 2, 3]];
  const [p1, v1, p2, v2] = pickOf(rnd, coefs);
  const pen = intIn(rnd, 5, 15) * 1000;
  const book = intIn(rnd, 5, 20) * 1000;
  if (pen === book) return genSystem(rnd);              // tránh đề "hai giá bằng nhau" mất hay
  const t1 = p1 * pen + v1 * book;
  const t2 = p2 * pen + v2 * book;
  const det = p1 * v2 - p2 * v1;
  if (det === 0) return genSystem(rnd);
  if (t1 === t2) return genSystem(rnd);                 // hai hoá đơn cùng số tiền = đề gây nhiễu vô ích
  return {
    type: 'system',
    prompt: `Một cây bút và một quyển vở giá bao nhiêu?\n${p1} bút + ${v1} vở = **${vnd(t1)}**\n${p2} bút + ${v2} vở = **${vnd(t2)}**`,
    control: {
      kind: 'two-sliders',
      sliders: [
        { id: 'pen', label: 'bút', min: 5000, max: 20000, step: 1000, value: 9000, format: 'vnd' },
        { id: 'book', label: 'vở', min: 5000, max: 20000, step: 1000, value: 9000, format: 'vnd' },
      ],
    },
    answer: { pen, book },
    answerText: `bút ${vnd(pen)}, vở ${vnd(book)}`,
    why: `Giải hệ ${p1}p + ${v1}v = ${Math.round(t1 / 1000)} 000 và ${p2}p + ${v2}v = ${Math.round(t2 / 1000)} 000 được bút ${vnd(pen)}, vở ${vnd(book)}.`,
    sig: `system:${p1},${v1}:${p2},${v2}:${pen}:${book}`,
  };
}

// ④ Nghiệm phương trình bậc hai: hai nghiệm nguyên r1 < r2 ⇒ x² − (r1+r2)x + r1r2 = 0.
function genRoots(rnd) {
  const r1 = intIn(rnd, -8, 3);
  const r2 = r1 + intIn(rnd, 1, 6);
  if (r2 > 8) return genRoots(rnd);
  const S = r1 + r2, P = r1 * r2;
  const eq = `${poly2(-S, P)} = 0`;
  const isRoot = (x) => x * x - S * x + P === 0;
  const keyOf = (a, b) => [a, b].sort((x, y) => x - y).join(',');
  const correctKey = keyOf(r1, r2);
  // Nhiễu: chỉ nhận cặp mà CẢ HAI đều không phải nghiệm (nếu một cái là nghiệm thì đề
  // thành "có 2 đáp án đúng"). Sinh từ các biến thể quanh nghiệm thật + nhiễu ngẫu nhiên.
  const bank = [
    [-r1, -r2], [r1, -r2], [-r1, r2], [S, P], [r1 + 1, r2 + 1], [r1 - 1, r2 - 1],
    [r1, r1], [r2, r2], [r1 + 2, r2 - 2], [-S, -P],
  ];
  for (let i = 0; i < 12; i++) bank.push([intIn(rnd, -9, 9), intIn(rnd, -9, 9)]);
  const seen = new Set([correctKey]);
  const wrong = [];
  for (const [a, b] of bank) {
    if (wrong.length >= 3) break;
    if (a === b) continue;                       // đề không có nghiệm kép
    const k = keyOf(a, b);
    if (seen.has(k)) continue;
    if (isRoot(a) || isRoot(b)) continue;        // cặp có nghiệm ⇒ phương án nhiễu SAI KHÔNG rõ ràng
    seen.add(k);
    wrong.push({ a, b, none: false, correct: false });
  }
  // Thiếu nhiễu số thì dùng "vô nghiệm" (đúng là nhiễu vì phương trình có nghiệm), chỉ 1 lần.
  while (wrong.length < 3) wrong.push({ none: true, correct: false });
  const opts = shuffle(rnd, [{ a: r1, b: r2, none: false, correct: true }, ...wrong]);
  const labelled = opts.map((o, i) => ({
    key: String.fromCharCode(65 + i),
    text: o.none ? 'Phương trình vô nghiệm' : `x₁ = ${vn(o.a)}, x₂ = ${vn(o.b)}`,
  }));
  const fac = (r) => (r === 0 ? 'x' : `(x ${signed(-r)})`);
  return {
    type: 'roots',
    prompt: `Phương trình **${eq}** có nghiệm là:`,
    control: { kind: 'choice', options: labelled },
    answer: opts.findIndex((o) => o.correct),
    answerText: `x₁ = ${vn(r1)}, x₂ = ${vn(r2)}`,
    why: `Phân tích: ${poly2(-S, P)} = ${fac(r1)}${fac(r2)}, nên x = ${vn(r1)} hoặc x = ${vn(r2)}.`,
    sig: `roots:${r1}:${r2}`,
  };
}

// ⑤ Đọc đồ thị: y = ax² + c, cho hoành độ x0, tìm tung độ. a, c, x0 chọn để đáp án nguyên.
function genGraph(rnd) {
  const a = pickOf(rnd, [-3, -2, -1, -0.5, 0.5, 1, 2, 3]);
  const c = intIn(rnd, -4, 4);
  const x0 = pickOf(rnd, [-4, -3, -2, -1, 1, 2, 3, 4]);
  const y = a * x0 * x0 + c;
  if (!Number.isInteger(y)) return genGraph(rnd);
  if (Math.abs(y) > 8) return genGraph(rnd);
  const fn = polyFn(a, 0, c);
  // Điểm M khởi tạo ở y khác đáp án (nếu đáp án = 0 thì bắt đầu ở 0,5).
  const initY = y === 0 ? 0.5 : 0;
  return {
    type: 'graph',
    prompt: `Điểm **M** trên đồ thị **${fn}** có hoành độ **x = ${vn(x0)}**. Tung độ của M là bao nhiêu?`,
    control: { kind: 'slider', id: 'y', label: 'y =', min: -8, max: 8, step: 0.5, value: initY },
    figure: { kind: 'graph', a, c, x0, span: Math.max(3, Math.ceil(Math.max(Math.abs(x0), Math.abs(y)) * 2) / 2) },
    answer: y,
    answerText: `M(${vn(x0)}; ${vn(y)})`,
    why: c === 0
      ? `Thay x = ${vn(x0)} vào ${fn}: y = ${vn(a)}·(${vn(x0)})² = ${vn(y)}.`
      : `Thay x = ${vn(x0)} vào ${fn}: y = ${vn(a * x0 * x0)} ${signed(c)} = ${vn(y)}.`,
    sig: `graph:${vn(a)}:${c}:${x0}:${y}`,
  };
}

const GENERATORS = { parabola: genParabola, vertex: genVertex, system: genSystem, roots: genRoots, graph: genGraph };

// ---------- Sinh một lượt ----------
// `recent`: Set chữ ký 30 đề gần nhất của user — né nếu còn lựa chọn khác.
export function generateRun({ seed, level = 'easy', recent = [] }) {
  const lv = LEVELS[level];
  if (!lv) throw new Error('Mức không hợp lệ');
  const rnd = mulberry32(hashSeed(String(seed)));
  const recentSet = new Set(Array.isArray(recent) ? recent : []);
  // Chọn thứ tự dạng: ≥3 dạng khác nhau trong 5 câu, phần còn lại lấp ngẫu nhiên.
  const base = shuffle(rnd, TYPES).slice(0, ROUNDS_DISTINCT_MIN);
  const seq = [...base];
  while (seq.length < lv.rounds) seq.push(pickOf(rnd, TYPES));
  const rounds = [];
  for (let i = 0; i < lv.rounds; i++) {
    const type = seq[i];
    let q = GENERATORS[type](rnd);
    // Né 30 đề gần nhất: thử lại tối đa 20 lần với chính generator đó.
    for (let t = 0; t < 20 && recentSet.has(q.sig); t++) q = GENERATORS[type](rnd);
    recentSet.add(q.sig);
    rounds.push({ i, ...q, id: `${type}-${i}` });
  }
  return { level, rounds, ms: lv.ms, points: lv.points };
}

// ---------- Chấm ----------
const near = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol + 1e-9;

export function gradeRound(round, payload) {
  if (!round) return { correct: false, code: 'noround' };
  const tol = TYPE_TOL[round.type] ?? 0;
  if (round.type === 'system') {
    const answer = round.answer;
    const pen = Number(payload && payload.pen);
    const book = Number(payload && payload.book);
    const correct = near(pen, answer.pen, tol) && near(book, answer.book, tol);
    return { correct };
  }
  if (round.type === 'roots') {
    const sel = payload && payload.choice;
    const correct = Number.isInteger(Number(sel)) && Number(sel) === round.answer;
    return { correct };
  }
  // 3 dạng thanh kéo một giá trị
  const v = payload && payload.value;
  return { correct: near(Number(v), Number(round.answer), tol) };
}

// Bản cho client: bỏ answer / why / sig / cờ correct của phương án.
export function publicRound(round) {
  if (!round) return null;
  const { answer, why, answerText, sig, ...rest } = round;   // figure ở lại: chỉ số liệu ĐÃ công khai
  const control = rest.control.kind === 'choice'
    ? { ...rest.control, options: rest.control.options.map((o) => ({ key: o.key, text: o.text })) }
    : rest.control;
  return { ...rest, control };
}

// Chữ ký của một lượt để lưu vào state (né lặp cho lượt sau).
export const sigsOf = (run) => (run && Array.isArray(run.rounds) ? run.rounds.map((r) => r.sig) : []);

// ---------- State + luật lượt (giống 3 minigame: trừ lượt lúc BẮT ĐẦU, hạn chốt
// tại lúc server NHẬN request) ----------
export const ALGEBRA_ID = 'algebra';
export const DAILY = 2;
const DAY_MS = 86_400_000;
const vnToday = (ts) => new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);

export function algebraOf(state, now = Date.now()) {
  const day = vnToday(now);
  let c = isObj(state.algebra) ? state.algebra : null;
  if (!c || c.day !== day) { c = { day, used: 0, bonus: 0, run: null, recent: Array.isArray(c?.recent) ? c.recent : [] }; state.algebra = c; }
  c.used = num(c.used); c.bonus = num(c.bonus);
  c.recent = Array.isArray(c.recent) ? c.recent.filter((s) => typeof s === 'string').slice(-RECENT_MAX) : [];
  if (!isObj(c.run)) c.run = null;
  return c;
}

export const turnsLeftOf = (state, now = Date.now()) => {
  const c = algebraOf(state, now);
  return Math.max(0, DAILY + c.bonus - c.used);
};

export const msLeft = (run, now = Date.now()) => (run ? Math.max(0, num(run.deadlineAt) - now) : 0);

// Bắt đầu lượt. Ném lỗi có `code` để route dịch. `withCard`: hết lượt ngày thì tiêu 1 thẻ.
export function startRun(state, level, now = Date.now(), opts = {}) {
  const lv = LEVELS[level];
  if (!lv) { const e = new Error('Mức không hợp lệ'); e.code = 'level'; throw e; }
  const c = algebraOf(state, now);
  if (c.run && now <= num(c.run.deadlineAt)) return { run: c.run, resumed: true, card: false };
  let card = false;
  if (turnsLeftOf(state, now) <= 0) {
    if (!opts.withCard) { const e = new Error('Hết lượt hôm nay'); e.code = 'turns'; throw e; }
    opts.takeCard(state);                             // ném 'nocards' khi không đủ
    card = true;
  }
  const seed = `${opts.userId || ''}|${c.day}|${num(c.used) + num(c.bonus)}|${level}`;
  const gen = generateRun({ seed, level, recent: c.recent });
  const run = {
    id: `alg-${now.toString(36)}-${Math.floor(Math.random() * 1296).toString(36)}`,
    level, idx: 0, rounds: gen.rounds, card,
    startedAt: now, deadlineAt: now + msFor(level, gen.rounds[0].type), budgetMs: msFor(level, gen.rounds[0].type),
    // Lượt mua bằng thẻ không ăn lượt ngày (giống 3 game kia).
  };
  if (!card) c.used += 1;
  c.run = run;
  c.recent = [...c.recent, ...sigsOf(run)].slice(-RECENT_MAX);
  return { run, resumed: false, card };
}

// Trả lời câu hiện tại. Sai trong hạn: cho làm lại chính câu đó, hạn KHÔNG đổi.
// Đúng câu cuối ⇒ thắng, cộng điểm MỘT lần (run bị xoá nên gọi lại không cộng đôi).
export function submit(state, payload, now = Date.now()) {
  const c = algebraOf(state, now);
  const r = c.run;
  if (!r) { const e = new Error('Chưa có lượt nào đang chơi'); e.code = 'norun'; throw e; }
  if (now > num(r.deadlineAt)) {
    c.run = null;
    const e = new Error('Hết giờ — lượt này thua'); e.code = 'timeout';
    throw e;
  }
  const round = r.rounds[r.idx];
  const out = gradeRound(round, payload);
  if (!out.correct) return { ok: true, correct: false, idx: r.idx, rounds: r.rounds.length };
  r.idx += 1;
  if (r.idx >= r.rounds.length) {
    c.run = null;
    return { ok: true, correct: true, won: true, gained: LEVELS[r.level].points, level: r.level, rounds: r.rounds.length };
  }
  r.deadlineAt = now + msFor(r.level, r.rounds[r.idx].type);
  return { ok: true, correct: true, won: false, idx: r.idx, rounds: r.rounds.length, deadlineAt: r.deadlineAt };
}

export function giveUp(state, now = Date.now()) {
  const c = algebraOf(state, now);
  const had = !!c.run;
  c.run = null;
  return { had };
}
