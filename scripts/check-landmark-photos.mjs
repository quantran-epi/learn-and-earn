// Kiểm ảnh địa danh: mọi `photo` trong js/vung-data.js phải trỏ tới file tồn tại,
// > 0 byte và ≤ 10MB. Xuất bảng credit/license và cảnh báo landmark chưa có ảnh.
// Chạy: node scripts/check-landmark-photos.mjs
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MAX = 10 * 1024 * 1024;

const dataSrc = readFileSync(ROOT + 'js/vung-data.js', 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(dataSrc, sandbox);
const regions = sandbox.window.VUNG_REGIONS || {};

let errors = 0, checked = 0, missing = 0;
const rows = [];
for (const region of Object.values(regions)) {
  for (const lm of region.landmarks || []) {
    if (!lm.photo) { missing++; rows.push([lm.id, lm.name, '—', '—', 'THIẾU ẢNH']); continue; }
    checked++;
    const rel = lm.photo.replace(/^\.?\//, '');
    const abs = ROOT + rel;
    let note = 'OK';
    try {
      const st = statSync(abs);
      if (!st.isFile()) { note = 'KHÔNG PHẢI FILE'; errors++; }
      else if (st.size === 0) { note = 'RỖNG (0 byte)'; errors++; }
      else if (st.size > MAX) { note = `QUÁ LỚN ${(st.size / 1048576).toFixed(1)}MB`; errors++; }
    } catch {
      note = 'KHÔNG TỒN TẠI: ' + rel; errors++;
    }
    if (!lm.photoCredit || !lm.photoLicense || !lm.photoSrcUrl) { note += ' · THIẾU CREDIT/LICENSE'; errors++; }
    rows.push([lm.id, lm.name, lm.photoLicense || '—', lm.photoCredit || '—', note]);
  }
}

for (const [id, name, lic, credit, note] of rows) {
  console.log(`${note === 'OK' ? 'ok  ' : 'LỖI '} ${id.padEnd(14)} ${String(lic).padEnd(16)} ${credit.slice(0, 40).padEnd(42)} ${note === 'OK' ? '' : note}`);
}
console.log(`\n${checked} ảnh có khai báo, ${missing} landmark chưa có ảnh, ${errors} lỗi.`);
process.exit(errors ? 1 : 0);
