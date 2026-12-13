// Test CHE log: chính sự cố ce7d7c2 mới khiến cần test này — regex che cũ
// `https://[\w-]+\.ts\.net` không khớp host nhiều nhãn, hostname Funnel lọt lên Pages.
// Test bằng CHUỖI THẬT và các biến thể, không bằng chuỗi tưởng tượng ngắn hơn.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('./sync-review-log.mjs', import.meta.url), 'utf8');
// Lấy đúng REDACT + MUST_NOT_SURVIVE từ script (import file có side effect ghi đĩa nên eval chuỗi).
const body = src.slice(src.indexOf('const REDACT'), src.indexOf('mkdirSync('));
const mod = new Function(body + '; return { REDACT, MUST_NOT_SURVIVE };')();
const { REDACT, MUST_NOT_SURVIVE } = mod;
const clean = (s) => REDACT.reduce((a, [re, label]) => a.replace(re, label), s);

// 1) Mọi dạng hostname thật phải bị che.
const LEAKS = [
  'https://quans-mac-mini.tailcf66a2.ts.net/docs/math-algebra.html',
  'https://quans-mac-mini.tailcf66a2.ts.net',
  'quans-mac-mini.tailcf66a2.ts.net',
  'quans-mac-mini',
  'tailcf66a2.ts.net',
  'http://a.b.c.ts.net:8901/x',
];
for (const s of LEAKS) {
  const out = clean(s);
  assert.ok(!MUST_NOT_SURVIVE.test(out), `chưa che: ${s} → ${out}`);
}

// 2) Dữ liệu user + hash phải bị che.
for (const s of ['u:quantrandev', 'u:zouk_', 'a'.repeat(64), '118b082e0a22441f…']) {
  assert.ok(!MUST_NOT_SURVIVE.test(clean(s)), `chưa che: ${s}`);
}

// 3) Chữ thường không liên quan KHÔNG được bị đụng (che quá tay = phá log).
const KEEP = ['nước chiết quang hơn', 'phương trình bậc hai', 'https://quantran-epi.github.io/x'];
for (const s of KEEP) assert.equal(clean(s), s, `che nhầm: ${s} → ${clean(s)}`);

console.log(`sync-review-log: ${LEAKS.length} dạng host + 4 dạng dữ liệu đều bị che, ${KEEP.length} chuỗi thường nguyên vẹn — OK`);
