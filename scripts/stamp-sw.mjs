// Ghi version cache của service worker theo nội dung thật của các file shell.
// Chạy trước khi upload Pages: node scripts/stamp-sw.mjs
//
// Vì sao: trước đây CACHE là chuỗi viết tay, đổi CSS xong quên bump thì máy đã cài app
// giữ bản cũ. Giờ version = hash nội dung (2 file thay đổi là hash đổi), nên không thể quên.
// sw.js trên repo giữ placeholder "dev"; bản deploy luôn có hash.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const swPath = `${root}sw.js`;
const sw = readFileSync(swPath, 'utf8');

// Danh sách file shell lấy từ chính sw.js để chỉ có một nguồn sự thật.
// Hash CẢ HAI mảng: SHELL và STATIC. Chỉ hash SHELL thì đổi icon sẽ không bump cache,
// và ảnh cũ kẹt trong cache-first vĩnh viễn.
const listOf = (name) => {
  const m = sw.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`));
  if (!m) throw new Error(`Không tìm thấy mảng ${name} trong sw.js`);
  return [...m[1].matchAll(/'\.\/([^']+)'/g)].map((x) => x[1]);
};
const files = [...new Set([...listOf('SHELL'), ...listOf('STATIC')])];

// Cảnh báo file phát hành chưa khai trong sw.js: chúng sẽ bị cache-first giữ bản cũ
// vì hash không nhìn thấy. Thêm vào SHELL/STATIC khi thấy dòng WARN này.
// Bỏ qua img/promo: ảnh marketing của landing page, không thuộc app shell.
const shipped = [];
for (const dir of ['css', 'js', 'img']) {
  try {
    for (const e of readdirSync(`${root}${dir}`, { recursive: true, withFileTypes: true })) {
      if (!e.isFile()) continue;
      const rel = relative(root, join(e.parentPath, e.name)).split(sep).join('/');
      if (rel.startsWith('img/promo/')) continue;
      shipped.push(rel);
    }
  } catch { /* thư mục không có thì bỏ qua */ }
}
for (const f of readdirSync(root)) if (/\.(png|webmanifest|html)$/.test(f)) shipped.push(f);
for (const f of shipped) if (!files.includes(f)) console.warn(`WARN chưa khai trong sw.js (sẽ kẹt cache): ${f}`);

const hash = createHash('sha256');
for (const f of files.sort()) {
  try { hash.update(f).update(readFileSync(`${root}${f}`)); }
  catch { hash.update(`${f}:missing`); }
}
const version = `len10-quest-${hash.digest('hex').slice(0, 10)}`;

const out = sw.replace(/const CACHE = '[^']*';/, `const CACHE = '${version}';`);
writeFileSync(swPath, out);
console.log(`sw.js CACHE = ${version} (${files.length} file)`);
