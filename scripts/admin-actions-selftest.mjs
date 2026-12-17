// Các route admin mới (đơn quà, tặng điểm, câu khích lệ, tỉ lệ, làm mới shop, seed, reset,
// thêm quà) + version.json sinh đúng. Chạy: node scripts/admin-actions-selftest.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createAdmin } from './admin-api.mjs';
import { activePromo, newData, readState, applyAction, REGION_PIECES } from './local-state.mjs';

const data = newData();
const sent = [];
const admin = createAdmin({
  data, save: () => {}, send: async (t) => { sent.push(t); }, readState, activePromo,
  adminDir: new URL('../admin', import.meta.url).pathname, backup: null, presence: null, lessonLog: null,
});
const mkRes = () => { const o = { status: 0, headers: {}, body: '' }; return { o, writeHead(s, h) { o.status = s; Object.assign(o.headers, h || {}); return this; }, end(c) { o.body = c == null ? '' : String(c); } }; };
const XFF = { 'x-forwarded-for': '203.0.113.11', 'x-forwarded-proto': 'https' };
const post = async (url, body, headers = XFF) => { const res = mkRes(); await admin.post({ method: 'POST', url, headers, socket: {}, on() {}, destroy() {} }, res, new URL(url, 'http://x'), body); return res; };
const get = (url, headers) => { const res = mkRes(); admin.get({ method: 'GET', url, headers, socket: {}, on() {}, destroy() {} }, res, new URL(url, 'http://x')); return res; };
const J = (r) => { try { return JSON.parse(r.o.body); } catch { return null; } };

// Đăng nhập lấy CSRF.
await post('/admin/api/otp', {});
const code = sent[0].match(/(\d{6})/)[1];
const ok = await post('/admin/api/login', { code });
const csrf = ok.o.headers['Set-Cookie'].split(';')[0];
const auth = { ...XFF, cookie: csrf, 'x-admin-token': JSON.parse(ok.o.body).csrf };
const call = (url) => post(url, {}, auth);

// Chưa đăng nhập: 404, không lộ route.
assert.equal((await post('/admin/api/give', { userId: 'u:xxx', amount: 5 })).o.status, 404);

// --- Tặng điểm: cộng, trừ, chặn 0 và quá 1e6, có lời nhắn thì tạo gift ---
data.users['u:aaa'] = readState(data, 'u:aaa');
let r = J(await post('/admin/api/give', { userId: 'u:aaa', amount: 120, note: 'Học giỏi!' }, auth));
assert.equal(r.ok, true);
assert.equal(r.xp, 120);
assert.ok(r.gift && r.gift.note === 'Học giỏi!', 'có lời nhắn -> tạo thông báo');
r = J(await post('/admin/api/give', { userId: 'u:aaa', amount: -20 }, auth));
assert.equal(r.xp, 100);
assert.equal(J(await post('/admin/api/give', { userId: 'u:aaa', amount: 0 }, auth)).ok, false);
assert.equal(J(await post('/admin/api/give', { userId: 'u:aaa', amount: 2e6 }, auth)).ok, false);
assert.equal(J(await post('/admin/api/give', { userId: 'u:khong-co', amount: 5 }, auth)).ok, false, 'user chưa tồn tại');
assert.equal(readState(data, 'u:aaa').xp, 100, 'điểm ghi vào state');

// --- Đơn quà: liệt kê + đánh dấu đã gửi, bán lại thì chặn ---
const st = readState(data, 'u:aaa');
st.redemptions = [
  { rid: 'o1', name: 'Trà sữa', icon: '🧋', cost: 50, at: 2, fulfilled: false },
  { rid: 'o2', name: 'Bánh', icon: '🥐', cost: 60, at: 1, fulfilled: true, fulfilledAt: 3 },
  { rid: 'o3', name: 'Bút', icon: '🖊', cost: 10, at: 0, sold: true },
];
data.users['u:aaa'] = st;
const list = J(get('/admin/api/orders', { ...XFF, cookie: csrf }));
assert.equal(list.orders.length, 3);
assert.equal(list.orders[0].rid, 'o1', 'mới nhất trước');
assert.equal(J(await post('/admin/api/orders', { userId: 'u:aaa', rid: 'o1' }, auth)).ok, true);
assert.equal(readState(data, 'u:aaa').redemptions.find((o) => o.rid === 'o1').fulfilled, true);
assert.equal(J(await post('/admin/api/orders', { userId: 'u:aaa', rid: 'o3' }, auth)).ok, false, 'đơn đã bán không gửi');

// --- Câu khích lệ: add / edit / del ---
const c0 = data.config.cheers.length;
r = J(await post('/admin/api/cheer', { op: 'add', text: 'Cố lên nhé!' }, auth));
assert.equal(r.cheers.length, c0 + 1);
r = J(await post('/admin/api/cheer', { op: 'edit', index: 0, text: 'Câu mới' }, auth));
assert.equal(r.cheers[0], 'Câu mới');
r = J(await post('/admin/api/cheer', { op: 'del', index: 0 }, auth));
assert.equal(r.cheers.length, c0);
assert.equal(J(await post('/admin/api/cheer', { op: 'del', index: 0 }, auth)).ok, true);

// --- Tỉ lệ: 0.1–10 ---
assert.equal(J(await post('/admin/api/rate', { rate: 2.5 }, auth)).ok, true);
assert.equal(data.config.rate, 2.5);
assert.equal(J(await post('/admin/api/rate', { rate: 0.05 }, auth)).ok, false);

// --- Làm mới shop: tăng shopV + configV ---
const sv = data.config.shopV, cv = data.config.configV;
r = J(await post('/admin/api/shop-refresh', {}, auth));
assert.equal(r.shopV, sv + 1);
assert.equal(data.config.configV, cv + 1);

// --- Seed: mức 2 tạo dữ liệu, chặn ghi đè khi chưa force ---
r = J(await post('/admin/api/seed', { userId: 'u:seed1x', level: 2 }, auth));
assert.equal(r.ok, true);
assert.ok(r.lessons > 0 && r.xp > 0);
assert.equal(J(await post('/admin/api/seed', { userId: 'u:seed1x', level: 2 }, auth)).ok, false);
assert.equal(J(await post('/admin/api/seed', { userId: 'u:seed1x', level: 2, force: true }, auth)).ok, true);

// --- Thêm quà: giá hợp lệ, chặn trùng tên, có shopNewIds ---
r = J(await post('/admin/api/reward-add', { icon: '🍰', name: 'Bánh kem test', cost: 120 }, auth));
assert.equal(r.ok, true);
assert.ok(data.config.rewards.some((x) => x.name === 'Bánh kem test'));
assert.ok(data.config.shopNewIds.includes(r.reward.id));
assert.equal(J(await post('/admin/api/reward-add', { icon: '🍰', name: 'Bánh kem test', cost: 120 }, auth)).ok, false, 'trùng tên');
assert.equal(J(await post('/admin/api/reward-add', { icon: '🍰', name: 'X', cost: 0 }, auth)).ok, false);

// --- Event: chọn LOẠI + vùng + nhiều user. Tắt hết vùng thì loại event tắt theo ---
data.users['u:ev1'] = readState(data, 'u:ev1');
data.users['u:ev2'] = readState(data, 'u:ev2');
data.users['u:ev3'] = readState(data, 'u:ev3');
// thiếu type -> chặn (không còn route một-loại-ẩn)
assert.equal(J(await post('/admin/api/event', { userId: 'u:ev1', on: true }, auth)).ok, false, 'thiếu type -> chặn');
assert.equal(J(await post('/admin/api/event', { type: 'khong_co', userId: 'u:ev1', on: true }, auth)).ok, false, 'loại lạ -> chặn');
assert.equal(J(await post('/admin/api/event', { type: 'treasure_land', region: 'v9', userId: 'u:ev1', on: true }, auth)).ok, false, 'vùng lạ -> chặn');
r = J(await post('/admin/api/event', { type: 'treasure_land', region: 'v1', userIds: ['u:ev1', 'u:ev2'], on: true }, auth));
assert.equal(r.ok, true);
assert.equal(r.changed, 2, 'bật một lượt cho 2 user');
const ev1 = readState(data, 'u:ev1').events.treasure_land;
assert.ok(ev1.on && ev1.data.regions.v1, 'bật -> có loại + vùng');
const stUsers = J(get('/admin/api/state', { ...XFF, cookie: csrf }));
assert.deepEqual(stUsers.users.find((u) => u.id === 'u:ev1').events, ['treasure_land'], 'state trả loại đang bật');
assert.equal(stUsers.eventTypes.find((t) => t.id === 'treasure_land').users, 2, 'đếm user đang bật');
// tắt vùng duy nhất -> tắt cả loại
r = J(await post('/admin/api/event', { type: 'treasure_land', region: 'v1', userId: 'u:ev1', on: false }, auth));
assert.equal(r.ok, true);
assert.equal(readState(data, 'u:ev1').events.treasure_land, undefined, 'tắt hết vùng -> bỏ loại event');
assert.equal(J(await post('/admin/api/event', { type: 'treasure_land', userId: 'u:khong-co', on: true }, auth)).ok, false, 'user lạ');
r = J(await post('/admin/api/event', { type: 'treasure_land', userId: 'u:ev1', on: true }, auth));
const xpEv = readState(data, 'u:ev1').xp;
assert.equal(J(await post('/admin/api/event', { type: 'treasure_land', userId: 'u:ev1', on: false }, auth)).ok, true);
assert.equal(readState(data, 'u:ev1').xp, xpEv, 'tắt event không đụng điểm');

// --- Push: bật event + mọi vùng, xoá eventSeen để popup hiện lại ---
data.users['u:ev2'].eventSeen = ['treasure_land'];
r = J(await post('/admin/api/event', { type: 'treasure_land', userIds: ['u:ev2'], push: true }, auth));
assert.equal(r.ok, true);
assert.equal(r.pushed, 1);
const pushedSt = readState(data, 'u:ev2').events.treasure_land;
assert.ok(pushedSt.on, 'push bật event');
assert.ok(pushedSt.data.regions.v1 && pushedSt.data.regions.v2, 'push mở mọi vùng đang khai báo');
assert.deepEqual(readState(data, 'u:ev2').eventSeen, [], 'push xoá dấu đã xem -> popup hiện lại');
// Push kèm all:true -> 1 cờ thay cho liệt kê vùng, tự áp vùng thêm sau này
r = J(await post('/admin/api/event', { type: 'treasure_land', userIds: ['u:ev2'], push: true, all: true }, auth));
assert.equal(r.ok, true);
assert.equal(readState(data, 'u:ev2').events.treasure_land.data.all, true, 'all=true -> cờ all');
assert.equal(J(get('/admin/api/state', { ...XFF, cookie: csrf })).users.find((u) => u.id === 'u:ev2').all, true, 'admin thấy user all');
// Cờ all cho qua MỌI vùng ở server, kể cả vùng chưa có trong data.regions
// cờ all cho qua cửa "vùng chưa mở": gọi story với đáp án rỗng phải báo lỗi SAI BỘ CÂU,
// chứ không phải "Vùng này chưa mở" — chứng minh cửa vùng đã mở.
assert.throws(() => applyAction(data, 'u:ev2', { type: 'region', kind: 'story', landmarkId: 'v3cuchi', answers: {} }, 'all1'),
  /không khớp/, 'all=true -> qua cửa vùng, chỉ vướng bộ đáp án');
assert.ok(REGION_PIECES.v3cuchi, 'v3 có dữ liệu để test');
// User thường (không all) vẫn bị chặn vùng chưa mở
data.users['u:norm'] = readState(data, 'u:norm');
data.users['u:norm'].events = { treasure_land: { on: Date.now(), data: { regions: { v1: Date.now() } } } };
assert.throws(() => applyAction(data, 'u:norm', { type: 'region', kind: 'story', landmarkId: 'v3cuchi', answers: {} }, 'n1'), /Vùng này chưa mở/, 'user thường giữ luật cũ');
// Push user lạ -> chặn
assert.equal(J(await post('/admin/api/event', { type: 'treasure_land', userIds: ['u:khong-co'], push: true }, auth)).ok, false, 'push user lạ -> chặn');
// Push 2 event mới: bật cờ, xoá dấu đã xem của TỪNG loại, không đụng loại khác.
data.users['u:ev2'].eventSeen = ['winter12', 'sponza'];
for (const t of ['winter12', 'sponza']) {
  r = J(await post('/admin/api/event', { type: t, userIds: ['u:ev2'], push: true }, auth));
  assert.equal(r.ok, true, `push ${t}`);
  assert.equal(r.type, t);
  assert.equal(readState(data, 'u:ev2').events[t].on > 0, true, `${t} bật`);
  assert.equal(readState(data, 'u:ev2').eventSeen.includes(t), false, `push ${t} xoá dấu đã xem`);
}
// Loại không bị push vẫn giữ dấu đã xem (không xoá oan).
data.users['u:ev2'].eventSeen = ['winter12', 'sponza'];
J(await post('/admin/api/event', { type: 'winter12', userIds: ['u:ev2'], push: true }, auth));
assert.deepEqual(readState(data, 'u:ev2').eventSeen, ['sponza'], 'chỉ xoá loại vừa push');

// --- Quà bí mật: mặc định bật, tắt/bật qua admin, bump configV, audit log, state admin thấy cờ ---
{
  const st0 = J(get('/admin/api/state', { ...XFF, cookie: csrf }));
  assert.equal(st0.secretRewards, true, 'mặc định bật');
  assert.equal(data.config.secretRewards, true, 'config mặc định bật');
  const v0 = data.config.configV;
  let r = J(await post('/admin/api/secret-rewards', { on: false }, auth));
  assert.equal(r.ok, true);
  assert.equal(r.secretRewards, false);
  assert.equal(data.config.secretRewards, false, 'lưu vào config');
  assert.ok(data.config.configV > v0, 'bump configV để app nạp lại');
  assert.equal(J(get('/admin/api/state', { ...XFF, cookie: csrf })).secretRewards, false, 'admin state thấy cờ');
  const last = data.admin.log[data.admin.log.length - 1];
  assert.equal(last.action, 'secret-rewards', 'có audit log');
  assert.deepEqual(last.before, { secretRewards: true });
  assert.deepEqual(last.after, { secretRewards: false });
  const v1 = data.config.configV;
  r = J(await post('/admin/api/secret-rewards', { on: false }, auth));
  assert.equal(r.ok, true);
  assert.equal(data.config.configV, v1, 'bấm lại cùng trạng thái: không bump, không ghi log thêm');
  r = J(await post('/admin/api/secret-rewards', { on: true }, auth));
  assert.equal(r.secretRewards, true, 'bật lại được');
  assert.ok(data.config.configV > v1);
  assert.equal((await post('/admin/api/secret-rewards', { on: false })).o.status, 404, 'chưa đăng nhập bị chặn');
  assert.equal(data.config.secretRewards, true, 'không đổi khi chưa đăng nhập');
}

// --- Streak gate per-item: sửa minStreak qua admin, log, state admin, reset về mặc định ---
{
  const st1 = J(get('/admin/api/state', { ...XFF, cookie: csrf })).rewards.find((x) => x.id === 'camera-mini-pro');
  assert.equal(st1.minStreak, 21, 'camera-mini-pro 9900 mặc định streak 21');
  assert.equal(st1.minStreakDefault, 21);
  assert.equal(st1.minStreakOverride, false);
  let r = J(await post('/admin/api/reward', { id: 'camera-mini-pro', field: 'minStreak', value: '12' }, auth));
  assert.equal(r.ok, true);
  assert.equal(r.reward.minStreak, 12);
  assert.equal(data.config.rewards.find((x) => x.id === 'camera-mini-pro').minStreak, 12);
  const lg = data.admin.log[data.admin.log.length - 1];
  assert.equal(lg.action, 'reward-edit'); assert.equal(lg.before.minStreak, 21); assert.equal(lg.after.minStreak, 12);
  r = J(await post('/admin/api/reward', { id: 'camera-mini-pro', field: 'minStreak', value: 'default' }, auth));
  assert.equal(r.ok, true); assert.equal(r.reward.minStreak, 21); assert.equal(r.reward.minStreakOverride, false);
  assert.equal(data.config.rewards.find((x) => x.id === 'camera-mini-pro').minStreak, undefined, 'bỏ đặt riêng');
  r = J(await post('/admin/api/reward', { id: 'camera-mini-pro', field: 'minStreak', value: '999' }, auth));
  assert.equal(r.ok, false, 'chặn giá trị rác');
  const st2 = J(get('/admin/api/state', { ...XFF, cookie: csrf })).rewards.find((x) => x.id === 'camera-mini-pro');
  assert.equal(st2.minStreak, 21);
  const stPhone = J(get('/admin/api/state', { ...XFF, cookie: csrf })).rewards.find((x) => x.id === 'phone');
  assert.equal(stPhone.minStreak, 70, 'phone 20760 mặc định 70');
}

// --- Reset: chỉ config, user còn nguyên ---
const xpBefore = readState(data, 'u:aaa').xp;
assert.equal(J(await post('/admin/api/reset', {}, auth)).ok, true);
assert.equal(data.config.rate, 1);
assert.equal(data.config.secretRewards, true, 'reset -> quà bí mật về mặc định bật');
assert.equal(readState(data, 'u:aaa').xp, xpBefore, 'reset không đụng điểm user');

// --- version.json: stamp idempotent, cùng hash cho sw.js và version.json ---
const root = new URL('..', import.meta.url).pathname;
const swBefore = readFileSync(`${root}sw.js`, 'utf8');
const verBefore = readFileSync(`${root}version.json`, 'utf8');
try {
  execFileSync('node', [`${root}scripts/stamp-sw.mjs`]);
  const v1 = JSON.parse(readFileSync(`${root}version.json`, 'utf8')).version;
  execFileSync('node', [`${root}scripts/stamp-sw.mjs`]);
  const v2 = JSON.parse(readFileSync(`${root}version.json`, 'utf8')).version;
  assert.equal(v1, v2, 'stamp phải idempotent');
  assert.match(v1, /^len10-quest-[0-9a-f]{10}$/);
  assert.match(readFileSync(`${root}sw.js`, 'utf8'), new RegExp(`const CACHE = '${v1}';`), 'sw.js và version.json cùng bản');
} finally {
  writeFileSync(`${root}sw.js`, swBefore);
  writeFileSync(`${root}version.json`, verBefore);
}

// --- Minigame: push lời mời chơi là PER-USER, không đụng lịch mở ---
{
  data.users['u:inv1'] = { ...data.users['u:ev2'] };
  data.users['u:inv2'] = { ...data.users['u:ev2'] };
  const daysBefore = JSON.stringify(data.config.minigames || null);
  const r = J(await post('/admin/api/minigame-notify', { id: 'chain', userIds: ['u:inv1'] }, auth));
  assert.equal(r.ok, true, 'push được');
  assert.equal(r.sent, 1);
  assert.deepEqual(readState(data, 'u:inv1').miniInvites.chain.seen, false, 'user A có lời mời chưa xem');
  assert.equal(readState(data, 'u:inv2').miniInvites.chain, undefined, 'user B KHÔNG có gì (fail-closed)');
  assert.equal(JSON.stringify(data.config.minigames || null), daysBefore, 'push không đụng lịch mở');
  // ack của user A không ảnh hưởng user B
  const st = readState(data, 'u:inv1');
  applyAction({ ...data, users: data.users }, 'u:inv1', { type: 'ackMiniInvite', gameId: 'chain' });
  assert.equal(readState(data, 'u:inv1').miniInvites.chain.seen, true, 'ack đánh dấu đã xem');
  assert.equal(readState(data, 'u:inv2').miniInvites.chain, undefined, 'ack không lan sang user khác');
  // game lạ bị từ chối
  assert.equal(J(await post('/admin/api/minigame-notify', { id: 'khong-co', userIds: ['u:inv1'] }, auth)).ok, false);
  // không chọn ai thì từ chối
  assert.equal(J(await post('/admin/api/minigame-notify', { id: 'chain', userIds: [] }, auth)).ok, false);
}

console.log('OK — admin mới: tặng điểm, đơn quà, event theo loại + vùng, nhiều user, câu khích lệ, tỉ lệ, làm mới shop, seed, thêm quà, reset, push lời mời minigame per-user; stamp version idempotent');
