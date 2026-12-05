// Kiểm js polyfill che được API thiếu ở WebView cũ. Chạy: node scripts/legacy/polytest.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const src = readFileSync('scripts/legacy/polyfills.js', 'utf8');
// Tạo context "Chrome 57" thiếu at/flat/padStart/entries/values.
const ctx = vm.createContext({ console, Uint8Array, Math, String, Object, Array, crypto: { getRandomValues: (b) => { for (let i=0;i<b.length;i++) b[i]=i*7; } } });
vm.runInContext(`
  delete Array.prototype.at; delete Array.prototype.flat;
  delete String.prototype.padStart;
  delete Object.entries; delete Object.values;
`, ctx);
vm.runInContext(src, ctx);
const out = vm.runInContext(`
  [ [1,2,3].at(-1), [[1],[2]].flat().length, '5'.padStart(2,'0'), Object.entries({a:1}).length, Object.values({a:1,b:2}).length, crypto.randomUUID().length ]
`, ctx);
console.log(JSON.stringify(out));
if (JSON.stringify(out) !== JSON.stringify([3,2,'05',1,2,36])) { console.error('FAIL'); process.exit(1); }
console.log('polyfills OK');
