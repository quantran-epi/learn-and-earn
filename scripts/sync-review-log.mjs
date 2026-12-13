// Chép log review từ .workspace/ (local, gitignore) sang docs/review/ (commit, Pages CÔNG KHAI).
// Vì sao phải che: docs/ được upload-pages-artifact đẩy nguyên lên Pages — đã kiểm
// docs/EVENT-REGIONS-PLAN.md trả 200. Log gốc chứa ID 2 user chính + sha256 data.json
// thật, commit nguyên bản = công bố chúng.
// Chạy cuối mỗi vòng: node scripts/sync-review-log.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const FILES = ['knowledge-review-log.md', 'algebra-state.md'];
const BANNER = '<!-- BẢN SAO ĐÃ CHE: ID user + sha256 data.json + host tailnet đã thay bằng nhãn.\n' +
  '     docs/ được GitHub Pages phục vụ CÔNG KHAI. Bản đầy đủ ở .workspace/ (local). -->\n\n';

// Che cả hostname tailnet. BUG ĐÃ XẢY RA (ce7d7c2): regex cũ `[\w-]+\.ts\.net` không khớp
// host NHIỀU NHÃN (`quans-mac-mini.tailcf66a2.ts.net` — có dấu chấm), nên chỉ che khi host
// đúng 1 nhãn ⇒ hostname Funnel thật lọt vào file public. Giờ che mọi host `*.ts.net`,
// mọi URL https, và cả tên máy/tailnet đứng riêng, rồi THROW nếu còn.
const REDACT = [
  [/https?:\/\/[\w.-]+\.ts\.net[^\s)"]*/g, '<host-tailnet>'],  // URL đầy đủ
  [/[\w.-]*\bts\.net\b[\w.-]*/g, '<host-tailnet>'],             // host không kèm scheme
  [/quans-mac-mini/gi, '<machine>'],
  [/tailcf66a2/gi, '<tailnet>'],
  [/u:quantrandev/g, 'u:<user-1>'],
  [/u:zouk_/g, 'u:<user-2>'],
  [/\b[0-9a-f]{64}\b/g, '<sha256-data.json>'],
  [/\b[0-9a-f]{16}…/g, '<hash>…'],
];
const MUST_NOT_SURVIVE = /u:zouk_|u:quantrandev|[0-9a-f]{64}|ts\.net|quans-mac-mini|tailcf66a2/i;

mkdirSync('docs/review', { recursive: true });
for (const f of FILES) {
  let out = readFileSync(`.workspace/${f}`, 'utf8');
  for (const [re, label] of REDACT) out = out.replace(re, label);
  if (MUST_NOT_SURVIVE.test(out)) throw new Error(`${f}: còn dữ liệu chưa che`);
  writeFileSync(`docs/review/${f}`, BANNER + out);
  console.log(`docs/review/${f} — đã che, ${out.length} ký tự`);
}
