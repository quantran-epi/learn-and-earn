// Các route admin mới (đơn quà, tặng điểm, câu khích lệ, tỉ lệ, làm mới shop, seed, reset,
// thêm quà) + version.json sinh đúng. Chạy: node scripts/admin-actions-selftest.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createAdmin } from './admin-api.mjs';
import { activePromo, newData, readState, applyAction, effectiveRewards, clientRewards, REGION_PIECES, unseenNotices } from './local-state.mjs';
import { spawn } from 'node:child_process';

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

// --- Làm mới shop: tăng shopV + configV, KHÔNG đụng shopNewV (không báo "quà mới") ---
const sv = data.config.shopV, cv = data.config.configV, snvRefresh = data.config.shopNewV;
r = J(await post('/admin/api/shop-refresh', {}, auth));
assert.equal(r.shopV, sv + 1);
assert.equal(data.config.configV, cv + 1);
assert.equal(data.config.shopNewV, snvRefresh, 'shop-refresh KHÔNG bump shopNewV');
// Sửa giá/ẩn quà live: KHÔNG bump shopNewV
const snvEdit = data.config.shopNewV, snidsEdit = JSON.stringify(data.config.shopNewIds);
assert.equal(J(await post('/admin/api/reward', { id: 'phone', field: 'cost', value: '20760' }, auth)).ok, true);
assert.equal(data.config.shopNewV, snvEdit, 'reward edit KHÔNG bump shopNewV');
assert.equal(JSON.stringify(data.config.shopNewIds), snidsEdit, 'reward edit KHÔNG đổi shopNewIds');

// --- Seed: mức 2 tạo dữ liệu, chặn ghi đè khi chưa force ---
r = J(await post('/admin/api/seed', { userId: 'u:seed1x', level: 2 }, auth));
assert.equal(r.ok, true);
assert.ok(r.lessons > 0 && r.xp > 0);
assert.equal(J(await post('/admin/api/seed', { userId: 'u:seed1x', level: 2 }, auth)).ok, false);
assert.equal(J(await post('/admin/api/seed', { userId: 'u:seed1x', level: 2, force: true }, auth)).ok, true);

// --- Thêm quà: vào BACKLOG (chưa live), không bump shopV, user không thấy ---
{
  const sv0 = data.config.shopV, cv0 = data.config.configV, news0 = [...(data.config.shopNewIds || [])], snv0 = data.config.shopNewV;
  r = J(await post('/admin/api/reward-add', { icon: '🍰', name: 'Bánh kem test', cost: 120 }, auth));
  assert.equal(r.ok, true);
  assert.equal(r.backlog, true, 'reward-add -> backlog');
  assert.ok(!data.config.rewards.some((x) => x.name === 'Bánh kem test'), 'chưa vào danh mục live');
  assert.ok(data.config.rewardBacklog.some((x) => x.id === r.reward.id && x.addedAt > 0), 'nằm trong rewardBacklog có addedAt');
  assert.equal(data.config.shopV, sv0, 'chưa bump shopV -> chưa bắn noti');
  assert.equal(data.config.configV, cv0, 'chưa bump configV');
  assert.deepEqual(data.config.shopNewIds, news0, 'shopNewIds không đổi');
  assert.equal(data.config.shopNewV, snv0, 'shopNewV không đổi');
  assert.equal(data.admin.log.at(-1).action, 'reward-add'); assert.equal(data.admin.log.at(-1).backlog, true);
  // state admin thấy backlog (tên, giá, ngày thêm) + không lẫn vào rewards
  const stA = J(get('/admin/api/state', { ...XFF, cookie: csrf }));
  assert.ok(stA.backlog.some((x) => x.id === r.reward.id && x.name === 'Bánh kem test' && x.cost === 120 && x.addedAt > 0), 'state trả backlog');
  assert.ok(!stA.rewards.some((x) => x.id === r.reward.id), 'rewards live không có');
  // không thấy ở clientRewards / effectiveRewards / user ping
  const cr = effectiveRewards(data.config), cl = clientRewards(data.config, 'u:aaa', {});
  assert.ok(!cr.some((x) => x.id === r.reward.id) && !cl.some((x) => x.id === r.reward.id), 'user không thấy quà backlog');
  // trùng tên (kể cả với món đang trong backlog), giá rác -> chặn
  assert.equal(J(await post('/admin/api/reward-add', { icon: '🍰', name: 'Bánh kem test', cost: 120 }, auth)).ok, false, 'trùng tên backlog');
  assert.equal(J(await post('/admin/api/reward-add', { icon: '🍰', name: 'Bánh kem test', cost: 120 }, auth)).ok, false, 'trùng tên');
  assert.equal(J(await post('/admin/api/reward-add', { icon: '🍰', name: 'X', cost: 0 }, auth)).ok, false);
  assert.equal(J(await post('/admin/api/reward-add', { icon: '🍰', name: 'Y', cost: 99999 }, auth)).ok, false);
  // thêm món thứ 2, có minStreak
  const r2 = J(await post('/admin/api/reward-add', { icon: '👑', name: 'Vương miện test', cost: 6000, minStreak: 14 }, auth));
  assert.equal(r2.ok, true); assert.equal(r2.reward.minStreak, 14);
  // sửa backlog: tên/giá/icon, chặn trùng tên live, chặn giá rác
  let e = J(await post('/admin/api/backlog-edit', { id: r.reward.id, field: 'name', value: 'Bánh kem sửa' }, auth));
  assert.equal(e.ok, true); assert.equal(e.reward.name, 'Bánh kem sửa');
  assert.equal(J(await post('/admin/api/backlog-edit', { id: r.reward.id, field: 'name', value: 'Vương miện test' }, auth)).ok, false, 'đổi tên trùng món khác trong backlog');
  assert.equal(J(await post('/admin/api/backlog-edit', { id: r.reward.id, field: 'name', value: 'Vé du lịch Sapa' }, auth)).ok, false, 'đổi tên trùng quà live');
  e = J(await post('/admin/api/backlog-edit', { id: r.reward.id, field: 'cost', value: '150' }, auth));
  assert.equal(e.ok, true); assert.equal(e.reward.cost, 150);
  assert.equal(J(await post('/admin/api/backlog-edit', { id: r.reward.id, field: 'cost', value: '0' }, auth)).ok, false, 'giá rác');
  e = J(await post('/admin/api/backlog-edit', { id: r.reward.id, field: 'icon', value: '🧁' }, auth));
  assert.equal(e.ok, true); assert.equal(e.reward.icon, '🧁');
  assert.equal(J(await post('/admin/api/backlog-edit', { id: 'khong-co', field: 'cost', value: '5' }, auth)).ok, false, 'id lạ');
  assert.equal(J(await post('/admin/api/backlog-edit', { id: 'sticker-star', field: 'name', value: 'X' }, auth)).ok, false, 'món live không sửa qua backlog');
  assert.ok(!data.config.rewards.some((x) => x.id === r.reward.id), 'sửa backlog không đụng live');
  // xoá backlog: chỉ rời backlog, không đụng live/shopV/shopNewV
  const svd = data.config.shopV, snvd = data.config.shopNewV;
  assert.equal(J(await post('/admin/api/backlog-delete', { id: r2.reward.id }, auth)).ok, true);
  assert.ok(!data.config.rewardBacklog.some((x) => x.id === r2.reward.id), 'đã xoá khỏi backlog');
  assert.ok(!data.config.rewards.some((x) => x.id === r2.reward.id), 'không vào live');
  assert.equal(data.config.shopV, svd, 'xoá backlog không bump shopV');
  assert.equal(data.config.shopNewV, snvd, 'xoá backlog không bump shopNewV');
  assert.equal(J(await post('/admin/api/backlog-delete', { id: r2.reward.id }, auth)).ok, false, 'xoá lại -> không thấy');
  // Push 1 quà: vào live (đúng sort giá), bump shopV/configV + CHỈ đây mới bump shopNewV/shopNewIds
  const sv1 = data.config.shopV, cv1 = data.config.configV, snv1 = data.config.shopNewV;
  const added = J(await post('/admin/api/reward-add', { icon: '🎫', name: 'Vé test A', cost: 90 }, auth));
  const addedB = J(await post('/admin/api/reward-add', { icon: '🎟️', name: 'Vé test B', cost: 110 }, auth));
  let p = J(await post('/admin/api/backlog-push', { id: added.reward.id }, auth));
  assert.equal(p.ok, true); assert.equal(p.pushed.length, 1); assert.equal(p.skipped.length, 0);
  assert.equal(data.config.shopV, sv1 + 1, 'push 1 quà -> shopV +1');
  assert.equal(data.config.shopNewV, snv1 + 1, 'push 1 quà -> shopNewV +1 (báo quà mới)');
  assert.equal(data.config.configV, cv1 + 1, 'push -> configV +1');
  assert.ok(data.config.shopNewIds.includes(added.reward.id), 'id mới vào shopNewIds');
  assert.ok(data.config.rewards.some((x) => x.id === added.reward.id && x.addedAt === undefined), 'vào live, sạch addedAt');
  assert.ok(!data.config.rewardBacklog.some((x) => x.id === added.reward.id), 'rời backlog');
  assert.equal(data.config.rewards.find((x) => x.id === added.reward.id).addedAt, undefined, 'không kèm addedAt sang live');
  assert.equal(data.admin.log.at(-1).action, 'backlog-push');
  assert.deepEqual(data.config.rewards.map((x) => x.cost), [...data.config.rewards.map((x) => x.cost)].sort((a, b) => a - b), 'live sort theo giá');
  // push lại đúng id đó -> idempotent: không bump shopV, không thêm lần 2, không có trong shopNewIds lần nữa
  const sv2 = data.config.shopV, cv2 = data.config.configV, n2 = data.config.shopNewIds.length, snv2 = data.config.shopNewV;
  p = J(await post('/admin/api/backlog-push', { id: added.reward.id }, auth));
  assert.equal(p.ok, true); assert.equal(p.already, true); assert.deepEqual(p.skipped, [added.reward.id]); assert.equal(p.pushed.length, 0);
  assert.equal(data.config.shopV, sv2, 'push trùng KHÔNG bump shopV (không bắn noti 2 lần)');
  assert.equal(data.config.configV, cv2);
  assert.equal(data.config.shopNewIds.length, n2);
  assert.equal(data.config.shopNewV, snv2, 'push trùng KHÔNG bump shopNewV');
  assert.equal(data.config.rewards.filter((x) => x.id === added.reward.id).length, 1, 'không nhân đôi quà');
  // push id lạ -> lỗi; push rỗng -> lỗi
  assert.equal(J(await post('/admin/api/backlog-push', { id: 'khong-co' }, auth)).ok, false, 'id lạ');
  assert.equal(J(await post('/admin/api/backlog-push', { ids: [] }, auth)).ok, false, 'rỗng');
  // push nhiều (ids) 1 lượt: cả 2 vào live, shopV chỉ +1, shopNewIds chứa cả 2
  const sv3 = data.config.shopV;
  p = J(await post('/admin/api/backlog-push', { ids: [addedB.reward.id, added.reward.id] }, auth));
  assert.equal(p.ok, true); assert.equal(p.pushed.length, 1); assert.deepEqual(p.skipped, [added.reward.id]);
  assert.equal(data.config.shopV, sv3 + 1, 'push nhiều -> shopV +1');
  assert.deepEqual(data.config.shopNewIds, [addedB.reward.id], 'shopNewIds chỉ chứa đúng đợt push mới');
  assert.ok(data.config.shopNewIds.includes(addedB.reward.id));
  const sv3b = data.config.shopV;
  // push quà top non-bot (id test riêng — phone-pro nay là quà tối thượng trong DEFAULT_REWARDS): giữ nguyên tierOnly/minDays/minStreak/icon/giá, gắn adminAdded.
  data.config.rewardBacklog.push(
    { id: 'ultra-test-push', icon: '📱', name: 'Điện thoại test top', cost: 63000, tierOnly: true, minDays: 120, minStreak: 90, addedAt: 5 },
  );
  p = J(await post('/admin/api/backlog-push', { ids: ['ultra-test-push'] }, auth));
  assert.equal(p.ok, true); assert.equal(p.pushed.length, 1);
  {
    const live = data.config.rewards.find((x) => x.id === 'ultra-test-push');
    assert.deepEqual({ icon: live.icon, cost: live.cost, tierOnly: live.tierOnly, minDays: live.minDays, minStreak: live.minStreak, adminAdded: live.adminAdded }, { icon: live.icon, cost: 63000, tierOnly: true, minDays: 120, minStreak: 90, adminAdded: true }, 'push giữ field ẩn quà top');
  }
  const stB = J(get('/admin/api/state', { ...XFF, cookie: csrf })).backlog;
  assert.ok(Array.isArray(stB), 'state admin có backlog');
  // push tất cả (all) với 2 món mới
  J(await post('/admin/api/reward-add', { icon: '📚', name: 'Sách test', cost: 70 }, auth));
  J(await post('/admin/api/reward-add', { icon: '🖊️', name: 'Bút test', cost: 80 }, auth));
  const blBefore = data.config.rewardBacklog.length;
  assert.ok(blBefore >= 2);
  p = J(await post('/admin/api/backlog-push', { all: true }, auth));
  assert.equal(p.ok, true); assert.equal(p.pushed.length, blBefore);
  assert.equal(data.config.rewardBacklog.length, 0, 'push tất cả -> backlog rỗng');
  assert.equal(data.config.shopV, sv3b + 2, 'push tất cả chỉ 1 lần bump shopV');
  // admin sửa giá quà top 63000 hợp lệ (trần 90000)
  assert.equal(J(await post('/admin/api/reward', { id: 'ultra-test-push', field: 'cost', value: '63000' }, auth)).ok, true, 'admin sửa giá 63k được');
  // push all khi backlog rỗng -> lỗi 400, không bump
  const sv4 = data.config.shopV;
  assert.equal(J(await post('/admin/api/backlog-push', { all: true }, auth)).ok, false);
  assert.equal(data.config.shopV, sv4);
  // chưa đăng nhập / sai CSRF -> 404 trên route backlog
  assert.equal((await post('/admin/api/backlog-push', { all: true }, XFF)).o.status, 404, 'unauth -> 404');
  assert.equal((await post('/admin/api/backlog-push', { all: true }, { ...XFF, cookie: csrf })).o.status, 404, 'thiếu CSRF -> 404');
  assert.equal((await post('/admin/api/backlog-delete', {}, XFF)).o.status, 404);
}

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

// --- Quà bí mật: KHÔNG còn công tắc/API (luôn ẩn, đủ điều kiện tự lộ) ---
{
  const st0 = J(get('/admin/api/state', { ...XFF, cookie: csrf }));
  assert.equal('secretRewards' in st0, false, 'state admin không còn cờ secretRewards');
  assert.equal('secretRewards' in data.config, false, 'config mặc định không có secretRewards');
  const logLen = data.admin.log.length, v0 = data.config.configV;
  for (const on of [false, true]) {
    const res = await post('/admin/api/secret-rewards', { on }, auth);
    assert.equal(res.o.status, 404, 'route secret-rewards đã bị gỡ (on=' + on + ')');
  }
  assert.equal(data.admin.log.length, logLen, 'gọi route cũ không ghi audit log');
  assert.equal(data.config.configV, v0, 'gọi route cũ không bump configV');
  assert.equal('secretRewards' in data.config, false, 'route cũ không tạo lại cờ');
  const html = readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
  const ajs = readFileSync(new URL('../admin/admin.js', import.meta.url), 'utf8');
  assert.ok(!html.includes('c-secret') && !/Bật chế độ quà bí mật/.test(html), 'admin UI không còn checkbox quà bí mật');
  assert.ok(!ajs.includes('c-secret') && !ajs.includes('secret-rewards'), 'admin.js không còn gọi toggle quà bí mật');
  assert.ok(data.config.rewards.some((r) => r.tierOnly), 'danh mục vẫn còn quà tierOnly (ẩn tự lộ khi đủ điều kiện)');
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
assert.equal('secretRewards' in data.config, false, 'reset -> config không có cờ secretRewards');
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

// --- Thông báo hệ thống tới nhiều user: mỗi user 1 lần, gửi lại cùng id không lặp, user mới không dội cũ ---
{
  data.users['u:nb1'] = { ...readState(data, 'u:aaa'), notices: [] };
  data.users['u:nb2'] = { ...readState(data, 'u:aaa'), notices: [] };
  const txt = '🎟️ Tính năng mới: Thẻ giữ streak! Thử nghiệm thông báo.';
  const before = Object.keys(data.users).length;
  // Chưa đăng nhập -> 404.
  assert.equal((await post('/admin/api/notice-broadcast', { all: true, text: txt })).o.status, 404, 'unauth -> 404');
  // Rỗng -> 400.
  assert.equal(J(await post('/admin/api/notice-broadcast', { all: true, text: '   ' }, auth)).ok, false, 'nội dung rỗng bị từ chối');
  // userIds rỗng -> 400.
  assert.equal(J(await post('/admin/api/notice-broadcast', { userIds: [], text: txt }, auth)).ok, false, 'không chọn ai bị từ chối');
  // Gửi tất cả: mọi user hiện có nhận đúng 1 notice chưa đọc.
  const r1 = J(await post('/admin/api/notice-broadcast', { all: true, text: txt }, auth));
  assert.equal(r1.ok, true, 'broadcast all ok');
  assert.equal(r1.sent, before, 'gửi đủ mọi user hiện có');
  assert.match(r1.id, /^nb-/);
  for (const uid of ['u:nb1', 'u:nb2']) {
    const ns = unseenNotices(readState(data, uid));
    assert.equal(ns.length, 1, `${uid} nhận đúng 1 thông báo`);
    assert.equal(ns[0].text, txt, 'đúng nội dung');
  }
  // Gửi lại cùng id + cùng nội dung -> không ai nhận thêm.
  const r2 = J(await post('/admin/api/notice-broadcast', { all: true, text: txt, id: r1.id }, auth));
  assert.equal(r2.ok, true); assert.equal(r2.sent, 0, 'gửi lại cùng id không gửi thêm');
  assert.equal(unseenNotices(readState(data, 'u:nb1')).length, 1, 'user không bị lặp notice');
  // Cùng id khác nội dung -> 409.
  assert.equal((await post('/admin/api/notice-broadcast', { all: true, text: 'khác', id: r1.id }, auth)).o.status, 409, 'cùng id khác nội dung bị chặn');
  // User mới đăng ký SAU broadcast -> không có notice cũ.
  data.users['u:nbnew'] = { ...readState(data, 'u:aaa'), notices: [] };
  const r3 = J(await post('/admin/api/notice-broadcast', { all: true, text: txt, id: r1.id }, auth));
  assert.equal(r3.sent, 1, 'bù đúng 1 user mới chưa nhận');
  assert.deepEqual(r3.userIds, ['u:nbnew']);
  // Ack của nb1 -> không còn unseen; gửi lại cùng id không hồi sinh.
  const ns1 = unseenNotices(readState(data, 'u:nb1'))[0];
  applyAction(data, 'u:nb1', { type: 'ackNotice', noticeId: ns1.id }, 'nb-ack-1');
  // applyAction ghi đè user trong data.users bằng state đã sửa — đọc lại xác nhận.
  assert.equal(unseenNotices(readState(data, 'u:nb1')).length, 0, 'ack xong thì hết hiện');
  const r4 = J(await post('/admin/api/notice-broadcast', { all: true, text: txt, id: r1.id }, auth));
  assert.equal(r4.sent, 0, 'ack xong gửi lại cùng id cũng không lặp');
  // Người nhận chỉ định (userIds) không lan sang người khác.
  const r5 = J(await post('/admin/api/notice-broadcast', { userIds: ['u:nb2'], text: 'Thông báo riêng nhóm' }, auth));
  assert.equal(r5.ok, true); assert.equal(r5.sent, 1);
  assert.equal(unseenNotices(readState(data, 'u:nb2')).at(-1).text, 'Thông báo riêng nhóm');
  assert.equal(unseenNotices(readState(data, 'u:nb1')).length, 0, 'người không được chọn không nhận thêm');
  // Log admin có ghi.
  assert.ok(data.admin.log.some((x) => x.action === 'notice-broadcast'), 'có log admin');
  // Dọn user test khỏi data (không ảnh hưởng test khác).
  for (const uid of ['u:nb1', 'u:nb2', 'u:nbnew']) delete data.users[uid];
}

// --- Thông báo gắn sự kiện (body.event): CHỈ gửi cho user đã được push event đó ---
{
  const d = newData();
  const U1 = 'u:evnb1', U2 = 'u:evnb2';
  for (const u of [U1, U2]) d.users[u] = readState(d, u);
  d.users[U1].events = { den_hung: { on: Date.now(), data: {} } };
  const sent2 = [];
  const ad2 = createAdmin({ data: d, save: () => {}, send: async (t) => { sent2.push(t); }, readState, activePromo: () => null, adminDir: new URL('../admin', import.meta.url).pathname, backup: null, presence: null, lessonLog: null });
  const mk2 = () => { const o = { status: 0, headers: {}, body: '' }; return { o, writeHead(s, h) { o.status = s; Object.assign(o.headers, h || {}); return this; }, end(c) { o.body = c == null ? '' : String(c); } }; };
  const X2 = { 'x-forwarded-for': '203.0.113.14', 'x-forwarded-proto': 'https' };
  const p2 = async (url, body, headers = X2) => { const res = mk2(); await ad2.post({ method: 'POST', url, headers, socket: {}, on() {}, destroy() {} }, res, new URL(url, 'http://x'), body); return res; };
  const J2 = (r) => JSON.parse(r.o.body);
  await p2('/admin/api/otp', {});
  const c2 = sent2[0].match(/(\d{6})/)[1];
  const l2 = await p2('/admin/api/login', { code: c2 });
  const a2 = { ...X2, cookie: l2.o.headers['Set-Cookie'].split(';')[0], 'x-admin-token': J2(l2).csrf };
  const txt = 'Sự kiện Đền Hùng đang mở!';
  const r1 = J2(await p2('/admin/api/notice-broadcast', { all: true, event: 'den_hung', text: txt }, a2));
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.userIds, [U1], 'all:true + event: chỉ gửi user đã push den_hung');
  assert.equal(unseenNotices(readState(d, U1)).length, 1, 'U1 nhận thông báo');
  assert.equal(unseenNotices(readState(d, U2)).length, 0, 'U2 chưa push KHÔNG nhận thông báo');
  // Không ai được push → từ chối, không tạo notice.
  const r2 = J2(await p2('/admin/api/notice-broadcast', { all: true, event: 'chua_huong', text: 'Chùa Hương mở' }, a2));
  assert.equal(r2.ok, false, 'chưa ai push chua_huong → không gửi');
  assert.equal(unseenNotices(readState(d, U1)).length, 1, 'không gửi thêm');
  // Loại event lạ → 400.
  const r3 = await p2('/admin/api/notice-broadcast', { all: true, event: 'khong_co', text: txt }, a2);
  assert.equal(r3.o.status, 400);
}

// --- Backlog quà: server thật (spawn), persist qua restart, user thấy đúng lúc push, noti 1 lần/user ---
// (phần rule thông báo dùng state admin chính ở trên)
const snvRule = data.config.shopNewV, snidsRule = JSON.stringify(data.config.shopNewIds);
{
  const dir = mkdtempSync(join(tmpdir(), 'backlog-selftest-'));
  const file = join(dir, 'data.json');
  writeFileSync(file, JSON.stringify({ config: { rewards: [{ id: 'sticker-star', icon: '⭐', name: 'Ngôi sao cũ', cost: 10 }], rate: 1, promotions: [], cheers: [], configV: 1, shopV: 1 }, users: { 'u:quantrandev': { xp: 123 }, 'u:zouk_': { xp: 456 } }, logins: {}, sessions: {}, idem: {} }));
  const port = 18700 + Math.floor(Math.random() * 400);
  const base = 'http://127.0.0.1:' + port;
  const env = { ...process.env, DATA_FILE: file, BOT_POLL: '0', BOT_TOKEN: 'dummy', ADMIN_CHAT_ID: '1', PORT: String(port), LESSON_LOG: join(dir, 'lessons.jsonl'), TRACE_LOG_DIR: join(dir, 'traces') };
  let child = null;
  const start = async () => {
    child = spawn(process.execPath, [new URL('./local-server.mjs', import.meta.url).pathname], { env, stdio: 'ignore' });
    let up = false;
    for (let i = 0; i < 80 && !up; i++) { await new Promise((r) => setTimeout(r, 100)); up = await fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'state' }) }).then((r) => r.status === 401, () => false); }
    assert.ok(up, 'server backlog test đã lên');
  };
  const stop = async () => { if (child) child.kill('SIGKILL'); child = null; await new Promise((r) => setTimeout(r, 250)); };
  const call = async (payload) => fetch(base + '/', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.40' }, body: JSON.stringify(payload) }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) }));
  const adminPost = async (route, body, headers) => fetch(base + '/admin/api/' + route, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.41', 'x-forwarded-proto': 'https', ...headers }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) }));
  try {
    await start();
    // Dữ liệu cũ (không có rewards code chuẩn) -> boot thêm mảng backlog rỗng, KHÔNG đụng rewards/user.
    let disk = JSON.parse(readFileSync(file, 'utf8'));
    assert.ok(Array.isArray(disk.config.rewardBacklog) && disk.config.rewardBacklog.length === 0, 'boot khởi tạo backlog rỗng');
    assert.equal(disk.users['u:quantrandev'].xp, 123); assert.equal(disk.users['u:zouk_'].xp, 456);
    // 2 user đăng ký mới? Không — đăng ký tên khác để không đụng 2 user chính; dùng register tạo token.
    const regA = (await call({ type: 'register', username: 'hocsinh_a' })).body;
    const regB = (await call({ type: 'register', username: 'hocsinh_b' })).body;
    // admin login qua OTP: OTP gửi qua Telegram (dummy token -> fetch fail) -> dùng session admin trực tiếp?
    // OTP send sẽ fail vì token dummy -> test route admin qua createAdmin ở trên; ở đây test API user + disk.
    const ping0 = (await call({ type: 'ping', token: regA.token })).body;
    assert.equal(ping0.shopNew, null, 'user mới chưa có noti');
    const liveCount0 = ping0.rewards.length;
    // Thêm quà trực tiếp vào backlog trên đĩa (mô phỏng reward-add), restart -> user vẫn KHÔNG thấy, không rời box, không noti.
    disk = JSON.parse(readFileSync(file, 'utf8'));
    disk.config.rewardBacklog.push({ id: 'bot-111', icon: '🧸', name: 'Gấu backlog', cost: 85, addedAt: 111 });
    writeFileSync(file, JSON.stringify(disk));
    await stop(); await start();
    const pa = (await call({ type: 'ping', token: regA.token })).body;
    assert.equal(pa.rewards.length, liveCount0, 'quà backlog không vào danh mục user');
    assert.ok(!pa.rewards.some((x) => x.id === 'bot-111'), 'user không thấy quà backlog');
    assert.equal(pa.shopNew, null, 'không có noti khi chưa push');
    // mua món backlog -> bị từ chối (không tồn tại ở server)
    const buyBl = (await call({ type: 'action', token: regA.token, actionId: 'bl-buy', action: { type: 'buy', rewardId: 'bot-111' } })).body;
    assert.equal(buyBl.ok, false, 'không mua được quà còn trong backlog');
    // Push 1 quà (mô phỏng backlog-push: chuyển sang rewards, bump shopV, shopNewIds chứa id) rồi restart -> cả 2 user thấy noti "quà mới" 1 lần.
    disk = JSON.parse(readFileSync(file, 'utf8'));
    const item = disk.config.rewardBacklog.shift();
    delete item.addedAt;
    disk.config.rewards.push(item);
    disk.config.rewards.sort((a, b) => a.cost - b.cost);
    disk.config.configV++; disk.config.shopV++;
    disk.config.shopNewV = (disk.config.shopNewV == null ? Number(disk.config.shopV) - 1 : Number(disk.config.shopNewV)) + 1;
    disk.config.shopNewIds = [item.id];
    writeFileSync(file, JSON.stringify(disk));
    await stop(); await start();
    // Tạo user C đăng ký SAU push -> user mới không bị dội noti.
    const regC = (await call({ type: 'register', username: 'hocsinh_c' })).body;
    assert.equal(regC.shopNew, null, 'user mới đăng ký sau push không nhận noti');
    const pb = (await call({ type: 'ping', token: regB.token })).body;
    assert.equal(pb.shopNew.version, String(disk.config.shopNewV), 'user cũ nhận shopNew bản mới (theo shopNewV)');
    assert.ok(pb.shopNew.ids.includes(item.id), 'shopNewIds chứa đúng quà vừa push');
    const pbAfter = (await call({ type: 'action', token: regB.token, actionId: 'ack-bl-1', action: { type: 'ackShop', version: pb.shopNew.version } })).body;
    assert.equal(pbAfter.ok, true);
    const pb2 = (await call({ type: 'ping', token: regB.token })).body;
    assert.equal(pb2.shopNew, null, 'ack xong -> không báo lại lần 2');
    const pb3 = (await call({ type: 'ping', token: regB.token })).body;
    assert.equal(pb3.shopNew, null, 'ping tiếp vẫn không báo lại');
    // Push trùng (không bump shopV) -> sau restart vẫn không có noti mới
    disk = JSON.parse(readFileSync(file, 'utf8'));
    writeFileSync(file, JSON.stringify(disk));
    await stop(); await start();
    const pb4 = (await call({ type: 'ping', token: regB.token })).body;
    assert.equal(pb4.shopNew, null, 'restart không bắn noti lặp');
    assert.equal(pb4.rewards.filter((x) => x.id === item.id).length, 1, 'quà live vẫn đúng 1 món sau restart');
    // Quà top non-bot push từ backlog (adminAdded) sống qua restart, user chưa đủ điều kiện vẫn ẩn 100%.
    disk = JSON.parse(readFileSync(file, 'utf8'));
    disk.config.rewards.push({ id: 'ultra-test-restart', icon: '📱', name: 'Điện thoại test restart', cost: 63000, tierOnly: true, minDays: 120, minStreak: 90, adminAdded: true });
    disk.config.rewards.sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
    writeFileSync(file, JSON.stringify(disk));
    await stop(); await start();
    disk = JSON.parse(readFileSync(file, 'utf8'));
    assert.ok(disk.config.rewards.some((x) => x.id === 'ultra-test-restart' && x.tierOnly === true && x.minDays === 120 && x.minStreak === 90), 'quà push non-bot sống qua restart, giữ field ẩn');
    const proPing = (await call({ type: 'ping', token: regA.token })).body;
    const proCard = proPing.rewards.find((x) => x.id === 'ultra-test-restart');
    assert.ok(proCard && proCard.masked === true && proCard.name === 'Quà bí mật' && proCard.icon === '❓', 'API user chưa đủ điều kiện: quà top ẩn tên/icon');
    assert.ok(!JSON.stringify(proPing).includes('Điện thoại Samsung'), 'API không lộ tên quà top ẩn');
    // --- Rule 951667398: sửa/xoá/làm mới KHÔNG báo; CHỈ push quà mới mới báo ---
    // Mô phỏng admin sửa giá + xoá quà + shop-refresh trên đĩa rồi restart: user đã ack KHÔNG nhận shopNew.
    disk = JSON.parse(readFileSync(file, 'utf8'));
    const liveItem = disk.config.rewards.find((x) => x.id === item.id);
    liveItem.cost += 5; disk.config.configV++; disk.config.shopV++;
    const snvKeep = disk.config.shopNewV, snidsKeep = JSON.stringify(disk.config.shopNewIds);
    writeFileSync(file, JSON.stringify(disk));
    await stop(); await start();
    const pEdit = (await call({ type: 'ping', token: regB.token })).body;
    assert.equal(pEdit.shopNew, null, 'sửa giá/restart KHÔNG báo quà mới');
    assert.equal(pEdit.shopV, String(disk.config.shopV), 'shopV vẫn nạp danh mục mới');
    // edit/refresh/backlog-edit/backlog-delete: KHÔNG đụng shopNewV/shopNewIds (test trực tiếp state admin)
    assert.equal(J(await post('/admin/api/shop-refresh', {}, auth)).ok, true);
    assert.equal(data.config.shopNewV, snvRule, 'shop-refresh không bump shopNewV');
    assert.equal(JSON.stringify(data.config.shopNewIds), snidsRule, 'shop-refresh không đổi shopNewIds');
    assert.equal(J(await post('/admin/api/reward', { id: 'phone', field: 'cost', value: '20860' }, auth)).ok, true);
    assert.equal(data.config.shopNewV, snvRule, 'sửa giá không bump shopNewV');
    const addTest = J(await post('/admin/api/reward-add', { icon: '🧪', name: 'Quà test rule', cost: 130 }, auth));
    assert.equal(addTest.ok, true); assert.equal(addTest.backlog, true);
    assert.equal(data.config.shopNewV, snvRule, 'reward-add backlog không bump shopNewV');
    assert.equal(J(await post('/admin/api/backlog-edit', { id: addTest.reward.id, field: 'cost', value: '140' }, auth)).ok, true);
    assert.equal(data.config.shopNewV, snvRule, 'backlog-edit không bump shopNewV');
    assert.equal(J(await post('/admin/api/backlog-delete', { id: addTest.reward.id }, auth)).ok, true);
    assert.equal(data.config.shopNewV, snvRule, 'backlog-delete không bump shopNewV');
    // xoá quà live không bump shopNewV
    const freeRule = data.config.rewards.find((x) => x.id === 'badminton');
    if (freeRule) {
      assert.equal(J(await post('/admin/api/delete', { id: 'badminton' }, auth)).ok, true);
      assert.equal(data.config.shopNewV, snvRule, 'xoá quà không bump shopNewV');
    }
    // push 1 quà khác: CHỈ push mới bump shopNewV, shopNewIds chỉ chứa đợt này
    const add2 = J(await post('/admin/api/reward-add', { icon: '🎈', name: 'Quà push 2', cost: 150 }, auth));
    assert.equal(add2.ok, true);
    assert.equal(J(await post('/admin/api/backlog-push', { id: add2.reward.id }, auth)).ok, true);
    assert.equal(data.config.shopNewV, snvRule + 1, 'CHỈ push mới bump shopNewV');
    assert.deepEqual(data.config.shopNewIds, [add2.reward.id], 'shopNewIds đúng đợt push');
    // đĩa server spawn không bị đụng bởi admin state test
    disk = JSON.parse(readFileSync(file, 'utf8'));
    assert.equal(disk.config.shopNewV, snvKeep, 'đĩa server spawn giữ shopNewV');
    assert.equal(JSON.stringify(disk.config.shopNewIds), snidsKeep);
    // ping user đã ack: sau sửa/refresh/restart vẫn không báo lại
    const pAfterRule = (await call({ type: 'ping', token: regB.token })).body;
    assert.equal(pAfterRule.shopNew, null, 'không báo lại sau sửa/refresh/restart');
    // Dữ liệu 2 user chính còn nguyên xp
    disk = JSON.parse(readFileSync(file, 'utf8'));
    assert.equal(disk.users['u:quantrandev'].xp, 123, 'u:quantrandev còn nguyên');
    assert.equal(disk.users['u:zouk_'].xp, 456, 'u:zouk_ còn nguyên');
    // Admin auth: không cookie/CSRF -> 404 cho route backlog-add? (route backlog-push qua server thật)
    const unauth = await adminPost('backlog-push', { all: true }, {});
    assert.equal(unauth.status, 404, 'unauth backlog-push -> 404');
  } finally {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  }
}

console.log('OK — admin mới: tặng điểm, đơn quà, event theo loại + vùng, nhiều user, câu khích lệ, tỉ lệ, làm mới shop, seed, thêm quà/backlog + push, reset, push lời mời minigame per-user; stamp version idempotent');
