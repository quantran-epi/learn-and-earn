// Ghi version cache của service worker theo nội dung thật của các file shell.
// Chạy trước khi upload Pages: node scripts/stamp-sw.mjs
//
// Vì sao: trước đây CACHE là chuỗi viết tay, đổi CSS xong quên bump thì máy đã cài app
// giữ bản cũ. Giờ version = hash nội dung (2 file thay đổi là hash đổi), nên không thể quên.
// sw.js trên repo giữ placeholder "dev"; bản deploy luôn có hash.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const swPath = `${root}sw.js`;
const sw = readFileSync(swPath, 'utf8');

// Danh sách file shell lấy từ chính sw.js để chỉ có một nguồn sự thật.
const listMatch = sw.match(/const SHELL = \[([\s\S]*?)\];/);
if (!listMatch) throw new Error('Không tìm thấy mảng SHELL trong sw.js');
const files = [...listMatch[1].matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);

const hash = createHash('sha256');
for (const f of files.sort()) {
  try { hash.update(f).update(readFileSync(`${root}${f}`)); }
  catch { hash.update(`${f}:missing`); }
}
const version = `len10-quest-${hash.digest('hex').slice(0, 10)}`;

const out = sw.replace(/const CACHE = '[^']*';/, `const CACHE = '${version}';`);
writeFileSync(swPath, out);
console.log(`sw.js CACHE = ${version} (${files.length} file)`);
