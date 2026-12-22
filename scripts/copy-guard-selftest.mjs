// Chặn copy câu hỏi: selftest tĩnh (không cần trình duyệt).
// Chạy: node scripts/copy-guard-selftest.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

const guard = read('js/copy-guard.js');
for (const ev of ['contextmenu', 'selectstart', 'copy', 'cut', 'dragstart', 'keydown']) {
  assert.ok(guard.includes(`'${ev}'`), `guard bắt sự kiện ${ev}`);
}
for (const key of ["'F12'", "'u'", "'s'", "'c'", "'i'", "'j'", "'p'", 'preventDefault', 'isField', 'INPUT', 'TEXTAREA', 'isContentEditable']) {
  assert.ok(guard.includes(key), `guard có ${key}`);
}
assert.ok(!/toast\(|alert\(|console\.(log|warn|error)\(/.test(guard), 'guard im lặng: không toast/alert/log');
// Không gọi preventDefault cho sự kiện trong ô nhập (copy/cut/contextmenu/selectstart).
assert.ok(!/contextmenu[^\n]*kill\(e\)/.test(guard.replace("if (!targetField(e)) kill(e);", '')), 'contextmenu tôn trọng ô nhập');

// index.html + mọi trang event/minigame/đặc biệt nạp guard.
const idx = read('index.html');
assert.ok(idx.includes('<script src="./js/copy-guard.js"></script>'), 'index.html nạp copy-guard');
const pages = [
  'docs/fish-event.html', 'docs/den-hung-event.html', 'docs/chua-huong-event.html',
  'docs/winter-12-nights.html', 'docs/sponza-secret.html', 'docs/tet-market-ui.html',
  'docs/word-chain.html', 'docs/math-algebra.html', 'docs/mini-play.html',
];
for (const p of pages) {
  const html = read(p);
  assert.ok(html.includes('src="../js/copy-guard.js"'), `${p} nạp copy-guard`);
  // Phải nạp TRƯỚC script module của game (bắt keydown ngay từ đầu).
  assert.ok(html.indexOf('../js/copy-guard.js') < html.lastIndexOf('<script'), `${p}: guard nạp trước script chính`);
}

// CSS chặn bôi đen (trừ ô nhập) và kéo ảnh.
const css = read('css/style.css');
assert.ok(/user-select:\s*none/.test(css) && /-webkit-user-select:\s*none/.test(css), 'style.css chặn select');
assert.ok(/-webkit-touch-callout:\s*none/.test(css), 'style.css chặn long-press mobile');
assert.ok(/-webkit-user-drag:\s*none/.test(css), 'style.css chặn kéo ảnh');
assert.ok(/input,\s*textarea[^{]*\{[^}]*user-select:\s*text/.test(css), 'ô nhập vẫn chọn/copy được');

// Nút "⧉ Copy câu" đã bỏ khỏi app; nút "🤖 Hỏi AI" giữ nguyên.
const app = read('js/app.js');
assert.ok(!app.includes('id="copy-question"'), 'app: bỏ nút Copy câu');
assert.ok(!app.includes('Copy câu hỏi'), 'app: bỏ chữ Copy câu hỏi');
assert.ok(app.includes('id="ask-ai"') && app.includes('function askAI'), 'app: giữ nút Hỏi AI');
// Nút Copy đã bỏ: không còn handler gọi copyQuestion từ renderQuiz.
assert.ok(!app.includes("$('#copy-question').onclick"), 'app: không còn nối nút copy');
assert.ok(app.includes("$('#ask-ai').onclick"), 'app: nút Hỏi AI vẫn được nối');

// sw.js khai guard để cache đổi khi sửa.
const sw = read('sw.js');
assert.ok(sw.includes("'./js/copy-guard.js'"), 'sw.js SHELL khai js/copy-guard.js');

console.log('OK — copy-guard: chặn copy/select/F12/Ctrl+Shift+C·I·J/Ctrl+U/S/P im lặng, giữ ô nhập + nút Hỏi AI');
