// Kiểm tra trang quản trị: mkdir không cần server thật, chỉ gọi thẳng createAdmin.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAdmin } from './admin-api.mjs';
import { activePromo, applyRewardEdit, effectiveRewards, expiredPromotions, newData, promotionsOf, readState, runningPromotions } from './local-state.mjs';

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

// --- Sửa giá: đổi giá + tăng configV + ghi log before/after; KHÔNG bump shopNewV/shopNewIds ---
const before = data.config.rewards.find((r) => r.id === 'phone').cost;
const cv = data.config.configV;
const snvBefore = data.config.shopNewV, snidsBefore = JSON.stringify(data.config.shopNewIds);
const edit = (await post('/admin/api/reward', { id: 'phone', field: 'cost', value: before + 100 }, { ...auth, 'x-admin-token': csrf }));
assert.equal(edit.out.status, 200);
assert.equal(data.config.rewards.find((r) => r.id === 'phone').cost, before + 100);
assert.equal(data.config.configV, cv + 1);
assert.equal(data.config.shopNewV, snvBefore, 'sửa quà KHÔNG bump shopNewV (không báo quà mới)');
assert.equal(JSON.stringify(data.config.shopNewIds), snidsBefore, 'sửa quà KHÔNG đổi shopNewIds');
const logEntry = data.admin.log.filter((e) => e.action === 'reward-edit').at(-1);
assert.deepEqual(logEntry.before.cost, before);
assert.deepEqual(logEntry.after.cost, before + 100);
// Giá trị rác bị từ chối, không làm hỏng danh mục.
assert.equal(jsonOf((await post('/admin/api/reward', { id: 'phone', field: 'cost', value: -5 }, { ...auth, 'x-admin-token': csrf }))).ok, false);

// --- Giới hạn đổi/người qua API web: đặt N, xem payload admin, bỏ bằng '0', trống = mặc định ---
data.config.rewards.find((r) => r.id === 'phone').limitPerUser = undefined;
data.config.rewards.find((r) => r.id === 'phone').stock = undefined;
const lim = (v) => post('/admin/api/reward', { id: 'phone', field: 'stock', value: v }, { ...auth, 'x-admin-token': csrf });
assert.equal(jsonOf(await lim('7')).ok, true);
assert.equal(data.config.rewards.find((r) => r.id === 'phone').limitPerUser, 7);
const phoneRow = () => jsonOf(get('/admin/api/state', auth)).rewards.find((r) => r.id === 'phone');
assert.equal(phoneRow().limit, 7, 'web admin thấy giới hạn 7');
assert.equal(phoneRow().limitRaw, 7, 'ô nhập điền đúng số đã đặt');
assert.equal(jsonOf(await lim('0')).ok, true);
assert.equal(phoneRow().limit, null, "'0' = bỏ giới hạn");
assert.equal(phoneRow().limitRaw, 0, "'0' hiện trong ô là 0 (khác trống)");
assert.equal(jsonOf(await lim('')).ok, true);
assert.equal(phoneRow().limitRaw, '', 'trống = không đặt → về mặc định');
assert.ok(phoneRow().limit >= 1, 'mặc định vẫn có giới hạn (5, hoặc 1 cho quà ≥2000✦)');
assert.equal(jsonOf(await lim('1001')).ok, false, 'quá 1000 bị chặn');
assert.equal(jsonOf(await lim('-3')).ok, false, 'số âm bị chặn');

// --- Chương trình khuyến mãi: danh sách, chạy song song, chặn chồng lấn, history ---
const open = (b) => post('/admin/api/promo', b, { ...auth, 'x-admin-token': csrf });

const p1 = jsonOf(await open({ percent: 20, hours: 24, ids: [], scope: 'all' }));
assert.equal(p1.ok, true);
assert.equal(p1.promotion.scope, 'all');
assert.equal(activePromo(data.config).percent, 20);
assert.equal(activePromo(data.config).ids.length, 0);

// Đang có chương trình 'all' -> không tạo được chương trình 'pick' (và ngược lại).
const blocked = jsonOf(await open({ percent: 30, hours: 1, ids: ['phone'], scope: 'pick' }));
assert.equal(blocked.ok, false);
assert.match(blocked.error, /toàn bộ quà/);
const blockedAll = jsonOf(await open({ percent: 30, hours: 1, ids: [], scope: 'all' }));
assert.equal(blockedAll.ok, false);

// Tắt chương trình 'all', rồi mở 2 chương trình 'pick' song song trên 2 nhóm món khác nhau.
assert.equal(jsonOf(await open({ stop: true })).ok, true);
assert.equal(activePromo(data.config), null);
const a = jsonOf(await open({ percent: 30, hours: 1, ids: ['phone', 'khong-ton-tai'], scope: 'pick' }));
assert.equal(a.ok, true);
assert.deepEqual(a.promotion.ids, ['phone'], 'id lạ bị lọc');
const b = jsonOf(await open({ percent: 15, hours: 2, ids: ['tablet'], scope: 'pick' }));
assert.equal(b.ok, true);
assert.equal(runningPromotions(data.config).length, 2, 'hai chương trình chạy song song');
// activePromo (dẫn xuất cũ) trả cái hạn xa nhất.
assert.equal(activePromo(data.config).id, b.promotion.id);
// Món đã nằm trong chương trình khác thì chặn.
const overlap = jsonOf(await open({ percent: 10, hours: 1, ids: ['phone'], scope: 'pick' }));
assert.equal(overlap.ok, false);
assert.match(overlap.error, /đã nằm trong chương trình khác/);
// Mỗi món chỉ bị giảm 1 lần, originalCost chỉ ghi 1 lần.
const priced = effectiveRewards(data.config);
const ph = priced.find((r) => r.id === 'phone');
assert.equal(ph.originalCost, data.config.rewards.find((r) => r.id === 'phone').cost, 'originalCost là giá gốc, không phải giá đã giảm');
assert.equal(ph.cost, Math.round(ph.originalCost * 0.7));

// Giá trị rác bị từ chối.
assert.equal(jsonOf(await open({ percent: 0, hours: 24 })).ok, false);
assert.equal(jsonOf(await open({ percent: 20, hours: 800, ids: [], scope: 'all' })).ok, false, 'quá 30 ngày');
assert.equal(jsonOf(await open({ percent: 20, hours: 0.05, ids: [], scope: 'all' })).ok, false, 'dưới 10 phút');
assert.equal(jsonOf(await open({ percent: 20, hours: 1, ids: [], scope: 'pick' })).ok, false, 'pick mà không chọn món');

// Tắt đúng 1 chương trình, chương trình kia vẫn chạy.
assert.equal(jsonOf(await open({ stop: true, promoId: a.promotion.id })).ok, true);
assert.equal(runningPromotions(data.config).length, 1);
assert.equal(runningPromotions(data.config)[0].id, b.promotion.id);

// Hết hạn -> không còn trong running, vào expired; archive đánh dấu historyAt.
data.config.promotions = promotionsOf(data.config).map((p) => ({ ...p, endsAt: Date.now() - 1000 }));
assert.equal(runningPromotions(data.config).length, 0);
assert.equal(activePromo(data.config), null);
// Chương trình đã tắt bằng tay trước đó cũng hết hạn -> tổng 3 bản trong history.
assert.equal(expiredPromotions(data.config).length, 3);
const arch = jsonOf(await post('/admin/api/promo-archive', {}, { ...auth, 'x-admin-token': csrf }));
// 2 chương trình đã được đánh dấu historyAt lúc tắt tay, chỉ 1 cái còn lại cần archive.
assert.equal(arch.archived, 1);
assert.ok(promotionsOf(data.config).every((p) => p.historyAt > 0));
assert.ok(data.admin.log.some((e) => e.action === 'promo-open'));
assert.ok(data.admin.log.some((e) => e.action === 'promo-stop'));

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
const cv2 = data.config.configV, sv2 = data.config.shopV, snv2 = data.config.shopNewV;
const del = await post('/admin/api/delete', { id: freeId }, { ...auth, 'x-admin-token': csrf });
assert.equal(del.out.status, 200);
assert.ok(!data.config.rewards.some((r) => r.id === freeId), 'đã xoá khỏi danh mục');
assert.equal(data.config.configV, cv2 + 1);
assert.equal(data.config.shopV, sv2 + 1);
assert.equal(data.config.shopNewV, snv2, 'xoá quà KHÔNG bump shopNewV (không báo quà mới)');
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
// Cấp chăm chỉ: levelFor(max(activeDays, streak)) — 9 ngày active > streak 4 → Cấp 2 (từ 7 ngày).
assert.deepEqual(st.users.find((u) => u.id === 'u:test').level, { lv: 2, emoji: '🐣', name: 'Tập tành' });
data.users['u:test'] = { ...readState(data, 'u:test'), streak: 50, activeDays: 9 };
assert.equal(jsonOf(get('/admin/api/state', auth)).users.find((u) => u.id === 'u:test').level.lv, 4,
  'streak 50 ngày phải tính cấp theo streak, không chỉ activeDays');
assert.ok(st.rewards.length > 20);

// --- Backup: đổi tần suất + backup ngay ---
assert.equal((await post('/admin/api/backup', { everyMin: 7 }, { ...auth, 'x-admin-token': csrf })).out.status, 400);
assert.equal((await post('/admin/api/backup', { everyMin: 180 }, { ...auth, 'x-admin-token': csrf })).out.status, 200);
assert.equal(data.config.backupEveryMin, 180);
const nowRes = await post('/admin/api/backup', { now: true }, { ...auth, 'x-admin-token': csrf });
assert.equal(nowRes.out.status, 200);
assert.equal(backupCalls, 1);
assert.equal(jsonOf(get('/admin/api/state', auth)).backup.everyMin, 180);

// --- Sổ cái điểm: từng lần cộng/trừ, số dư suy ngược cho dòng cũ, lọc user + thời gian ---
{
  const now = Date.now();
  // Mốc 0h GIỜ VN của ngày chứa ts. Test phải dùng mốc này chứ không dùng "now − N giờ":
  // nếu chạy lúc 00:30 VN thì now−1h rơi sang HÔM QUA và test đỏ oan.
  const vnDayStart = (ts = Date.now()) => {
    const [y, m, d] = new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).split('-');
    return Date.parse(`${y}-${m}-${d}T00:00:00+07:00`);
  };
  const todayEarly = vnDayStart(now) + 60e3;   // 1 phút sau 0h VN hôm nay
  data.users['u:ledger'] = { ...readState(data, 'u:ledger'), xp: 100 };
  data.xpLog = [
    { userId: 'u:ledger', type: 'visit', gained: 5, at: now - 3 * 864e5 },                 // dòng cũ: chưa có after
    { userId: 'u:ledger', type: 'admin', gained: 40, at: now - 2 * 864e5, after: 45, why: 'Admin cộng tay' },
    { userId: 'u:ledger', type: 'buy', gained: -20, at: todayEarly, after: 25, why: 'Mua quà: Chuột' },
    { userId: 'u:ledger', type: 'exam', gained: 75, at: now, after: 100, why: 'Toán · 5/5 · Thử thách' },
    { userId: 'u:other', type: 'visit', gained: 5, at: now - 30 * 864e5, after: 5 },        // ngoài cửa sổ
  ];
  const all = jsonOf(get('/admin/api/points?user=u%3Aledger&days=0', auth));
  assert.equal(all.ok, true);
  assert.equal(all.total, 4, 'chỉ dòng của user đang lọc');
  assert.equal(all.rows[0].at, now, 'mới nhất trước');
  assert.equal(all.rows[0].after, 100, 'dùng after đã ghi');
  assert.equal(all.rows[1].after, 25, 'phép trừ cũng ghi số dư sau');
  // Dòng cũ không có `after` thì KHÔNG bịa số dư — trả null (UI hiện —).
  assert.equal(all.rows[3].type, 'visit');
  assert.equal(all.rows[3].after, null, 'dòng cũ không bịa số dư');
  assert.equal(all.rows[3].legacy, true, 'dòng cũ được đánh dấu legacy');
  assert.equal(all.plus, 120, 'tổng cộng');
  assert.equal(all.minus, 20, 'tổng trừ');
  assert.equal(all.balance, 100, 'số dư hiện tại của user');
  assert.equal(all.byType.exam, 75, 'tổng theo nguồn');
  // Gõ tắt "ledg" khớp đúng 1 user → vẫn hiện số dư; khớp nhiều → ẩn.
  assert.equal(jsonOf(get('/admin/api/points?user=ledg&days=0', auth)).balance, 100, 'khớp chứa, một user thì có số dư');
  assert.equal(jsonOf(get('/admin/api/points?user=u%3A&days=0', auth)).balance, null, 'khớp nhiều user thì ẩn số dư');

  const week = jsonOf(get('/admin/api/points?user=u%3Aledger&days=7', auth));
  assert.equal(week.total, 4, '7 ngày lấy đủ 4 dòng');
  const today = jsonOf(get('/admin/api/points?user=u%3Aledger&days=1', auth));
  assert.equal(today.total, 2, 'hôm nay chỉ 2 dòng');

  // HỒI QUY bug 2026-12-13: "Hôm nay" từng dùng now − 864e5 (cửa sổ 24h trượt) nên lọt
  // dòng HÔM QUA. Mốc đúng là 0h VN hôm nay. Kiểm ranh giới: 23:59:59 hôm qua phải bị loại,
  // 00:00:00 hôm nay phải được tính.
  {
    const startOfToday = vnDayStart(now);
    data.users['u:bufix'] = { ...readState(data, 'u:bufix'), xp: 0 };
    data.xpLog = [
      { userId: 'u:bufix', type: 'exam', gained: 10, at: startOfToday - 1, after: 10, why: '23:59:59 hôm qua' },
      { userId: 'u:bufix', type: 'exam', gained: 10, at: startOfToday, after: 20, why: '00:00:00 hôm nay' },
    ];
    const t = jsonOf(get('/admin/api/points?user=u%3Abufix&days=1', auth));
    assert.equal(t.total, 1, 'Hôm nay chỉ tính dòng từ 0h VN, không lọt 23:59:59 hôm qua');
    assert.equal(t.rows[0].why, '00:00:00 hôm nay', 'dòng đúng ngày hôm nay vẫn giữ');
    // 2 ngày: phải lấy cả 23:59:59 hôm qua.
    const t2 = jsonOf(get('/admin/api/points?user=u%3Abufix&days=2', auth));
    assert.equal(t2.total, 2, '2 ngày lấy trọn cả hôm qua');
  }
  // Trả data về trạng thái của các test phía sau.
  data.users['u:ledger'] = { ...readState(data, 'u:ledger'), xp: 100 };
  data.xpLog = [
    { userId: 'u:ledger', type: 'visit', gained: 5, at: now - 3 * 864e5 },
    { userId: 'u:ledger', type: 'admin', gained: 40, at: now - 2 * 864e5, after: 45, why: 'Admin cộng tay' },
    { userId: 'u:ledger', type: 'buy', gained: -20, at: todayEarly, after: 25, why: 'Mua quà: Chuột' },
    { userId: 'u:ledger', type: 'exam', gained: 75, at: now, after: 100, why: 'Toán · 5/5 · Thử thách' },
    { userId: 'u:other', type: 'visit', gained: 5, at: now - 30 * 864e5, after: 5 },
  ];
  const every = jsonOf(get('/admin/api/points?days=0', auth));
  assert.equal(every.balance, null, 'không lọc user thì không có số dư');
  assert.ok(every.total >= 5, 'không lọc user thì thấy cả user khác');
  assert.equal(get('/admin/api/points', {}).out.status, 404, 'cần đăng nhập');
}

// --- Logout huỷ session ---
(await post('/admin/api/logout', {}, { ...auth, 'x-admin-token': csrf }));
assert.equal(get('/admin/api/me', auth).out.status, 404);

// --- applyRewardEdit vẫn là nguồn duy nhất (không nhân bản luật giá) ---
assert.throws(() => applyRewardEdit(data.config, 'phone', 'cost', '0'));

// --- HTML admin: drawer + mỗi mục 1 màn, KHÔNG lồng nhau ---
// Thiếu một </div> là một màn "nuốt" các màn sau; màn đó ẩn thì chúng biến mất
// (lỗi thật: bấm Users/Điểm/Event ra màn trắng trơn).
let navCount = 0;
{
  const html = readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
  const open = (html.match(/<div\b/g) || []).length;
  const close = (html.match(/<\/div>/g) || []).length;
  assert.equal(open, close, 'admin/index.html: số <div> và </div> phải bằng nhau');

  let depth = 0;
  const scrDepth = new Map();
  for (const m of html.matchAll(/<div\b[^>]*>|<\/div>/g)) {
    if (m[0] === '</div>') { depth--; continue; }
    depth++;
    const id = /id="(scr-[a-z]+)"/.exec(m[0]);
    if (id) scrDepth.set(id[1], depth);
  }
  assert.equal(depth, 0, 'admin/index.html: thẻ div phải đóng hết');

  const navs = [...html.matchAll(/data-nav="([a-z]+)"/g)].map((m) => m[1]);
  assert.ok(navs.length >= 11, 'đủ mục sidebar');
  for (const nav of navs) assert.ok(scrDepth.has('scr-' + nav), `mục "${nav}" phải có màn #scr-${nav}`);
  // Mỗi màn phải có trong danh sách BẬT/TẮT của admin.js, không thì bấm nav ra màn trắng.
  {
    const js = readFileSync(new URL('../admin/admin.js', import.meta.url), 'utf8');
    const listMatch = /\[\s*'rewards'[^\]]*\]/.exec(js);
    assert.ok(listMatch, 'admin.js có danh sách màn');
    for (const nav of navs) assert.ok(listMatch[0].includes(`'${nav}'`), `màn "${nav}" phải nằm trong danh sách bật/tắt của admin.js`);
  }
  assert.equal(scrDepth.size, navs.length, 'không có màn mồ côi (không mục nào trỏ tới)');
  for (const [id, d] of scrDepth) assert.equal(d, 2, `${id} phải là con trực tiếp của #body (đang lồng ở depth ${d})`);
  navCount = navs.length;
}

console.log(`OK — admin: 404 khi chưa đăng nhập, OTP 1 lần + khoá IP, CSRF, cookie Secure/HttpOnly/Strict, log before/after, drawer ${navCount} màn không lồng nhau`);
