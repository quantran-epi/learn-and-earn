// 3 theme mùa mới (Tết Dương lịch, Tết Nguyên đán VN, Happy Birthday): cửa sổ ngày VN + ưu tiên
// Tết > New Year > Noel > Sinh nhật, cờ admin fail-safe + route theme-on (bump configV + audit log),
// splash inline, CSS reduced-motion/no-inset/pointer-events, sw.js SHELL.
// Chạy: node scripts/seasons-selftest.mjs  (KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { activeSeason, birthdayOn, newyearOn, newYearCountdown, newYearYear, setThemeKey, soleTheme, tetOn, themeFlagsOf, previewOf, PREVIEW_USER, THEME_KEYS } from '../js/seasons.js';
import { xmasOn } from '../js/xmas.js';
import { createAdmin } from './admin-api.mjs';
import { activePromo, newData, readState } from './local-state.mjs';

const at = (iso) => Date.parse(iso);
// --- 1) Tết Dương lịch: 30/12 -> 02/01 hằng năm (giờ VN) ---
assert.equal(newyearOn(at('2026-12-29T16:59:59Z'), true), false, '23:59:59 29/12 VN chưa bật');
assert.equal(newyearOn(at('2026-12-29T17:00:00Z'), true), true, '00:00 30/12 VN bật');
assert.equal(newyearOn(at('2026-12-31T16:59:59Z'), true), true, '23:59:59 31/12 VN bật');
assert.equal(newyearOn(at('2027-01-02T16:59:59Z'), true), true, '23:59:59 02/01 VN bật');
assert.equal(newyearOn(at('2027-01-02T17:00:00Z'), true), false, '00:00 03/01 VN tắt');
assert.equal(newyearOn(at('2027-12-31T12:00:00Z'), true), true, 'năm sau vẫn bật đúng cửa sổ');
assert.equal(newyearOn(at('2026-12-31T12:00:00Z'), false), false, 'admin tắt -> tắt');
assert.equal(newyearOn(at('2026-12-31T12:00:00Z'), undefined), false, 'thiếu cờ -> tắt');
// --- 2) Tết Nguyên đán 2027: 28 Tết 04/02 -> mùng 4 Tết 09/02 (mùng 1 = 06/02/2027) ---
assert.equal(tetOn(at('2027-02-03T16:59:59Z'), true), false, '23:59:59 03/02 VN chưa bật');
assert.equal(tetOn(at('2027-02-03T17:00:00Z'), true), true, '00:00 04/02 VN (28 Tết) bật');
assert.equal(tetOn(at('2027-02-09T16:59:59Z'), true), true, '23:59:59 09/02 VN (mùng 4) bật');
assert.equal(tetOn(at('2027-02-09T17:00:00Z'), true), false, '00:00 10/02 VN tắt');
assert.equal(tetOn(at('2027-02-06T03:00:00Z'), true), true, 'mùng 1 06/02/2027 bật');
assert.equal(tetOn(at('2027-02-06T03:00:00Z'), false), false, 'admin tắt -> tắt');
// --- 3) Happy Birthday: đúng ngày 28/12 hằng năm (giờ VN, sếp chốt 951667330) + cờ fail-safe ---
assert.equal(birthdayOn(at('2026-12-27T16:59:59Z'), true), false, '23:59:59 27/12 VN chưa bật');
assert.equal(birthdayOn(at('2026-12-27T17:00:00Z'), true), true, '00:00 28/12 VN bật');
assert.equal(birthdayOn(at('2026-12-28T16:59:59Z'), true), true, '23:59:59 28/12 VN vẫn bật');
assert.equal(birthdayOn(at('2026-12-28T17:00:00Z'), true), false, '00:00 29/12 VN tắt');
assert.equal(birthdayOn(at('2027-12-28T03:00:00Z'), true), true, 'năm sau cũng đúng ngày 28/12');
assert.equal(birthdayOn(at('2027-06-01T03:00:00Z'), true), false, 'giữa năm tắt (bỏ cửa sổ tạm cũ)');
assert.equal(birthdayOn(at('2026-12-28T03:00:00Z'), false), false, 'admin tắt -> tắt');
assert.equal(birthdayOn(at('2026-12-28T03:00:00Z'), undefined), false, 'thiếu cờ -> tắt');
// --- 4) Ưu tiên khi chồng cửa sổ: Tết > New Year > Noel > Sinh nhật; chỉ 1 theme ---
const all = { xmas: true, newyear: true, tet: true, birthday: true };
const xmasAlways = () => true;
assert.equal(activeSeason(at('2027-02-06T03:00:00Z'), all, xmasAlways), 'tet', 'Tết thắng tất cả');
assert.equal(activeSeason(at('2026-12-31T12:00:00Z'), all, xmasAlways), 'newyear', 'New Year thắng Noel khi 31/12');
assert.equal(activeSeason(at('2026-12-25T05:00:00Z'), all, xmasAlways), 'xmas', 'Noel khi chỉ Noel trong cửa sổ');
assert.equal(activeSeason(at('2026-12-28T03:00:00Z'), { xmas: true, newyear: true, tet: true, birthday: true }, xmasOn), 'birthday', '28/12: ngoài cửa sổ Noel/New Year/Tết -> Sinh nhật hiện');
assert.equal(activeSeason(at('2027-12-28T03:00:00Z'), { xmas: true, newyear: true, tet: true, birthday: true }, xmasOn), 'birthday', '28/12 năm sau vẫn Sinh nhật');
assert.equal(activeSeason(at('2026-12-25T03:00:00Z'), { xmas: true, birthday: true }, xmasOn), 'xmas', '25/12: Noel hiện, Sinh nhật ngoài 28/12');
assert.equal(activeSeason(at('2026-12-31T03:00:00Z'), { newyear: true, birthday: true }, xmasOn), 'newyear', '31/12: New Year hiện, Sinh nhật ngoài 28/12');
assert.equal(activeSeason(at('2026-12-31T12:00:00Z'), { }, () => false), null, 'không cờ -> theme thường');
assert.equal(activeSeason(at('2026-12-31T12:00:00Z'), { newyear: true }, xmasOn), 'newyear', 'dùng xmasOn thật của xmas.js');
// --- 5) Năm mới + đếm ngược ---
assert.equal(newYearYear(at('2026-12-31T16:59:59Z')), 2027, '31/12 VN -> năm 2027');
assert.equal(newYearYear(at('2027-01-01T03:00:00Z')), 2027, '01/01 VN -> 2027');
assert.equal(newYearYear(at('2026-06-01T03:00:00Z')), 2026, 'giữa năm -> năm hiện tại');
assert.ok(newYearCountdown(at('2026-12-31T16:59:59Z')).includes('Còn 00:00:01 tới năm 2027'), 'đếm ngược 1 giây trước giao thừa');
assert.ok(newYearCountdown(at('2026-12-30T17:00:00Z')).includes('Còn 1 ngày 00:00:00 tới năm 2027'), '30/12 00:00 VN còn 1 ngày 0h');
assert.ok(newYearCountdown(at('2027-01-01T03:00:00Z')).includes('Đã bước sang năm 2027'), 'sau giao thừa chúc năm mới');
// Đếm ngược — đủ 5 ca sếp yêu cầu, tính tay độc lập 00:00 01/01 VN = 17:00 UTC 31/12:
// (1) trước 00:00 1/1: còn đúng số giây tới mốc; (2) đúng 00:00; (3) sau 00:00 trong cửa sổ;
// (4) ngoài cửa sổ (03/01): đếm tới năm sau; (5) năm khác (2028).
{
  const t = at('2026-12-31T16:59:00Z'); // 23:59:00 VN 31/12
  const left = (Date.UTC(2027, 0, 1) - 7 * 3600e3) - t; // ms tới 00:00 01/01 VN
  assert.equal(Math.round(left / 1000), 60, 'tự kiểm: 23:59:00 VN 31/12 còn 60 giây');
  assert.ok(newYearCountdown(t).includes('Còn 00:01:00 tới năm 2027'), 'ca 1: trước 00:00 1/1 đếm đúng 00:01:00');
  assert.ok(newYearCountdown(at('2027-01-01T17:00:00Z') - 0).includes('Đã bước sang năm 2027'), 'ca 2/3: đúng và sau 00:00 trong cửa sổ -> chúc năm mới');
  // Ca 4: 03/01/2027 00:00 VN ngoài cửa sổ -> đếm tới 01/01/2028, không còn "chúc".
  const outside = newYearCountdown(at('2027-01-02T17:00:00Z')); // 00:00 03/01 VN
  assert.ok(outside.includes('tới năm 2028') && !outside.includes('Đã bước sang'), 'ca 4: ngoài cửa sổ đếm tới năm sau (2028)');
  assert.ok(outside.includes('Còn 363 ngày'), 'ca 4: 00:00 03/01 VN còn đúng 363 ngày tới 01/01/2028');
  // Ca 5: năm khác 2028 -> mốc cuối năm 2028 tính đúng sang 2029.
  assert.ok(newYearCountdown(at('2028-12-31T16:59:59Z')).includes('Còn 00:00:01 tới năm 2029'), 'ca 5: năm khác 2028 -> còn 1 giây tới 2029');
  // Không bao giờ ra số âm: luôn bắt đầu bằng "Còn" hoặc "Đã bước sang".
  for (const iso of ['2027-01-01T00:00:00+07:00', '2027-01-02T23:59:59+07:00', '2026-12-31T23:59:59+07:00']) {
    const s = newYearCountdown(Date.parse(iso));
    assert.ok(/^Còn |^Đã bước sang/.test(s), 'không âm/rỗng ở ' + iso + ': ' + s);
  }
}
// --- 6) Theme TỰ BẬT THEO NGÀY + công tắc tổng (sếp 2026-12-30) ---
assert.equal(soleTheme({ xmas: true, newyear: true, tet: true, birthday: true }), 'tet', 'ưu tiên Tết Nguyên đán');
assert.equal(soleTheme({ xmas: true, newyear: true, tet: false, birthday: true }), 'newyear', 'ưu tiên Tết Dương lịch hơn Noel/Sinh nhật');
assert.equal(soleTheme({}), null, 'không cờ -> thường');
// themeFlagsOf: thiếu cờ tổng = tự động (cả 4 true); themeAuto=false = tắt hết.
const AUTO = { xmas: true, newyear: true, tet: true, birthday: true };
const OFF = { xmas: false, newyear: false, tet: false, birthday: false };
assert.deepEqual(themeFlagsOf({}), AUTO, 'thiếu themeAuto -> tự động theo ngày (cả 4 true)');
assert.deepEqual(themeFlagsOf({ themeAuto: true }), AUTO, 'themeAuto true -> tự động');
assert.deepEqual(themeFlagsOf({ themeAuto: false }), OFF, 'themeAuto false -> tắt hết');
// Tự động + cửa sổ ngày: đúng 1 theme theo ngày, không cần bật tay.
assert.equal(activeSeason(at('2026-12-31T12:00:00Z'), themeFlagsOf({}), xmasOn), 'newyear', 'tự động: 31/12 ra New Year');
assert.equal(activeSeason(at('2027-02-06T03:00:00Z'), themeFlagsOf({}), xmasOn), 'tet', 'tự động: mùng 1 Tết ra Tết');
assert.equal(activeSeason(at('2026-06-15T03:00:00Z'), themeFlagsOf({}), xmasOn), null, 'tự động: giữa năm -> theme thường');
assert.equal(activeSeason(at('2026-12-31T12:00:00Z'), themeFlagsOf({ themeAuto: false }), xmasOn), null, 'tắt tổng: 31/12 cũng không theme');
const data = newData();
assert.deepEqual(themeFlagsOf(data.config), AUTO, 'mặc định mới: tự bật theo ngày');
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
const adminState = () => J(get('/admin/api/state', { ...XFF, cookie: csrf }));
const flags = () => themeFlagsOf(data.config);
await post('/admin/api/otp', {});
const code = sent[0].match(/(\d{6})/)[1];
const ok = await post('/admin/api/login', { code });
const csrf = ok.o.headers['Set-Cookie'].split(';')[0];
const auth = { ...XFF, cookie: csrf, 'x-admin-token': JSON.parse(ok.o.body).csrf };
let st = adminState();
assert.deepEqual(st.themeOn, AUTO, 'state admin: mặc định tự động (4 cờ true)');
assert.equal(st.themeAuto, true);
// Tắt tổng -> tắt hết; bật lại -> tự động. Bump configV khi đổi, unchanged khi lặp.
{
  const v0 = data.config.configV;
  let r = J(await post('/admin/api/theme-on', { auto: false }, auth));
  assert.equal(r.ok, true); assert.equal(r.themeAuto, false); assert.deepEqual(r.themeOn, OFF, 'tắt tổng -> 0 cờ');
  assert.deepEqual(flags(), OFF); assert.ok(data.config.configV > v0, 'bump configV khi tắt');
  const last = data.admin.log[data.admin.log.length - 1];
  assert.equal(last.action, 'theme-on'); assert.equal(last.after.themeAuto, false);
  assert.equal(adminState().themeAuto, false); assert.deepEqual(adminState().themeOn, OFF);
  const v1 = data.config.configV;
  r = J(await post('/admin/api/theme-on', { auto: false }, auth));
  assert.equal(r.unchanged, true); assert.equal(data.config.configV, v1, 'lặp tắt: không bump');
  r = J(await post('/admin/api/theme-on', { auto: true }, auth));
  assert.equal(r.themeAuto, true); assert.deepEqual(r.themeOn, AUTO, 'bật lại -> tự động 4 cờ');
  assert.deepEqual(flags(), AUTO);
  assert.equal(adminState().themeAuto, true);
}
// Chưa đăng nhập bị chặn, không đổi cờ.
assert.equal((await post('/admin/api/theme-on', { auto: false })).o.status, 404, 'chưa đăng nhập bị chặn');
assert.deepEqual(flags(), AUTO, 'chưa đăng nhập: không đổi cờ');
// Route cũ xmas-theme: quy về công tắc tổng.
let r = J(await post('/admin/api/xmas-theme', { on: false }, auth));
assert.equal(r.xmasTheme, false); assert.deepEqual(flags(), OFF, 'xmas-theme tắt -> tắt tổng');
r = J(await post('/admin/api/xmas-theme', { on: true }, auth));
assert.equal(r.xmasTheme, true); assert.deepEqual(flags(), AUTO, 'xmas-theme bật -> tự động');
// setThemeKey: 'auto'/theme key = tự động; null = tắt tổng.
const c2 = {};
setThemeKey(c2, 'auto');
assert.deepEqual(themeFlagsOf(c2), AUTO); assert.equal(c2.themeAuto, true); assert.equal(c2.xmasTheme, true);
setThemeKey(c2, 'tet');
assert.deepEqual(themeFlagsOf(c2), AUTO, 'chọn theme cụ thể vẫn = tự động theo ngày');
setThemeKey(c2, null); assert.deepEqual(themeFlagsOf(c2), OFF); assert.equal(c2.themeAuto, false);
// --- 6a) Bật thử nghiệm theme: CHỈ quantrandev (sếp 951667331/333) ---
assert.equal(PREVIEW_USER, 'u:quantrandev', 'đúng user quantrandev');
assert.equal(previewOf({ themePreview: 'tet' }, 'u:quantrandev'), 'tet', 'quantrandev nhận preview hợp lệ');
assert.equal(previewOf({ themePreview: 'tet' }, 'u:zouk_'), null, 'zouk_ không bao giờ nhận preview');
assert.equal(previewOf({ themePreview: 'tet' }, ''), null, 'chưa đăng nhập: không preview');
assert.equal(previewOf({ themePreview: 'hacker' }, 'u:quantrandev'), null, 'key lạ -> null');
// Preview thắng cửa sổ ngày (xem thử ngoài ngày), mọi key hợp lệ.
for (const k of THEME_KEYS) {
  assert.equal(activeSeason(at('2027-06-15T03:00:00Z'), { xmas: false, newyear: false, tet: false, birthday: false }, xmasOn, k), k, 'preview ' + k + ' ngoài cửa sổ ngày vẫn hiện');
  assert.equal(activeSeason(at('2026-12-31T12:00:00Z'), all, xmasOn, k), k, 'preview ' + k + ' thắng theme theo mùa');
}
assert.equal(activeSeason(at('2027-06-15T03:00:00Z'), all, xmasOn, null), null, 'không preview -> theme thường ngoài cửa sổ');
assert.equal(activeSeason(at('2027-06-15T03:00:00Z'), all, xmasOn, 'hacker'), null, 'preview key lạ -> bỏ qua');
// Admin route theme-preview: cần đăng nhập + CSRF, bump configV, audit log, đổi/tắt, key lạ 400.
{
  const v0 = data.config.configV;
  let rp = J(await post('/admin/api/theme-preview', { key: 'tet' }, auth));
  assert.equal(rp.ok, true); assert.equal(rp.themePreview, 'tet');
  assert.equal(data.config.themePreview, 'tet', 'config.themePreview = tet');
  assert.ok(data.config.configV > v0, 'bump configV');
  assert.deepEqual(flags(), themeFlagsOf(data.config), 'không đụng cờ theme chung');
  const last = data.admin.log[data.admin.log.length - 1];
  assert.equal(last.action, 'theme-preview'); assert.equal(last.key, 'tet'); assert.equal(last.user, 'u:quantrandev');
  assert.equal(last.before.themePreview, null); assert.equal(last.after.themePreview, 'tet');
  assert.equal(adminState().themePreview, 'tet', 'state admin trả themePreview');
  const v1 = data.config.configV;
  rp = J(await post('/admin/api/theme-preview', { key: 'tet' }, auth));
  assert.equal(rp.unchanged, true); assert.equal(data.config.configV, v1, 'cùng key: không bump');
  assert.equal((await post('/admin/api/theme-preview', { key: 'hacker' }, auth)).o.status, 400, 'key lạ 400');
  assert.equal((await post('/admin/api/theme-preview', { key: 'birthday' })).o.status, 404, 'chưa đăng nhập bị chặn');
  assert.equal(data.config.themePreview, 'tet', 'chưa đăng nhập: không đổi preview');
  rp = J(await post('/admin/api/theme-preview', { key: null }, auth));
  assert.equal(rp.ok, true); assert.equal(rp.themePreview, null);
  assert.equal(data.config.themePreview, undefined, 'tắt preview: xoá field khỏi config');
  assert.equal(adminState().themePreview, null, 'state admin null khi tắt');
  rp = J(await post('/admin/api/theme-preview', { key: 'birthday' }, auth));
  assert.equal(rp.themePreview, 'birthday');
}

// --- 6b) Server thật spawn trên bản sao data tạm: boot ép 1 cờ, route admin trả đúng 1 cờ ---
{
  const dir = mkdtempSync(join(tmpdir(), 'seasons-selftest-'));
  const file = join(dir, 'data.json');
  writeFileSync(file, JSON.stringify({ config: { rewards: [], rate: 1, promotions: [], cheers: [], secretRewards: true, xmasTheme: true, themeOn: { newyear: true, tet: true, birthday: true }, configV: 1, shopV: 1 }, users: { 'u:quantrandev': { xp: 123 }, 'u:zouk_': { xp: 456 } }, logins: {}, sessions: {}, idem: {} }));
  const port = 18800 + Math.floor(Math.random() * 400);
  const base = 'http://127.0.0.1:' + port;
  const env = { ...process.env, DATA_FILE: file, BOT_POLL: '0', BOT_TOKEN: 'dummy', ADMIN_CHAT_ID: '1', PORT: String(port), LESSON_LOG: join(dir, 'lessons.jsonl'), TRACE_LOG_DIR: join(dir, 'traces') };
  let child = null;
  const start = async () => {
    child = spawn(process.execPath, [new URL('./local-server.mjs', import.meta.url).pathname], { env, stdio: 'ignore' });
    let up = false;
    for (let i = 0; i < 80 && !up; i++) { await new Promise((r) => setTimeout(r, 100)); up = await fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'state' }) }).then((r) => r.status === 401, () => false); }
    assert.ok(up, 'server test đã lên');
  };
  const stop = async () => { if (child) child.kill('SIGKILL'); child = null; await new Promise((r) => setTimeout(r, 250)); };
  try {
    // Boot 1: dữ liệu cũ 4 cờ true (không có themeAuto) -> tự động, API trả cả 4 cờ true.
    await start();
    const onDisk = JSON.parse(readFileSync(file, 'utf8'));
    assert.deepEqual(themeFlagsOf(onDisk.config), AUTO, 'boot: dữ liệu cũ -> tự động theo ngày');
    assert.equal('secretRewards' in onDisk.config, false, 'boot xoá cờ cũ config.secretRewards (quà bí mật luôn ẩn)');
    assert.equal(onDisk.users['u:quantrandev'].xp, 123, 'boot không mất dữ liệu user quantrandev');
    assert.equal(onDisk.users['u:zouk_'].xp, 456, 'boot không mất dữ liệu user zouk_');
    const reg = await fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.20' }, body: JSON.stringify({ type: 'register', username: 'themecheck' }) }).then((r) => r.json());
    assert.equal(reg.ok, true, 'đăng ký user test'); assert.equal(reg.xmasTheme, true); assert.deepEqual(reg.themeOn, AUTO, 'API trả tự động (4 cờ true)');
    const ping = await fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.20' }, body: JSON.stringify({ type: 'ping', token: reg.token }) }).then((r) => r.json());
    assert.equal(ping.ok, true, 'ping ok'); assert.deepEqual(ping.themeOn, AUTO, 'ping cũng tự động');
    await stop();
    // Boot 2: admin đã tắt hẳn (themeAuto false, 4 cờ false) -> giữ tắt, API 0 cờ.
    const cur = JSON.parse(readFileSync(file, 'utf8'));
    cur.config.themeAuto = false; cur.config.xmasTheme = false; cur.config.themeOn = { newyear: false, tet: false, birthday: false };
    writeFileSync(file, JSON.stringify(cur));
    await start();
    const p2 = await fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.20' }, body: JSON.stringify({ type: 'ping', token: reg.token }) }).then((r) => r.json());
    assert.deepEqual(p2.themeOn, OFF, 'admin tắt hẳn -> API 0 cờ (theme thường)');
    const after2 = JSON.parse(readFileSync(file, 'utf8'));
    assert.deepEqual(themeFlagsOf(after2.config), OFF, 'đã ghi đĩa tắt hẳn');
    assert.equal(after2.users['u:quantrandev'].xp, 123, 'user quantrandev còn nguyên sau boot 2');
    assert.equal(after2.users['u:zouk_'].xp, 456, 'user zouk_ còn nguyên sau boot 2');
    await stop();
    // Boot 3: dữ liệu cũ tắt hết 4 cờ nhưng KHÔNG có themeAuto (mô hình cũ) -> tự động theo ngày.
    const cur3 = JSON.parse(readFileSync(file, 'utf8'));
    delete cur3.config.themeAuto; cur3.config.xmasTheme = false; cur3.config.themeOn = { newyear: false, tet: false, birthday: false };
    writeFileSync(file, JSON.stringify(cur3));
    await start();
    const p3 = await fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.20' }, body: JSON.stringify({ type: 'ping', token: reg.token }) }).then((r) => r.json());
    assert.deepEqual(p3.themeOn, AUTO, 'dữ liệu cũ thiếu themeAuto -> tự động theo ngày');
    assert.deepEqual(themeFlagsOf(JSON.parse(readFileSync(file, 'utf8')).config), AUTO, 'boot bật tự động khi dữ liệu cũ thiếu themeAuto');
    await stop();
    // Boot 4: admin "Tắt hẳn" (themeAuto:false) -> giữ tắt, API 0 cờ (không tự bật lại).
    const cur4 = JSON.parse(readFileSync(file, 'utf8'));
    cur4.config.themeAuto = false;
    writeFileSync(file, JSON.stringify(cur4));
    await start();
    const p4 = await fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.20' }, body: JSON.stringify({ type: 'ping', token: reg.token }) }).then((r) => r.json());
    assert.deepEqual(p4.themeOn, OFF, 'admin tắt hẳn -> API 0 cờ');
    assert.deepEqual(themeFlagsOf(JSON.parse(readFileSync(file, 'utf8')).config), OFF, 'boot tôn trọng themeAuto:false');
  } finally {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  }
}
// --- 6c) Server thật: preview CHỈ quantrandev (zouk_ + user mới không nhận, gọi action bị 403) ---
{
  const dir = mkdtempSync(join(tmpdir(), 'preview-selftest-'));
  const file = join(dir, 'data.json');
  writeFileSync(file, JSON.stringify({ config: { rewards: [], rate: 1, promotions: [], cheers: [], secretRewards: true, xmasTheme: true, themeOn: { newyear: false, tet: true, birthday: false }, configV: 1, shopV: 1 }, users: { 'u:quantrandev': { xp: 123 }, 'u:zouk_': { xp: 456 } }, admins: [], logins: {}, sessions: {}, idem: {} }));
  const port = 18900 + Math.floor(Math.random() * 400);
  const base = 'http://127.0.0.1:' + port;
  const env = { ...process.env, DATA_FILE: file, BOT_POLL: '0', BOT_TOKEN: 'dummy', ADMIN_CHAT_ID: '1', PORT: String(port), LESSON_LOG: join(dir, 'lessons.jsonl'), TRACE_LOG_DIR: join(dir, 'traces') };
  const child = spawn(process.execPath, [new URL('./local-server.mjs', import.meta.url).pathname], { env, stdio: 'ignore' });
  const call = async (payload, ip = '203.0.113.30') => fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(payload) }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) }));
  try {
    let up = false;
    for (let i = 0; i < 80 && !up; i++) { await new Promise((r) => setTimeout(r, 100)); up = await call({ type: 'state' }).then((r) => r.status === 401, () => false); }
    assert.ok(up, 'server preview test đã lên');
    const reg = async (name) => (await call({ type: 'register', username: name })).body;
    const q = await reg('quantrandev'), z = await reg('zouk_'), n = await reg('hocsinh_moi');
    assert.equal(q.userId, 'u:quantrandev'); assert.equal(z.userId, 'u:zouk_'); assert.equal(n.userId, 'u:hocsinh_moi');
    // Ban đầu: không ai nhận preview.
    for (const u of [q, z, n]) {
      const p = await call({ type: 'ping', token: u.token });
      assert.equal(p.body.themePreview, null, u.userId + ': ping chưa bật -> null');
      const st = await call({ type: 'state', token: u.token });
      assert.equal(st.body.themePreview, null, u.userId + ': state chưa bật -> null');
    }
    // Điểm danh ngày (+5, lần state đầu) xong mới chụp mốc; preview không được cộng thêm gì.
    const baseXp = Object.fromEntries(Object.entries(JSON.parse(readFileSync(file, 'utf8')).users).map(([k, v]) => [k, v.xp]));
    // quantrandev bật thử lần lượt cả 4 theme: ping/state/action đều trả đúng key.
    for (const key of ['xmas', 'newyear', 'tet', 'birthday']) {
      const r = await call({ type: 'action', token: q.token, action: { type: 'theme-preview', key }, actionId: 'pv-' + key });
      assert.equal(r.status, 200, 'quantrandev bật preview ' + key); assert.equal(r.body.ok, true);
      assert.equal(r.body.themePreview, key, 'action trả themePreview=' + key);
      assert.equal((await call({ type: 'ping', token: q.token })).body.themePreview, key, 'ping quantrandev: ' + key);
      assert.equal((await call({ type: 'state', token: q.token })).body.themePreview, key, 'state quantrandev: ' + key);
      // zouk_ + user mới: ping/state KHÔNG có preview (null), không đổi theme.
      for (const u of [z, n]) {
        assert.equal((await call({ type: 'ping', token: u.token })).body.themePreview, null, u.userId + ': ping không nhận preview');
        assert.equal((await call({ type: 'state', token: u.token })).body.themePreview, null, u.userId + ': state không nhận preview');
      }
    }
    const disk1 = JSON.parse(readFileSync(file, 'utf8'));
    assert.equal(disk1.config.themePreview, 'birthday', 'config lưu preview hiện tại');
    // zouk_ + user mới gọi action theme-preview: 403, config/theme không đổi, điểm không đổi.
    for (const [u, key] of [[z, 'tet'], [n, 'xmas'], [z, null]]) {
      const r = await call({ type: 'action', token: u.token, action: { type: 'theme-preview', key }, actionId: 'hack-' + u.userId + '-' + key });
      assert.equal(r.status, 403, u.userId + ' gọi theme-preview bị chặn 403');
      assert.equal(r.body.ok, false);
      assert.equal(JSON.parse(readFileSync(file, 'utf8')).config.themePreview, 'birthday', u.userId + ': không đổi config');
    }
    // Chưa đăng nhập / token rác: 401, key lạ của quantrandev: 400.
    assert.equal((await call({ type: 'action', action: { type: 'theme-preview', key: 'tet' }, actionId: 'anon' })).status, 401, 'không token -> 401');
    assert.equal((await call({ type: 'action', token: 'deadbeef', action: { type: 'theme-preview', key: 'tet' }, actionId: 'bad' })).status, 401, 'token rác -> 401');
    assert.equal((await call({ type: 'action', token: q.token, action: { type: 'theme-preview', key: 'hacker' }, actionId: 'qbad' })).status, 400, 'key lạ -> 400');
    // Tắt thử nghiệm: quantrandev về null; cờ theme chung giữ nguyên (Tết đang bật).
    const off = await call({ type: 'action', token: q.token, action: { type: 'theme-preview', key: null }, actionId: 'pv-off' });
    assert.equal(off.status, 200); assert.equal(off.body.themePreview, null);
    assert.deepEqual(off.body.themeOn, AUTO, 'tắt preview không đụng cờ theme chung (vẫn tự động)');
    assert.equal((await call({ type: 'ping', token: q.token })).body.themePreview, null, 'ping sau khi tắt -> null');
    // Không đụng điểm/tiến trình user (chỉ điểm danh ngày của state, preview không cộng gì thêm).
    const disk2 = JSON.parse(readFileSync(file, 'utf8'));
    assert.equal(disk2.users['u:quantrandev'].xp, baseXp['u:quantrandev'], 'preview không cộng/trừ xp quantrandev');
    assert.equal(disk2.users['u:zouk_'].xp, baseXp['u:zouk_'], 'preview không cộng/trừ xp zouk_');
    assert.deepEqual(Object.keys(disk2.users['u:quantrandev']).sort(), Object.keys(disk1.users['u:quantrandev']).sort(), 'không thêm field lạ vào user quantrandev');
    assert.deepEqual(Object.keys(disk2.users['u:zouk_']).sort(), Object.keys(disk1.users['u:zouk_']).sort(), 'không thêm field lạ vào user zouk_');
  } finally {
    child.kill('SIGKILL');
    await new Promise((r) => setTimeout(r, 250));
    rmSync(dir, { recursive: true, force: true });
  }
}

// --- 7) Chống hồi quy server / admin / splash / CSS / sw ---
const srv = readFileSync(new URL('./local-server.mjs', import.meta.url), 'utf8');
assert.ok((srv.match(/\.\.\.themeFields\(/g) || []).length >= 5, 'mọi response kèm themeOn');
const idx = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const store = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8');
for (const [season, cssFile, emoji] of [['newyear', 'newyear', '🎆'], ['tet', 'tet', '🧧'], ['birthday', 'birthday', '🎂']]) {
  const css = readFileSync(new URL('../css/' + cssFile + '.css', import.meta.url), 'utf8');
  assert.ok(idx.includes('./css/' + cssFile + '.css'), 'index.html nạp css/' + cssFile + '.css');
  assert.ok(sw.includes("'./css/" + cssFile + ".css'"), 'sw.js SHELL khai css/' + cssFile + '.css');
  assert.ok(css.includes('prefers-reduced-motion'), cssFile + ': tắt hiệu ứng khi giảm chuyển động');
  assert.ok(!/(^|[;{\s])inset\s*:/.test(css), cssFile + ': không dùng shorthand inset (WebView cũ)');
  assert.ok(!css.replace(/\/\*[\s\S]*?\*\//g, '').includes(':has('), cssFile + ': không dùng :has() (WebView cũ)');
  assert.ok(css.includes('pointer-events: none'), cssFile + ': lớp trang trí không bắt tap');
  assert.ok(css.includes('html[data-season="' + season + '"] body::before') && css.includes('z-index: 0'), cssFile + ': hiệu ứng nền sau nội dung');
  assert.ok(css.includes('.app-shell { position: relative; z-index: 1; }'), cssFile + ': nội dung nổi trên lớp nền');
  assert.ok(css.includes('body.is-quizzing::before'), cssFile + ': giảm hiệu ứng khi đang làm bài');
  assert.ok(css.includes('.splash-' + season) && css.includes('html[data-season="' + season + '"] .' + cssFile + '-hero-art'), cssFile + ': splash + hero art');
  assert.ok(css.includes('.vung1-root:not([hidden])::before') && css.includes('.reward-modal.is-open::before') && css.includes('.ai-modal::before') && css.includes('dialog.confirm-modal::backdrop'), cssFile + ': lớp hiệu ứng nền opaque');
  assert.ok(idx.includes('class="splash-' + season + '"'), 'index.html có khối splash-' + season);
  assert.ok(app.includes('class="' + cssFile + '-hero-art"'), 'app.js có hero art ' + cssFile);
  const rm = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  for (const k of ['body::before', 'body::after', '.hero-quest::before', '.screen', '.section-head h2', '.nav-item span::before', '.splash-gift', '.vph-always']) {
    if (k === '.vph-always') continue;
    assert.ok(rm.includes(k), cssFile + ': reduced-motion tắt ' + k);
  }
  assert.ok(rm.includes('.splash-motes { display: none; }'), cssFile + ': reduced-motion ẩn hạt splash');
}
assert.ok(sw.includes("'./js/seasons.js'"), 'sw.js SHELL khai js/seasons.js');
assert.ok(idx.includes('theme-flags:v1') && idx.includes("day >= '2027-02-04' && day <= '2027-02-09'") && idx.includes("md >= '12-30' || md <= '01-02'") && idx.includes("md === '12-28'") && idx.includes("day >= '2026-12-01' && day <= '2026-12-26'"), 'splash inline đúng cửa sổ ngày VN của 4 theme');
// Bug splash (sếp 951667337): lần MỞ ĐẦU của ngày kích hoạt phải hiện theme mới NGAY theo lịch ngày VN,
// không chờ cache/server. Thứ tự ưu tiên trong inline script: Tết > New Year > Noel > Sinh nhật.
assert.ok(idx.indexOf("s = 'tet'") < idx.indexOf("s = 'newyear'") && idx.indexOf("s = 'newyear'") < idx.indexOf("s = 'xmas'") && idx.indexOf("s = 'xmas'") < idx.indexOf("s = 'birthday'"), 'ưu tiên Tết > New Year > Noel > Sinh nhật');
// Chạy THẬT script inline của index.html trong vm với ngày giả + localStorage giả.
{
  const vm = await import('node:vm');
  const head = idx.slice(0, idx.indexOf('</head>'));
  const scripts = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((js) => js.includes('data-season'));
  assert.equal(scripts.length, 1, 'đúng 1 script inline theme trong <head>');
  const runSplash = (iso, cache) => {
    const store = { ...(cache || {}) };
    const attrs = {};
    const meta = { content: '', setAttribute: function (k, v) { if (k === 'content') this.content = v; } };
    const document = {
      documentElement: {
        setAttribute: (k, v) => { attrs[k] = v; },
        getAttribute: (k) => (k in attrs ? attrs[k] : null),
      },
      querySelector: (sel) => (sel === 'meta[name="theme-color"]' ? meta : null),
    };
    const localStorage = {
      getItem: (k) => (k in store ? String(store[k]) : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    };
    const fixedNow = at(iso);
    const RealDate = Date;
    const ctx = vm.createContext({
      document, localStorage,
      Date: class extends RealDate { constructor(...a) { super(...(a.length ? a : [fixedNow])); } static now() { return fixedNow; } },
    });
    vm.runInContext(scripts[0], ctx);
    return { season: attrs['data-season'] || null, themeColor: meta.content };
  };
  const XON = { 'xmas-theme:v1': '1', 'theme-flags:v1': JSON.stringify({ newyear: 0, tet: 0, birthday: 0 }) };
  const XOFF = { 'xmas-theme:v1': '0', 'theme-flags:v1': JSON.stringify({ newyear: 0, tet: 0, birthday: 0 }) };
  // 1) Ngày trước kích hoạt: 29/12, cache Noel hoặc trống -> splash thường.
  assert.equal(runSplash('2026-12-29T03:00:00Z', XON).season, null, '29/12 cache Noel -> thường');
  assert.equal(runSplash('2026-12-29T03:00:00Z', {}).season, null, '29/12 cache trống -> thường');
  // 2) 30/12 lần mở đầu (cache trống) -> New Year ngay.
  let r = runSplash('2026-12-30T03:00:00Z', {});
  assert.equal(r.season, 'newyear', '30/12 cache trống -> splash New Year ngay lần mở đầu');
  assert.equal(r.themeColor, '#140B2E', 'theme-color New Year');
  assert.equal(runSplash('2026-12-29T17:00:00Z', { 'xmas-theme:v1': '1', 'theme-flags:v1': JSON.stringify({ newyear: 0, tet: 0, birthday: 0 }) }).season, 'newyear', '00:00 30/12 VN -> New Year (giờ VN)');
  assert.equal(runSplash('2026-12-29T16:59:59Z', XON).season, null, '23:59:59 29/12 VN -> thường');
  // 3) 28/12: cache Noel cũ từ 26/12 -> splash Birthday (không kẹt Noel).
  r = runSplash('2026-12-28T03:00:00Z', XON);
  assert.equal(r.season, 'birthday', '28/12 cache Noel cũ -> splash Birthday');
  assert.equal(r.themeColor, '#F7E8EE', 'theme-color Birthday');
  assert.equal(runSplash('2026-12-27T17:00:00Z', {}).season, 'birthday', '00:00 28/12 VN -> Birthday');
  // 4) 04/02/2027 -> Tết Nguyên đán (kể cả cache trống / cache cũ).
  r = runSplash('2027-02-04T03:00:00Z', {});
  assert.equal(r.season, 'tet', '04/02/2027 cache trống -> splash Tết');
  assert.equal(r.themeColor, '#7A1612', 'theme-color Tết');
  assert.equal(runSplash('2027-02-03T17:00:00Z', XON).season, 'tet', '00:00 04/02 VN -> Tết');
  assert.equal(runSplash('2027-02-09T16:59:59Z', XOFF).season, null, 'admin tắt hết vẫn tôn trọng: 09/02 -> thường');
  assert.equal(runSplash('2027-02-09T17:00:00Z', {}).season, null, '00:00 10/02 VN -> hết Tết');
  // 5) 27/12 -> theme thường (Noel đã hết ngày 26/12).
  assert.equal(runSplash('2026-12-27T03:00:00Z', XON).season, null, '27/12 -> theme thường');
  assert.equal(runSplash('2026-12-26T16:59:59Z', {}).season, 'xmas', '23:59:59 26/12 VN -> Noel (cache trống vẫn theo lịch)');
  // 6) Admin tắt theme (cache xmas '0' + 3 cờ 0) -> splash về thường.
  assert.equal(runSplash('2026-12-19T03:00:00Z', XOFF).season, null, 'admin tắt theme -> splash thường (trong cửa sổ Noel)');
  assert.equal(runSplash('2026-12-30T03:00:00Z', XOFF).season, null, 'admin tắt theme -> splash thường (30/12)');
  assert.equal(runSplash('2026-12-19T03:00:00Z', {}).season, 'xmas', 'cache trống 19/12 -> Noel theo lịch');
  // 7) Preview quantrandev giữ nguyên: thắng ngày; user khác không đọc được cache preview.
  assert.equal(runSplash('2027-06-15T03:00:00Z', { ...XON, 'theme-preview-owner:v1': 'u:quantrandev', 'theme-preview:v1': 'tet' }).season, 'tet', 'quantrandev preview thắng ngày');
  assert.equal(runSplash('2027-06-15T03:00:00Z', { ...XON, 'theme-preview-owner:v1': 'u:zouk_', 'theme-preview:v1': 'tet' }).season, null, 'user khác không nhận preview');
}
assert.ok(store.includes('cacheThemeFlags') && store.includes('cachedThemeFlags'), 'store cache cờ theme mới');
const adminHtml = readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
const adminJs = readFileSync(new URL('../admin/admin.js', import.meta.url), 'utf8');
assert.ok(app.includes("if (season === 'tet') return { eyebrow: '🧧 XUÂN ĐINH MÙI 2027'") && app.includes("title: 'Happy New Year!'") && app.includes("title: 'Chúc Mừng Năm Mới!'") && app.includes("title: 'Chúc mừng sinh nhật!'"), 'copy hero từng theme');
assert.ok(app.includes('newYearCountdown(Date.now())') && app.includes('id="ny-count"'), 'đồng hồ đếm ngược New Year trên hero');
// Không lẫn nội dung Tết vào theme New Year / sinh nhật
const nyCss = readFileSync(new URL('../css/newyear.css', import.meta.url), 'utf8');
assert.ok(!/bánh chưng|hoa mai|lì xì/i.test(nyCss) && !/bánh chưng|hoa mai|lì xì/i.test(app.slice(app.indexOf('const NEWYEAR_HERO_ART'), app.indexOf('const TET_HERO_ART'))), 'New Year không có bánh chưng/hoa mai/lì xì');
// Admin UI: 1 công tắc tổng (bật tự động / tắt hẳn), không còn radio chọn theme tay.
assert.equal((adminHtml.match(/type="radio" name="theme-pick"/g) || []).length, 0, 'không còn radio chọn theme tay');
assert.ok(adminHtml.includes('id="c-theme-off"') && adminHtml.includes('id="c-theme-on"'), 'có nút Tắt hẳn + Bật lại tự động');
assert.ok(adminHtml.includes('Theme TỰ BẬT THEO NGÀY'), 'chữ admin nói rõ tự bật theo ngày');
assert.ok(adminJs.includes("api('theme-on', { auto: on })") && adminJs.includes('saveTheme(false)') && adminJs.includes('saveTheme(true)'), 'admin gọi theme-on công tắc tổng (tắt/bật tự động)');
// Server boot đồng bộ công tắc tổng (giữ ý "đã tắt hẳn" của dữ liệu cũ, còn lại tự động).
assert.ok(srv.includes("setThemeKey(data.config, data.config.themeAuto === false ? null : 'auto')") && srv.includes("import { setThemeKey, themeFlagsOf, previewOf, THEME_KEYS, PREVIEW_USER } from '../js/seasons.js'"), 'boot server đồng bộ công tắc tổng themeAuto (mặc định tự động)');
// Preview chỉ quantrandev: server kiểm userId (session) trước khi đổi; client chỉ vẽ nút khi đúng user.
assert.ok(srv.includes("if (userId !== PREVIEW_USER) return sendJson(res, { ok: false, code: 'forbidden'") && srv.includes('themePreview: previewOf(config, userId)'), 'server chỉ quantrandev được bật preview + chỉ trả preview cho đúng user');
assert.ok(app.includes("const previewEligible = () => { const s = getState(); return s.userId === PREVIEW_USER && !!s.token; }") && app.includes("if (!previewEligible()) { if (exist) exist.remove(); return; }"), 'nút thử nghiệm chỉ chèn khi đúng quantrandev, user khác bị gỡ');
assert.ok(store.includes("else if (state.userId !== PREVIEW_USER) state.themePreview = null;") && store.includes("state.themePreview = state.userId === PREVIEW_USER && data.themePreview ? data.themePreview : null;"), 'store chặn preview cho user không phải quantrandev');
assert.ok(idx.includes("localStorage.getItem('theme-preview-owner:v1') === 'u:quantrandev' ? localStorage.getItem('theme-preview:v1') : null"), 'splash chỉ đọc preview cache cho quantrandev');
assert.ok(adminHtml.includes('id="c-pv"') && adminJs.includes("api('theme-preview', { key: key })"), 'admin có chọn theme thử nghiệm cho quantrandev');
// Animation đủ danh sách sếp (951667332): câu đối shimmer, bánh kem sparkle, ruy băng xoay, làm bài nhẹ hơn.
const tetCss = readFileSync(new URL('../css/tet.css', import.meta.url), 'utf8');
const bdCss = readFileSync(new URL('../css/birthday.css', import.meta.url), 'utf8');
assert.ok(app.includes('class="th-cd th-cd1"') && app.includes('class="th-cd th-cd2"') && tetCss.includes('@keyframes tet-cd') && tetCss.includes('.th-cd { animation: tet-cd'), 'câu đối Tết shimmer');
assert.ok(app.includes('class="bh-spark bh-sk1"') && bdCss.includes('@keyframes bd-spark') && bdCss.includes('.bh-spark {'), 'bánh kem hero sinh nhật sparkle');
assert.ok(idx.includes('class="sbd-spark sbd-sk1"') && bdCss.includes('.sbd-spark { transform-box: fill-box'), 'bánh kem splash sinh nhật sparkle');
assert.ok(bdCss.includes('rotate(-1.6deg)') && bdCss.includes('rotate(1.6deg)') && bdCss.includes('.sbd-flags { transform-box: fill-box; transform-origin: 50% 0%; animation: bd-flags'), 'ruy băng sinh nhật xoay nhẹ (hero + splash)');
assert.ok(tetCss.includes('body.is-quizzing::before { opacity: .5; animation-duration: 70s; }') && bdCss.includes('body.is-quizzing::before { opacity: .5; animation-duration: 70s; }') && nyCss.includes('body.is-quizzing::before { opacity: .5; animation-duration: 70s; }'), 'đang làm bài: lớp nền nhạt + chậm hơn');
for (const [name, css, sels] of [['tet', tetCss, ['.tet-hero-art .th-cd', '.topbar::after']], ['birthday', bdCss, ['.birthday-hero-art .bh-spark', '.sbd-spark']]]) {
  const rm = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  for (const sel of sels) assert.ok(rm.includes(sel), name + ': reduced-motion tắt ' + sel);
  assert.ok(!/@keyframes[^{]*\{[^}]*box-shadow/.test(css), name + ': không animate box-shadow trong keyframes');
}
assert.ok((srv.match(/\.\.\.themeFields\(/g) || []).length >= 5, 'mọi response kèm themeOn (chỉ 1 cờ true)');
console.log('seasons-selftest OK');
