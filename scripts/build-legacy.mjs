// Build bundle cho WebView cũ. Chạy: node scripts/build-legacy.mjs
//
// Mọi module trong app import tĩnh (không import động) nên esbuild bundle được 1 file chạy
// bằng thẻ <script> thường — WebView cũ (< Chrome 61) không hiểu type="module".
// Mục tiêu chrome51: sàn esbuild hạ được async/await; Chrome 51 vẫn hiểu class/const/let.
// Vẫn cần js/polyfills-legacy.js cho at()/flat()/randomUUID (Chrome 57+ luôn phải có).
import { buildSync } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;

const result = buildSync({
  entryPoints: [`${root}scripts/legacy/entry.js`],
  bundle: true,
  format: 'iife',
  target: ['chrome51'],
  minify: true,
  legalComments: 'none',
  write: false,
});

const js = result.outputFiles[0].text;
writeFileSync(`${root}js/app.legacy.js`, js);

// Cổng: bản legacy không được chứa cú pháp modern (bắt hồi quy sớm ở CI).
const bad = [
  [/\?\./g, 'optional chaining'],
  [/\?\?/g, 'nullish coalescing'],
  [/\bimport\s*\(/g, 'dynamic import'],
].filter(([re]) => re.test(js)).map(([, name]) => name);
if (bad.length) {
  console.error(`js/app.legacy.js vẫn còn cú pháp mới: ${bad.join(', ')}`);
  process.exit(1);
}
console.log(`js/app.legacy.js: ${(js.length / 1024).toFixed(1)} KB (chrome51, iife)`);
