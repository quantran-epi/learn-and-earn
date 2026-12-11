// Kiểm công cụ event ở trang quản trị: push kèm khung ngày, gỡ hẳn event khỏi user,
// sửa khung đè lên khung cũ, xoá khung, và hàm đếm ngược hiển thị ở app.
// Chạy: node scripts/eventadmin-selftest.mjs   (KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { newData, applyAction, readState, vnToday, isoAddDays } from './local-state.mjs';
import { createAdmin } from './admin-api.mjs';
import { eventCountdown } from '../js/event-countdown.js';
import { sponzaSet } from '../js/event-pools.js';

const today = vnToday();
const DAYS = { '-2': isoAddDays(today, -2), '-1': isoAddDays(today, -1), today, '+1': isoAddDays(today, 1), '+2': isoAddDays(today, 2) };

// ---------- Đếm ngược (hàm thuần) ----------
const at = (endAt) => ({ eventWindows: { sponza: { startAt: '', endAt } } });
let now = Date.parse(today + 'T00:00:00+07:00');
// 3 ngày 4 giờ: hết hạn = endAt 23:59:59, còn 3*24h + 4h nếu now lùi 20h so với 23:59:59? -> chọn now rõ ràng.
let end = Date.parse(isoAddDays(today, 3) + 'T23:59:59+07:00');
assert.equal(eventCountdown(at(isoAddDays(today, 3)), 'sponza', end - (3 * 864e5 + 4 * 36e5)), 'Còn 3 ngày 4 giờ');
end = Date.parse(isoAddDays(today, 1) + 'T23:59:59+07:00');
assert.equal(eventCountdown(at(isoAddDays(today, 1)), 'sponza', end - (2 * 36e5 + 15 * 6e4)), 'Còn 2 giờ 15 phút');
assert.equal(eventCountdown(at(isoAddDays(today, 1)), 'sponza', end - 45 * 6e4), 'Còn 45 phút');
assert.equal(eventCountdown(at(DAYS['-1']), 'sponza', now), null, 'đã hết hạn -> không đếm');
assert.equal(eventCountdown(at('hôm qua'), 'sponza', now), null, 'ngày sai dạng -> null');
assert.equal(eventCountdown({}, 'sponza', now), null, 'không có khung -> null');
assert.equal(eventCountdown({ eventWindows: null }, 'sponza', now), null, 'config cũ -> null');
assert.equal(eventCountdown(at(''), 'sponza', now), null);

// ---------- Admin: push có/không khung, gỡ event, sửa/xoá khung ----------
const data = newData();
const uid = 'u:evadm';
data.users[uid] = readState(data, uid);
const sent = [];
const admin = createAdmin({
  data, save: () => {}, send: async (t) => { sent.push(t); }, readState,
  activePromo: () => null, adminDir: new URL('../admin', import.meta.url).pathname,
  backup: null, presence: null, lessonLog: null,
});
const mkRes = () => { const o = { status: 0, headers: {}, body: '' }; return { o, writeHead(s, h) { o.status = s; Object.assign(o.headers, h || {}); return this; }, end(c) { o.body = c == null ? '' : String(c); } }; };
const XFF = { 'x-forwarded-for': '203.0.113.12', 'x-forwarded-proto': 'https' };
const post = async (url, body, headers = XFF) => { const res = mkRes(); await admin.post({ method: 'POST', url, headers, socket: {}, on() {}, destroy() {} }, res, new URL(url, 'http://x'), body); return res; };
const J = (r) => JSON.parse(r.o.body);
await post('/admin/api/otp', {});
const code = sent[0].match(/(\d{6})/)[1];
const login = await post('/admin/api/login', { code });
const auth = { ...XFF, cookie: login.o.headers['Set-Cookie'].split(';')[0], 'x-admin-token': J(login).csrf };
const saveWin = (b) => post('/admin/api/event-window', b, auth).then(J);
const push = () => post('/admin/api/event', { type: 'sponza', userIds: [uid], push: true }, auth).then(J);
const remove = (body) => post('/admin/api/event-remove', body, auth).then(J);

// Không khung -> push được ngay.
assert.equal((await push()).ok, true, 'không khung -> push được');
assert.ok(readState(data, uid).events.sponza.on, 'push bật event');

// Lưu khung rồi push ngoài khung -> chặn với đúng câu lỗi.
assert.equal((await saveWin({ type: 'sponza', startAt: DAYS['+1'], endAt: DAYS['+2'] })).ok, true);
let r = await push();
assert.equal(r.ok, false);
assert.match(r.error, /chưa tới ngày bắt đầu/);
assert.equal((await saveWin({ type: 'sponza', startAt: DAYS['-2'], endAt: DAYS['-1'] })).ok, true);
r = await push();
assert.equal(r.ok, false);
assert.match(r.error, /hết hạn/);

// Sửa khung đè lên khung cũ (prefill rồi lưu lại).
assert.equal((await saveWin({ type: 'sponza', startAt: DAYS['-1'], endAt: DAYS['+1'] })).ok, true);
assert.deepEqual(data.config.eventWindows.sponza, { startAt: DAYS['-1'], endAt: DAYS['+1'] }, 'lưu lần 2 đè lần 1');
assert.equal((await push()).ok, true, 'trong khung -> push được');

// ---------- Gỡ event ----------
assert.ok(data.users[uid].events.sponza, 'trước khi gỡ còn key');
assert.equal((await remove({ type: 'khong-co', userId: uid })).ok, false, 'loại lạ bị từ chối');
assert.equal((await remove({ type: 'sponza', userId: 'u:khong-co' })).ok, false, 'user lạ bị từ chối');
assert.equal((await remove({ type: 'sponza', userId: uid })).ok, true);
const st = readState(data, uid);
assert.equal('sponza' in (st.events || {}), false, 'gỡ xoá hẳn key events[type]');
assert.ok((data.admin.log || []).some((e) => e.action === 'event-remove:sponza'), 'có dòng audit event-remove');
// applyAction phải từ chối sau khi gỡ.
const ANSWERS = Object.fromEntries(sponzaSet('lantern').map((q) => [q.id, q.answer]));
assert.throws(() => applyAction(data, uid, { type: 'sponza', itemId: 'lantern', answers: ANSWERS }, 'rm1'),
  /^Error: Sự kiện chưa mở cho tài khoản này$/);
// Gỡ lần 2 -> không còn gì để gỡ.
assert.equal((await remove({ type: 'sponza', userId: uid })).ok, false, 'gỡ lại -> báo chưa bật');

// Xoá khung: rỗng cả hai -> bỏ key.
assert.equal((await saveWin({ type: 'sponza', startAt: '', endAt: '' })).ok, true);
assert.equal(data.config.eventWindows.sponza, undefined, 'xoá khung bỏ key');

// Dữ liệu cũ: không eventWindows, không events[key] -> không crash.
const old = newData();
old.users[uid] = { xp: 0 };
delete old.config.eventWindows;
assert.equal(eventCountdown(old.config, 'sponza'), null);
assert.doesNotThrow(() => readState(old, uid));

console.log('eventadmin-selftest: OK — push không/ngoài khung, gỡ event + applyAction từ chối, sửa/xoá khung, đếm ngược 3 ngày 4 giờ / 2 giờ 15 phút / 45 phút / hết hạn');
