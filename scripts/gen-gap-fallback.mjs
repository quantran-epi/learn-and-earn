// Sinh css/gap-fallback.css: thay `gap` của flex/grid bằng thứ WebView cũ hiểu.
// Chạy: node scripts/gen-gap-fallback.mjs   (hoặc: npm run gen:gap)
//
// - flex: Chrome <84 bỏ qua `gap` -> thêm margin-left/margin-top cho con thứ 2 trở đi.
// - grid: Chrome 57 có `grid-gap`/`grid-row-gap` (tên cũ); `gap` là alias tới Chrome 66
//   -> phát lại bằng tên cũ, không cần hack margin.
//
// Chỉ bật khi <html> có class .no-gap do JS đo hỗ trợ thật đặt (index.html), nên trình
// duyệt mới KHÔNG BAO GIỜ áp dụng file này.
//
// Giới hạn đã biết: flex-wrap + justify-content: space-between/space-around sẽ lệch
// khoảng chia trên máy cũ. Chấp nhận được — mục tiêu là "không dính chữ", không pixel-perfect.
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const src = readFileSync(`${root}css/style.css`, 'utf8');

// Thay chữ trong comment bằng khoảng trắng để regex không quét trúng.
const stripped = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));

const found = [];
for (const m of stripped.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
  found.push({ selector: m[1].replace(/\s+/g, ' ').trim(), body: m[2], media: '' });
}
for (const m of stripped.matchAll(/@media([^{]+)\{((?:[^{}]*\{[^{}]*\})+)\s*\}/g)) {
  for (const r of m[2].matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    found.push({ selector: r[1].replace(/\s+/g, ' ').trim(), body: r[2], media: m[1].trim() });
  }
}

const decl = (body, prop) => {
  const m = body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`));
  return m ? m[1].trim() : null;
};

const seen = new Set();
const rows = [];
let nFlex = 0;
let nGrid = 0;
let nWrapped = 0;
// Container flex-wrap do người viết tay ở css/legacy-fixes.css. Thêm tên class vào đây
// khi thêm container wrap mới, kèm rule bù tương ứng.
const handledWrapped = ['.collection-row', '.gift-card', '.topbar', '.mini-kcard-name', '.mini-meta', '.mini-kcard-foot'];
const missingWrapped = [];

const emit = (rule, media) => {
  const key = (media ? `@media ${media} ` : '') + rule;
  if (seen.has(key)) return;
  seen.add(key);
  rows.push(media ? `@media ${media} { ${rule} }` : rule);
};

for (const r of found) {
  const display = decl(r.body, 'display');
  if (!display) continue;
  const isFlex = /^(inline-)?flex$/.test(display);
  const isGrid = /^(inline-)?grid$/.test(display);
  if (!isFlex && !isGrid) continue;

  const gap = decl(r.body, 'gap');
  if (!gap) continue;

  const parts = gap.split(/\s+/).map((v) => (v === 'normal' ? '0' : v));
  const rowGap = parts[0];
  const colGap = parts[1] ?? parts[0];

  const sels = r.selector.split(',').map((s) => s.trim()).filter((s) => s && !s.includes('::'));
  if (!sels.length) continue;
  const sel = sels.join(', ');

  if (isGrid) {
    nGrid++;
    emit(
      rowGap === colGap
        ? `${sel} { grid-gap: ${rowGap}; }`
        : `${sel} { grid-row-gap: ${rowGap}; grid-column-gap: ${colGap}; }`,
      r.media,
    );
    continue;
  }

  const column = /column/.test(decl(r.body, 'flex-direction') || '');
  const wrapped = /wrap/.test(decl(r.body, 'flex-wrap') || '');
  if (wrapped) {
    // Không tự sinh cho flex-wrap: margin-left sẽ đẩy lệch item đầu mỗi dòng.
    // Container wrap phải được viết tay trong css/legacy-fixes.css.
    if (!handledWrapped.some((h) => sel.includes(h))) {
      missingWrapped.push(sel);
      continue;
    }
    nWrapped++;
    continue;
  }
  const props = [];
  if (column) {
    if (rowGap !== '0') props.push(`margin-top: ${rowGap}`);
  } else if (colGap !== '0') {
    props.push(`margin-left: ${colGap}`);
  }
  if (!props.length) continue;

  nFlex++;
  // Hai điều kiện, vì [hidden] vẫn là sibling trong cây:
  //   :not(:first-child) -> không bao giờ đụng con đầu tiên của DOM
  //   :not([hidden])     -> bản thân con đang hiển thị
  // Cặp này xử được ca badge mất kết nối đứng đầu (hidden) mà pill thật vẫn là "thứ hai".
  emit(`.no-gap ${sel} > *:not(:first-child):not([hidden]) { ${props.join('; ')}; }`, r.media);
}

const out = `/* SINH TỰ ĐỘNG bởi scripts/gen-gap-fallback.mjs — đừng sửa tay.
   Nguồn: css/style.css. Chạy lại: npm run gen:gap
   Chỉ áp dụng khi <html class="no-gap"> (JS đo flex-gap không hỗ trợ).
   Grid dùng grid-gap/grid-row-gap (tên cũ Chrome 57 hiểu), không cần .no-gap. */
${rows.join('\n')}
`;
writeFileSync(`${root}css/gap-fallback.css`, out);
console.log(`css/gap-fallback.css: ${rows.length} rule (flex ${nFlex}, grid ${nGrid}, wrap viết tay ${nWrapped})`);
if (missingWrapped.length) {
  console.error(`\nFAIL: flex-wrap container chưa có bù tay trong css/legacy-fixes.css:\n  ${missingWrapped.join('\n  ')}`);
  process.exit(1);
}
