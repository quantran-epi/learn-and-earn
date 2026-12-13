// Chặn TRƯỚC KHI COMMIT, đúng 2 loại lỗi đã lặp lại nhiều lần:
//   1. Sửa một chỗ nhưng bản COPY ở file khác còn nguyên (đã xảy ra ≥6 lần:
//      p48 máy biến áp, m18→m57, p8→p47, p9→p48-q4, p2→p34, p37→p12).
//   2. Câu hỏi hỏng đáp án / 2 đáp án đúng (m20-q4: nhiễu y = 3x cũng cắt y = 2x − 1).
//
// Cách làm: lấy diff ĐÃ STAGE của file nội dung. Cụm từ bị XOÁ trong diff mà vẫn còn
// trong file nội dung KHÁC ⇒ fail. Rồi chạy các test chặn đáp án sẵn có.
//
// Dùng: npm run precommit                     (local: diff ĐÃ STAGE)
//       npm run precommit -- --range A..B     (CI: diff cả lần push)
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const argOf = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : null;
};
const range = argOf('--range');

const git = (cmd) => execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const contentFiles = readdirSync('js')
  .filter((f) => /^content.*\.js$/.test(f))
  .map((f) => `js/${f}`);
for (const f of readdirSync('content/grade9')) {
  if (f.endsWith('.json')) contentFiles.push(`content/grade9/${f}`);
}
// Bản sinh từ nguồn (gen-vung1-pool.mjs): sửa content-*.js mà quên regen thì 2 bản
// lệch nhau và event "Vùng đất báu vật" phục vụ câu cũ.
for (const f of ['js/vung1-pool.js', 'scripts/vung1-pool.mjs']) {
  if (existsSync(f)) contentFiles.push(f);
}

let diff = '';
try {
  diff = range
    ? git(`git diff -U0 ${range} -- ${contentFiles.join(' ')}`)
    : git(`git diff --cached -U0 -- ${contentFiles.join(' ')}`);
} catch {
  diff = '';
}

// ── 0. Lộ dữ liệu riêng trong docs/ ───────────────────────────────────────────
// docs/ được upload-pages-artifact đẩy NGUYÊN lên Pages công khai. Đã 2 lần lọt:
// ce7d7c2 (hostname Funnel nhiều nhãn không khớp regex che) và EVENT-REGIONS-PLAN.md
// (chứa ID user chính + số vàng, viết tay nên không qua sync-review-log).
// Mọi file tracked đều public — kiểm TRƯỚC khi commit chứ không đợi deploy.
const SECRET = /u:quantrandev|u:zouk_|[\w.-]+\.ts\.net|quans-mac-mini|tailcf66a2|\b[0-9a-f]{64}\b/;
const docsFiles = (() => {
  try {
    return git(range ? `git diff --name-only ${range} -- docs` : 'git diff --cached --name-only -- docs')
      .split('\n').filter((f) => f && existsSync(f));
  } catch { return []; }
})();
const secretHits = [];
for (const f of docsFiles) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (SECRET.test(line)) secretHits.push(`${f}:${i + 1} — ${line.trim().slice(0, 100)}`);
  });
}
if (secretHits.length) {
  console.log('LỘ DỮ LIỆU RIÊNG trong docs/ (file này LÊN PAGES CÔNG KHAI):\n  ' + secretHits.join('\n  '));
  console.log('\nChe lại rồi commit. Bỏ qua chỉ khi chắc: git commit --no-verify');
  process.exit(1);
}

if (!diff.trim()) {
  console.log(`precommit: không có thay đổi nội dung${range ? ` trong ${range}` : ' đã stage'} — bỏ qua.`);
  process.exit(0);
}

// ── 0b. Bản public docs/review/ khớp log local .workspace/ ─────────────────────
// .workspace/ nằm trong gitignore (chứa ID user thật) nên chỉ máy local mới có nguồn.
// Trên CI (.workspace không tồn tại) bỏ qua. Chạy ĐỒNG BỘ rồi tự stage file vừa đổi
// để commit này mang luôn bản đã che — không bao giờ fail commit vì file chưa sync.
{
  const src = existsSync('.workspace/knowledge-review-log.md');
  if (src && !range) {
    try {
      execSync('node scripts/sync-review-log.mjs', { stdio: ['ignore', 'pipe', 'pipe'] });
      const dirty = execSync('git status --porcelain -- docs/review', { encoding: 'utf8' }).trim();
      if (dirty) {
        execSync('git add docs/review', { stdio: 'ignore' });
        console.log(`sync-review-log: đã cập nhật + stage ${dirty.split('\n').length} file docs/review/`);
      }
    } catch (e) {
      console.log(`sync-review-log: BỎ QUA (${String(e.message).split('\n')[0].slice(0, 90)})`);
    }
  }
}

// ── 1. Đoạn nội dung bị xoá còn sót nguyên văn ở file khác ─────────────────────
// Xét NGUYÊN ĐOẠN chứ không xét từng từ (xét từ cho 46 KB nhiễu: "sang", "trường").
// Ngưỡng 40 ký tự + ≥6 từ: chuỗi phương án chung ("tăng gấp đôi", "giảm còn một nửa")
// xuất hiện ở hàng chục câu nên luôn báo nhầm — cái cần bắt là câu/ý đặc trưng.
const norm = (s) => s.replace(/[−–]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
const pieces = (line) => {
  const t = line.replace(/\\'/g, "'");
  const out = [];
  for (const m of t.matchAll(/['"“]([^'"”]{12,})['"”]/g)) out.push(m[1]);
  if (!out.length && t.trim().length >= 20) out.push(t.trim());
  return out.map(norm).filter((p) => p.length >= 40 && p.split(' ').length >= 6);
};

const removed = new Map(); // đoạn → file
const added = [];
// File SINH TỰ ĐỘNG: mọi dòng đều bắt nguồn từ content-*.js. Khi thêm câu, generator chọn
// bộ câu khác cho từng địa danh nên dòng "bị xoá" ở đây luôn còn nguyên trong nguồn —
// đó là bình thường, không phải copy sót. Bỏ chúng khỏi phía "đã xoá"; vẫn giữ trong
// corpus để bắt ca thật (xoá câu ở content-*.js mà quên regen).
const GENERATED = new Set(['js/vung1-pool.js', 'scripts/vung1-pool.mjs']);
let cur = '';
for (const line of diff.split('\n')) {
  if (line.startsWith('+++ b/')) { cur = line.slice(6); continue; }
  if (line.startsWith('---') || line.startsWith('+++') || line.startsWith('@@')) continue;
  if (line.startsWith('-') && !GENERATED.has(cur)) for (const p of pieces(line.slice(1))) removed.set(p, cur);
  else if (line.startsWith('+')) added.push(...pieces(line.slice(1)));
}
const addedText = added.join('\n');
const candidates = [...removed.keys()].filter((p) => !addedText.includes(p));

const corpus = new Map(contentFiles.map((rel) => [rel, norm(readFileSync(rel, 'utf8'))]));
const leaks = [];
for (const p of candidates) {
  for (const [rel, text] of corpus) {
    if (rel === removed.get(p)) continue;
    const at = text.indexOf(p);
    if (at >= 0) leaks.push({ p, rel, from: removed.get(p), near: text.slice(Math.max(0, at - 20), at + p.length + 20) });
  }
}

// ── 2. Test chặn sẵn có (đáp án, 2 đáp án đúng, chữ cái phương án, ngoài lớp 9) ──
const tests = ['answer-integrity-selftest.mjs', 'why-letter-selftest.mjs', 'scope-keywords-selftest.mjs'];
let testFail = 0;
for (const t of tests) {
  try {
    const out = execSync(`node scripts/${t}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    console.log(`  ✓ ${t}: ${(out.trim().split('\n').pop() || '').slice(0, 110)}`);
  } catch (e) {
    testFail++;
    const out = `${e.stdout || ''}${e.stderr || ''}`.trim().split('\n').slice(-12).join('\n');
    console.log(`  ✗ ${t}\n${out}`);
  }
}

if (leaks.length) {
  console.log('\nBẢN COPY CÒN SÓT (đoạn vừa xoá nhưng vẫn có nguyên văn ở file khác):');
  for (const h of leaks) console.log(`  "…${h.near}…"\n    xoá ở ${h.from}, còn ở ${h.rel}`);
}
if (leaks.length || testFail) {
  console.log(`\nprecommit FAIL: ${leaks.length} chỗ sót copy, ${testFail} test đỏ.`);
  if (leaks.length && !range) console.log('Sửa rồi chạy lại. Muốn bỏ qua: git commit --no-verify (chỉ khi chắc chắn).');
  process.exit(1);
}
console.log(`\nprecommit OK — ${candidates.length} đoạn vừa xoá, không sót ở file nào.`);
