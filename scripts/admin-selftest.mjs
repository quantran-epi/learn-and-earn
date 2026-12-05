// Kiểm tra trang quản trị: mkdir không cần server thật, chỉ gọi thẳng createAdmin.
import assert from 'node:assert/strict';
import { createAdmin } from './admin-api.mjs';
import { activePromo, applyRewardEdit, newData, readState } from './local-state.mjs';

const sent = [];
const data = newData();
const save = () => {};
const send = async (text) => { sent.push(text); };
let backupCalls = 0;
const backup = {
  everyMin: () => data.config.backupEveryMin || 60,
  setEveryMin: (v) => { if (![15, 30, 60, 180, 360, 720, 1440].includes(v)) return false; data.config.backupEveryMin = v; return true; },
  run: async () => { backupCalls++; data.config.lastBackup = { at: Date.now(), size: 1234, ok: true, error: '' }; return { ok: true, name: 'backup-test.json' }; },
};
const admin = createAdmin({ data, save, send, readState, activePromo, adminDir: new URL('../admin', import.meta.url).pathname, backup });

function mockReq({ method = 'GET', url = '/admin', headers = {} } = {}) {
  return { method, headers, socket: {}, on() {}, destroy() {} };
}
function mockRes() {
  const out = { status: 0, headers: {}, body: '' };
  return {
    out,
    writeHead(status, headers) { out.status = status; Object.assign(out.headers, headers || {}); return this; },
    end(chunk) { out.body = chunk == null ? '' : String(chunk); },
  };
}
const jsonOf = (res) => { try { return JSON.parse(res.out.body); } catch { return null; } };
const get = (url, headers = {}) => { const res = mockRes(); admin.get(mockReq({ url, headers }), res, new URL(url, 'http://x')); return res; };
const post = async (url, body, headers = {}) => {
  const res = mockRes();
  await admin.post(mockReq({ method: 'POST', url, headers }), res, new URL(url, 'http://x'), body);
  return res;
};
const XFF = { 'x-forwarded-for': '203.0.113.7', 'x-forwarded-proto': 'https' };

// --- Tĩnh: /admin là trang login (200), có header chặn máy tìm kiếm và cache ---
const page = get('/admin');
assert.equal(page.out.status, 200);
assert.match(page.out.body, /Quản trị/);
assert.equal(page.out.headers['X-Robots-Tag'], 'noindex, nofollow');
assert.equal(page.out.headers['Cache-Control'], 'no-store');
assert.match(page.out.headers['Content-Security-Policy'], /script-src 'self'/);
assert.ok(!/'unsafe-inline'/.test(page.out.headers['Content-Security-Policy']));
assert.equal(page.out.headers['X-Frame-Options'], 'DENY');
assert.equal(get('/robots.txt').out.body.includes('Disallow: /admin'), true);
assert.equal(get('/admin/admin.js').out.status, 200);
assert.equal(get('/admin/admin.css').out.status, 200);
// File ngoài danh sách trắng không đọc được.
assert.equal(get('/admin/../scripts/.env').out.status, 404);

// --- API khi chưa đăng nhập: 404, không phải 401/403 ---
const denied = get('/admin/api/state');
assert.equal(denied.out.status, 404);
assert.deepEqual(jsonOf(denied), { ok: false, error: 'Không tìm thấy' });
assert.equal((await post('/admin/api/reward', { id: 'phone', field: 'cost', value: 1 }, XFF)).out.status, 404);

// --- OTP: lấy mã, sai mã 3 lần -> khoá 15 phút, cùng một câu lỗi ---
assert.equal((await post('/admin/api/otp', {}, XFF)).out.status, 200);
assert.equal(sent.length, 1);
const code = sent[0].match(/(\d{6})/)[1];
assert.ok(!JSON.stringify(data.admin.log).includes(code), 'mã OTP không được nằm trong log');
for (let i = 0; i < 3; i++) {
  const r = (await post('/admin/api/login', { code: '000000' === code ? '111111' : '000000' }, XFF));
  assert.equal(jsonOf(r).error, 'Sai mã');
}
assert.equal((await post('/admin/api/login', { code }, XFF)).out.status, 429, 'sau 3 lần sai bị khoá');
assert.equal(jsonOf((await post('/admin/api/login', { code }, XFF))).error, 'Sai mã');
assert.equal(sent.length, 1, 'đang khoá thì không được phát mã mới');
assert.equal((await post('/admin/api/otp', {}, XFF)).out.status, 429, 'khoá IP cũng chặn xin mã');

// IP khác vẫn dùng được, và mã đúng thì vào.
const XFF2 = { 'x-forwarded-for': '198.51.100.9', 'x-forwarded-proto': 'https' };
assert.equal((await post('/admin/api/otp', {}, XFF2)).out.status, 200);
const code2 = sent[1].match(/(\d{6})/)[1];
const ok = (await post('/admin/api/login', { code: code2 }, { ...XFF2, cookie: 'admin_sid=' + 'a'.repeat(64) }));
assert.equal(ok.out.status, 200);
const csrf = jsonOf(ok).csrf;
const cookie = ok.out.headers['Set-Cookie'];
assert.match(cookie, /HttpOnly/);
assert.match(cookie, /Secure/);
assert.match(cookie, /SameSite=Strict/);
assert.match(cookie, /Path=\//);
const sid = cookie.match(/admin_sid=([0-9a-f]{64})/)[1];
assert.notEqual(sid, 'a'.repeat(64), 'đổi session id sau login (chống fixation)');

// Mã dùng một lần.
assert.equal((await post('/admin/api/login', { code: code2 }, XFF2)).out.status, 401);

const auth = { ...XFF2, cookie: `admin_sid=${sid}` };
assert.equal(get('/admin/api/me', auth).out.status, 200);
// Thiếu header CSRF -> 404.
assert.equal((await post('/admin/api/reward', { id: 'phone', field: 'cost', value: 1 }, auth)).out.status, 404);
assert.equal((await post('/admin/api/reward', { id: 'phone', field: 'cost', value: 1 }, { ...auth, 'x-admin-token': 'sai' })).out.status, 404);

// --- Sửa giá: đổi giá + tăng configV + ghi log before/after ---
const before = data.config.rewards.find((r) => r.id === 'phone').cost;
const cv = data.config.configV;
const edit = (await post('/admin/api/reward', { id: 'phone', field: 'cost', value: before + 100 }, { ...auth, 'x-admin-token': csrf }));
assert.equal(edit.out.status, 200);
assert.equal(data.config.rewards.find((r) => r.id === 'phone').cost, before + 100);
assert.equal(data.config.configV, cv + 1);
const logEntry = data.admin.log.filter((e) => e.action === 'reward-edit').at(-1);
assert.deepEqual(logEntry.before.cost, before);
assert.deepEqual(logEntry.after.cost, before + 100);
// Giá trị rác bị từ chối, không làm hỏng danh mục.
assert.equal(jsonOf((await post('/admin/api/reward', { id: 'phone', field: 'cost', value: -5 }, { ...auth, 'x-admin-token': csrf }))).ok, false);

// --- Promo: toàn bộ, rồi chọn từng món, rồi tắt ---
assert.equal((await post('/admin/api/promo', { percent: 20, hours: 24, ids: [] }, { ...auth, 'x-admin-token': csrf })).out.status, 200);
assert.equal(activePromo(data.config).percent, 20);
assert.equal(activePromo(data.config).ids.length, 0);
(await post('/admin/api/promo', { percent: 30, hours: 1, ids: ['phone', 'khong-ton-tai'] }, { ...auth, 'x-admin-token': csrf }));
assert.deepEqual(activePromo(data.config).ids, ['phone'], 'id lạ bị lọc');
assert.equal(jsonOf((await post('/admin/api/promo', { percent: 0, hours: 24 }, { ...auth, 'x-admin-token': csrf }))).ok, false);
(await post('/admin/api/promo', { stop: true }, { ...auth, 'x-admin-token': csrf }));
assert.equal(activePromo(data.config), null);
assert.ok(data.admin.log.some((e) => e.action === 'promo-stop' && e.before && e.after === null));

// --- Xoá quà ---
// Hộp bí ẩn: chặn ở server, nêu rõ lý do.
const boxDel = jsonOf((await post('/admin/api/delete', { id: 'mystery-box-luxe' }, { ...auth, 'x-admin-token': csrf })));
assert.equal(boxDel.ok, false);
assert.match(boxDel.error, /hộp bí ẩn/);
// Món đã có người đổi: chặn.
data.users['u:owner'] = { ...readState(data, 'u:owner'), rewards: ['comic-set-5'] };
const ownedDel = jsonOf((await post('/admin/api/delete', { id: 'comic-set-5' }, { ...auth, 'x-admin-token': csrf })));
assert.equal(ownedDel.ok, false);
assert.match(ownedDel.error, /đã có người đổi/);
assert.ok(data.config.rewards.some((r) => r.id === 'comic-set-5'), 'món có người sở hữu vẫn còn');
// Món chưa ai đổi: xoá được, bump configV + shopV, ghi log {at, action:'delete', id, name, cost}.
const freeId = 'badminton';
const freeCost = data.config.rewards.find((r) => r.id === freeId).cost;
const cv2 = data.config.configV, sv2 = data.config.shopV;
const del = await post('/admin/api/delete', { id: freeId }, { ...auth, 'x-admin-token': csrf });
assert.equal(del.out.status, 200);
assert.ok(!data.config.rewards.some((r) => r.id === freeId), 'đã xoá khỏi danh mục');
assert.equal(data.config.configV, cv2 + 1);
assert.equal(data.config.shopV, sv2 + 1);
assert.equal(data.config.rewardSrc[freeId], undefined, 'xoá cả baseline');
const delLog = data.admin.log.filter((e) => e.action === 'delete').at(-1);
assert.equal(delLog.id, freeId);
assert.equal(delLog.cost, freeCost);
assert.ok(delLog.at > 0 && delLog.name);

// --- Users: chỉ đọc, có đơn gần nhất ---
data.users['u:test'] = { ...readState(data, 'u:test'), xp: 777, streak: 4, activeDays: 9, redemptions: [{ name: 'Chuột', cost: 900, at: 1700000000000, fulfilled: true }] };
const st = jsonOf(get('/admin/api/state', auth));
assert.equal(st.ok, true);
assert.equal(st.users.find((u) => u.id === 'u:test').xp, 777);
assert.equal(st.users.find((u) => u.id === 'u:test').lastOrder.name, 'Chuột');
assert.ok(st.rewards.length > 20);

// --- Backup: đổi tần suất + backup ngay ---
assert.equal((await post('/admin/api/backup', { everyMin: 7 }, { ...auth, 'x-admin-token': csrf })).out.status, 400);
assert.equal((await post('/admin/api/backup', { everyMin: 180 }, { ...auth, 'x-admin-token': csrf })).out.status, 200);
assert.equal(data.config.backupEveryMin, 180);
const nowRes = await post('/admin/api/backup', { now: true }, { ...auth, 'x-admin-token': csrf });
assert.equal(nowRes.out.status, 200);
assert.equal(backupCalls, 1);
assert.equal(jsonOf(get('/admin/api/state', auth)).backup.everyMin, 180);

// --- Logout huỷ session ---
(await post('/admin/api/logout', {}, { ...auth, 'x-admin-token': csrf }));
assert.equal(get('/admin/api/me', auth).out.status, 404);

// --- applyRewardEdit vẫn là nguồn duy nhất (không nhân bản luật giá) ---
assert.throws(() => applyRewardEdit(data.config, 'phone', 'cost', '0'));

console.log('OK — admin: 404 khi chưa đăng nhập, OTP 1 lần + khoá IP, CSRF, cookie Secure/HttpOnly/Strict, log before/after');
