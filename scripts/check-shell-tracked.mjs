// So SHELL trong sw.js với git ls-tree HEAD: file nào chưa track = sẽ 404 lúc cache.addAll.
// Chạy: node scripts/check-shell-tracked.mjs  (chỉ đọc, không sửa gì)
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const src = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const block = src.match(/const SHELL = \[([\s\S]*?)\];/);
if (!block) throw new Error('không tìm thấy const SHELL trong sw.js');
const paths = [...block[1].matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);
// So với INDEX (thứ sẽ được commit), không phải HEAD: guard chạy TRƯỚC commit nên file mới
// stage còn thiếu trong HEAD. Cộng thêm HEAD để bắt trường hợp file chưa stage mà đã có sẵn.
const cwd = new URL('..', import.meta.url);
const tracked = new Set([
  ...execSync('git ls-tree -r --name-only HEAD', { cwd }).toString().split('\n'),
  ...execSync('git ls-files --cached', { cwd }).toString().split('\n'),
].filter(Boolean));

const missing = paths.filter((p) => !tracked.has(p));
console.log(`SHELL: ${paths.length} mục · thiếu trong HEAD+index: ${missing.length}`);
for (const p of missing) console.log(`  THIẾU  ${p}  ${existsSync(new URL('../' + p, import.meta.url)) ? '(có ở working tree)' : '(KHÔNG tồn tại)'}`);
// cache cũng phải khớp hash: stamp-sw tính hash, đây chỉ cảnh báo lệch.
const cache = (src.match(/const CACHE = '([^']+)'/) || [])[1];
console.log('CACHE =', cache);
process.exit(missing.length ? 1 : 0);
