// Quét 1 CỤM TỪ ĐẶC TRƯNG trên toàn bộ nội dung 3 môn.
// Vì sao có file này: đã 4 lần sửa một chỗ nhưng sót BẢN COPY ở file khác
// (p48 facts máy biến áp, m18→m57 quy tắc nhân, p8→p47 công thức 1/f, p9→p48-q4 từ thông).
// Mắt không quét hết được vì nội dung nằm rải ở 6 file nguồn + 3 json + bundle.
//
// Dùng:
//   node scripts/sweep-phrase.mjs "quy tắc nhân" "độc lập"
//   node scripts/sweep-phrase.mjs --files "máy biến áp"   # in cả tên file:dòng
//
// Quét: js/content*.js (nguồn), content/grade9/*.json (bản phát cho client).
// Bundle js/app.legacy.js là bản build từ nguồn — chỉ cần quét khi sửa tay vào nó.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readdirSync } from 'node:fs';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const showFile = args.includes('--files');
const phrases = args.filter((a) => a !== '--files');

if (!phrases.length) {
  console.error('Cần ít nhất 1 cụm từ. Ví dụ: node scripts/sweep-phrase.mjs "quy tắc nhân"');
  process.exit(2);
}

const files = [];
for (const f of readdirSync(`${root}js`)) {
  if (/^content.*\.js$/.test(f)) files.push(`js/${f}`);
}
for (const f of readdirSync(`${root}content/grade9`)) {
  if (f.endsWith('.json')) files.push(`content/grade9/${f}`);
}
// Bản sinh từ nguồn — sửa nguồn mà quên regen thì bản copy còn ở đây.
for (const f of ['js/vung1-pool.js', 'scripts/vung1-pool.mjs']) {
  if (existsSync(`${root}${f}`)) files.push(f);
}

const hits = [];
for (const rel of files) {
  const lines = readFileSync(`${root}${rel}`, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const low = line.toLowerCase();
    for (const p of phrases) {
      if (low.includes(p.toLowerCase())) {
        hits.push({ rel, line: i + 1, phrase: p, text: line.trim().slice(0, 160) });
      }
    }
  });
}

for (const h of hits) {
  console.log(showFile ? `${h.rel}:${h.line} · "${h.phrase}"\n  ${h.text}` : `"${h.phrase}" → ${h.rel}:${h.line}`);
}
console.log(`\nQuét ${phrases.length} cụm trên ${files.length} file: ${hits.length} chỗ còn dính.`);
if (hits.some((h) => h.rel.startsWith('js/'))) {
  console.log('CÒN Ở FILE NGUỒN — sửa xong nhớ chạy lại npm run build.');
}
process.exit(0);
