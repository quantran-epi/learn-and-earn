// Ghi version cache của service worker theo nội dung thật của các file shell, đồng thời
// sinh version.json cho app tự phát hiện bản mới.
// Chạy trước khi upload Pages: node scripts/stamp-sw.mjs
//
// Vì sao: trước đây CACHE là chuỗi viết tay, đổi CSS xong quên bump thì máy đã cài app
// giữ bản cũ. Giờ version = hash nội dung (2 file thay đổi là hash đổi), nên không thể quên.
// sw.js trên repo giữ placeholder "dev"; bản deploy luôn có hash.
// version.json dùng CÙNG hash: app mở lên thấy khác bản đã lưu thì purge cache + reload,
// user không phải xoá dữ liệu trang hay cài lại app.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Danh sách file shell lấy từ chính sw.js để chỉ có một nguồn sự thật.
// Hash CẢ HAI mảng: SHELL và STATIC. Chỉ hash SHELL thì đổi icon sẽ không bump cache,
// và ảnh cũ kẹt trong cache-first vĩnh viễn.
const listOf = (sw, name) => {
  const m = sw.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`));
  if (!m) throw new Error(`Không tìm thấy mảng ${name} trong sw.js`);
  return [...m[1].matchAll(/'\.\/([^']+)'/g)].map((x) => x[1]);
};

// Hash nội dung các file shell. Chỉ đọc, không ghi — local server dùng chung hàm này
// nên bản chạy ở máy cũng đổi version ngay khi sửa CSS/JS.
export function shellVersion(root) {
  // Không hash 2 file tự tham chiếu: sw.js (chứa CACHE) và version.json (chính là kết quả).
  // Hash chúng thì mỗi lần chạy ra một số khác, không idempotent.
  const sw = readFileSync(`${root}sw.js`, 'utf8');
  const files = [...new Set([...listOf(sw, 'SHELL'), ...listOf(sw, 'STATIC')])].filter((f) => f !== 'version.json');
  const hash = createHash('sha256');
  for (const f of files.sort()) {
    try { hash.update(f).update(readFileSync(`${root}${f}`)); }
    catch { hash.update(`${f}:missing`); }
  }
  return { version: `len10-quest-${hash.digest('hex').slice(0, 10)}`, files };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const swPath = `${root}sw.js`;
  const sw = readFileSync(swPath, 'utf8');
  const files = [...new Set([...listOf(sw, 'SHELL'), ...listOf(sw, 'STATIC')])];
  const { version } = shellVersion(root);

  // Cảnh báo file phát hành chưa khai trong sw.js: chúng sẽ bị cache-first giữ bản cũ
  // vì hash không nhìn thấy. Thêm vào SHELL/STATIC khi thấy dòng WARN này.
  // Bỏ qua img/promo: ảnh marketing của landing page, không thuộc app shell.
  // Bỏ qua img/landmarks: ~5MB ảnh địa danh, pre-cache lúc install sẽ nặng cho máy cũ;
  // SW vẫn cache-first khi mở tranh lần đầu.
  const shipped = [];
  for (const dir of ['css', 'js', 'img']) {
    try {
      for (const e of readdirSync(`${root}${dir}`, { recursive: true, withFileTypes: true })) {
        if (!e.isFile()) continue;
        const rel = relative(root, join(e.parentPath, e.name)).split(sep).join('/');
        if (rel.startsWith('img/promo/') || rel.startsWith('img/landmarks/')) continue;
        shipped.push(rel);
      }
    } catch { /* thư mục không có thì bỏ qua */ }
  }
  for (const f of readdirSync(root)) if (/\.(png|webmanifest|html)$/.test(f)) shipped.push(f);
  for (const f of shipped) if (!files.includes(f)) console.warn(`WARN chưa khai trong sw.js (sẽ kẹt cache): ${f}`);

  writeFileSync(swPath, sw.replace(/const CACHE = '[^']*';/, `const CACHE = '${version}';`));
  writeFileSync(`${root}version.json`, `${JSON.stringify({ version })}\n`);
  console.log(`sw.js CACHE = ${version} (${files.length} file) · version.json cùng bản`);
}
