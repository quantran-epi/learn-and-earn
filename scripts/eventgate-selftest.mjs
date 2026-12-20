// Gating event: admin push cho user nào thì CHỈ user đó thấy event (thẻ trang chủ,
// popup EVENT_NEWS, trang riêng). Client gate bằng `getState().events[type].on`
// (js/app.js:85 eventOpen) — test này khoá đúng dữ liệu mà client đọc.
// Chạy: node scripts/eventgate-selftest.mjs   (KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { newData, readState, stateForClient, eventWindowsFor, EVENT_TYPES, eventPhaseFor, eventPhaseOpen, applyAction } from './local-state.mjs';

// Client thật nhận `eventWindows` riêng từ server (scripts/local-server.mjs:927).
const clientOf = (d, uid) => ({ ...stateForClient(readState(d, uid), uid), eventWindows: eventWindowsFor(readState(d, uid), d.config) });

const TYPES = EVENT_TYPES.map((t) => t.id);
assert.deepEqual(TYPES.slice().sort(), ['chua_huong', 'den_hung', 'fish', 'sponza', 'tet', 'treasure_land', 'winter12'], 'đủ 7 loại event');

// Client mirror của `eventOpen` (js/app.js:85): on + phase mở.
const clientSees = (clientState, type) => {
  const on = !!clientState.events?.[type]?.on;
  const w = clientState.eventWindows?.[type];
  let phase = 'open';
  if (w && (w.startAt || w.endAt)) {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
    phase = w.startAt && today < w.startAt ? 'upcoming' : w.endAt && today > w.endAt ? 'expired' : 'active';
  }
  return on && eventPhaseOpen(phase);
};

const data = newData();
const A = 'u:gateA', B = 'u:gateB';
for (const id of [A, B]) data.users[id] = readState(data, id);

// A được push 2 event (winter12 + tet), B không được push gì.
const stamp = Date.now();
data.users[A].events = { winter12: { on: stamp, data: {} }, tet: { on: stamp, data: {} } };

const sa = clientOf(data, A);
const sb = clientOf(data, B);

// 1) A thấy đúng 2, B thấy 0 — cho CẢ 5 loại.
const seenA = TYPES.filter((t) => clientSees(sa, t));
const seenB = TYPES.filter((t) => clientSees(sb, t));
assert.deepEqual(seenA.sort(), ['tet', 'winter12'], 'A thấy đúng 2 event được push');
assert.deepEqual(seenB, [], 'B không thấy event nào');

// 2) Không loại nào hiện mặc định: user mới tinh thấy 0.
const C = 'u:gateC';
data.users[C] = readState(data, C);
assert.deepEqual(TYPES.filter((t) => clientSees(clientOf(data, C), t)), [], 'user mới không thấy gì');

// 3) Gỡ event (admin event-remove = xoá key) → biến mất ngay lần load sau.
delete data.users[A].events.tet;
assert.equal(clientSees(clientOf(data, A), 'tet'), false, 'gỡ event là mất thẻ ngay');
assert.equal(clientSees(clientOf(data, A), 'winter12'), true, 'event khác còn nguyên');

// 4) `on: 0` coi như tắt (readState dọn vỏ rỗng).
data.users[A].events.tet = { on: 0, data: {} };
assert.equal(clientSees(clientOf(data, A), 'tet'), false, 'on=0 không hiện');

// 5) Có `on` nhưng khung ngày đã hết hạn → không hiện (và server cũng chặn).
data.users[A].events.tet = { on: stamp, data: { window: { startAt: '', endAt: '2000-01-01' } } };
const sa2 = clientOf(data, A);
assert.equal(clientSees(sa2, 'tet'), false, 'hết hạn thì ẩn');
assert.equal(eventPhaseOpen(eventPhaseFor(readState(data, A), data.config, 'tet')), false, 'server cũng chặn');

// 6) Khung ngày của A KHÔNG ảnh hưởng B (per-user, không phải config global).
data.users[B].events = { tet: { on: stamp, data: {} } };
assert.equal(clientSees(clientOf(data, B), 'tet'), true, 'B mở độc lập với khung của A');
assert.equal(clientSees(clientOf(data, A), 'tet'), false, 'A vẫn bị khung cũ chặn');

// 7) Không có cơ chế tự bật event: newData/readState/stateForClient không bao giờ thêm events cho user mới
//    hay user chưa từng push — dù config.eventWindows có khung ngày, dù server restart (readState nhiều lần).
{
  const d2 = newData();
  d2.config.eventWindows = { den_hung: { startAt: '2026-12-01', endAt: '2027-12-31' }, chua_huong: { startAt: '2026-12-01', endAt: '2027-12-31' } };
  const fresh = 'u:fresh';
  for (let i = 0; i < 3; i++) {
    const st = readState(d2, fresh);
    assert.deepEqual(Object.keys(st.events || {}), [], `user mới không có event sau lần đọc ${i + 1}`);
  }
  d2.users[fresh] = readState(d2, fresh);
  const cf = clientOf(d2, fresh);
  assert.deepEqual(Object.keys(cf.events || {}), [], 'stateForClient user mới: events rỗng');
  assert.deepEqual(TYPES.filter((t) => clientSees(cf, t)), [], 'client user mới không thấy event nào (dù có khung ngày config)');
  // Ghi state (writeState) rồi đọc lại: vẫn không tự sinh event.
  d2.users[fresh] = readState(d2, fresh);
  assert.deepEqual(Object.keys(readState(d2, fresh).events || {}), [], 'đọc lại sau khi ghi: vẫn rỗng');
}

// 8) Admin push thủ công 1 user (qua đúng createAdmin route) → CHỈ user đó thấy; user khác không thấy,
//    API chấm điểm của user khác bị từ chối, và restart (đọc lại data) không lan sang user khác.
{
  const { createAdmin } = await import('./admin-api.mjs');
  const d3 = newData();
  const U1 = 'u:push1', U2 = 'u:push2';
  for (const u of [U1, U2]) d3.users[u] = readState(d3, u);
  const sent = [];
  const admin = createAdmin({ data: d3, save: () => {}, send: async (t) => { sent.push(t); }, readState, activePromo: () => null, adminDir: new URL('../admin', import.meta.url).pathname, backup: null, presence: null, lessonLog: null });
  const mkRes = () => { const o = { status: 0, headers: {}, body: '' }; return { o, writeHead(s, h) { o.status = s; Object.assign(o.headers, h || {}); return this; }, end(c) { o.body = c == null ? '' : String(c); } }; };
  const XFF = { 'x-forwarded-for': '203.0.113.13', 'x-forwarded-proto': 'https' };
  const post = async (url, body, headers = XFF) => { const res = mkRes(); await admin.post({ method: 'POST', url, headers, socket: {}, on() {}, destroy() {} }, res, new URL(url, 'http://x'), body); return res; };
  const J = (r) => JSON.parse(r.o.body);
  await post('/admin/api/otp', {});
  const code = sent[0].match(/(\d{6})/)[1];
  const login = await post('/admin/api/login', { code });
  const auth = { ...XFF, cookie: login.o.headers['Set-Cookie'].split(';')[0], 'x-admin-token': J(login).csrf };
  const r = J(await post('/admin/api/event', { type: 'den_hung', userIds: [U1], push: true }, auth));
  assert.equal(r.ok, true); assert.equal(r.pushed, 1);
  assert.deepEqual(TYPES.filter((t) => clientSees(clientOf(d3, U1), t)), ['den_hung'], 'chỉ U1 được push mới thấy den_hung');
  assert.deepEqual(TYPES.filter((t) => clientSees(clientOf(d3, U2), t)), [], 'U2 không được push: không thấy gì');
  // Server chấm điểm: U1 qua gate, U2 bị chặn.
  const { denHungSet } = await import('../js/den-hung-data.js');
  const s1 = denHungSet(1, 0);
  const ans = Object.fromEntries(s1.map((q) => [q.id, q.answer]));
  assert.doesNotThrow(() => applyAction(d3, U1, { type: 'den_hung', stageId: 1, answers: ans }, 'p1'), 'U1 chơi được');
  assert.throws(() => applyAction(d3, U2, { type: 'den_hung', stageId: 1, answers: ans }, 'p2'), /chưa mở/, 'U2 bị chặn dù U1 đã push');
  // "Restart": serialize/parse data, đọc lại — U2 vẫn không có event.
  const d3b = JSON.parse(JSON.stringify(d3));
  assert.deepEqual(TYPES.filter((t) => clientSees(clientOf(d3b, U2), t)), [], 'sau restart U2 vẫn không thấy event');
  assert.deepEqual(TYPES.filter((t) => clientSees(clientOf(d3b, U1), t)), ['den_hung'], 'sau restart U1 vẫn thấy đúng event đã push');
  // Gỡ khỏi U1: U1 mất ngay, U2 không bị ảnh hưởng.
  const rm = J(await post('/admin/api/event-remove', { type: 'den_hung', userId: U1 }, auth));
  assert.equal(rm.ok, true);
  assert.deepEqual(TYPES.filter((t) => clientSees(clientOf(d3, U1), t)), [], 'gỡ xong U1 không thấy nữa');
  assert.throws(() => applyAction(d3, U1, { type: 'den_hung', stageId: 1, answers: ans }, 'p3'), /chưa mở/, 'gỡ xong API U1 chặn');
}

console.log('eventgate-selftest: OK — push per-user cho cả 7 loại, mặc định không hiện, gỡ event mất ngay, on=0 và hết hạn đều ẩn, khung ngày không lẫn user');
