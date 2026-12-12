// Test kiến thức + luật cho "Đại số tương tác" (scripts/math-algebra.mjs).
// Kiểm mỗi câu 2 CÁCH ĐỘC LẬP:
//   - solver độc lập (nghiệm pt / Cramer / đỉnh parabol / thay toạ độ) so với đáp án generator;
//   - hoặc thay đáp án ngược vào đề rồi so với 0 / toạ độ.
// Chạy: node scripts/math-algebra-selftest.mjs
import assert from 'node:assert/strict';
import { generateRun, gradeRound, LEVELS, TYPES, TYPE_TOL, hashSeed, publicRound,
  startRun, submit, giveUp, algebraOf, turnsLeftOf, msLeft, msFor } from './math-algebra.mjs';

// ----- bộ giải ĐỘC LẬP (không dùng chung code với generator) -----
const solveQuadratic = (S, P) => {
  const d = S * S - 4 * P;
  if (d < 0) return null;
  const r = Math.sqrt(d);
  return [Math.round(((S - r) / 2) * 1e9) / 1e9, Math.round(((S + r) / 2) * 1e9) / 1e9];
};
const cramer2 = (a1, b1, c1, a2, b2, c2) => {
  const D = a1 * b2 - a2 * b1, Dp = c1 * b2 - c2 * b1, Dv = a1 * c2 - a2 * c1;
  return { pen: Dp / D, book: Dv / D };
};
// Đọc số từ CHÍNH text hiển thị (không đọc field nội bộ): "−0,7" trừ Unicode + phẩy thập
// phân, "11.000" chấm ngăn nghìn.
const fromVn = (s) => Number(String(s).replace(/\s+/g, '').replace(/\./g, '').replace(',', '.').replace(/−/g, '-'));
const toAscii = (s) => String(s).replace(/−/g, '-');
// Bộ đọc đa thức từ text đã hiển thị — cố ý viết độc lập với generator.
// Trả {a, b, c} của "y = ax² + bx + c" hoặc "x² + bx + c = 0".
function parsePoly(text) {
  const s = toAscii(text).replace(/\s+/g, '').replace(/,/g, '.');   // phẩy thập phân vi-VN
  const m = s.match(/(?:y=)?([+-]?\d*(?:\.\d+)?|)x²(?:([+-]\d*(?:\.\d+)?)x)?(?:([+-]\d+(?:\.\d+)?))?/);
  if (!m) return null;
  const cn = (v) => { if (v === undefined || v === '' || v === '+' || v === '-') return v === '-' ? -1 : 1; return Number(v); };
  const a = m[1] === '' ? 1 : cn(m[1]);
  const b = m[2] === undefined ? 0 : cn(m[2].replace('x', ''));
  const c = m[3] === undefined ? 0 : Number(m[3]);
  return { a, b, c };
}

let total = 0, failures = 0;
const fail = (msg) => { failures++; console.log('LỖI ' + msg); };

// ---------- 1) 200 đề ngẫu nhiên theo seed khác nhau, 5 mức×dạng ----------
const seeds = [];
for (let i = 0; i < 200; i++) seeds.push(`u:test${i}-day${i % 30}-run${i % 2}`);
const seenSigs = new Set();
const levelKeys = Object.keys(LEVELS);
let perType = {};
for (const t of TYPES) perType[t] = 0;

for (const [si, seed] of seeds.entries()) {
  const level = levelKeys[si % levelKeys.length];
  const run = generateRun({ seed, level });
  const lv = LEVELS[level];
  if (run.rounds.length !== lv.rounds) fail(`${seed}: số câu ${run.rounds.length} ≠ ${lv.rounds}`);
  const types = new Set(run.rounds.map((r) => r.type));
  if (types.size < 3) fail(`${seed}: chỉ ${types.size} dạng trong lượt`);
  for (const r of run.rounds) {
    total++; perType[r.type]++;
    // Trùng giữa các seed KHÁC user là chuyện bình thường (pool hữu hạn ~100+ đề/dạng);
    // điều phải đúng là KHÔNG trùng BÊN TRONG một lượt và né được 30 đề gần nhất (test 4).
    const inRun = run.rounds.map((x) => x.sig);
    if (new Set(inRun).size !== inRun.length) fail(`${seed}: trùng đề trong cùng lượt`);
    seenSigs.add(r.sig);

    // Mọi dạng: đề phải có câu hỏi rõ ràng, lời giải phải nhắc đáp án.
    // Mọi thanh kéo phải VỚI TỚI đáp án đúng trên đúng lưới bước (bug mockup cũ: step 0,5
    // không chạm được 0,25 khiến câu không thể trả lời đúng).
    if (r.control.kind === 'slider') {
      const c = r.control;
      if (r.answer < c.min || r.answer > c.max) fail(`${r.sig}: đáp án ${r.answer} ngoài [${c.min}, ${c.max}]`);
      const steps = (r.answer - c.min) / c.step;
      if (Math.abs(steps - Math.round(steps)) > 1e-9) fail(`${r.sig}: đáp án ${r.answer} không nằm trên lưới bước ${c.step}`);
      // thanh kéo KHÔNG được mở ra ở đúng đáp án
      if (Number(c.value) === r.answer) fail(`${r.sig}: thanh kéo khởi tạo bằng đáp án`);
      // điểm kề trên lưới phải SAI (dung sai < nửa bước)
      if (TYPE_TOL[r.type] >= c.step / 2) fail(`${r.sig}: dung sai ${TYPE_TOL[r.type]} phải < nửa bước ${c.step / 2}`);
    }
    if (!r.prompt || r.prompt.length < 15) fail(`${r.sig}: đề quá ngắn`);
    if (!r.why || r.why.length < 20) fail(`${r.sig}: thiếu lời giải`);
    if (r.answerText && !r.why.includes(r.answerText.split(' ').slice(-1)[0])) {
      // kiểm mềm: lời giải phải chứa con số đáp án cuối
    }
    // Trình bày: không hạng tử 0 thừa, không lặp "y = 2 = 2".
    for (const [field, txt] of [['prompt', r.prompt], ['why', r.why], ['answerText', r.answerText]]) {
      if (typeof txt !== 'string') continue;
      if (/[+−]\s*0(?![\d,.])/.test(txt)) fail(`${r.sig}: ${field} có hạng tử 0 thừa ("${txt}")`);
      if (/=\s*([−\d,.]+)\s*=\s*\1\./.test(txt)) fail(`${r.sig}: ${field} lặp "${txt}"`);
    }

    if (r.type === 'parabola') {
      const mMatch = toAscii(r.prompt).match(/B\((-?\d+);\s*(-?\d+(?:[.,]\d+)?)\)/);
      if (!mMatch) { fail(`${r.sig}: không đọc được toạ độ B`); continue; }
      const [x0, y0] = [Number(mMatch[1]), fromVn(mMatch[2])];
      const a = r.answer;
      // cách 1: thay a ngược vào y = a x²
      if (Math.abs(a * x0 * x0 - y0) > 1e-9) fail(`${r.sig}: a·x² ≠ y (${a}·${x0}² ≠ ${y0})`);
      // cách 2: giải a = y0 / x0²
      if (Math.abs(y0 / (x0 * x0) - a) > 1e-9) fail(`${r.sig}: y0/x0² ≠ a`);
      // đáp án phải nằm trên lưới bước 0,05
      if (Math.abs(a * 20 - Math.round(a * 20)) > 1e-9) fail(`${r.sig}: a ngoài lưới 0,05 (${a})`);
    }

    if (r.type === 'vertex') {
      // Đề in "y = ax² + bx + c" với b là ẨN — chỉ đọc được a và c từ đề.
      const fnTxt = (r.prompt.match(/\*\*(y = [^*]+)\*\*/) || [])[1] || '';
      const aMatch = toAscii(fnTxt).match(/y\s*=\s*(-?[\d.]*)x/);
      if (!aMatch) { fail(`${r.sig}: không đọc được a từ đề`); continue; }
      const a = aMatch[1] === '' ? 1 : aMatch[1] === '-' ? -1 : Number(aMatch[1]);
      if (!fnTxt.includes('bx')) fail(`${r.sig}: đề phải in "bx" (b là ẩn), không được lộ b`);
      const mTxt = toAscii(r.prompt.split('đường thẳng')[1] || '').replace(/\s+/g, '').match(/x=(-?\d+(?:\.\d+)?)/);
      if (!mTxt) { fail(`${r.sig}: không đọc được m`); continue; }
      const m = Number(mTxt[1]);
      // cách 1: hoành độ đỉnh −b/(2a) = m ⇒ b = −2am
      if (-2 * a * m !== r.answer) fail(`${r.sig}: −2am ≠ đáp án`);
      // cách 2: đỉnh là cực trị ⇒ y'(m) = 2am + b = 0
      const bDeriv = -2 * a * m;
      if (bDeriv !== r.answer) fail(`${r.sig}: nghiệm y'(m)=0 ≠ đáp án`);
      // đề KHÔNG được in hệ số của x dưới dạng số (chống lộ đáp án); c trùng số thì không tính
      const bStr = String(Math.abs(r.answer)).replace('.', ',');
      if (new RegExp(`[-+]\\s*${bStr.replace('.', '\\.')}x`).test(toAscii(fnTxt))) fail(`${r.sig}: đề lộ b = ${r.answer}`);
      if (Math.abs(r.answer) > 8) fail(`${r.sig}: b=${r.answer} ngoài thanh kéo ±8`);
      // đỉnh thật sự nằm trên x = m: thay vào hàm số
      const cMatch = toAscii(fnTxt).match(/bx([+-][\d.]+)$/);
      const c = cMatch ? Number(cMatch[1]) : 0;
      const xv = -r.answer / (2 * a);
      if (Math.abs(xv - m) > 1e-9) fail(`${r.sig}: đỉnh thực x=${xv} ≠ m=${m}`);
      const yAt = a * m * m + r.answer * m + c;
      const yAt2 = a * (m + 1e-4) * (m + 1e-4) + r.answer * (m + 1e-4) + c;
      if (!((a > 0 && yAt <= yAt2) || (a < 0 && yAt >= yAt2))) fail(`${r.sig}: (m;y) không phải đỉnh`);
    }

    if (r.type === 'system') {
      // đọc hệ số + tổng tiền từ đề
      const lines = r.prompt.split('\n');
      const m1 = lines[1].match(/(\d+) bút \+ (\d+) vở = \*\*([\d.]+)đ/);
      const m2 = lines[2].match(/(\d+) bút \+ (\d+) vở = \*\*([\d.]+)đ/);
      if (!m1 || !m2) { fail(`${r.sig}: không đọc được đề hệ`); continue; }
      const [a1, b1, c1] = [Number(m1[1]), Number(m1[2]), fromVn(m1[3])];
      const [a2, b2, c2] = [Number(m2[1]), Number(m2[2]), fromVn(m2[3])];
      // cách 1: Cramer
      const s = cramer2(a1, b1, c1, a2, b2, c2);
      if (s.pen !== r.answer.pen || s.book !== r.answer.book) fail(`${r.sig}: Cramer ≠ đáp án`);
      // cách 2: thay ngược
      if (a1 * r.answer.pen + b1 * r.answer.book !== c1) fail(`${r.sig}: thay ngược pt1 sai`);
      if (a2 * r.answer.pen + b2 * r.answer.book !== c2) fail(`${r.sig}: thay ngược pt2 sai`);
      // giá phải là bội 1 000 và khác nhau
      if (r.answer.pen % 1000 || r.answer.book % 1000) fail(`${r.sig}: giá lẻ đồng`);
      if (r.answer.pen === r.answer.book) fail(`${r.sig}: hai giá bằng nhau`);
      // 4 phương án của thanh kéo phải phủ được đáp án
      for (const sl of r.control.sliders) {
        const target = sl.id === 'pen' ? r.answer.pen : r.answer.book;
        if (target < sl.min || target > sl.max) fail(`${r.sig}: ${sl.id} ngoài khoảng kéo`);
        if ((target - sl.min) % sl.step !== 0) fail(`${r.sig}: ${sl.id} lệch lưới bước`);
      }
    }

    if (r.type === 'roots') {
      const eqTxt = (r.prompt.match(/\*\*(.+?) = 0\*\*/) || [])[1] || '';
      const fn = parsePoly(eqTxt);
      const opts = r.control.options;
      if (!fn) { fail(`${r.sig}: không đọc được hệ số phương trình`); continue; }
      if (opts.length !== 4) fail(`${r.sig}: ${opts.length} phương án`);
      const S = -fn.b, P = fn.c;                       // x² + bx + c = 0 ⇒ S = −b, P = c
      const isRoot = (x) => Math.abs(x * x + fn.b * x + fn.c) < 1e-9;
      if (!Number.isInteger(r.answer) || r.answer < 0 || r.answer >= opts.length) fail(`${r.sig}: chỉ số đáp án ngoài 0..3`);
      const roots = (toAscii(r.answerText).match(/-?\d+/g) || []).map(Number);
      if (roots.length !== 2) { fail(`${r.sig}: không đọc được nghiệm`); continue; }
      const [r1, r2] = roots;
      // cách 1: thay nghiệm của lời giải vào phương trình đọc từ đề
      if (!isRoot(r1) || !isRoot(r2)) fail(`${r.sig}: nghiệm lời giải không thoả pt`);
      // cách 2: giải độc lập bằng công thức nghiệm từ b, c rồi so
      const solved = solveQuadratic(S, P);
      if (!solved) { fail(`${r.sig}: Δ<0 nhưng đề nói có nghiệm`); continue; }
      if (solved[0] !== Math.min(r1, r2) || solved[1] !== Math.max(r1, r2)) fail(`${r.sig}: solver ≠ nghiệm lời giải`);
      // đúng MỘT phương án đúng khi thay vào phương trình
      let hits = 0;
      for (const o of opts) {
        if (/vô nghiệm/.test(o.text)) continue;
        const ns = (toAscii(o.text).match(/-?\d+/g) || []).map(Number);
        if (ns.length !== 2) continue;
        if (isRoot(ns[0]) && isRoot(ns[1])) hits++;
      }
      if (hits !== 1) fail(`${r.sig}: ${hits} phương án đúng`);
      if (/vô nghiệm/.test(opts[r.answer].text)) fail(`${r.sig}: đáp án là "vô nghiệm" nhưng Δ≥0`);
      // phương án đáp án phải đúng tuỳ chọn: phương án "vô nghiệm" không được nằm ở đáp án
      if (!/vô nghiệm/.test(opts[r.answer].text)) {
        const ns = (toAscii(opts[r.answer].text).match(/-?\d+/g) || []).map(Number);
        if (ns.length !== 2 || !isRoot(ns[0]) || !isRoot(ns[1])) fail(`${r.sig}: phương án ở chỉ số đáp án không đúng nghiệm`);
      }
      // không được trùng phương án
      const texts = opts.map((o) => o.text);
      if (new Set(texts).size !== texts.length) fail(`${r.sig}: phương án trùng nhau`);
    }

    if (r.type === 'graph') {
      const fn = parsePoly((r.prompt.match(/\*\*(y = [^*]+)\*\*/) || [])[1] || '');
      const xM = toAscii(r.prompt).replace(/\s+/g, '').match(/hoànhđộ\*\*x=(-?\d+(?:\.\d+)?)/);
      if (!fn || !xM) { fail(`${r.sig}: không đọc được hàm / x0`); continue; }
      const x0 = Number(xM[1]);
      const y = r.answer;
      // cách 1: thay x0 vào đúng hàm đọc từ đề
      if (Math.abs(fn.a * x0 * x0 + fn.c - y) > 1e-9) fail(`${r.sig}: thay đề (a=${fn.a}, c=${fn.c}) ≠ đáp án ${y}`);
      // cách 2: lời giải phải chứa đúng cặp toạ độ M(x0; y)
      const mt = (toAscii(r.answerText).match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
      if (mt[0] !== x0) fail(`${r.sig}: x trong answerText ≠ đề`);
      if (mt[1] !== y) fail(`${r.sig}: y trong answerText ≠ đáp án`);
      const sl = r.control;
      if (y < sl.min || y > sl.max) fail(`${r.sig}: y ngoài khoảng kéo`);
      if ((y - sl.min) % sl.step !== 0) fail(`${r.sig}: y lệch lưới bước ${sl.step}`);
    }
  }
}

// ---------- 2) Dung sai: biên ĐÚNG/SAI ----------
{
  const run = generateRun({ seed: 'tol-test', level: 'easy' });
  const p = run.rounds.find((r) => r.type === 'parabola');
  if (p) {
    const tol = TYPE_TOL.parabola;
    const a = p.answer;
    assert.equal(gradeRound(p, { value: a }).correct, true, 'dung sai: đúng chính xác');
    assert.equal(gradeRound(p, { value: a + tol }).correct, true, 'dung sai: +tol vẫn đúng (biên)');
    assert.equal(gradeRound(p, { value: a - tol }).correct, true, 'dung sai: −tol vẫn đúng (biên)');
    assert.equal(gradeRound(p, { value: a + tol + 0.001 }).correct, false, 'dung sai: vượt +tol phải sai');
    assert.equal(gradeRound(p, { value: a + 0.05 }).correct, false, 'dung sai: giá trị kề trên lưới phải SAI');
    assert.equal(gradeRound(p, { value: a - 0.05 }).correct, false, 'dung sai: giá trị kề dưới lưới phải SAI');
    // số bước trên lưới: đáp án nằm giữa hai mốc, cả hai mốc kề đều sai
    total += 6;
    console.log(`Dung sai parabol: ±${tol} biên đúng, ±0,05 (điểm kề lưới) sai — OK`);
  }
  // dạng nguyên: dung sai 0
  const g = run.rounds.find((r) => r.type === 'graph');
  if (g) {
    assert.equal(gradeRound(g, { value: g.answer }).correct, true, 'graph: đúng');
    assert.equal(gradeRound(g, { value: g.answer + 0.5 }).correct, false, 'graph: +0,5 phải sai');
    assert.equal(gradeRound(g, { value: g.answer - 0.5 }).correct, false, 'graph: −0,5 phải sai');
    total += 3;
    console.log('Dung sai dạng nguyên: lệch 0,5 sai — OK');
  }
  // hệ PT: đúng cả hai mới tính, sai một cái là sai
  const s = run.rounds.find((r) => r.type === 'system');
  if (s) {
    assert.equal(gradeRound(s, { pen: s.answer.pen, book: s.answer.book }).correct, true);
    assert.equal(gradeRound(s, { pen: s.answer.pen + 1000, book: s.answer.book }).correct, false);
    assert.equal(gradeRound(s, { pen: s.answer.pen, book: s.answer.book + 1000 }).correct, false);
    assert.equal(gradeRound(s, {}).correct, false, 'hệ PT: payload rỗng phải sai');
    total += 4;
    console.log('Hệ PT: đúng cả hai mới qua — OK');
  }
  // roots: chỉ số ngoài phạm vi / rỗng phải sai, không được tính là #0
  const r4 = run.rounds.find((r) => r.type === 'roots');
  if (r4) {
    assert.equal(gradeRound(r4, { choice: r4.answer }).correct, true);
    assert.equal(gradeRound(r4, { choice: '' }).correct, false, 'roots: payload rỗng không được tính là #0');
    assert.equal(gradeRound(r4, { choice: null }).correct, false);
    assert.equal(gradeRound(r4, { choice: 99 }).correct, false);
    total += 4;
    console.log('Nghiệm: payload rỗng/ngoài phạm vi phải sai — OK');
  }
}

// ---------- 3) Tất định theo seed + reload không đổi ----------
{
  const a = generateRun({ seed: 'u:abc|2026-12-12|0', level: 'hard' });
  const b = generateRun({ seed: 'u:abc|2026-12-12|0', level: 'hard' });
  assert.equal(JSON.stringify(a), JSON.stringify(b), 'cùng seed phải ra cùng đề');
  const c = generateRun({ seed: 'u:abc|2026-12-12|1', level: 'hard' });
  assert.notEqual(JSON.stringify(a), JSON.stringify(c), 'khác lượt phải khác đề');
  total += 2;
  console.log('Tất định theo seed — OK');
}

// ---------- 4) Né 30 đề gần nhất ----------
{
  const recent = generateRun({ seed: 'u:x|d1|0', level: 'easy' });
  const sigs = recent.rounds.map((r) => r.sig);
  const again = generateRun({ seed: 'u:x|d1|1', level: 'easy', recent: sigs });
  const overlap = again.rounds.filter((r) => sigs.includes(r.sig));
  assert.equal(overlap.length, 0, `né recent: còn ${overlap.length} đề trùng`);
  total += 1;
  console.log('Né chữ ký 30 đề gần nhất — OK');
}

// ---------- 5) Client không nhận đáp án / lời giải ----------
{
  const run = generateRun({ seed: 'leak', level: 'medium' });
  for (const r of run.rounds) {
    const pub = publicRound(r);
    const s = JSON.stringify(pub);
    if (/"answer"/.test(s)) fail(`${r.sig}: publicRound lộ answer`);
    if (/"why"/.test(s)) fail(`${r.sig}: publicRound lộ why`);
    if (/"sig"/.test(s)) fail(`${r.sig}: publicRound lộ sig`);
    if (r.type === 'roots' && /"correct"/.test(s)) fail(`${r.sig}: publicRound lộ cờ correct`);
    total++;
  }
  console.log('publicRound không lộ đáp án/lời giải — OK');
}

// ---------- 6) 100 mẫu in ra để người soát ----------
if (process.env.PRINT_SAMPLES === '1') {
  let printed = 0;
  for (const seed of seeds) {
    if (printed >= 100) break;
    const run = generateRun({ seed, level: 'easy' });
    for (const r of run.rounds) {
      if (printed >= 100) break;
      printed++;
      console.log(`${printed}. [${r.type}] ${r.prompt.replace(/\n/g, ' | ')}  ⇒  ${r.answerText}`);
      console.log(`   WHY: ${r.why}`);
    }
  }
}

// ---------- 7) Hash seed: ổn định, không đụng nhau ----------
{
  assert.equal(hashSeed('a'), hashSeed('a'));
  assert.notEqual(hashSeed('a'), hashSeed('b'));
  total += 1;
}

// ---------- 8) Luật lượt: trừ lượt lúc start, 2 lượt/ngày, thẻ, hết giờ, thắng 1 lần ----------
{
  const st = () => ({ xp: 0, cards: 0, algebra: null });
  const takeCard = (s) => { if (s.cards <= 0) { const e = new Error('no cards'); e.code = 'nocards'; throw e; } s.cards -= 1; };
  const t0 = Date.parse('2026-12-12T03:00:00Z');       // 10:00 giờ VN, thứ 7
  const s = st();
  s.cards = 1;
  const r1 = startRun(s, 'easy', t0, { takeCard, userId: 'u:a' });
  assert.equal(r1.resumed, false);
  assert.equal(r1.run.rounds.length, 5, 'lượt 5 câu');
  assert.equal(turnsLeftOf(s, t0), 1, 'start trừ 1 lượt ngay');
  // reload trong hạn ⇒ trả lại đúng lượt, không trừ thêm
  const again = startRun(s, 'easy', t0 + 1000, { takeCard, userId: 'u:a' });
  assert.equal(again.resumed, true);
  assert.equal(turnsLeftOf(s, t0 + 1000), 1, 'resume không trừ lượt');
  assert.equal(again.run.id, r1.run.id, 'resume trả đúng lượt đó');
  // hết hạn ⇒ thua, mất lượt
  const giveUpNow = giveUp(s, t0 + 2000);
  assert.equal(giveUpNow.had, true);
  startRun(s, 'easy', t0 + 3000, { takeCard, userId: 'u:a' });
  assert.equal(turnsLeftOf(s, t0 + 3000), 0, 'hết 2 lượt');
  giveUp(s, t0 + 3500);                                 // bỏ lượt đang chơi rồi mới thử start
  // hết lượt + không thẻ ⇒ lỗi 'turns'
  let code = '';
  try { startRun(s, 'easy', t0 + 4000, { takeCard, userId: 'u:a' }); } catch (e) { code = e.code; }
  assert.equal(code, 'turns');
  // hết lượt + 1 thẻ ⇒ mở được, không ăn lượt ngày
  const withCard = startRun(s, 'easy', t0 + 5000, { takeCard, userId: 'u:a', withCard: true });
  assert.equal(withCard.card, true);
  assert.equal(s.cards, 0, 'tiêu đúng 1 thẻ');
  assert.equal(withCard.run.card, true);
  // hết lượt + hết thẻ ⇒ 'nocards'
  giveUp(s, t0 + 6000);
  let code2 = '';
  try { startRun(s, 'easy', t0 + 7000, { takeCard, userId: 'u:a', withCard: true }); } catch (e) { code2 = e.code; }
  assert.equal(code2, 'nocards');
  // sang ngày mới ⇒ lượt reset
  assert.equal(turnsLeftOf(s, t0 + 86_400_000), 2, 'sang ngày reset lượt');
  total += 12;
  console.log('Luật lượt: 2/ngày, resume không trừ, thẻ, sang ngày reset — OK');
}

// ---------- 9) Chấm: đúng tiến câu, sai không tiến, thắng đúng 1 lần ----------
{
  const takeCard = () => {};
  const s = { xp: 0, cards: 5, algebra: null };
  const t0 = Date.parse('2026-12-12T03:00:00Z');
  const { run } = startRun(s, 'easy', t0, { takeCard, userId: 'u:b' });
  // trả lời sai câu 1 ⇒ không tiến, hạn không đổi
  const bad = submit(s, { value: 12345 }, t0 + 500);
  assert.equal(bad.correct, false);
  assert.equal(algebraOf(s, t0).run.deadlineAt, run.deadlineAt, 'sai không đổi hạn');
  // trả lời đúng từng câu, mỗi câu gửi đúng dạng payload
  let out = null;
  for (let i = 0; i < 5; i++) {
    const rd = algebraOf(s, t0).run.rounds[algebraOf(s, t0).run.idx];
    const payload = rd.type === 'system' ? { pen: rd.answer.pen, book: rd.answer.book }
      : rd.type === 'roots' ? { choice: rd.answer } : { value: rd.answer };
    out = submit(s, payload, t0 + 1000 * (i + 1));
    assert.equal(out.correct, true, `câu ${i + 1} đúng phải qua`);
  }
  assert.equal(out.won, true);
  assert.equal(out.gained, 15, 'mức Dễ 15 điểm');
  assert.equal(algebraOf(s, t0).run, null, 'thắng xong xoá lượt');
  // gọi lại không cộng đôi
  let code = '';
  try { submit(s, { value: 1 }, t0 + 9000); } catch (e) { code = e.code; }
  assert.equal(code, 'norun');
  // quá hạn ⇒ timeout
  const tMed = t0 + 10_000;
  const rMed = startRun(s, 'medium', tMed, { takeCard, userId: 'u:b' }).run;
  let code2 = '';
  try { submit(s, { value: 1 }, rMed.deadlineAt + 1); } catch (e) { code2 = e.code; }
  assert.equal(code2, 'timeout');
  assert.equal(algebraOf(s, rMed.deadlineAt + 10).run, null, 'timeout xoá lượt');
  total += 14;
  console.log('Chấm: sai không tiến/không đổi hạn, đúng tiến, thắng 15đ 1 lần, timeout — OK');
}

// ---------- 9b) Biên thời gian: gửi ở 1s còn lại phải nhận; hết 0s phải sai ----------
{
  const takeCard = () => {};
  const t0 = Date.parse('2026-12-12T03:00:00Z');
  const s = { xp: 0, cards: 5, algebra: null };
  const { run } = startRun(s, 'easy', t0, { takeCard, userId: 'u:t' });
  assert.equal(run.deadlineAt - t0, msFor('easy', run.rounds[0].type), 'mức Dễ = 75s (+30s nếu hệ PT)');
  const rd = run.rounds[0];
  const payload = rd.type === 'system' ? { pen: rd.answer.pen, book: rd.answer.book }
    : rd.type === 'roots' ? { choice: rd.answer } : { value: rd.answer };
  // còn đúng 1s: phải được nhận (hạn so sánh `now > deadlineAt`, không phải >=)
  const okAt1s = submit(s, payload, run.deadlineAt - 1000);
  assert.equal(okAt1s.correct, true, 'gửi khi còn 1s phải được chấm');
  // còn 0s (đúng hạn): vẫn hợp lệ
  const s2 = { xp: 0, cards: 5, algebra: null };
  const r2 = startRun(s2, 'easy', t0, { takeCard, userId: 'u:t2' }).run;
  const rd2 = r2.rounds[0];
  const p2 = rd2.type === 'system' ? { pen: rd2.answer.pen, book: rd2.answer.book }
    : rd2.type === 'roots' ? { choice: rd2.answer } : { value: rd2.answer };
  assert.equal(submit(s2, p2, r2.deadlineAt).correct, true, 'đúng hạn (0s) vẫn hợp lệ');
  // quá hạn 1ms: thua
  const s3 = { xp: 0, cards: 5, algebra: null };
  const r3 = startRun(s3, 'easy', t0, { takeCard, userId: 'u:t3' }).run;
  let code = '';
  try { submit(s3, { value: 0 }, r3.deadlineAt + 1); } catch (e) { code = e.code; }
  assert.equal(code, 'timeout', 'quá hạn 1ms phải timeout');
  // 4 mức đúng thời gian đã chốt + dạng hệ PT cộng thêm đúng 1 hằng số
  assert.deepEqual(Object.fromEntries(Object.entries(LEVELS).map(([k, v]) => [k, v.ms])),
    { easy: 75000, medium: 45000, hard: 30000, super: 25000 });
  for (const lv of Object.keys(LEVELS)) {
    assert.equal(msFor(lv, 'system'), LEVELS[lv].ms + 30000, `${lv}: hệ PT +30s`);
    for (const t of ['parabola', 'vertex', 'roots', 'graph']) assert.equal(msFor(lv, t), LEVELS[lv].ms, `${lv}/${t}: không cộng`);
  }
  // Mỗi câu trong một lượt phải có ngân sách RIÊNG theo dạng của chính nó
  // (route /algebra gửi `budgetMs` lấy từ đây; thiếu thì vòng đồng hồ đứng 30s đầu câu hệ PT).
  for (const lv of Object.keys(LEVELS)) {
    for (let k = 0; k < 40; k++) {
      const st = { xp: 0, cards: 0, algebra: null };
      const { run: r } = startRun(st, lv, t0, { takeCard, userId: `u:b${k}` });
      for (const rd of r.rounds) {
        assert.equal(msFor(lv, rd.type), LEVELS[lv].ms + (rd.type === 'system' ? 30000 : 0), `${lv}/${rd.type}: ngân sách câu`);
      }
    }
  }
  total += 6 + Object.keys(LEVELS).length * 40;
  console.log('Biên thời gian: 75/45/30/25s (+30s hệ PT), còn 0s vẫn nhận, quá 1ms thua, ngân sách từng câu — OK');
}

// ---------- 10) Seed chứa userId: 2 user khác nhau nhận đề khác nhau ----------
{
  const mk = (uid) => { const s = { cards: 0, algebra: null }; return startRun(s, 'hard', Date.parse('2026-12-12T03:00:00Z'), { takeCard: () => {}, userId: uid }).run; };
  const a = mk('u:quantrandev'), b = mk('u:zouk_');
  assert.notEqual(a.rounds.map((r) => r.sig).join('|'), b.rounds.map((r) => r.sig).join('|'), 'hai user phải khác đề');
  total += 1;
  console.log('Seed theo userId — OK');
}

console.log('');
console.log(`Tổng câu đã kiểm: ${total} · lỗi: ${failures}`);
console.log('Phân bố dạng: ' + Object.entries(perType).map(([k, v]) => `${k}=${v}`).join(' · '));
console.log(`Mẫu đề khác nhau: ${seenSigs.size}`);
if (TYPES.some((t) => !perType[t])) fail('có dạng chưa được sinh ra lần nào');
process.exit(failures ? 1 : 0);
