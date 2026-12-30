// Kiểm khung thời gian sự kiện (config.eventWindows): không có khung = luôn mở,
// trước/sau khung bị chặn ở server, trong khung cho chạy, endAt tính cả ngày.
// Chạy: node scripts/eventwindow-selftest.mjs   (KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { newData, applyAction, readState, eventWindow, eventPhase, eventPhaseFor, eventPhaseOpen, eventWindowsFor, vnToday, isoAddDays, userEventWindow } from './local-state.mjs';
import { createAdmin } from './admin-api.mjs';
import { sponzaSet } from '../js/event-pools.js';

const today = vnToday();
const DAYS = { '-2': isoAddDays(today, -2), '-1': isoAddDays(today, -1), today, '+1': isoAddDays(today, 1), '+2': isoAddDays(today, 2) };

// 1) Không có khung / config cũ / giá trị rác -> 'open', không crash.
assert.equal(eventWindow({}, 'tet'), null);
assert.equal(eventPhase({}, 'tet'), 'open');
assert.equal(eventPhase({ eventWindows: null }, 'tet'), 'open');
assert.equal(eventPhase({ eventWindows: { tet: 'rác' } }, 'tet'), 'open');
assert.equal(eventPhase({ eventWindows: { tet: { startAt: 'hôm qua', endAt: 42 } } }, 'tet'), 'open', 'ngày sai dạng bị bỏ qua');
assert.equal(eventWindow({ eventWindows: { tet: { startAt: DAYS['-1'], endAt: 'xx' } } }, 'tet').endAt, '');
assert.equal(eventPhaseOpen('open'), true);
assert.equal(eventPhaseOpen('active'), true);
assert.equal(eventPhaseOpen('upcoming'), false);
assert.equal(eventPhaseOpen('expired'), false);
// readState với dữ liệu cũ (không có eventWindows) vẫn chạy.
const old = newData();
old.users['u:old'] = { xp: 5, events: { tet: { on: 1, data: {} } } };
assert.doesNotThrow(() => readState(old, 'u:old'));

// 2) Pha theo ngày.
assert.equal(eventPhase({ eventWindows: { tet: { startAt: DAYS['+1'], endAt: '' } } }, 'tet'), 'upcoming');
assert.equal(eventPhase({ eventWindows: { tet: { startAt: '', endAt: DAYS['-1'] } } }, 'tet'), 'expired');
assert.equal(eventPhase({ eventWindows: { tet: { startAt: DAYS.today, endAt: DAYS.today } } }, 'tet'), 'active', 'endAt tính cả ngày');
assert.equal(eventPhase({ eventWindows: { tet: { startAt: DAYS['-1'], endAt: DAYS['+1'] } } }, 'tet'), 'active');
assert.equal(eventPhase({ eventWindows: { tet: { startAt: DAYS['+2'] } } }, 'tet'), 'upcoming');
assert.equal(eventPhase({ eventWindows: { tet: { endAt: DAYS['-2'] } } }, 'tet'), 'expired');

// 3) applyAction: sự kiện bật nhưng ngoài khung -> chặn, cùng câu lỗi như chưa mở.
// Dùng sponza làm loại mẫu: nó vẫn còn trong EVENT_TYPES và có handler thật.
const data = newData();
const uid = 'u:ewt';
data.users[uid] = readState(data, uid);
data.users[uid].events = { sponza: { on: Date.now(), data: {} } };
const ANSWERS = Object.fromEntries(sponzaSet('lantern').map((q) => [q.id, q.answer]));
const find = (id) => ({ type: 'sponza', itemId: 'lantern', answers: ANSWERS });
data.config.eventWindows = { sponza: { startAt: DAYS['+1'], endAt: DAYS['+2'] } };
assert.throws(() => applyAction(data, uid, find(), 'w1'), /^Error: Sự kiện chưa mở cho tài khoản này$/);
data.config.eventWindows = { sponza: { startAt: DAYS['-2'], endAt: DAYS['-1'] } };
assert.throws(() => applyAction(data, uid, find(), 'w2'), /^Error: Sự kiện chưa mở cho tài khoản này$/);
// Trong khung -> chạy được. endAt hôm nay vẫn mở.
data.config.eventWindows = { sponza: { startAt: DAYS['-1'], endAt: DAYS.today } };
const ok = applyAction(data, uid, find(), 'w3');
assert.ok(ok.gained > 0, 'trong khung thì chấm bình thường');
assert.ok(readState(data, uid).sponza.found.lantern, 'mảnh được ghi');

// 4) Admin: lưu/đọc lại khung, từ chối endAt < startAt, chặn push ngoài khung.
const adata = newData();
adata.users[uid] = readState(adata, uid);
const sent = [];
const admin = createAdmin({
  data: adata, save: () => {}, send: async (t) => { sent.push(t); }, readState,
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
const save = (body) => post('/admin/api/event-window', body, auth).then(J);

assert.equal((await save({ type: 'sponza', startAt: DAYS['-1'], endAt: DAYS['+1'] })).ok, true);
assert.deepEqual(adata.config.eventWindows.sponza, { startAt: DAYS['-1'], endAt: DAYS['+1'] }, 'lưu đúng vào data.config.eventWindows');
assert.equal(eventPhase(adata.config, 'sponza'), 'active');
assert.equal((await save({ type: 'sponza', startAt: DAYS['+1'], endAt: DAYS['-1'] })).ok, false, 'endAt < startAt bị từ chối');
assert.equal((await save({ type: 'sponza', startAt: '11/12/2026', endAt: '' })).ok, false, 'ngày sai dạng bị từ chối');
assert.equal((await save({ type: 'khong-co', startAt: DAYS.today, endAt: '' })).ok, false, 'loại lạ bị từ chối');
// Rỗng cả hai = bỏ khung.
assert.equal((await save({ type: 'sponza', startAt: '', endAt: '' })).ok, true);
assert.equal(adata.config.eventWindows.sponza, undefined);
assert.equal(eventPhase(adata.config, 'sponza'), 'open');

// Push: ngoài khung bị chặn, trong khung cho push.
const push = (all) => post('/admin/api/event', { type: 'sponza', userIds: [uid], push: true, all: !!all }, auth).then(J);
adata.config.eventWindows = { sponza: { startAt: DAYS['+1'], endAt: DAYS['+2'] } };
let r = await push();
assert.equal(r.ok, false);
assert.match(r.error, /chưa tới ngày bắt đầu/);
adata.config.eventWindows = { sponza: { startAt: DAYS['-2'], endAt: DAYS['-1'] } };
r = await push();
assert.equal(r.ok, false);
assert.match(r.error, /hết hạn/);
adata.config.eventWindows = { sponza: { startAt: DAYS['-1'], endAt: DAYS.today } };
r = await push();
assert.equal(r.ok, true);
assert.equal(r.pushed, 1);
// Bỏ khung -> push lại được (hành vi cũ).
delete adata.config.eventWindows;
assert.equal((await push()).ok, true);

/* ===== KHUNG NGÀY RIÊNG TỪNG USER (sếp bắt bug 2026-12-11) =====
   Trước: `config.eventWindows[type]` dùng chung → user B push đè khung của user A. */
{
  const d = newData();
  const A = 'u:ewA', B = 'u:ewB', C = 'u:ewC';
  for (const id of [A, B, C]) { d.users[id] = readState(d, id); d.users[id].events = { sponza: { on: Date.now(), data: {} } }; }
  d.users[A].events.sponza.data.window = { startAt: DAYS['-2'], endAt: DAYS['-1'] };   // đã hết hạn
  d.users[B].events.sponza.data.window = { startAt: DAYS['+1'], endAt: DAYS['+2'] };   // chưa tới
  // C chưa có khung riêng.
  assert.equal(eventPhaseFor(readState(d, A), d.config, 'sponza'), 'expired', 'A hết hạn');
  assert.equal(eventPhaseFor(readState(d, B), d.config, 'sponza'), 'upcoming', 'B chưa tới');
  assert.equal(eventPhaseFor(readState(d, C), d.config, 'sponza'), 'open', 'C chưa có khung = mở');
  // Fallback khung chung khi user chưa có khung riêng.
  d.config.eventWindows = { sponza: { startAt: DAYS['+1'], endAt: '' } };
  assert.equal(eventPhaseFor(readState(d, C), d.config, 'sponza'), 'upcoming', 'C rơi về khung chung');
  assert.equal(eventPhaseFor(readState(d, A), d.config, 'sponza'), 'expired', 'A vẫn giữ khung riêng, không bị khung chung đè');
  delete d.config.eventWindows;
  // A bị chặn, B bị chặn, C chạy được — cùng một loại event.
  const mk = (id) => applyAction(d, id, { type: 'sponza', itemId: 'lantern', answers: ANSWERS }, id + '-win');
  assert.throws(() => mk(A), /^Error: Sự kiện chưa mở cho tài khoản này$/);
  assert.throws(() => mk(B), /^Error: Sự kiện chưa mở cho tài khoản này$/);
  assert.ok(mk(C).gained > 0, 'C không có khung → chấm được');
  // Gỡ event A → khung của A mất theo, B còn nguyên.
  delete d.users[A].events.sponza;
  assert.equal(userEventWindow(readState(d, A), d.config, 'sponza'), null, 'gỡ event = mất khung');
  assert.deepEqual(userEventWindow(readState(d, B), d.config, 'sponza'), { startAt: DAYS['+1'], endAt: DAYS['+2'] });
  // eventWindowsFor: mỗi user chỉ thấy khung của mình.
  assert.equal(eventWindowsFor(readState(d, A), d.config).sponza, undefined);
  assert.deepEqual(eventWindowsFor(readState(d, B), d.config).sponza, { startAt: DAYS['+1'], endAt: DAYS['+2'] });
  assert.deepEqual(Object.keys(eventWindowsFor(readState(d, C), d.config)), [], 'C không có khung nào');
}

// ── Khung riêng đặt TRƯỚC khi bật event phải sống sót qua readState ─────────────
// Ca thật (2026-12-13): admin đặt khung riêng cho u:zouk_ winter12 = 11/12..25/12,
// route event-window tạo vỏ {on:0, data:{window}}; readState cũ xoá vỏ vì !on ⇒ user
// rơi về khung chung 11..12/12 ⇒ hôm sau báo "Sự kiện đã hết hạn", push không được.
{
  const W = 'u:zouk_'; // id giả lập, không phải data thật
  const d = {
    config: { eventWindows: { winter12: { startAt: '2026-12-11', endAt: '2026-12-12' } } },
    users: { [W]: { xp: 1, events: { winter12: { on: 0, data: { window: { startAt: '2026-12-11', endAt: '2026-12-25' } } } } } },
  };
  const st = readState(d, W);
  assert.ok(st.events.winter12, 'vỏ có khung riêng phải được giữ, không bị xoá vì on=0');
  assert.deepEqual(userEventWindow(st, d.config, 'winter12'), { startAt: '2026-12-11', endAt: '2026-12-25' }, 'khung riêng thắng khung chung');
  assert.equal(eventPhaseFor(st, d.config, 'winter12', '2026-12-25'), 'active', 'ngày 25/12 vẫn trong khung riêng');

  // Khung riêng ĐÃ HẾT hạn trong khi khung chung còn hạn: vẫn theo khung riêng.
  const d2 = {
    config: { eventWindows: { winter12: { startAt: '2026-12-01', endAt: '2026-12-31' } } },
    users: { [W]: { events: { winter12: { on: 0, data: { window: { startAt: '2026-11-01', endAt: '2026-11-30' } } } } } },
  };
  assert.equal(eventPhaseFor(readState(d2, W), d2.config, 'winter12'), 'expired', 'khung riêng đã hết thì hết, không bị khung chung kéo dài');

  // Vỏ rỗng (không có data) vẫn bị xoá — không để lại rác.
  const d3 = { config: {}, users: { [W]: { events: { winter12: { on: 0, data: {} } } } } };
  assert.deepEqual(readState(d3, W).events, {}, 'vỏ rỗng vẫn bị xoá');

  // Vỏ có khung nhưng user CHƯA bật: applyAction phải chặn (lỗi khác thông điệp khung
  // ngày cũng chấp nhận — điều cần chứng minh là KHÔNG chấm được).
  assert.throws(
    () => applyAction(d, W, { type: 'winter12', itemId: 'lantern', answers: ANSWERS }, W + '-w'),
    'vỏ không có .on vẫn phải chặn chấm điểm',
  );
}

console.log('eventwindow-selftest: OK — không khung = luôn mở, endAt tính cả ngày, applyAction + admin push chặn ngoài khung, khung RIÊNG từng user (không đè nhau), fallback khung chung, gỡ event = mất khung');
