// Chép log review từ .workspace/ (local, gitignore) sang docs/review/ (commit, Pages CÔNG KHAI).
// Vì sao phải che: docs/ được upload-pages-artifact đẩy nguyên lên Pages — đã kiểm
// docs/EVENT-REGIONS-PLAN.md trả 200. Log gốc chứa ID 2 user chính + sha256 data.json
// thật, commit nguyên bản = công bố chúng.
// Chạy cuối mỗi vòng: node scripts/sync-review-log.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const FILES = ['knowledge-review-log.md', 'algebra-state.md'];
const BANNER = '<!-- BẢN SAO ĐÃ CHE: ID user + sha256 data.json + host tailnet đã thay bằng nhãn.\n' +
  '     docs/ được GitHub Pages phục vụ CÔNG KHAI. Bản đầy đủ ở .workspace/ (local). -->\n\n';

mkdirSync('docs/review', { recursive: true });
for (const f of FILES) {
  const out = readFileSync(`.workspace/${f}`, 'utf8')
    .replaceAll('u:quantrandev', 'u:<user-1>')
    .replaceAll('u:zouk_', 'u:<user-2>')
    .replace(/\b[0-9a-f]{64}\b/g, '<sha256-data.json>')
    .replace(/\b[0-9a-f]{16}…/g, '<hash>…')
    .replace(/https:\/\/[\w-]+\.ts\.net/g, '<host-tailnet>');
  if (/u:zouk_|u:quantrandev|[0-9a-f]{64}/.test(out)) throw new Error(`${f}: còn dữ liệu chưa che`);
  writeFileSync(`docs/review/${f}`, BANNER + out);
  console.log(`docs/review/${f} — đã che, ${out.length} ký tự`);
}
