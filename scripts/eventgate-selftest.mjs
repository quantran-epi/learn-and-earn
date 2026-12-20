// Gating event: admin push cho user nào thì CHỈ user đó thấy event (thẻ trang chủ,
// popup EVENT_NEWS, trang riêng). Client gate bằng `getState().events[type].on`
// (js/app.js:85 eventOpen) — test này khoá đúng dữ liệu mà client đọc.
// Chạy: node scripts/eventgate-selftest.mjs   (KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { newData, readState, stateForClient, eventWindowsFor, EVENT_TYPES, eventPhaseFor, eventPhaseOpen } from './local-state.mjs';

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

console.log('eventgate-selftest: OK — push per-user cho cả 7 loại, mặc định không hiện, gỡ event mất ngay, on=0 và hết hạn đều ẩn, khung ngày không lẫn user');
