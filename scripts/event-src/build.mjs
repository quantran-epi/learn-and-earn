// Bundle đồ hoạ/engine của 3 event từ scripts/event-src -> js/*-engine.js (ESM, browser).
// Nguồn câu KHÔNG nhúng trong bundle: js/fish-data.js, js/den-hung-data.js, js/chua-huong-data.js
// (đều đọc STEPS từ js/content.js) vẫn là nguồn thật cho cả server lẫn client.
import { build } from 'esbuild';
const extData = {
  name: 'ext-data',
  setup(pl) { pl.onResolve({ filter: /(-data|content)\.js$/ }, (a) => ({ path: './' + a.path.split('/').pop(), external: true })); },
};
const opts = (entry, out) => ({ entryPoints: [entry], bundle: true, format: 'esm', outfile: out, target: ['es2020'], minify: true, legalComments: 'none', plugins: [extData] });
await build(opts('scripts/event-src/den-hung/data-entry.ts', 'js/den-hung-stages.js'));
await build(opts('scripts/event-src/chua-huong/data-entry.ts', 'js/chua-huong-stages.js'));
await build(opts('scripts/event-src/fish/client-entry.ts', 'js/fish-engine.js'));
await build(opts('scripts/event-src/den-hung/client-entry.ts', 'js/den-hung-engine.js'));
await build(opts('scripts/event-src/chua-huong/client-entry.ts', 'js/chua-huong-engine.js'));
console.log('bundled');
