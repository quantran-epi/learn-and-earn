// Theme Giáng Sinh: cửa sổ ngày VN (01–26/12/2026, ẩn từ 00:00 27/12 VN), cờ admin fail-safe,
// route admin xmas-theme (bump configV + audit log + chặn chưa đăng nhập).
// Chạy: node scripts/xmas-selftest.mjs  (KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { xmasOn } from '../js/xmas.js';
import { createAdmin } from './admin-api.mjs';
import { activePromo, newData, readState } from './local-state.mjs';

const at = (iso) => Date.parse(iso);
// --- 1) Cửa sổ giờ VN (UTC+7) ---
assert.equal(xmasOn(at('2026-11-30T16:59:59Z'), true), false, '23:59:59 30/11 VN = chưa bật');
assert.equal(xmasOn(at('2026-11-30T17:00:00Z'), true), true, '00:00 01/12 VN = bật');
assert.equal(xmasOn(at('2026-12-18T03:00:00Z'), true), true, '18/12 bật');
assert.equal(xmasOn(at('2026-12-24T16:59:59Z'), true), true, '23:59:59 24/12 VN bật');
assert.equal(xmasOn(at('2026-12-26T16:59:59Z'), true), true, '23:59:59 26/12 VN vẫn hiện (hết ngày 26/12)');
assert.equal(xmasOn(at('2026-12-26T17:00:00Z'), true), false, '00:00 27/12 VN = tắt');
assert.equal(xmasOn(at('2026-12-31T12:00:00Z'), true), false, '31/12 tắt');
assert.equal(xmasOn(at('2027-12-25T05:00:00Z'), true), false, 'năm khác tắt');
// --- 2) Cờ admin fail-safe: thiếu / sai kiểu / false = theme thường ---
assert.equal(xmasOn(at('2026-12-25T05:00:00Z'), false), false, 'admin tắt -> tắt');
assert.equal(xmasOn(at('2026-12-25T05:00:00Z'), undefined), false, 'thiếu cờ -> theme thường');
assert.equal(xmasOn(at('2026-12-25T05:00:00Z'), 'true'), false, 'không phải boolean true -> thường');
// --- 3) Config mặc định + route admin ---
const data = newData();
assert.equal(data.config.xmasTheme, true, 'mặc định bật (tự tắt theo ngày)');
const sent = [];
const admin = createAdmin({
  data, save: () => {}, send: async (t) => { sent.push(t); }, readState, activePromo,
  adminDir: new URL('../admin', import.meta.url).pathname, backup: null, presence: null, lessonLog: null,
});
const mkRes = () => { const o = { status: 0, headers: {}, body: '' }; return { o, writeHead(s, h) { o.status = s; Object.assign(o.headers, h || {}); return this; }, end(c) { o.body = c == null ? '' : String(c); } }; };
const XFF = { 'x-forwarded-for': '203.0.113.12', 'x-forwarded-proto': 'https' };
const post = async (url, body, headers = XFF) => { const res = mkRes(); await admin.post({ method: 'POST', url, headers, socket: {}, on() {}, destroy() {} }, res, new URL(url, 'http://x'), body); return res; };
const get = (url, headers) => { const res = mkRes(); admin.get({ method: 'GET', url, headers, socket: {}, on() {}, destroy() {} }, res, new URL(url, 'http://x')); return res; };
const J = (r) => { try { return JSON.parse(r.o.body); } catch { return null; } };
await post('/admin/api/otp', {});
const code = sent[0].match(/(\d{6})/)[1];
const ok = await post('/admin/api/login', { code });
const csrf = ok.o.headers['Set-Cookie'].split(';')[0];
const auth = { ...XFF, cookie: csrf, 'x-admin-token': JSON.parse(ok.o.body).csrf };
assert.equal(J(get('/admin/api/state', { ...XFF, cookie: csrf })).xmasTheme, true, 'state admin thấy cờ');
const v0 = data.config.configV;
let r = J(await post('/admin/api/xmas-theme', { on: false }, auth));
assert.equal(r.ok, true); assert.equal(r.xmasTheme, false);
assert.equal(data.config.xmasTheme, false, 'lưu vào config');
assert.equal(data.config.themeAuto, false, 'route xmas-theme quy về công tắc tổng: tắt hẳn theme');
assert.ok(data.config.configV > v0, 'bump configV để app nạp lại');
assert.equal(J(get('/admin/api/state', { ...XFF, cookie: csrf })).xmasTheme, false);
const last = data.admin.log[data.admin.log.length - 1];
assert.equal(last.action, 'xmas-theme'); assert.deepEqual(last.before, { themeAuto: true }); assert.deepEqual(last.after, { themeAuto: false });
const v1 = data.config.configV;
r = J(await post('/admin/api/xmas-theme', { on: false }, auth));
assert.equal(r.unchanged, true); assert.equal(data.config.configV, v1, 'bấm lại cùng trạng thái: không bump');
r = J(await post('/admin/api/xmas-theme', { on: true }, auth));
assert.equal(r.xmasTheme, true); assert.ok(data.config.configV > v1);
assert.equal((await post('/admin/api/xmas-theme', { on: false })).o.status, 404, 'chưa đăng nhập bị chặn'); assert.equal(data.config.xmasTheme, true);
// Tắt hẳn (themeAuto false, dữ liệu cũ không có cờ) = theme thường phía app (fail-safe); admin state báo false.
data.config.themeAuto = false; delete data.config.xmasTheme;
assert.equal(J(get('/admin/api/state', { ...XFF, cookie: csrf })).xmasTheme, false);
// --- 4) Chống hồi quy: mọi response cần cờ + CSS có tôn trọng reduced-motion ---
const srv = readFileSync(new URL('./local-server.mjs', import.meta.url), 'utf8');
assert.ok((srv.match(/\.\.\.xmasFields\(/g) || []).length >= 5, 'mọi response (register/login/state/ping/action) kèm xmasTheme');
const css = readFileSync(new URL('../css/xmas.css', import.meta.url), 'utf8');
assert.ok(css.includes('prefers-reduced-motion'), 'CSS tắt hiệu ứng khi giảm chuyển động');
assert.ok(/html\[data-season="xmas"\] \.hero-quest::before/.test(css) && css.includes('pointer-events: none'), 'tuyết không bắt tap');
assert.ok(!/(^|[;{\s])inset\s*:/.test(css), 'không dùng shorthand inset (WebView cũ)');
const idx = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.ok(idx.includes('./css/xmas.css'), 'index.html nạp css/xmas.css');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
assert.ok(sw.includes("'./css/xmas.css'") && sw.includes("'./js/xmas.js'"), 'sw.js SHELL khai css/js của theme');
// --- 5) Splash Giáng Sinh: cache cờ server + script inline đọc cache trước khi gọi mạng, fail-safe ---
assert.ok(idx.includes('xmas-theme:v1') && idx.includes('splash-xmas'), 'splash đọc cache cờ + có khối trang trí xmas');
assert.ok(!idx.includes("if (localStorage.getItem('xmas-theme:v1') !== '1') return;"), 'splash không còn chặn theo cache cũ: theme tính theo ngày VN ngay lần mở đầu');
assert.ok(css.includes('.splash-xmas') && css.includes('html[data-season="xmas"] .sx-santa') && /\.sx-santa,[\s\S]{0,200}animation: none !important/.test(css), 'splash xmas tắt animation khi reduced-motion');
assert.ok(css.includes('.xmas-hero-art') && css.includes('body::before'), 'hero art + tuyết toàn trang có CSS');
const store = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8');
assert.ok(store.includes("if (!saved || typeof saved.xmasTheme !== 'boolean') state.xmasTheme = cachedXmasFlag();"), 'máy mới/cache trống: app theo cache splash, rời splash không nháy về theme thường');
// --- 6) Hoạt ảnh (sếp 951667322): đủ phần chính + reduced-motion tắt hết ---
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
for (const k of ['xh-fly', 'xh-bob', 'xh-swing', 'xh-smoke', 'xh-moonglow', 'xh-glint', 'xh-st', 'xh-window']) {
  assert.ok(app.includes(k), 'hero SVG có lớp ' + k);
}
for (const k of ['xmas-hero-fly', 'xmas-hero-bob', 'xmas-swing', 'xmas-smoke', 'xmas-star', 'xmas-glint', 'xmas-bulb', 'xmas-screen-in', 'xmas-head-shimmer', 'xmas-lace', 'xmas-nav-bounce', 'xmas-nav-hop', 'xmas-brand-twinkle', 'xmas-gift-rock', 'xmas-santa-bob', 'xmas-flake']) {
  assert.ok(css.includes('@keyframes ' + k), 'có keyframes ' + k);
}
assert.ok(idx.includes('class="sx-flk"'), 'splash có lớp hoa tuyết lấp lánh');
const rm = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
for (const k of ['body::before', 'body::after', '.hero-quest::before', '.hero-quest::after', '.xh-fly', '.xh-bob', '.xh-swing', '.xh-smoke', '.xh-glint', '.xh-st', '.xh-moonglow', '.xh-moon-pulse', '.xh-window', '.xh-winglow', '.sx-santa', '.sx-santa-bob', '.sx-star', '.sx-flk', '.brand::after', '.screen', '.section-head h2', '.lesson-header h2', '.mission::after', '.missions-card::after', '.nav-item span::before', '.splash-gift']) {
  assert.ok(rm.includes(k), 'reduced-motion tắt ' + k);
}
assert.ok(!/animation:[^;]*infinite/.test(rm), 'không animation lặp nào bật trong reduced-motion');
// --- 7) Tuyết rơi nhẹ mọi màn (sếp 951667323/324) ---
assert.ok(css.includes('@keyframes xmas-snow-fall'), 'có keyframes tuyết nhẹ dùng chung');
assert.ok(/html\[data-season="xmas"\] \.app-shell \{ position: relative; z-index: 1; \}/.test(css), 'tuyết trang nằm sau .app-shell, không đè chữ/nút');
{
  const i = css.indexOf('html[data-season="xmas"] body::before,\nhtml[data-season="xmas"] body::after {');
  assert.ok(i >= 0 && css.slice(i, i + 400).includes('z-index: 0') && css.slice(i, i + 400).includes('pointer-events: none'), 'tuyết trang dưới nội dung + không bắt tap');
}
assert.ok(app.includes("document.body.classList.toggle('is-quizzing', !!(view.quiz && !view.quiz.done))"), 'đang làm bài/thi có class is-quizzing');
assert.ok(css.includes('body.is-quizzing::before') && css.includes('body.is-quizzing::after'), 'làm bài/thi: tuyết trang nhạt hơn');
for (const sel of ['.vung1-root:not([hidden])::before', '.vung1-root .v1-lite::before', '.reward-modal.is-open::before', '.ai-modal::before', 'dialog.confirm-modal::backdrop']) {
  assert.ok(css.includes(sel), 'có tuyết nhẹ cho ' + sel);
  assert.ok(rm.includes(sel), 'reduced-motion tắt tuyết ' + sel);
}
assert.ok(/xmas-snow-fall[^{]*\{[^}]*from \{ transform: translate3d\(60px, 0, 0\); \}\s*to\s+\{ transform: translate3d\(-60px, 300px, 0\); \}/.test(css), 'tuyết nhẹ chỉ dịch transform 60x300 khớp lưới');
for (const sel of ['.vung1-root:not([hidden])::before', '.vung1-root .v1-lite::before', '.reward-modal.is-open::before', '.ai-modal::before']) {
  const i = css.indexOf('html[data-season="xmas"] ' + sel);
  assert.ok(i >= 0 && css.slice(i, i + 420).includes('pointer-events: none'), 'tuyết ' + sel + ' không bắt tap');
}
assert.ok(css.indexOf('html[data-season="xmas"] .vung1-root .v1-lite > *') > 0, 'nội dung bản đồ nhẹ nằm trên tuyết');
assert.ok(css.includes('.vung1-root[data-lite]::before { content: none; }'), 'bản nhẹ không chồng 2 lớp tuyết');
assert.ok(css.includes('html[data-season="xmas"] .vung1-root .zoomhint { z-index: 3; }'), 'nút UI bản đồ nằm trên tuyết');
console.log('xmas-selftest OK');
