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

// Nút "⧉ Copy câu" KHÔI PHỤC (sếp 951667397) nhưng CHỈ hiện sau khi user đã trả lời,
// cùng hàng với "🤖 Hỏi AI" — trước khi trả lời cả hai đều không có trong DOM.
const app = read('js/app.js');
assert.ok(app.includes('id="copy-question"') && app.includes('⧉ Copy câu'), 'app: có nút Copy câu');
assert.ok(app.includes('Copy câu hỏi'), 'app: có aria-label Copy câu hỏi');
assert.ok(app.includes('function copyQuestion(item, answered)'), 'app: khôi phục copyQuestion');
assert.ok(app.includes("$('#copy-question').onclick = () => copyQuestion(item, q.answered)"), 'app: nối nút Copy');
assert.ok(app.includes("$('#ask-ai').onclick"), 'app: nút Hỏi AI vẫn được nối');
assert.equal((app.match(/class="question-actions"/g) || []).length, 1, 'app: chỉ một khối question-actions');
const actionLine = app.split('\n').find((l) => l.includes('class="question-actions"')) || '';
assert.ok(/\$\{q\.answered \? '<div class="question-actions">/.test(actionLine), 'app: question-actions chỉ render khi q.answered');
assert.ok(actionLine.indexOf('id="copy-question"') > 0 && actionLine.indexOf('id="copy-question"') < actionLine.indexOf('id="ask-ai"'), 'app: Copy câu đứng trước Hỏi AI, cùng khối');
assert.ok(/question-actions"><button[^>]*id="copy-question"[^>]*>⧉ Copy câu<\/button><button[^>]*id="ask-ai"[^>]*>🤖 Hỏi AI<\/button><\/div>' : ''/.test(actionLine), 'app: cả 2 nút nằm trong nhánh q.answered');
// Nút Copy chép chủ động: clipboard API hoặc textarea tạm (ô nhập -> guard cho phép copy).
assert.ok(/navigator\.clipboard\.writeText\(text\)/.test(app) && /document\.execCommand\('copy'\)/.test(app), 'copyQuestion ghi clipboard qua API hoặc textarea tạm');
assert.ok(app.indexOf('navigator.clipboard.writeText(text)', app.indexOf('function copyQuestion')) < app.indexOf('function copyQuestion') + 900, 'copyQuestion dùng questionText');

// sw.js khai guard để cache đổi khi sửa.
const sw = read('sw.js');
assert.ok(sw.includes("'./js/copy-guard.js'"), 'sw.js SHELL khai js/copy-guard.js');

console.log('OK — copy-guard: chặn copy/select/F12/Ctrl+Shift+C·I·J/Ctrl+U/S/P im lặng, giữ ô nhập + nút Copy câu/Hỏi AI (chỉ hiện sau khi trả lời)');
