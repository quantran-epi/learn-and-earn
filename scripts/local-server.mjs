// Server local thay hoàn toàn Cloudflare Worker: API app + bot Telegram admin + AI relay.
// Chạy: node scripts/local-server.mjs
// .env: BOT_TOKEN, ADMIN_CHAT_ID, LOCAL_AI_URL, LOCAL_AI_MODEL, LOCAL_AI_KEY, PORT=8787
import { createServer } from 'node:http';
import { setThemeKey, soleTheme, themeFlagsOf, previewOf, THEME_KEYS, PREVIEW_USER } from '../js/seasons.js';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, renameSync, readdirSync, openSync, fsyncSync, closeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MAX_REWARD_COST, activeCheers, activePromo, applyAction, applyCheerEdit, applyRewardEdit, claimDailyVisit, clientRewards, day, DEFAULT_REWARDS, effectiveRewards, expiredPromotions, formatUserReport, giftPoints, logCards, logPoints, makeExam, EMPTY_STATE, newData, promoConflict, promotionsOf, readState, runningPromotions, seedUser, stateForClient, writeState, eventWindowsFor, rewardLimit, pushNotice, unseenNotices, settleWinterCredit, winterCreditDueAt, settleStreakCards } from './local-state.mjs';
import { REWARD_PRESETS } from '../js/rewards.js';
import { ULTRA_ID as ULTRA_REWARD_ID } from './ultra-art.mjs';
import { createAdmin } from './admin-api.mjs';
import { createBackup } from './backup.mjs';
import { createPresence } from './presence.mjs';
import { createXpNotifier, NOTIFY_USER } from './xp-notify.mjs';
import { createLessonLog } from './lesson-log.mjs';
import { createTraceLog } from './trace-log.mjs';
import { chainOf, chainForClient, startRun, userTurn, aiTurn, turnsLeft, endRun, expireRun, touchRun, MINIGAMES, scheduleOf, scheduleLabel, isOpenToday, nextOpenLabel } from './word-chain.mjs';
import { LEVELS as ALG_LEVELS, publicRound as algPublicRound, startRun as algStart, submit as algSubmit, giveUp as algGiveUp, algebraOf, turnsLeftOf as algTurnsLeft, msLeft as algMsLeft, msFor as algMsFor, ALGEBRA_ID } from './math-algebra.mjs';
import { GAMES, turnsLeftOf, startGame, submit, giveUp, useHint, msLeft, gameOf, cardsOf } from './mini-games.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const contentDir = join(here, '..', 'content');
for (const file of [join(here, '.env'), join(here, '..', '.env')]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  break;
}

const cfg = {
  token: process.env.BOT_TOKEN,
  admin: process.env.ADMIN_CHAT_ID,
  port: Number(process.env.PORT || 8787),
  file: process.env.DATA_FILE || join(here, 'data.json'),
  aiBase: (process.env.LOCAL_AI_URL || 'http://localhost:3000/v1').replace(/\/$/, ''),
  aiModel: process.env.LOCAL_AI_MODEL || 'local-model',
  aiKey: process.env.LOCAL_AI_KEY || '',
};
if (!cfg.token || !cfg.admin) { console.error('Thiếu BOT_TOKEN hoặc ADMIN_CHAT_ID trong .env'); process.exit(1); }

let data;
try { data = existsSync(cfg.file) ? JSON.parse(readFileSync(cfg.file, 'utf8')) : newData(); }
catch (err) {
  const bad = `${cfg.file}.corrupt-${Date.now()}`;
  try { renameSync(cfg.file, bad); } catch {}
  console.error(`data.json hỏng (${err.message}), đã đổi tên thành ${bad}, tạo mới.`);
  data = newData();
}
data.config ||= newData().config;
delete data.config.secretRewards;  // bỏ hẳn cờ cũ: quà bí mật luôn ẩn (không còn công tắc admin)
// Theme theo mùa: LOẠI TRỪ NHAU — tối đa 1 cờ bật (sếp: không bật nhiều theme cùng lúc).
// Mặc định chỉ Noel bật. Dữ liệu cũ chưa có cờ: thêm Noel; có nhiều cờ true (sửa tay/dữ liệu cũ)
// thì giữ đúng 1 theo ưu tiên Tết Nguyên đán > Tết Dương lịch > Noel > Happy Birthday, tắt phần còn lại.
{
  const raw = themeFlagsOf(data.config);
  const known = data.config.themeOn && typeof data.config.themeOn === 'object';
  const had = typeof data.config.xmasTheme === 'boolean' || (known && ['newyear', 'tet', 'birthday'].some((k) => typeof data.config.themeOn[k] === 'boolean'));
  // Chưa từng có cờ nào (dữ liệu cũ) -> mặc định Noel; đã có cờ thì giữ nguyên lựa chọn (0 cờ = tắt hết).
  setThemeKey(data.config, had ? soleTheme(raw) : 'xmas');
}
// Migration 1 lần: config.promo (1 object) -> config.promotions (danh sách chương trình).
// Chỉ chuyển khi còn hạn; hết hạn rồi thì bỏ, không mang rác sang mô hình mới.
if (!Array.isArray(data.config.promotions)) {
  data.config.promotions = [];
  const old = data.config.promo;
  if (old && Number(old.percent) > 0 && Number(old.endsAt) > Date.now()) {
    const ids = Array.isArray(old.ids) ? old.ids.filter((x) => typeof x === 'string' && x) : [];
    data.config.promotions.push({
      id: String(old.startedAt || old.endsAt), percent: Number(old.percent),
      startsAt: Number(old.startedAt) || Date.now(), endsAt: Number(old.endsAt),
      ids, scope: ids.length ? 'pick' : 'all', createdBy: 'migration', historyAt: 0,
    });
  }
  delete data.config.promo;
}
// Danh mục trong data.json là bản chụp cũ. Mỗi lần khởi động, đồng bộ lại với rewards.js:
// - món code đã bỏ -> xoá (trừ quà admin tự thêm, id "bot-")
// - món admin chưa sửa giá/tên/icon -> lấy bản mới trong code (source of truth)
// - món admin đã sửa -> giữ nguyên, chỉ bổ sung tierOnly/minDays
// ponytail: lần đầu chạy chưa có rewardSrc nên coi như admin chưa sửa gì. Nếu sau này cần
// giữ chỉnh tay từ bản cũ, thêm file baseline hoặc vá tay data.json.
if (Array.isArray(data.config.rewards)) {
  const src = (data.config.rewardSrc ||= {});
  const defs = new Map(DEFAULT_REWARDS.map((r) => [r.id, r]));
  let changed = false;
  const kept = [];
  for (const cur of data.config.rewards) {
    const def = defs.get(cur.id);
    if (!def) {
      // quà admin tự thêm / push từ backlog (backlog-push mới gắn adminAdded; dữ liệu cũ nhận theo tên)
      if (cur.id.startsWith('bot-') || cur.adminAdded === true) kept.push(cur);
      else changed = true;                           // code đã bỏ món này
      continue;
    }
    const last = src[cur.id];
    const edited = !!last && (cur.name !== last.name || cur.cost !== last.cost || cur.icon !== last.icon);
    if (edited) {
      const merged = { ...cur };
      if (def.tierOnly) { merged.tierOnly = true; merged.minDays = def.minDays; }
      kept.push(merged);
    } else {
      // Giữ minStreak admin đặt riêng (nếu có) khi đồng bộ lại định nghĩa từ code.
      kept.push(cur.minStreak !== undefined ? { ...def, minStreak: cur.minStreak } : { ...def });
      if (cur.name !== def.name || cur.cost !== def.cost || cur.icon !== def.icon) { changed = true;  }
    }
  }
  const have = new Set(kept.map((r) => r.id));
  for (const def of DEFAULT_REWARDS) if (!have.has(def.id)) { kept.push({ ...def }); changed = true;  }
  data.config.rewards = kept.sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
  data.config.rewardSrc = Object.fromEntries(DEFAULT_REWARDS.map((r) => [r.id, { name: r.name, cost: r.cost, icon: r.icon }]));
  // configV tăng -> app thấy danh mục mới ngay lần ping kế tiếp.
  // shopV tăng -> app bật thông báo "danh mục quà vừa cập nhật" cho mọi user.
  if (changed) {
    data.config.configV = (Number(data.config.configV) || 0) + 1;
    data.config.shopV = (Number(data.config.shopV) || 0) + 1;
    // Sửa danh mục lúc khởi động KHÔNG phải push quà mới -> không báo "quà mới".
  }
  data.config.shopV = Number(data.config.shopV) || 1;
  if (!Array.isArray(data.config.shopNewIds)) data.config.shopNewIds = [];
}
// Phiên bản thông báo "quà mới": CHỈ backlog-push quà mới tăng. Dữ liệu cũ chưa có
// shopNewV -> lấy bằng shopV hiện tại để user cũ (rewardNewV = shopV cũ) không bị báo oan.
if (data.config.shopNewV === undefined || data.config.shopNewV === null || !Number.isFinite(Number(data.config.shopNewV))) {
  data.config.shopNewV = Number(data.config.shopV) || 1;
}
if (!Array.isArray(data.config.shopNewIds)) data.config.shopNewIds = [];
// Backlog quà admin: dữ liệu cũ chưa có mảng -> khởi tạo rỗng, KHÔNG đụng danh mục/điểm user.
if (!Array.isArray(data.config.rewardBacklog)) data.config.rewardBacklog = [];
// shopSeenV: không còn dùng cho thông báo quà mới (giữ lại để tương thích dữ liệu cũ).
// rewardNewV: bản thông báo "quà mới" (shopNewV) user đã được báo. Chưa có -> gán bản
// hiện tại để user cũ không bị popup "quà mới" oan.
for (const u of Object.values(data.users || {})) {
  if (!u || typeof u !== 'object') continue;
  if (u.shopSeenV === undefined) u.shopSeenV = String(data.config.shopV || 1);
  if (typeof u.rewardNewV !== 'string') u.rewardNewV = String(data.config.shopNewV || 1);
}
// Migrate state.event (một loại ẩn) -> state.events (theo loại) và GHI XUỐNG ĐĨA: admin đọc
// thẳng file nên chỉ migrate trong bộ nhớ là chưa đủ. readState đã lo phần chuyển đổi.
let migratedEvents = false;
for (const [uid, u] of Object.entries(data.users)) {
  if (!u || typeof u !== 'object' || !u.event) continue;
  writeState(data, uid, readState(data, uid));
  migratedEvents = true;
}
if (migratedEvents) console.log('Đã migrate state.event -> state.events');
data.users ||= {};
data.logins ||= {};
data.sessions ||= {};
data.idem ||= {};
data.loginFails ||= {};
data.askHits ||= {};
const save = () => {
  const tmp = `${cfg.file}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2));
  try { const fd = openSync(tmp, 'r+'); fsyncSync(fd); closeSync(fd); } catch {}
  renameSync(tmp, cfg.file);
};
save();

const clean = (s, n = 80) => String(s ?? '').slice(0, n);
// User id: số (user Telegram cũ) hoặc "u:<tên>" (đăng ký bằng username).
const USER_ID_RE = /^(\d{5,20}|u:[a-z0-9_]{3,20})$/;
const btn = (text, callback_data) => ({ text: String(text).slice(0, 36), callback_data: String(callback_data).slice(0, 64) });
const kb = (rows) => ({ inline_keyboard: rows });
const mainMenu = () => kb([
  [btn('⏳ Quà chờ', 'menu:pending'), btn('📦 Lịch sử', 'menu:orders')],
  [btn('👥 Users', 'menu:users'), btn('🎁 Quà', 'menu:rewards')],
  [btn('⚙️ Tỉ lệ', 'menu:rate'), btn('🏷️ Khuyến mãi', 'menu:promo')],
  [btn('💬 Câu khích lệ', 'menu:cheers')],
  [btn('🚀 Làm mới quà', 'shoprefresh'), btn('🌱 Seed user', 'menu:seed')],
  [btn('❔ Trợ giúp', 'menu:help')],
]);
const rateMenu = () => kb([[btn('1✦', 'rate:1'), btn('1.5✦', 'rate:1.5'), btn('2✦', 'rate:2')], [btn('3✦', 'rate:3'), btn('5✦', 'rate:5'), btn('🔄 Xem', 'menu:rate')]]);
const promoMenu = () => kb([
  [btn('10%', 'promo:10'), btn('20%', 'promo:20'), btn('30%', 'promo:30')],
  [btn('50%', 'promo:50'), btn('70%', 'promo:70'), btn('🔄 Xem', 'menu:promo')],
  [btn('🛑 Tắt khuyến mãi', 'promo:stop')],
]);
const promoHoursMenu = () => kb([
  [btn('1 giờ', 'promoh:1'), btn('6 giờ', 'promoh:6'), btn('12 giờ', 'promoh:12')],
  [btn('24 giờ', 'promoh:24'), btn('3 ngày', 'promoh:72'), btn('↩️ Quay lại', 'menu:promo')],
]);
// Bước chọn phạm vi sau khi đã chọn % + giờ: toàn bộ (mặc định, như cũ) hay chỉ vài món.
const promoScopeMenu = () => kb([
  [btn('🌐 Toàn bộ quà', 'promoscope:all')],
  [btn('🎯 Chọn từng quà', 'promoscope:pick:0')],
  [btn('↩️ Huỷ', 'promoscope:cancel')],
]);
const PROMO_PICK_PAGE = 6;
const promoPickMenu = (page) => {
  const list = data.config.rewards || [];
  const pages = Math.max(1, Math.ceil(list.length / PROMO_PICK_PAGE));
  const p = ((Number(page) || 0) % pages + pages) % pages;
  const slice = list.slice(p * PROMO_PICK_PAGE, p * PROMO_PICK_PAGE + PROMO_PICK_PAGE);
  const rows = slice.map((r) => [btn(`${pendingPromoIds.has(r.id) ? '✅' : '⬜'} ${r.icon || '🎁'} ${r.name} · ${r.cost}✦`, `promopick:${r.id}`)]);
  const nav = [];
  if (p > 0) nav.push(btn('◀️', `promoscope:pick:${p - 1}`));
  nav.push(btn(`Xong (${pendingPromoIds.size} món)`, 'promoscope:done'));
  if (p < pages - 1) nav.push(btn('▶️', `promoscope:pick:${p + 1}`));
  rows.push(nav, [btn('◀️ Về phạm vi', 'promoscope:back')]);
  return { text: `🎯 Chọn quà được giảm giá (${pendingPromoIds.size} món đã chọn, trang ${p + 1}/${pages})\nBấm vào món để bật/tắt.`, markup: kb(rows) };
};
const normalizePromoIds = (ids) => (Array.isArray(ids) ? [...new Set(ids.filter((x) => typeof x === 'string' && x))] : []);
// Mở một CHƯƠNG TRÌNH mới. ids rỗng = toàn bộ; có ids = chọn từng món.
// Tạo được nhiều chương trình song song, nhưng không chồng lấn (xem promoConflict).
const openPromo = (hours, ids = []) => {
  const picked = normalizePromoIds(ids);
  const scope = picked.length ? 'pick' : 'all';
  const clash = promoConflict(data.config, { scope, ids: picked });
  if (clash) {
    pendingPromoPercent = 0; pendingPromoHours = 0; pendingPromoIds.clear(); pendingPromoPage = 0;
    return send(`⚠️ Không tạo được: ${clash}`, kb([[btn('🏷️ Khuyến mãi', 'menu:promo')]]));
  }
  const now = Date.now();
  const item = { id: `p${now.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, percent: pendingPromoPercent, startsAt: now, endsAt: now + hours * 3600000, ids: picked, scope, createdBy: String(cfg.admin), historyAt: 0 };
  data.config.promotions = [...promotionsOf(data.config), item];
  data.config.configV++; save();
  const label = scope === 'all' ? 'toàn bộ quà' : `${picked.length} món`;
  const msg = `✅ Đã tạo chương trình: giảm ${item.percent}% ${label} trong ${hours} giờ.\n${promoStatus()}\nApp tự cập nhật qua ping.`;
  pendingPromoPercent = 0; pendingPromoHours = 0; pendingPromoIds.clear(); pendingPromoPage = 0;
  return send(msg, kb([[btn('🏷️ Xem khuyến mãi', 'menu:promo'), btn('🎁 Xem quà', 'menu:rewards')]]));
};
const presets = Object.fromEntries(REWARD_PRESETS.map(([label, cost, icon, name, key]) => [key, [cost, icon, name]]));
const addMenu = () => kb(REWARD_PRESETS.reduce((rows, [label, , , , key], i) => {
  if (i % 2 === 0) rows.push([]);
  rows.at(-1).push(btn(label, `add:${key}`));
  return rows;
}, []));
const orderButtons = (orders) => {
  const rows = [];
  for (let i = 0; i < orders.length; i += 2) rows.push(orders.slice(i, i + 2).map((r) => btn(`✅ ${r.name || 'Quà'} · ${r.userId}`, `done:${r.userId}:${r.rid}`)));
  rows.push([btn('🔄 Làm mới', 'menu:pending'), btn('📦 Lịch sử', 'menu:orders')]);
  return kb(rows);
};

// Danh sách quà có phân trang: 66 món không vừa 1 tin nhắn Telegram.
const REWARD_PAGE = 10;
const rewardPage = (page = 0) => {
  const list = effectiveRewards(data.config);
  const pages = Math.max(1, Math.ceil(list.length / REWARD_PAGE));
  const p = Math.min(Math.max(0, Number(page) || 0), pages - 1);
  const slice = list.slice(p * REWARD_PAGE, p * REWARD_PAGE + REWARD_PAGE);
  const rows = slice.map((r) => [btn(`✏️ ${r.name} · ${r.cost}✦`, `edit:${r.id}`)]);
  const nav = [];
  if (p > 0) nav.push(btn('◀️ Trang trước', `rewards:${p - 1}`));
  nav.push(btn(`Trang ${p + 1}/${pages}`, `rewards:${p}`));
  if (p < pages - 1) nav.push(btn('Trang sau ▶️', `rewards:${p + 1}`));
  rows.push(nav, [btn('➕ Thêm quà', 'menu:add')]);
  const promo = activePromo(data.config);
  return {
    text: `🎁 Quà (${list.length} món)${promo ? ` · đang giảm ${promo.percent}%` : ''}\n${slice.map((r) => `${r.icon} ${r.name} — ${r.cost}✦`).join('\n')}\n\nBấm ✏️ để sửa một món.`,
    markup: kb(rows),
  };
};

const editMenu = (id) => {
  const r = data.config.rewards.find((x) => x.id === clean(id, 80));
  if (!r) return null;
  return {
    text: `✏️ Sửa quà\n${r.icon} ${r.name} — ${r.cost}✦\nGiới hạn mỗi người: ${rewardLimit(r) ?? 'không giới hạn'}${r.limitPerUser != null || r.stock != null ? '' : ' (mặc định theo giá)'}\nMã: ${r.id}`,
    markup: kb([
      [btn('📝 Đổi tên', `editf:name:${r.id}`), btn('💰 Đổi giá', `editf:cost:${r.id}`)],
      [btn('🔢 Giới hạn đổi', `editf:stock:${r.id}`)],
      [btn('🎨 Đổi icon', `editf:icon:${r.id}`), btn('🗑 Xoá quà', `del:${r.id}`)],
      [btn('↩️ Danh sách quà', 'menu:rewards')],
    ]),
  };
};

// Thông báo "quà mới" là chuyện của TỪNG user: chỉ trả khi user chưa xem bản shopV hiện tại.
// Mỗi bản chỉ báo đúng 1 lần/user, mở app nhiều lần cũng không lặp.
const shopNewsFor = (state, config) => {
  const isUltraId = (id) => { const ultra = (DEFAULT_REWARDS.find((r) => r.ultra) || {}).id || ULTRA_REWARD_ID; return id === ultra || id === ULTRA_REWARD_ID || id === 'ultimate'; };
  const version = String(config.shopNewV ?? 1);
  if (String(state?.rewardNewV || '') === version) return null;
  const cur = (config.rewards || []);
  const ids = (config.shopNewIds || []).filter((id) => id && !isUltraId(id) && cur.some((r) => r && r.id === id && !r.masked));
  if (!ids.length) return null;   // không có quà mới thật -> không báo
  return { version, ids };
};
const shopFields = (state, config) => ({ shopV: String(config.shopV || 1), shopNew: shopNewsFor(state, config) });
// Chế độ quà bí mật: admin bật/tắt. App cần biết để không tự ẩn tên khi server đã tắt.
// Theme Giáng Sinh: CHỈ bật khi admin bật rõ (=== true). Thiếu cờ = theme thường (fail-safe).
const xmasFields = (config) => ({ xmasTheme: config?.xmasTheme === true });
// Theme mùa: chỉ 1 cờ true (loại trừ nhau). Thiếu cờ = tắt (fail-safe); gửi kèm xmasTheme cũ.
const themeFields = (config, userId) => ({ themeOn: themeFlagsOf(config), themePreview: previewOf(config, userId) });
// Khuyến mãi: gửi cả danh sách chương trình đang chạy (mô hình mới) LẪN `promo` dẫn xuất
// (hình dạng cũ) — app đang cài còn cache SW vẫn đọc s.promo, không được vỡ.
// promoSeenIds: mảng id user đã xem popup, để mỗi chương trình chỉ báo 1 lần.
const promoFields = (state, config) => {
  const promotions = runningPromotions(config);
  const promo = activePromo(config);
  const seen = Array.isArray(state?.promoSeenIds) ? state.promoSeenIds : [];
  const promoNew = promotions.find((p) => !seen.includes(p.id)) || null;
  return { promo, promotions, promoNew };
};

async function applyEdit({ id, field }, raw) {
  // Chốt baseline TRƯỚC khi sửa: lần khởi động sau so với baseline mới biết đây là chỉnh tay.
  data.config.rewardSrc ||= {};
  const cur = data.config.rewards.find((x) => x.id === id);
  if (cur) data.config.rewardSrc[id] = { name: cur.name, cost: cur.cost, icon: cur.icon };
  const r = applyRewardEdit(data.config, id, field, raw);
  data.config.configV++;
  data.config.shopV = (Number(data.config.shopV) || 1) + 1;   // nạp lại danh mục; KHÔNG báo "quà mới"
  save();
  await send(`✅ Đã sửa: ${r.icon} ${r.name} — ${r.cost}✦\nApp tự cập nhật khi mở lại.`, kb([[btn('✏️ Sửa tiếp', `edit:${r.id}`)], [btn('🎁 Danh sách quà', 'menu:rewards')]]));
}

// Báo "danh mục quà vừa cập nhật" cho mọi user: tăng shopV + configV, client thấy khi ping.
function bumpShop() {
  data.config.configV = (Number(data.config.configV) || 0) + 1;
  data.config.shopV = (Number(data.config.shopV) || 1) + 1;
  // Làm mới danh mục KHÔNG phải push quà mới -> không đụng shopNewIds/shopNewV, không báo user.
  save();
}
async function refreshShopForAll() {
  bumpShop();
  const users = Object.keys(data.users || {}).length;
  return send(
    `🎁 Đã làm mới danh mục quà cho toàn bộ ${users} user.\nApp tự nạp lại danh mục (KHÔNG gửi thông báo "quà mới" — chỉ push quà mới từ backlog mới báo).\nShop phiên bản: ${data.config.shopV}`,
    kb([[btn('🎁 Xem quà', 'menu:rewards')], [btn('🚀 Làm mới lần nữa', 'shoprefresh')]]),
  );
}

const HELP = [
  '🎮 Learn and Earn — admin chạy trên máy bạn.',
  '',
  'Mọi thao tác có nút bấm. User nhắn /login để lấy mã đăng nhập app.',
  '⏳ Quà chờ: bấm ✅ trên từng đơn. 👥 Users: xem điểm/tiến trình. 🎁 Quà: xem/sửa/thêm/xoá (bấm ✏️ để sửa tên, giá, icon). 💬 Câu khích lệ: xem/sửa/xoá câu hiện khi điểm danh, tặng điểm. ⚙️ Tỉ lệ: đổi nhanh.',
  '🏷️ Khuyến mãi: chọn % giảm rồi chọn thời gian (1/6/12/24 giờ hoặc 3 ngày). Hết hạn tự về giá cũ; bấm 🛑 để tắt sớm.',
  '',
  'Lệnh vẫn dùng: /rate, /setrate 1.5, /promo, /setpromo 20, /promohours 24, /stoppromo, /rewards [trang], /edit <mã quà>, /addreward 150 🌿 Tên quà, /delreward <id>, /give <userId> <điểm> (bơm điểm để test), /reset, /users, /user <id>, /pending, /done <userId> <orderId>, /orders.',
].join('\n');

const tg = async (method, payload) => {
  const res = await fetch(`https://api.telegram.org/bot${cfg.token}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  const out = await res.json().catch(() => ({}));
  if (!out.ok) throw new Error(out.description || `Telegram ${method} failed`);
  return out.result;
};
const send = async (text, markup) => {
  const payload = { chat_id: cfg.admin, text, disable_web_page_preview: true };
  if (markup) payload.reply_markup = markup;
  await tg('sendMessage', payload);
};
// Gửi file backup: multipart vì sendDocument nhận file. Chỉ dùng chat_id của admin.
const sendDocument = async (file, caption) => {
  const form = new FormData();
  form.append('chat_id', cfg.admin);
  form.append('caption', String(caption).slice(0, 900));
  form.append('document', new Blob([readFileSync(file)]), file.split('/').pop());
  const res = await fetch(`https://api.telegram.org/bot${cfg.token}/sendDocument`, { method: 'POST', body: form });
  const out = await res.json().catch(() => ({}));
  if (!out.ok) throw new Error(out.description || 'sendDocument failed');
  return out.result;
};

// Trạng thái: liệt kê TẤT CẢ chương trình đang chạy, mỗi cái có hạn riêng.
const promoStatus = () => {
  const list = runningPromotions(data.config);
  if (!list.length) return 'Không có chương trình khuyến mãi nào đang chạy.';
  return list.map((p) => {
    const mins = Math.ceil((p.endsAt - Date.now()) / 60000);
    let scope = 'toàn bộ quà';
    if (p.scope === 'pick') {
      const names = p.ids.map((id) => (data.config.rewards || []).find((r) => r.id === id)?.name).filter(Boolean);
      scope = `${p.ids.length} món${names.length ? ` (${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''})` : ''}`;
    }
    return `🏷️ ${p.id}: giảm ${p.percent}% ${scope} · còn ~${mins} phút (hết hạn ${new Date(p.endsAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}).`;
  }).join('\n');
};

function callbackText(data) {
  const [kind, ...parts] = String(data || '').split(':');
  const arg = clean(parts[0], 80);
  if (kind === 'menu') return { pending: '/pending', orders: '/orders', users: '/users', rewards: '/rewards', rate: '/rate', promo: '/promo', help: '/help', add: '/menuadd', cheers: '/cheers' }[arg] || '';
  if (kind === 'rewards') return `/rewards ${/^\d{1,4}$/.test(arg) ? arg : '0'}`;
  if (kind === 'edit') return `/edit ${clean(parts.join(':'), 80)}`;
  if (kind === 'editf') {
    const id = clean(parts.slice(1).join(':'), 80);
    return ['name', 'cost', 'icon'].includes(arg) && id ? `/editf ${arg} ${id}` : '';
  }
  if (kind === 'promo') return arg === 'stop' ? '/stoppromo' : (/^\d{1,2}$/.test(arg) && Number(arg) <= 90 ? `/setpromo ${arg}` : '');
  if (kind === 'promoh') return ['1', '6', '12', '24', '72'].includes(arg) ? `/promohours ${arg}` : '';
  // Phạm vi promo: promoscope:all|done|cancel|back|pick:<page>, promopick:<rewardId>
  if (kind === 'promoscope') {
    if (arg === 'pick') return `/promopick ${/^\d{1,3}$/.test(parts[1] || '') ? parts[1] : '0'}`;
    if (['all', 'done', 'cancel', 'back'].includes(arg)) return `/promoscope ${arg}`;
    return '';
  }
  if (kind === 'promopick') return `/promotoggle ${clean(parts.join(':'), 80)}`;
  if (kind === 'rate') return `/setrate ${clean(arg, 5)}`;
  if (kind === 'cheers') return `/cheers ${/^\d{1,3}$/.test(arg) ? arg : '0'}`;
  if (kind === 'cheer') {
    const [act, idx] = String(data).split(':').slice(1);
    if (act === 'add') return '/cheeradd';
    if (act === 'e' && /^\d{1,3}$/.test(idx)) return `/cheeredit ${idx}`;
    if (act === 'd' && /^\d{1,3}$/.test(idx)) return `/cheerdel ${idx}`;
    return '';
  }
  if (kind === 'add') return presets[arg] ? `/addreward ${presets[arg][0]} ${presets[arg][1]} ${presets[arg][2]}` : '';
  if (kind === 'del') return `/delreward ${clean(arg, 80)}`;
  if (kind === 'delyes') return `/delreward ${clean(arg, 80)} !`;
  if (kind === 'shoprefresh') return '/refreshshop';
  if (kind === 'menu' && arg === 'seed') return '/seedhelp';
  if (kind === 'seed') return `/seed ${clean(arg, 20)} ${/^[123]$/.test(String(parts[1])) ? parts[1] : '2'}`;
  if (kind === 'seedok') return `/seed ${clean(arg, 20)} ${/^[123]$/.test(String(parts[1])) ? parts[1] : '2'} !`;
  if (kind === 'user' || kind === 'orders') return USER_ID_RE.test(arg) ? `/${kind === 'user' ? 'user' : 'userorders'} ${arg}` : '';
  if (kind === 'done') {
    const id = clean(parts[0], 20), rid = clean(parts.slice(1).join(':'), 80);
    return USER_ID_RE.test(id) && rid ? `/done ${id} ${rid}` : '';
  }
  return '';
}

const CHEER_PAGE = 6;
const cheersOf = () => (Array.isArray(data.config.cheers) && data.config.cheers.length ? data.config.cheers : []);
const cheersMenu = (page = 0) => {
  const list = cheersOf();
  const pages = Math.max(1, Math.ceil(list.length / CHEER_PAGE));
  const p = Math.min(Math.max(0, page), pages - 1);
  const rows = list.slice(p * CHEER_PAGE, p * CHEER_PAGE + CHEER_PAGE).map((t, i) => {
    const n = p * CHEER_PAGE + i;
    return [btn(`✏️ ${n + 1}`, `cheer:e:${n}`), btn(`🗑 ${n + 1}`, `cheer:d:${n}`)];
  });
  rows.push([btn('➕ Thêm câu', 'cheer:add')]);
  const nav = [];
  if (p > 0) nav.push(btn('◀️', `cheers:${p - 1}`));
  nav.push(btn(`${p + 1}/${pages}`, 'menu:cheers'));
  if (p < pages - 1) nav.push(btn('▶️', `cheers:${p + 1}`));
  rows.push(nav);
  rows.push([btn('🔄 Xem', 'menu:cheers'), btn('❔ Trợ giúp', 'menu:help')]);
  const body = list.slice(p * CHEER_PAGE, p * CHEER_PAGE + CHEER_PAGE).map((t, i) => `${p * CHEER_PAGE + i + 1}. ${t}`).join('\n') || 'Chưa có câu nào.';
  return { text: `💬 Câu khích lệ (${list.length})\n\n${body}\n\nBấm ✏️ để sửa, 🗑 để xoá.`, markup: kb(rows) };
};

let pendingCheer = null;   // { op:'add' } | { op:'edit', index }
let pendingPromoPercent = 0;
let pendingPromoHours = 0;      // giờ đã chọn, chờ chọn phạm vi
const pendingPromoIds = new Set(); // phạm vi đang tick, chỉ trong RAM
let pendingPromoPage = 0;          // trang đang xem khi chọn quà
let pendingEdit = null; // { id, field } — chờ admin gửi giá trị mới cho quà

async function adminCommand(text) {
  const [rawCmd, ...args] = String(text || '').trim().split(/\s+/);
  const cmd = String(rawCmd || '').split('@')[0];
  if (cmd === '/start' || cmd === '/help') return send(HELP, mainMenu());
  if (cmd === '/rate') return send(`Tỉ lệ hiện tại: ${data.config.rate}✦`, rateMenu());
  if (cmd === '/promo') return send(`${promoStatus()}\n\nChọn mức giảm rồi chọn thời gian.`, promoMenu());
  if (cmd === '/setpromo') {
    const percent = Number(args[0]);
    if (!Number.isFinite(percent) || percent < 1 || percent > 90) return send('Chọn mức giảm từ 1 đến 90%.', promoMenu());
    pendingPromoPercent = Math.round(percent);
    return send(`Đã chọn giảm ${pendingPromoPercent}%. Chọn thời gian áp dụng:`, promoHoursMenu());
  }
  if (cmd === '/promohours') {
    const hours = Number(args[0]);
    if (!pendingPromoPercent || ![1, 6, 12, 24, 72].includes(hours)) return send('Chọn lại mức giảm.', promoMenu());
    pendingPromoHours = hours;
    pendingPromoIds.clear();
    return send(`Đã chọn giảm ${pendingPromoPercent}% trong ${hours} giờ. Áp cho quà nào?`, promoScopeMenu());
  }
  if (cmd === '/promoscope') {
    const act = String(args[0] || '');
    if (!pendingPromoPercent || !pendingPromoHours) return send('Chọn lại mức giảm và thời gian.', promoMenu());
    if (act === 'all') return openPromo(pendingPromoHours, []);
    if (act === 'done') {
      if (!pendingPromoIds.size) return send('Chưa chọn món nào. Bấm vào món để chọn, hoặc chọn "Toàn bộ quà".', promoScopeMenu());
      return openPromo(pendingPromoHours, [...pendingPromoIds]);
    }
    if (act === 'cancel') { pendingPromoPercent = 0; pendingPromoHours = 0; pendingPromoIds.clear(); pendingPromoPage = 0; return send('Đã huỷ khuyến mãi.', promoMenu()); }
    if (act === 'back') return send(`Đã chọn giảm ${pendingPromoPercent}% trong ${pendingPromoHours} giờ. Áp cho quà nào?`, promoScopeMenu());
    return send('Chọn lại.', promoScopeMenu());
  }
  if (cmd === '/promopick') {
    if (!pendingPromoPercent || !pendingPromoHours) return send('Chọn lại mức giảm và thời gian.', promoMenu());
    pendingPromoPage = Number(args[0]) || 0;
    const menu = promoPickMenu(pendingPromoPage);
    return send(menu.text, menu.markup);
  }
  if (cmd === '/promotoggle') {
    if (!pendingPromoPercent || !pendingPromoHours) return send('Chọn lại mức giảm và thời gian.', promoMenu());
    const id = clean(args[0], 80);
    if (!(data.config.rewards || []).some((r) => r.id === id)) return send('Quà không tồn tại.', promoScopeMenu());
    if (pendingPromoIds.has(id)) pendingPromoIds.delete(id); else pendingPromoIds.add(id);
    const menu = promoPickMenu(pendingPromoPage);
    return send(menu.text, menu.markup);
  }
  if (cmd === '/stoppromo') {
    const running = runningPromotions(data.config);
    if (!running.length) return send(`${promoStatus()}`, promoMenu());
    const now = Date.now();
    const target = String(args[0] || '');
    // Không nêu id -> tắt hết.
    const hit = target ? running.filter((p) => p.id === target) : running;
    if (target && !hit.length) return send(`Không thấy chương trình "${target}".\n${promoStatus()}`, promoMenu());
    for (const p of hit) p.endsAt = now;
    data.config.promotions = promotionsOf(data.config).map((p) => (hit.some((h) => h.id === p.id) ? { ...p, endsAt: now, historyAt: now } : p));
    data.config.configV++; save();
    return send(`✅ Đã tắt ${hit.length > 1 ? `${hit.length} chương trình` : `chương trình ${hit[0].id}`}. Quà về mức điểm cũ.`, promoMenu());
  }
  if (cmd === '/setrate') {
    const rate = Number(args[0]);
    if (!Number.isFinite(rate) || rate < 0.1 || rate > 10) return send('Dùng: /setrate 1.5 (0.1 đến 10)', rateMenu());
    data.config.rate = rate; data.config.configV++; save();
    return send(`Đã đổi tỉ lệ thành ${rate}✦`, rateMenu());
  }
  if (cmd === '/rewards') {
    const page = rewardPage(args[0]);
    return send(page.text, page.markup);
  }
  if (cmd === '/edit') {
    pendingEdit = null; // Huỷ chỉnh sửa (nút ↩️ Huỷ cũng đi qua đây)
    const menu = editMenu(args.join(':'));
    return menu ? send(menu.text, menu.markup) : send('Không tìm thấy quà. Bấm 🎁 Quà để xem danh sách.', kb([[btn('🎁 Quà', 'menu:rewards')]]));
  }
  if (cmd === '/editf') {
    const field = clean(args[0], 10), id = clean(args[1], 80);
    const r = data.config.rewards.find((x) => x.id === id);
    if (!r) return send('Không tìm thấy quà.', kb([[btn('🎁 Quà', 'menu:rewards')]]));
    if (!['name', 'cost', 'icon', 'stock'].includes(field)) return send('Dùng: /editf name|cost|icon|stock <mã quà>', kb([[btn('🎁 Quà', 'menu:rewards')]]));
    pendingEdit = { id, field };
    const hint = {
      name: `Gửi tên mới cho quà ${r.icon} ${r.name}:\n\nVí dụ: Tai nghe bluetooth`,
      cost: `Gửi giá mới (số ✦) cho quà ${r.icon} ${r.name} (đang ${r.cost}✦):\n\nVí dụ: 12000`,
      icon: `Gửi emoji mới cho quà ${r.icon} ${r.name}:\n\nVí dụ: 💻`,
      stock: `Gửi số lần tối đa MỖI NGƯỜI được đổi ${r.icon} ${r.name} (đang ${rewardLimit(r) ?? 'không giới hạn'}${r.limitPerUser != null || r.stock != null ? '' : ' — mặc định theo giá'}).\nGửi 0 để bỏ giới hạn.\n\nVí dụ: 3`,
    }[field];
    return send(hint, kb([[btn('↩️ Huỷ', `edit:${id}`)]]));
  }
  if (cmd === '/menuadd') return send('Chọn quà mẫu để thêm:', addMenu());
  if (cmd === '/addreward') {
    const [costRaw, icon, ...rest] = args;
    const cost = Number(costRaw), name = rest.join(' ').trim();
    if (!Number.isFinite(cost) || cost <= 0 || !cost || cost > MAX_REWARD_COST || !icon || !name) return send('Dùng: /addreward 150 🌿 Theme Bạc hà');
    data.config.rewardBacklog = Array.isArray(data.config.rewardBacklog) ? data.config.rewardBacklog : [];
    const dup = [...(data.config.rewards || []), ...data.config.rewardBacklog].find((r) => r && r.name.toLowerCase() === name.toLowerCase());
    if (dup) return send(`Đã có quà tên "${name}" rồi${dup.cost === Math.round(cost) ? ' (đúng giá này)' : ` — giá đang là ${dup.cost}✦`}.`, kb([[btn('🎁 Xem quà', 'menu:rewards')]]));
    const base = `bot-${Date.now()}`;
    let n = 1, bid = base;
    while ((data.config.rewards || []).some((r) => r && r.id === bid) || data.config.rewardBacklog.some((r) => r && r.id === bid)) bid = `${base}-${n++}`;
    const item = { id: bid, icon, name, cost: Math.round(cost), addedAt: Date.now() };
    data.config.rewardBacklog.push(item);   // vào backlog, CHƯA live — admin bấm Push mới vào danh mục
    save();
    return send(`Đã thêm ${icon} ${name} (${Math.round(cost)}✦) vào hàng chờ quà. Bấm Push trên trang quản trị để đưa vào danh mục.`, kb([[btn('🎁 Xem quà', 'menu:rewards')]]));
  }
  if (cmd === '/delreward') {
    const confirm = args.includes('!');
    const id = clean(args[0], 80);
    const r = data.config.rewards.find((x) => x.id === id);
    if (!r) return send(`Không tìm thấy quà "${id}"`, kb([[btn('🎁 Xem quà', 'menu:rewards')]]));
    if (!confirm) {
      return send(`Xoá quà ${r.icon} ${r.name} (${r.cost}✦)?\nĐơn cũ đã đổi vẫn giữ nguyên, chỉ món này không còn trong danh sách.`, kb([
        [btn('🗑 Xoá luôn', `delyes:${r.id}`)],
        [btn('↩️ Giữ lại', `edit:${r.id}`)],
      ]));
    }
    data.config.rewards = data.config.rewards.filter((x) => x.id !== r.id);
    data.config.configV++; data.config.shopV = (Number(data.config.shopV) || 1) + 1; save();
    return send(`Đã xoá quà ${r.icon} ${r.name}.`, kb([[btn('🎁 Xem quà', 'menu:rewards')]]));
  }
  if (cmd === '/refreshshop') return refreshShopForAll();
  if (cmd === '/seedhelp') {
    const ids = Object.keys(data.users || {}).slice(-6);
    const rows = ids.map((id) => [btn(`🌱 ${id}`, `seed:${id}:2`)]);
    rows.push([btn('👥 Users', 'menu:users'), btn('❔ Trợ giúp', 'menu:help')]);
    return send('🌱 Seed dữ liệu test\nDùng: /seed <userId> [1|2|3]\n1 = giàu điểm, chưa học\n2 = gần đủ: bài + thẻ + đơn (mặc định)\n3 = đủ hết: mọi bài 3 sao, đủ bộ thẻ, hộp đổi đời chưa mở\nThêm "!" để ghi đè.\n\nBấm user bên dưới để seed mức 2:', kb(rows));
  }
  if (cmd === '/seed') {
    // /seed <userId> [1|2|3] [!] — tạo user test với dữ liệu mẫu. Có "!" là ghi đè.
    const id = clean(args[0], 20);
    if (!USER_ID_RE.test(id)) return send('Dùng: /seed <userId> [1|2|3]\n1 = giàu điểm, chưa học · 2 = gần đủ (mặc định) · 3 = đủ hết.\nThêm "!" để ghi đè user đã có.', kb([[btn('👥 Users', 'menu:users')]]));
    const level = Number(args[1]) || 2;
    if (![1, 2, 3].includes(level)) return send('Mức seed chỉ là 1, 2 hoặc 3.');
    const force = args.includes('!');
    if (data.users[id] && !force) {
      return send(`User ${id} đã có dữ liệu.\nGhi đè bằng dữ liệu mẫu mức ${level}?`, kb([
        [btn('✅ Ghi đè', `seedok:${id}:${level}`)],
        [btn('↩️ Thôi', 'menu:users')],
      ]));
    }
    seedUser(data, id, level);
    save();
    const s = readState(data, id);
    return send(`🌱 Đã seed user ${id} · mức ${level}\n💎 ${s.xp}✦ · 🔥 ${s.streak} ngày · 📚 ${Object.keys(s.progress).length} bài · 🎴 ${Object.keys(s.cardCopies).length} thẻ · 🎁 ${s.redemptions.length} đơn\n\nĐăng nhập: dùng app với mã /login của ${id}, hoặc admin thấy ngay trong 👥 Users.`, kb([[btn(`👤 ${id}`, `user:${id}`)], [btn('👥 Users', 'menu:users')]]));
  }
  if (cmd === '/cheers') {
    pendingCheer = null;
    const page = /^\d{1,3}$/.test(String(args[0] || '')) ? Number(args[0]) : 0;
    const menu = cheersMenu(page);
    return send(menu.text, menu.markup);
  }
  if (cmd === '/cheeradd' || cmd === '/cheeredit') {
    const isEdit = cmd === '/cheeredit';
    const index = Number(args[0]);
    if (isEdit && (!Number.isInteger(index) || index < 0 || index >= cheersOf().length)) return send('Số thứ tự câu không đúng. Bấm 💬 Câu khích lệ để xem.');
    pendingCheer = isEdit ? { op: 'edit', index } : { op: 'add' };
    return send(isEdit ? `Gửi nội dung mới cho câu ${index + 1}:` : 'Gửi câu khích lệ mới (tối đa 160 ký tự):', kb([[btn('↩️ Huỷ', 'menu:cheers')]]));
  }
  if (cmd === '/cheerdel') {
    const index = Number(args[0]);
    let list;
    try { list = applyCheerEdit(data.config, 'del', index); } catch (err) { return send(`Chưa xoá được: ${err.message}`, kb([[btn('💬 Câu khích lệ', 'menu:cheers')]])); }
    save();
    const menu = cheersMenu(Math.floor(Math.min(index, list.length - 1) / CHEER_PAGE));
    return send(`🗑 Đã xoá câu ${index + 1}.\n\n${menu.text}`, menu.markup);
  }
  if (cmd === '/reset') { data.config = newData().config; save(); return send('Đã về cấu hình mặc định.', mainMenu()); }
  if (cmd === '/give' || cmd === '/addxp' || cmd === '/gift') {
    // /gift <userId> <điểm> [lời nhắn] — tặng kèm thông báo khích lệ khi user mở app.
    const asGift = cmd === '/gift';
    const id = clean(args[0], 20);
    const amount = Math.round(Number(args[1]));
    if (!USER_ID_RE.test(id) || !Number.isFinite(amount) || amount === 0) {
      return send('Dùng:\n/give <id> <điểm> — cộng điểm thẳng\n/gift <id> <điểm> [lời nhắn] — tặng kèm thông báo khi user mở app\nVí dụ: /gift 123456789 50 Học giỏi lắm!\nSố âm để trừ điểm.', kb([[btn('👥 Users', 'menu:users')]]));
    }
    if (Math.abs(amount) > 1e6) return send('Tối đa 1.000.000 điểm mỗi lần.');
    if (!data.users[id]) return send(`Chưa có user ${id} trong hệ thống. User phải đăng nhập app ít nhất một lần.`);
    const state = readState(data, id);
    const before = Number(state.xp || 0);
    const next = Math.max(0, Math.min(1e7, before + amount));
    state.xp = next;
    let giftNote = '';
    if (asGift && next - before > 0) {
      const g = giftPoints(state, next - before, args.slice(2).join(' '));
      giftNote = `\n🎉 Đã tạo thông báo tặng điểm (${g.amount}✦) cho user khi mở app.`;
    }
    writeState(data, id, state);
    save();
    return send(`${amount > 0 ? '➕' : '➖'} Đã ${amount > 0 ? 'cộng' : 'trừ'} ${Math.abs(amount)}✦ cho ${id}.\nSố dư mới: ${next}✦${giftNote}`, kb([[btn(`👤 ${id}`, `user:${id}`)], [btn('👥 Users', 'menu:users')]]));
  }
  if (cmd === '/notice' || cmd === '/thongbao') {
    // /notice <userId> <nội dung> — gửi thông báo hệ thống realtime tới 1 user (hàng đợi per-user).
    const id = clean(args[0], 20);
    const text = args.slice(1).join(' ').trim();
    if (!USER_ID_RE.test(id) || !text) return send('Dùng: /notice <userId> <nội dung>\nVí dụ: /notice u:quantrandev Hệ thống bồi hoàn 373 điểm nhé!', kb([[btn('👥 Users', 'menu:users')]]));
    if (!data.users[id]) return send(`Chưa có user ${id} trong hệ thống.`);
    const state = readState(data, id);
    let n;
    try { n = pushNotice(state, text); } catch (err) { return send(`Chưa gửi được: ${err.message}`); }
    writeState(data, id, state);
    save();
    return send(`📣 Đã xếp thông báo cho ${id} (${n.id}):\n“${n.text}”\nUser đang online sẽ thấy trong ~15s, offline thì lần mở sau.`, kb([[btn(`👤 ${id}`, `user:${id}`)]]));
  }
  if (cmd === '/users') {
    const users = Object.entries(data.users).map(([id, s]) => ({ id, ...readState(data, id) })).sort((a, b) => b.xp - a.xp);
    const lines = users.slice(0, 10).map((u, i) => `${i + 1}. ${u.id} — ${u.xp}✦ · ${u.streak} ngày · ${Object.keys(u.progress || {}).length} bài`);
    const rows = users.slice(0, 10).map((u) => [btn(`👤 ${u.id} · ${u.xp}✦`, `user:${u.id}`)]);
    rows.push([btn('⏳ Quà chờ', 'menu:pending')]);
    return send(`👥 ${users.length} user\n${lines.join('\n') || 'Chưa có user.'}\n\nBấm user để xem chi tiết.`, kb(rows));
  }
  if (cmd === '/user' || cmd === '/userorders') {
    const id = clean(args[0], 20);
    if (!USER_ID_RE.test(id)) return send('Dùng: /user <id>. Xem id qua /users.', kb([[btn('👥 Users', 'menu:users')]]));
    if (cmd === '/user') return send(formatUserReport(id, readState(data, id)), kb([[btn('📦 Đơn của user', `orders:${id}`)], [btn('🔄 Làm mới', `user:${id}`), btn('👥 Users', 'menu:users')]]));
    const orders = (readState(data, id).redemptions || []).slice(-20).reverse();
    const lines = orders.map((r) => `${day(r.at)} · ${r.icon || '🎁'} ${r.name || 'Quà'} · ${r.cost}✦ · ${r.rid} · ${r.fulfilled ? '✅ đã gửi' : r.sold ? '🔄 đã bán' : '⏳ chờ gửi'}`);
    return send(`🎁 Đơn của ${id}\n${lines.join('\n') || 'Chưa đổi quà.'}`, orderButtons(orders));
  }
  if (cmd === '/pending' || cmd === '/orders') {
    const all = Object.keys(data.users).flatMap((id) => (readState(data, id).redemptions || []).map((r) => ({ ...r, userId: id }))).sort((a, b) => b.at - a.at);
    const orders = cmd === '/pending' ? all.filter((r) => !r.fulfilled && !r.sold).slice(0, 20) : all.slice(0, 20);
    const lines = orders.map((r) => `${day(r.at)} · ${r.userId} · ${r.icon || '🎁'} ${r.name || 'Quà'} · ${r.cost}✦ · ${r.rid} · ${r.fulfilled ? '✅ đã gửi' : r.sold ? '🔄 đã bán' : '⏳ chờ gửi'}`);
    const heading = cmd === '/pending' ? `⏳ Quà chờ (${orders.length} gần nhất)` : `🎁 Lịch sử (${orders.length} gần nhất)`;
    return send(`${heading}\n${lines.join('\n') || 'Không có đơn.'}\n\nBấm ✅ để duyệt.`, orderButtons(orders));
  }
  if (cmd === '/done') {
    const id = clean(args[0], 20), rid = clean(args[1], 80);
    const state = readState(data, id);
    const order = (state.redemptions || []).find((r) => r.rid === rid);
    if (!USER_ID_RE.test(id) || !order) return send('Dùng: /done <userId> <orderId>. Xem /pending.');
    if (order.sold) return send(`Đơn ${rid} user đã bán lại (hoàn ${order.refund || 0}✦) — không gửi nữa.`, kb([[btn('⏳ Quà chờ', 'menu:pending')]]));
    if (order.fulfilled) return send(`Đơn ${rid} đã gửi từ ${day(order.fulfilledAt)} — không đổi.`, kb([[btn('⏳ Quà chờ', 'menu:pending')]]));
    order.fulfilled = true; order.fulfilledAt = Date.now(); writeState(data, id, state); save();
    return send(`✅ Đã đánh dấu ${order.icon || '🎁'} ${order.name || order.rewardId} cho ${id} là đã gửi.`, kb([[btn('⏳ Quà chờ', 'menu:pending')], [btn(`👤 ${id}`, `user:${id}`), btn('📦 Lịch sử', 'menu:orders')]]));
  }
  return send('Lệnh không rõ. Bấm ❔ Trợ giúp.', mainMenu());
}

async function pollTelegram() {
  const res = await fetch(`https://api.telegram.org/bot${cfg.token}/getUpdates?offset=${pollTelegram.offset || 0}&timeout=10&allowed_updates=%5B%22message%22%2C%22callback_query%22%5D`);
  const out = await res.json().catch(() => ({}));
  if (!out.ok) throw new Error(out.description || 'getUpdates failed');
  for (const u of out.result) {
    pollTelegram.offset = u.update_id + 1;
    if (u.callback_query) {
      await tg('answerCallbackQuery', { callback_query_id: u.callback_query.id, text: 'Đang xử lý...' }).catch(() => {});
      if (String(u.callback_query.message?.chat?.id) !== String(cfg.admin)) continue;
      const text = callbackText(u.callback_query.data);
      if (text) await adminCommand(text);
      continue;
    }
    const chatId = String(u.message?.chat?.id || '');
    const text = String(u.message?.text || '').trim();
    if (!text) continue;
    if (text.startsWith('/login')) {
      const code = String(randomBytes(4).readUInt32BE(0) % 1e6).padStart(6, '0');
      data.logins[code] = { user: chatId, at: Date.now() }; save();
      await tg('sendMessage', { chat_id: chatId, text: `🔑 Mã đăng nhập app: ${code}\nHết hạn sau 10 phút.` });
      continue;
    }
    if (chatId !== String(cfg.admin)) continue;
    if (pendingCheer && !text.startsWith('/')) {
      const job = pendingCheer;
      pendingCheer = null;
      try {
        const list = applyCheerEdit(data.config, job.op, job.index, text);
        save();
        const at = job.op === 'edit' ? job.index : list.length - 1;
        const menu = cheersMenu(Math.floor(at / CHEER_PAGE));
        await send(`✅ Đã lưu.\n\n${menu.text}`, menu.markup);
      } catch (err) { await send(`Chưa lưu được: ${err.message}`); }
      continue;
    }
    if (pendingEdit && !text.startsWith('/')) {
      const edit = pendingEdit;
      pendingEdit = null;
      try { await applyEdit(edit, text); } catch (err) { await send(`Chưa sửa được: ${err.message}`); }
      continue;
    }
    try { await adminCommand(text); } catch (err) { await send(`Lỗi: ${err.message}`); }
  }
}

// Access-Control-Allow-Private-Network: Chrome coi 100.64/10 (dải Tailscale) là mạng private,
// nên request từ trang public (GitHub Pages) bị chặn ngay cả khi CORS đúng. Header này là
// câu trả lời cho preflight Access-Control-Request-Private-Network. Thiếu nó: curl/mở tab trực
// tiếp vẫn 200 nhưng fetch() trong app timeout.
const corsFor = (origin) => ({ 'Access-Control-Allow-Origin': /^(https:\/\/quantran-epi\.github\.io|http:\/\/localhost(:\d+)?)$/.test(origin || '') ? origin : 'null', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Private-Network': 'true', 'Vary': 'Origin' });

// 9router trả JSON thường, đôi khi kèm "data: [DONE]" hoặc SSE từng dòng.
const pickAnswer = (raw) => {
  const text = String(raw || '').trim();
  const cut = text.indexOf('data:');
  const head = (cut > -1 ? text.slice(0, cut) : text).trim();
  try {
    const d = JSON.parse(head);
    const c = d?.choices?.[0]?.message?.content ?? d?.choices?.[0]?.delta?.content;
    if (c) return c;
  } catch { /* thử SSE bên dưới */ }
  const chunks = text.split(/\r?\n/).filter((l) => l.startsWith('data:') && !l.includes('[DONE]'));
  let acc = '';
  let last = '';
  for (const line of chunks) {
    try {
      const d = JSON.parse(line.slice(5).trim());
      const c = d?.choices?.[0]?.message?.content ?? d?.choices?.[0]?.delta?.content;
      if (c) { last = c; acc += c; }
    } catch {}
  }
  return last || acc;
};

async function askAi(prompt) {
  const res = await fetch(`${cfg.aiBase}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cfg.aiKey ? { Authorization: `Bearer ${cfg.aiKey}` } : {}) },
    body: JSON.stringify({
      model: cfg.aiModel,
      messages: [
        { role: 'system', content: 'Bạn là gia sư lớp 9 Việt Nam đang ôn thi vào lớp 10. Giải thích cặn kẽ, từng bước, dễ hiểu, dùng tiếng Việt tự nhiên. Nêu kiến thức cần dùng, lý do đáp án đúng và lý do các đáp án sai. Trả lời bằng HTML ngắn gọn: chỉ dùng <p>, <strong>, <ul>, <li>, <code>. Không dùng script, style, ảnh, link, thuộc tính, class, id. Tối đa 400 từ.' },
        { role: 'user', content: String(prompt || '').slice(0, 4000) },
      ],
      temperature: 0.3,
      max_tokens: 2000,
      // Model hay đốt hết token vào reasoning rồi trả content rỗng (lỗi 400/trống trước đây).
      reasoning_effort: 'low',
    }),
  });
  const raw = await res.text();
  if (!res.ok) throw new Error(`9router HTTP ${res.status}: ${raw.slice(0, 140)}`);
  const answer = pickAnswer(raw);
  if (!answer) throw new Error('9router không trả nội dung');
  return String(answer).slice(0, 4000);
}

const sendJson = (res, body, status, origin) => {  res.writeHead(status, { ...corsFor(origin), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

// AI kiểm 1 từ có phải từ tiếng Anh thật. Trả true/false; ném lỗi khi AI hỏng
// (route /chain dịch thành "AI đang bận" và KHÔNG trừ lượt).
const LOCAL_WORDS = (() => {
  try { return new Set(readFileSync('/usr/share/dict/words', 'utf8').toLowerCase().split('\n').map((w) => w.trim())); }
  catch { return null; }
})();
async function aiIsEnglishWord(word) {
  const w = String(word || '').toLowerCase();
  // Từ điển hệ thống (1971 Webster) chỉ dùng để ACCEPT NHANH — nó thiếu số nhiều/biến thể
  // ("apples", "happily") nên KHÔNG được dùng để từ chối; từ không có trong đó vẫn hỏi AI.
  if (LOCAL_WORDS && LOCAL_WORDS.size && LOCAL_WORDS.has(w)) return true;
  const prompt = `Is "${w}" a real English word (a common noun, verb, adjective or adverb)? Ignore names and abbreviations. Answer with JSON only, no prose: {"ok":true} or {"ok":false}`;
  const res = await fetch(`${cfg.aiBase}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cfg.aiKey ? { Authorization: `Bearer ${cfg.aiKey}` } : {}) },
    body: JSON.stringify({
      model: cfg.aiModel,
      messages: [{ role: 'system', content: 'You check English words. Reply with JSON only.' }, { role: 'user', content: prompt }],
      temperature: 0,
      // KHÔNG hạ dưới 300: model đốt token vào reasoning trước khi trả content, budget nhỏ
      // (40) làm content rỗng → "AI không trả JSON hợp lệ" (đã gặp 2026-12-12).
      max_tokens: 300,
      reasoning_effort: 'low',
    }),
    signal: AbortSignal.timeout(12_000),
  });
  const raw = await res.text();
  if (!res.ok) throw new Error(`AI HTTP ${res.status}`);
  const text = pickAnswer(raw) || '';
  const m = text.match(/"ok"\s*:\s*(true|false)/i);
  if (!m) throw new Error('AI không trả JSON hợp lệ');
  return m[1].toLowerCase() === 'true';
}
// AI chọn 1 từ nối tiếp khi đến lượt nó. Không tìm ra từ hợp lệ -> trả null (AI bí),
// `aiTurn` sẽ bỏ lượt AI và trả lại lượt user. Ném lỗi khi AI hỏng (không phạt user).
async function aiPickWord(letter, used, history = new Set()) {
  const tried = new Set();
  // Hỏi tối đa 3 lượt: model đôi khi ra từ sai chữ cái / từ đã dùng / từ không thật.
  for (let attempt = 0; attempt < 3; attempt++) {
    const avoid = [...used, ...tried].slice(-40).join(', ');
    // Từ user đã gặp ở các lượt trước: chỉ để NHẮC, không chặn (chain chỉ hạn chế trùng).
    const old = [...history].filter((w) => !used.has(w)).slice(-30);
    const seenHint = old.length ? ` Avoid words the player already saw if you can: ${old.join(', ')}.` : '';
    const prompt = `Word chain game. The current word ends with "${letter}". Reply with ONE common English word starting with "${letter}" that is NOT in this list: ${avoid || '(none)'}.${seenHint} JSON only, no prose: {"word":"..."}`;
    const res = await fetch(`${cfg.aiBase}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(cfg.aiKey ? { Authorization: `Bearer ${cfg.aiKey}` } : {}) },
      body: JSON.stringify({
        model: cfg.aiModel,
        messages: [{ role: 'system', content: 'You play a word chain game. Reply with JSON only.' }, { role: 'user', content: prompt }],
        temperature: 0.6,
        max_tokens: 300,
        reasoning_effort: 'low',
      }),
      signal: AbortSignal.timeout(12_000),
    });
    const raw = await res.text();
    if (!res.ok) throw new Error(`AI HTTP ${res.status}`);
    const text = pickAnswer(raw) || '';
    const m = text.match(/"word"\s*:\s*"([a-zA-Z]{2,20})"/);
    if (!m) continue;
    const w = m[1].toLowerCase();
    tried.add(w);
    // Chỉ nhận từ đúng chữ cái + chưa dùng + CÓ trong từ điển hệ thống (nếu có từ điển).
    // Từ ngoài từ điển vẫn cho qua — AI đã tự sinh nên không cần hỏi lại chính nó.
    // Thứ tự quan trọng: từ trùng bị loại NGAY, không tính là "đã thử" — nếu tính thì
    // 3 lượt thử bị đốt bởi chính model lặp lại từ của user.
    if (used.has(w)) continue;
    if (w[0] !== letter) continue;
    return w;
  }
  // AI hết ứng viên (hoặc model lặp mãi): lấy từ CÙNG chữ cái từ từ điển hệ thống.
  // Vẫn loại từ đã dùng trong lượt + từ đã thử, nên KHÔNG BAO GIỜ lặp.
  if (LOCAL_WORDS && LOCAL_WORDS.size) {
    const cands = [];
    for (const w of LOCAL_WORDS) if (w.length >= 2 && w.length <= 20 && w[0] === letter && !used.has(w) && !tried.has(w)) cands.push(w);
    if (cands.length) return cands[Math.floor(Math.random() * cands.length)];
  }
  // Hết đường: null = AI chịu thua (user thắng). Không bao giờ trả từ đã dùng.
  return null;
}
// Backup data.json về Telegram theo định kỳ; bản local giữ 24 bản mới nhất.
const backup = createBackup({ data, save, sendDocument, dir: join(here, '..', 'backups') });
// Presence: file riêng, ghi gộp 30s, KHÔNG vào data.json và KHÔNG vào backup Telegram.
const presence = createPresence(join(here, 'presence.json'));
// Báo admin qua Telegram khi có user MỚI ONLINE (mở phiên). Mỗi phiên báo 1 lần — không
// phải mỗi ping 15s. Bỏ qua quantrandev (user chính của sếp, tự vào app liên tục thì báo
// làm gì); VẪN báo zouk_ (sếp chốt nguyên văn 2026-12-13: "không tính quantrandev").
// Muốn loại cả zouk_ thì thêm vào Set dưới — đó là thay đổi 1 dòng.
const PRESENCE_EXCLUDE = new Set(['u:quantrandev']);
// Báo Telegram mỗi lần u:zouk_ ĐƯỢC CỘNG ĐIỂM (sếp 2026-12-13). Chỉ user đó, chỉ delta>0,
// gộp 5s để 1 action cộng nhiều nguồn ra 1 tin; fail-closed không làm hỏng request.
const xpNotify = createXpNotifier({ send: (text) => send(text) });   // send đã async: không await, không chặn luồng cộng điểm
const noteXp = (userId, before, out, action) => {
  try {
    if (userId !== NOTIFY_USER || out?.duplicate) return;
    const after = Number(out?.state?.xp);
    if (!Number.isFinite(after)) return;
    const delta = Math.round(after - Number(before || 0));
    if (delta <= 0) return;
    xpNotify.add({ userId, delta, total: after, type: String(action?.type || ''), stepId: String(action?.stepId || '') });
  } catch { /* fail-closed */ }
};
// 12 Đêm: chốt credit đêm 12 khi tới 21:00 24/12 VN (sếp chốt 951667298). Lazy-check ở
// state/ping/action + timer đặt đúng mốc → user offline lúc 21:00 vẫn được cộng khi mở
// app sau (hoặc bởi timer nếu server đang chạy). Idempotent: pending=false sau lần cộng.
const settleWinter12 = (userId) => {
  try {
    const st = readState(data, userId);
    const before = Number(st.xp) || 0;
    const r = settleWinterCredit(data, userId, st);
    if (r.changed) {
      writeState(data, userId, st);
      if (r.gained > 0) noteXp(userId, before, { state: st }, { type: 'winter12' });
      save();
    }
  } catch { /* credit lỗi không được làm hỏng request user */ }
};
// Thẻ giữ streak: tiêu lazy 1 thẻ/ngày không học (state/ping/action). Idempotent, không đụng ngày đã học.
const settleCards = (userId) => {
  try {
    const st = readState(data, userId);
    const r = settleStreakCards(st, userId);
    if (r.changed) { writeState(data, userId, st); save(); }
  } catch { /* lỗi thẻ không được làm hỏng request user */ }
};
const scheduleWinterCredit = (userId, at) => {
  const delay = at - Date.now();
  if (delay <= 0) { settleWinter12(userId); return; }
  const t = setTimeout(() => {
    settleWinter12(userId);
    const due = winterCreditDueAt(readState(data, userId));
    if (due) scheduleWinterCredit(userId, due);   // bắn sớm do jitter thì hẹn lại
  }, Math.min(delay, 2147483000));
  if (t && typeof t.unref === 'function') t.unref();
};
for (const uid of Object.keys(data.users || {})) {
  try { const due = winterCreditDueAt(readState(data, uid)); if (due) scheduleWinterCredit(uid, due); } catch { /* bỏ qua */ }
}
const PRESENCE_SILENT_MS = 10 * 60_000;   // vừa báo thì im 10 phút, tránh báo dồn khi mạng chập
const lastPresenceNotice = new Map();
// Fail-closed: gọi từ touch() KHÔNG await — lỗi Telegram/đĩa không được làm hỏng luồng ping.
const notePresence = (userId) => {
  try {
    if (!userId || PRESENCE_EXCLUDE.has(userId)) return;
    const now = Date.now();
    if (now - (lastPresenceNotice.get(userId) || 0) < PRESENCE_SILENT_MS) return;
    lastPresenceNotice.set(userId, now);
    send(`🟢 User online\n${userId}\nLúc: ${new Date(now).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`)
      .catch(() => {});
  } catch { /* không để presence làm hỏng request */ }
};
// Lịch sử làm bài (đáp án từng câu) cho admin trace: JSONL riêng, nối thêm 1 dòng/lượt.
// Không vào data.json (file đó backup lên Telegram, thêm vào là phình nhanh).
const lessonLog = createLessonLog(process.env.LESSON_LOG || join(here, 'lessons.jsonl'));
// Trace chi tiết thời gian từng câu/từng đêm (JSONL theo ngày VN, ngoài data.json).
// Ghi lỗi không bao giờ làm fail luồng chơi (try/catch + add() tự nuốt).
const traceLog = createTraceLog(process.env.TRACE_LOG_DIR || join(here, 'traces'));
// Nhật ký /ask (mỗi lần gọi AI, kể cả lỗi/chặn tần suất) + sự kiện UI (visibility/focus/blur/pagehide/quiz-exit/resubmit).
const askLog = createTraceLog(process.env.ASK_LOG_DIR || join(here, 'asks'));
const uiLog = createTraceLog(process.env.UI_LOG_DIR || join(here, 'ui-events'));
// Trang quản trị dùng chung send/readState/activePromo. Mã OTP gửi qua chính bot này.
const admin = createAdmin({ data, save, send, readState, activePromo, adminDir: join(here, '..', 'admin'), backup, presence, lessonLog });

// Server chỉ nghe 127.0.0.1 nên request vào chỉ có thể từ Funnel; Funnel gắn IP thật vào x-forwarded-for.
// Funnel append IP thật vào cuối XFF, nên lấy phần tử cuối — phần đầu do client tự đặt (giả mạo được).
const clientIp = (req) => {
  const parts = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
  const raw = (parts.at(-1) || String(req.socket.remoteAddress || '')).replace(/^::ffff:/, '');
  // Chỉ giữ ký tự an toàn làm object key, tránh __proto__/constructor.
  return /^[0-9a-fA-F.:]{3,64}$/.test(raw) ? raw : 'unknown';
};
// Dọn idem/loginFails cũ để file không phình; gọi mỗi 10 phút.
const pruneState = () => {
  const now = Date.now();
  for (const [k, v] of Object.entries(data.idem || {})) { const at = typeof v === 'number' ? v : v?.at; if (!at || now - at > 6 * 3600_000) delete data.idem[k]; }
  for (const [k, r] of Object.entries(data.loginFails || {})) if (!r || now - r.at > 15 * 60_000) delete data.loginFails[k];
  for (const [k, s] of Object.entries(data.sessions || {})) if (!s || now - s.at > 30 * 864e5) delete data.sessions[k];
  for (const [k, hits] of Object.entries(data.askHits || {})) {
    const keep = (hits || []).filter((t) => now - t < 60_000);
    if (keep.length) data.askHits[k] = keep; else delete data.askHits[k];
  }
};
setInterval(() => { pruneState(); save(); }, 10 * 60_000).unref();
const loginBlocked = (ip) => {
  const rec = data.loginFails[ip];
  return !!(rec && Date.now() - rec.at < 15 * 60_000 && rec.n >= 10);
};
const noteLoginFail = (ip) => {
  const rec = data.loginFails[ip];
  data.loginFails[ip] = !rec || Date.now() - rec.at > 15 * 60_000 ? { n: 1, at: Date.now() } : { n: rec.n + 1, at: Date.now() };
};
// Chặn dò username: đăng ký sai định dạng nhiều lần trong 15 phút.
const registerBlocked = (ip) => loginBlocked(ip);
const noteRegisterFail = (ip) => noteLoginFail(ip);

createServer(async (req, res) => {
  const origin = req.headers.origin || '';
  const url = new URL(req.url, 'http://localhost');
  // Trang quản trị: /admin* đi vào module riêng, không đi qua CORS của app (app không gọi được).
  if (url.pathname === '/admin' || url.pathname.startsWith('/admin/') || url.pathname === '/robots.txt') {
    if (req.method === 'GET') return admin.get(req, res, url);
    if (req.method === 'POST') {
      let raw = '';
      try {
        raw = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => { req.destroy(); reject(new Error('timeout')); }, 10_000);
          req.on('data', (c) => { raw += c; if (raw.length > 32 * 1024) { clearTimeout(timer); req.destroy(); reject(new Error('large')); } });
          req.on('end', () => { clearTimeout(timer); resolve(raw); });
          req.on('error', reject);
        });
      } catch { res.writeHead(413).end(); return; }
      let parsed = null;
      try { parsed = JSON.parse(raw || '{}'); } catch {}
      return admin.post(req, res, url, parsed);
    }
    return res.writeHead(404, { 'Cache-Control': 'no-store' }).end();
  }
  if (req.method === 'OPTIONS') return res.writeHead(204, corsFor(origin)).end();
  if (req.method === 'GET') {
    if (url.pathname === '/content/manifest') {
      const items = [];
      for (const grade of readdirSync(contentDir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
        for (const file of readdirSync(join(contentDir, grade.name)).filter((f) => f.endsWith('.json'))) {
          const key = `${grade.name}:${file.replace(/\.json$/, '')}`;
          const doc = JSON.parse(readFileSync(join(contentDir, grade.name, file), 'utf8'));
          items.push({ key, grade: grade.name, subject: doc.subject, version: doc.version || '0' });
        }
      }
      items.sort((a, b) => a.key.localeCompare(b.key));
      return sendJson(res, { ok: true, version: items.map((i) => `${i.key}:${i.version}`).join('|') || '0', items }, 200, origin);
    }
    const m = url.pathname.match(/^\/content\/([a-z0-9-]+):([a-z0-9-]+)$/);
    if (m) {
      const file = join(contentDir, m[1], `${m[2]}.json`);
      if (!existsSync(file)) return sendJson(res, { ok: false, error: 'content not found' }, 404, origin);
      return sendJson(res, JSON.parse(readFileSync(file, 'utf8')), 200, origin);
    }
    return res.writeHead(404, corsFor(origin)).end('not found');
  }
  if (req.method !== 'POST') return res.writeHead(405, corsFor(origin)).end('method not allowed');
  let body;
  const MAX_BODY = 64 * 1024;
  try {
    body = JSON.parse(await new Promise((resolve, reject) => {
      let s = '';
      const timer = setTimeout(() => { req.destroy(); reject(new Error('timeout')); }, 10_000);
      req.on('data', (c) => {
        s += c;
        if (s.length > MAX_BODY) { clearTimeout(timer); req.destroy(); reject(new Error('body too large')); }
      });
      req.on('end', () => { clearTimeout(timer); resolve(s); });
      req.on('error', (err) => { clearTimeout(timer); reject(err); });
    }));
  } catch { return res.writeHead(413, corsFor(origin)).end('payload too large'); }
  if (!body || typeof body !== 'object') return res.writeHead(400, corsFor(origin)).end('bad json');

  const sessionUser = () => {
    const token = clean(body?.token, 64);
    const entry = data.sessions[token];
    return entry && Date.now() - entry.at < 30 * 864e5 ? entry.user : '';
  };

  if (url.pathname === '/ask') {
    const askUser = sessionUser();
    if (!askUser) return sendJson(res, { ok: false, error: 'Chưa đăng nhập' }, 401, origin);
    const now = Date.now();
    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    const qid = clean(body.qid, 80);
    const logAsk = (ok, extra = {}) => { try { askLog.add({ type: 'ask', at: now, ms: Date.now() - now, userId: askUser, qid, ok, promptLen: prompt.length, prompt: prompt.slice(0, 600), ...extra }); } catch { /* log lỗi không ảnh hưởng trả lời */ } };
    const hits = (data.askHits[askUser] || []).filter((t) => now - t < 60_000);
    if (hits.length >= 5) { logAsk(false, { error: 'rate-limit' }); return sendJson(res, { ok: false, error: 'Hỏi AI quá nhanh, chờ chút nhé' }, 429, origin); }
    data.askHits[askUser] = [...hits, now];
    try { const answer = await askAi(prompt); logAsk(true); return sendJson(res, { ok: true, answer }, 200, origin); }
    catch (err) { logAsk(false, { error: String(err.message || err).slice(0, 200) }); return sendJson(res, { ok: false, error: err.message }, 400, origin); }
  }

  if (url.pathname === '/minigames') {
    // Danh sách minigame + lịch mở. Client KHÔNG hard-code lịch; ngoài lịch vẫn liệt kê
    // (disabled + lý do) để user biết khi nào mở.
    const minUser = sessionUser();
    const now = Date.now();
    const st = minUser ? readState(data, minUser) : null;
    const list = MINIGAMES.map((g) => {
      const days = scheduleOf(data.config, g.id);
      const open = isOpenToday(data.config, g.id, now);
      return {
        id: g.id, name: g.name, icon: g.icon, desc: g.desc, daily: g.daily,
        days, schedule: scheduleLabel(days), open,
        nextOpen: open ? 'hôm nay' : nextOpenLabel(days, now),
        turnsLeft: st ? (g.id === 'chain' ? turnsLeft(st, now) : g.id === ALGEBRA_ID ? algTurnsLeft(st, now) : turnsLeftOf(st, g.id, now)) : null,
        // Lời mời admin push cho CHÍNH user này (chưa xem). Fail-closed: không có = null.
        invite: st && st.miniInvites && st.miniInvites[g.id] && st.miniInvites[g.id].seen === false
          ? { at: st.miniInvites[g.id].at } : null,
      };
    });
    return sendJson(res, { ok: true, games: list, cards: st ? cardsOf(st) : 0, now }, 200, origin);
  }

  if (url.pathname === '/chain') {
    // Nối từ tiếng Anh. Lượt + chuỗi + hạn giờ ở server; client chỉ gửi từng từ.
    // Trừ lượt NGAY LÚC BẮT ĐẦU (thắng hay thua đều mất) — không thể đóng app để né thua.
    const chainUser = sessionUser();
    if (!chainUser) return sendJson(res, { ok: false, error: 'Chưa đăng nhập' }, 401, origin);
    const now = Date.now();
    const hits = (data.askHits[chainUser] || []).filter((t) => now - t < 60_000);
    if (hits.length >= 30) return sendJson(res, { ok: false, error: 'Chậm chút nhé — bạn nối hơi nhanh' }, 429, origin);
    data.askHits[chainUser] = [...hits, now];
    const st = readState(data, chainUser);
    const op = clean(body.op, 10);
    try {
      // Lượt còn sống: mọi request trong lượt đều chạm seenAt (server không track giờ
      // chơi, chỉ dọn lượt bị bỏ treo quá CHAIN_IDLE_MS — F5 không treo lượt vô hạn).
      if (op !== 'start') touchRun(st, now);
      // Lịch mở do SERVER quyết: ngoài lịch thì chặn cả start lẫn link, không chỉ ẩn nút.
      if ((op === 'start' || op === 'link') && !isOpenToday(data.config, 'chain', now)) {
        return sendJson(res, { ok: false, code: 'closed', error: scheduleLabel(scheduleOf(data.config, 'chain')) ? `Game chỉ mở ${scheduleLabel(scheduleOf(data.config, 'chain'))}` : 'Game chưa có lịch mở', turnsLeft: turnsLeft(st, now) }, 403, origin);
      }
      if (op === 'state') {
        // Đồng hồ client chạy hết rồi hỏi lại: dọn lượt quá hạn ở server để `last` có số từ,
        // màn kết thúc không hiện 0/0 (không đụng lượt còn hạn hay lượt AI).
        if (expireRun(st, now)) { writeState(data, chainUser, st); save(); }
        return sendJson(res, { ok: true, ...chainForClient(st, now), cards: cardsOf(st), now }, 200, origin);
      }
      if (op === 'start') {
        // withCard: hết lượt ngày thì server tiêu 1 thẻ cho đúng lượt này.
        const before = cardsOf(st);
        const { run, resumed, card } = startRun(st, clean(body.level, 10), now, { withCard: body.withCard === true });
        const spent = before !== cardsOf(st);
        if (spent) logCards(data, chainUser, -1, cardsOf(st), 'Tiêu thẻ: Nối từ tiếng Anh');
        writeState(data, chainUser, st);
        save();
        // AI mở màn: trả chuỗi (1 từ của AI) để client vẽ ngay.
        return sendJson(res, { ok: true, resumed, run: chainForClient(st, now).run, turnsLeft: turnsLeft(st, now), cards: cardsOf(st), card, cardSpent: spent, now }, 200, origin);
      }
      // Cửa thắng DUY NHẤT: user đủ từ, hoặc AI chịu thua. Cộng điểm một lần, ghi sổ cái.
      // run đã bị clear trong cả hai nhánh nên gọi lại không cộng đôi (idempotent).
      const awardWin = (w) => {
        const rate = typeof data.config.rate === 'number' ? data.config.rate : 1;
        const gained = Math.round(w.gained * rate);
        const xpBefore = Math.round(Number(st.xp) || 0);
        st.xp = Math.min(1e7, Math.max(0, xpBefore + gained));
        logPoints(data, chainUser, 'chain', gained, st.xp, `Nối từ — ${w.level} ${w.userWords} từ${w.aiGaveUp ? ' (AI chịu thua)' : ''}`);
        noteXp(chainUser, xpBefore, { state: st }, { type: 'chain' });
        return { ...w, gained, xp: st.xp };
      };
      if (op === 'link') {
        // 1 lượt user -> kiểm -> 1 lượt AI -> trả chuỗi. Từ + hạn giờ nằm ở server.
        const u = await userTurn(st, body.word, aiIsEnglishWord, () => Date.now());
        if (u.won) {
          const out = awardWin(u);
          writeState(data, chainUser, st);
          save();
          return sendJson(res, { ok: true, ...out, ...chainForClient(st, now), turnsLeft: turnsLeft(st, now), now }, 200, origin);
        }
        // Chưa thắng -> đến lượt AI. AI không tìm được từ = AI CHỊU THUA, user thắng luôn.
        const a = await aiTurn(st, aiPickWord, () => Date.now());
        const out = a.aiGaveUp ? awardWin(a) : a;
        writeState(data, chainUser, st);
        save();
        // `now` phải lấy SAU khi AI trả lời: deadlineAt của lượt user mới được chốt ở đó.
        // Dùng `now` cũ (đầu request) làm client tưởng đồng hồ đã trôi đúng thời gian AI
        // nghĩ → hiện ít giây hơn thực tế và báo hết giờ sớm.
        const now1 = Date.now();
        return sendJson(res, { ok: true, ...u, ai: out, won: !!a.aiGaveUp, aiGaveUp: !!a.aiGaveUp, gained: out.gained || 0, xp: st.xp, ...chainForClient(st, now1), turnsLeft: turnsLeft(st, now1), now: now1 }, 200, origin);
      }
      if (op === 'ai') {
        // Thử lại lượt AI (AI lỗi trước đó). Không đụng lượt chơi của user.
        const a = await aiTurn(st, aiPickWord, () => Date.now());
        const out = a.aiGaveUp ? awardWin(a) : a;
        writeState(data, chainUser, st);
        save();
        const now2 = Date.now();
        return sendJson(res, { ok: true, ai: out, won: !!a.aiGaveUp, aiGaveUp: !!a.aiGaveUp, gained: out.gained || 0, xp: st.xp, ...chainForClient(st, now2), turnsLeft: turnsLeft(st, now2), now: now2 }, 200, origin);
      }
      if (op === 'timeout') {
        // Đồng hồ ở CLIENT: nó tự biết hết giờ và gọi op này. Server KHÔNG kiểm giờ,
        // chỉ đóng lượt (giữ số từ cho màn kết thúc) và trả trạng thái.
        const tNow = Date.now();
        endRun(st, tNow, 'timeout'); writeState(data, chainUser, st);
        save();
        return sendJson(res, { ok: true, turnsLeft: turnsLeft(st, tNow), ...chainForClient(st, tNow) }, 200, origin);
      }
      if (op === 'giveUp') {
        // Dùng endRun (không phải gán run=null) để màn kết thúc còn biết số từ đã nối.
        endRun(st, now, 'giveup'); writeState(data, chainUser, st);
        save();
        return sendJson(res, { ok: true, turnsLeft: turnsLeft(st, now), ...chainForClient(st, now) }, 200, origin);
      }
      return sendJson(res, { ok: false, error: 'Thao tác không hợp lệ' }, 400, origin);
    } catch (err) {
      // Lỗi luật chơi: trả câu tiếng Việt + mã để UI phân biệt "AI bận" với "sai từ".
      // KHÔNG kèm msLeft: đồng hồ ở client, server không track giờ. Chỉ kèm turnMs để
      // client resume đúng ngân sách mức.
      const errNow = Date.now();
      // HOÀN LƯỢT: op 'start' đã trừ lượt rồi mới gặp lỗi (AI mở màn hỏng, data lỗi) thì
      // user chưa chơi được gì — trả lại lượt, đừng để mất oan vì server.
      if (op === 'start' && st.chain && st.chain.run && !st.chain.run.card && !Number(st.chain.run.userWords)) {
        endRun(st, errNow, 'giveup');
      }
      writeState(data, chainUser, st);
      const runNow = chainForClient(st, errNow).run;
      const extra = { turnMs: runNow ? runNow.turnMs : 0, turnsLeft: turnsLeft(st, errNow) };
      if (err?.code === 'ai') return sendJson(res, { ok: false, code: 'ai', error: err.message, retry: true, ...extra }, 200, origin);
      return sendJson(res, { ok: false, code: err?.code || '', error: err.message, ...extra }, 400, origin);
    }
  }

  const extraHint = (g, v) => g === 'wordfill' ? `${v.len[0]}–${v.len[1]} chữ · mở ${v.reveal} chữ · ${Math.round(v.ms / 1000)} giây mỗi từ`
    : g === 'listen' ? `${v.options} lựa chọn · ${Math.round(v.ms / 1000)} giây mỗi câu`
      : `${v.len[0]}–${v.len[1]} chữ · ${Math.round(v.ms / 1000)} giây mỗi từ${v.len[0] > 4 ? ' · 1 gợi ý mỗi câu' : ' · từ 4 chữ không gợi ý'}`;

  if (url.pathname === '/mini') {
    // 3 game mới (wordfill, listen, scramble). Cùng luật hạ tầng với /chain: trừ lượt lúc
    // start, hạn chốt tại lúc NHẬN request, lịch mở do server quyết, thắng cộng điểm 1 lần.
    const mUser = sessionUser();
    if (!mUser) return sendJson(res, { ok: false, error: 'Chưa đăng nhập' }, 401, origin);
    const now = Date.now();
    const game = clean(body.op ? body.game : '', 12);
    const op = clean(body.op, 10);
    if (!GAMES[game]) return sendJson(res, { ok: false, error: 'Game không hợp lệ' }, 400, origin);
    const hits = (data.askHits[mUser] || []).filter((t) => now - t < 60_000);
    if (hits.length >= 40) return sendJson(res, { ok: false, error: 'Chậm chút nhé — bạn bấm hơi nhanh' }, 429, origin);
    data.askHits[mUser] = [...hits, now];
    const mst = readState(data, mUser);
    const cfgOpen = () => isOpenToday(data.config, game, now);
    const award = (w) => {
      const rate = typeof data.config.rate === 'number' ? data.config.rate : 1;
      const gained = Math.round(w.gained * rate);
      const xpBefore = Math.round(Number(mst.xp) || 0);
      mst.xp = Math.min(1e7, Math.max(0, xpBefore + gained));
      logPoints(data, mUser, game, gained, mst.xp, `${GAMES[game].name} — ${w.level} ${w.rounds} từ`);
      noteXp(mUser, xpBefore, { state: mst }, { type: game });
      return { ...w, gained, xp: mst.xp };
    };
    // KHÔNG gửi đáp án xuống client với game gõ/xếp (chỉ gửi mặt nạ). Game nghe buộc phải
    // gửi từ để trình duyệt đọc — giới hạn đã biết, chấp nhận vì đây là game học.
    const publicRound = (r) => {
      if (!r) return null;
      const { word, ...rest } = r;
      return game === 'listen' ? r : rest;
    };
    const view = (r, extra) => ({
      ok: true,
      game,
      turnsLeft: turnsLeftOf(mst, game, now),
      cards: cardsOf(mst),
      msLeft: msLeft(r, now),
      deadlineAt: r ? Number(r.deadlineAt) : 0,
      now,
      run: r ? { id: r.id, level: r.level, idx: r.idx, rounds: r.rounds.length } : null,
      round: publicRound(r ? r.rounds[r.idx] : null),
      ...extra,
    });
    try {
      if (op === 'state') {
        const lv = GAMES[game].levels;
        const levels = Object.fromEntries(Object.entries(lv).map(([k, v]) => [k, {
          name: v.name, points: v.points,
          blurb: extraHint(game, v),
        }]));
        const r = gameOf(mst, game, now).run;
        if (!r) return sendJson(res, { ok: true, game, turnsLeft: turnsLeftOf(mst, game, now), cards: cardsOf(mst), levels, intro: GAMES[game].desc }, 200, origin);
        if (r && now > Number(r.deadlineAt)) { giveUp(mst, game, now); writeState(data, mUser, mst); save(); return sendJson(res, { ...view(null), expired: true }, 200, origin); }
        return sendJson(res, view(r), 200, origin);
      }
      if (op === 'start' || op === 'answer' || op === 'hint') {
        const label = scheduleLabel(scheduleOf(data.config, game));
        if (!cfgOpen()) return sendJson(res, { ok: false, code: 'closed', error: label ? `Game chỉ mở ${label}` : 'Game chưa có lịch mở', turnsLeft: turnsLeftOf(mst, game, now), cards: cardsOf(mst) }, 403, origin);
      }
      if (op === 'start') {
        // withCard: server tự kiểm hết lượt + trừ đúng 1 thẻ; client không khai được gì.
        const before = cardsOf(mst);
        const { run, resumed, card } = startGame(mst, game, clean(body.level, 10), now, { withCard: body.withCard === true });
        const spent = before !== cardsOf(mst);
        if (spent) logCards(data, mUser, -1, cardsOf(mst), `Tiêu thẻ: ${GAMES[game].name}`);
        writeState(data, mUser, mst); save();
        return sendJson(res, { ...view(run), resumed, card, cardSpent: spent }, 200, origin);
      }
      if (op === 'hint') {
        let round = null;
        const xpBefore = Math.round(Number(mst.xp) || 0);
        try { round = useHint(mst, game, now, body.paid === true); }
        // view() có ok:true — rải trước rồi mới tới ok:false, không thì lỗi thành công.
        catch (e) { return sendJson(res, { ...view(gameOf(mst, game, now).run), ok: false, code: e.code || 'hint', error: e.message, xp: xpBefore }, 400, origin); }
        // Trả điểm: ghi sổ cái để tab Điểm admin thấy (-5 mỗi gợi ý mua).
        const spent = xpBefore - Math.round(Number(mst.xp) || 0);
        if (spent > 0) logPoints(data, mUser, 'hint', -spent, mst.xp, `Mua gợi ý — ${GAMES[game].name}`);
        writeState(data, mUser, mst); save();
        if (!round) return sendJson(res, { ...view(gameOf(mst, game, now).run), ok: false, code: 'hint', error: 'Câu này đã dùng gợi ý rồi' }, 400, origin);
        const r2 = gameOf(mst, game, now).run;
        return sendJson(res, view(r2, { xp: mst.xp }), 200, origin);
      }
      if (op === 'answer') {
        const out = submit(mst, game, body.value, now);
        if (out.won) { const w = award(out); writeState(data, mUser, mst); save(); return sendJson(res, { ...view(null), ...w }, 200, origin); }
        writeState(data, mUser, mst); save();
        return sendJson(res, view(gameOf(mst, game, now).run, out), 200, origin);
      }
      if (op === 'giveUp') {
        giveUp(mst, game, now); writeState(data, mUser, mst); save();
        return sendJson(res, { ok: true, turnsLeft: turnsLeftOf(mst, game, now) }, 200, origin);
      }
      return sendJson(res, { ok: false, error: 'Thao tác không hợp lệ' }, 400, origin);
    } catch (err) {
      writeState(data, mUser, mst); save();
      return sendJson(res, { ok: false, code: err?.code || '', error: err.message, turnsLeft: turnsLeftOf(mst, game, now), cards: cardsOf(mst) }, err?.code === 'timeout' ? 200 : 400, origin);
    }
  }

  if (url.pathname === '/algebra') {
    // "Đại số tương tác": đề + đáp án do server sinh và giữ; client chỉ nhận mặt nạ.
    // Trừ lượt lúc start, hạn chốt tại lúc NHẬN request; game KHÔNG có gợi ý (sếp chốt).
    const aUser = sessionUser();
    if (!aUser) return sendJson(res, { ok: false, error: 'Chưa đăng nhập' }, 401, origin);
    const now = Date.now();
    const hits = (data.askHits[aUser] || []).filter((t) => now - t < 60_000);
    if (hits.length >= 30) return sendJson(res, { ok: false, error: 'Chậm chút nhé — bạn bấm hơi nhanh' }, 429, origin);
    data.askHits[aUser] = [...hits, now];
    const st = readState(data, aUser);
    const op = clean(body.op, 10);
    const days = scheduleOf(data.config, ALGEBRA_ID);
    const open = isOpenToday(data.config, ALGEBRA_ID, now);
    const view = (run, extra) => ({
      ...extra,
      ok: true,
      turnsLeft: algTurnsLeft(st, now),
      cards: cardsOf(st),
      msLeft: algMsLeft(run, now),
      // Ngân sách của CÂU HIỆN TẠI (hệ PT +30s). Thiếu số này thì vòng đồng hồ ở client
      // tính theo mức nên bị đứng 100% suốt 30 giây đầu của câu hệ phương trình.
      budgetMs: run ? algMsFor(run.level, run.rounds[run.idx] && run.rounds[run.idx].type) : 0,
      deadlineAt: run ? Number(run.deadlineAt) : 0,
      now,
      run: run ? { id: run.id, level: run.level, idx: run.idx, rounds: run.rounds.length } : null,
      round: algPublicRound(run ? run.rounds[run.idx] : null),
    });
    try {
      if (op === 'state') {
        const r = algebraOf(st, now).run;
        if (r && now > Number(r.deadlineAt)) { algGiveUp(st, now); writeState(data, aUser, st); save(); return sendJson(res, { ...view(null), expired: true, open, days, schedule: scheduleLabel(days) }, 200, origin); }
        return sendJson(res, { ...view(r), open, days, schedule: scheduleLabel(days), nextOpen: open ? 'hôm nay' : nextOpenLabel(days, now),
          levels: Object.fromEntries(Object.entries(ALG_LEVELS).map(([k, v]) => [k, { name: v.name, points: v.points, ms: v.ms, rounds: v.rounds, blurb: `${v.rounds} câu · ${Math.round(v.ms / 1000)} giây mỗi câu` }])) }, 200, origin);
      }
      if (op === 'start' || op === 'answer') {
        if (!open) return sendJson(res, { ok: false, code: 'closed', error: days.length ? `Game chỉ mở ${scheduleLabel(days)}` : 'Game chưa có lịch mở', turnsLeft: algTurnsLeft(st, now), cards: cardsOf(st) }, 403, origin);
      }
      if (op === 'start') {
        const before = cardsOf(st);
        const { run, resumed, card } = algStart(st, clean(body.level, 10), now, { withCard: body.withCard === true, userId: aUser, takeCard: (s) => { if (cardsOf(s) <= 0) { const e = new Error('Bạn chưa có thẻ. Hoàn thành nhiệm vụ để kiếm thêm.'); e.code = 'nocards'; throw e; } s.cards = cardsOf(s) - 1; } });
        const spent = before !== cardsOf(st);
        if (spent) logCards(data, aUser, -1, cardsOf(st), 'Tiêu thẻ: Đại số tương tác');
        writeState(data, aUser, st); save();
        return sendJson(res, { ...view(run), resumed, card, cardSpent: spent, open }, 200, origin);
      }
      if (op === 'answer') {
        const out = algSubmit(st, body.payload, now);
        if (out.won) {
          const rate = typeof data.config.rate === 'number' ? data.config.rate : 1;
          const gained = Math.round(out.gained * rate);
          const xpBefore = Math.round(Number(st.xp) || 0);
          st.xp = Math.min(1e7, Math.max(0, xpBefore + gained));
          logPoints(data, aUser, ALGEBRA_ID, gained, st.xp, `Đại số tương tác — ${out.level} ${out.rounds} câu`);
          noteXp(aUser, xpBefore, { state: st }, { type: 'algebra' });
          writeState(data, aUser, st); save();
          return sendJson(res, { ...view(null, out), gained, xp: st.xp }, 200, origin);
        }
        writeState(data, aUser, st); save();
        return sendJson(res, view(algebraOf(st, now).run, out), 200, origin);
      }
      if (op === 'giveUp') {
        algGiveUp(st, now); writeState(data, aUser, st); save();
        return sendJson(res, { ok: true, turnsLeft: algTurnsLeft(st, now) }, 200, origin);
      }
      return sendJson(res, { ok: false, error: 'Thao tác không hợp lệ' }, 400, origin);
    } catch (err) {
      writeState(data, aUser, st); save();
      return sendJson(res, { ok: false, code: err?.code || '', error: err.message, turnsLeft: algTurnsLeft(st, now), cards: cardsOf(st) }, err?.code === 'timeout' ? 200 : 400, origin);
    }
  }

  if (url.pathname === '/exam') {
    const examUser = sessionUser();
    if (!examUser) return sendJson(res, { ok: false, error: 'Chưa đăng nhập' }, 401, origin);
    try {
      const questions = makeExam(data, examUser, clean(body.subject, 20));
      save();
      return sendJson(res, { ok: true, questions }, 200, origin);
    } catch (err) { return sendJson(res, { ok: false, error: err.message }, 400, origin); }
  }

  if (url.pathname !== '/') return res.writeHead(404, corsFor(origin)).end('not found');
  const type = body?.type;
  // Đăng ký bằng username (không cần mã Telegram). Tên hợp lệ 3–20 ký tự chữ/số/gạch dưới.
  // Tên chưa ai dùng -> tạo user mới; đã có -> đăng nhập lại vào chính tài khoản đó.
  if (type === 'register') {
    const ip = clientIp(req);
    if (registerBlocked(ip)) return sendJson(res, { ok: false, error: 'Thử nhiều lần quá. Chờ 15 phút nhé.' }, 429, origin);
    const name = clean(body.username, 40).trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(name)) {
      noteRegisterFail(ip); save();
      return sendJson(res, { ok: false, error: 'Tên đăng ký gồm 3–20 chữ thường, số hoặc dấu _' }, 400, origin);
    }
    const userId = `u:${name}`;
    const isNew = !data.users[userId];
    if (!isNew) readState(data, userId);  // chuẩn hoá dữ liệu cũ
    else {
      // User mới: coi như đã biết danh mục hiện tại, không dội popup "quà mới" ngay lần đầu.
      data.users[userId] = EMPTY_STATE();
      data.users[userId].rewardNewV = String(data.config.shopNewV ?? data.config.shopV ?? 1);
    }
    delete data.loginFails[ip];
    const token = randomBytes(24).toString('hex');
    data.sessions[token] = { user: userId, at: Date.now() };
    save();
    return sendJson(res, {
      ok: true, userId, username: name, isNew, usernameTaken: !isNew, token,
      rewards: clientRewards(data.config, userId, data.users[userId] || {}), rate: data.config.rate, ...promoFields(data.users[userId] || {}, data.config),
      ...shopFields(data.users[userId] || {}, data.config), ...xmasFields(data.config), ...themeFields(data.config, userId),
    }, 200, origin);
  }
  if (type === 'login') {
    const ip = clientIp(req);
    if (loginBlocked(ip)) return sendJson(res, { ok: false, error: 'Nhập sai quá nhiều lần. Thử lại sau 15 phút.' }, 429, origin);
    const code = clean(body.code, 10);
    const entry = data.logins[code];
    if (!/^\d{6}$/.test(code) || !entry || Date.now() - entry.at > 600000) {
      noteLoginFail(ip); save();
      return sendJson(res, { ok: false, error: 'Mã sai hoặc hết hạn' }, 401, origin);
    }
    delete data.logins[code];
    delete data.loginFails[ip];
    const token = randomBytes(24).toString('hex');
    data.sessions[token] = { user: entry.user, at: Date.now() };
    save();
    return sendJson(res, { ok: true, userId: entry.user, token, rewards: clientRewards(data.config, entry.user, data.users[entry.user] || {}), rate: data.config.rate, ...promoFields(data.users[entry.user] || {}, data.config), ...shopFields(data.users[entry.user] || {}, data.config), ...xmasFields(data.config), ...themeFields(data.config, entry.user) }, 200, origin);
  }
  const userId = sessionUser();
  if (!userId) return sendJson(res, { ok: false, error: 'Chưa đăng nhập' }, 401, origin);
  if (type === 'ui-events') {
    // Ghi log hành vi UI (không đọc/ghi state, không đổi phản hồi chơi). Lọc field an toàn.
    const list = Array.isArray(body.events) ? body.events.slice(0, 20) : [];
    const str = (v, n = 60) => (typeof v === 'string' ? v.slice(0, n) : '');
    for (const ev of list) {
      if (!ev || typeof ev !== 'object') continue;
      const name = str(ev.event, 40);
      if (!['visibility-hidden', 'visibility-visible', 'focus', 'blur', 'pagehide', 'quiz-exit', 'quiz-resubmit'].includes(name)) continue;
      const qz = ev.quiz && typeof ev.quiz === 'object' ? ev.quiz : null;
      const quiz = qz ? {
        mode: str(qz.mode, 12), stepId: str(qz.stepId, 40), index: Number.isFinite(Number(qz.index)) ? Number(qz.index) : null,
        total: Number.isFinite(Number(qz.total)) ? Number(qz.total) : null,
        answered: Number.isFinite(Number(qz.answered)) ? Number(qz.answered) : null,
        picked: qz.picked === null || qz.picked === undefined ? null : (Number.isFinite(Number(qz.picked)) ? Number(qz.picked) : null),
        correct: Number.isFinite(Number(qz.correct)) ? Number(qz.correct) : null,
        elapsedMs: Number.isFinite(Number(qz.elapsedMs)) ? Math.max(0, Number(qz.elapsedMs)) : null,
        resubmits: Number.isFinite(Number(qz.resubmits)) ? Number(qz.resubmits) : 0,
      } : null;
      uiLog.add({ type: 'ui', at: Date.now(), userId, event: name, quiz });
    }
    return sendJson(res, { ok: true }, 200, origin);
  }
  const config = data.config;
  if (type === 'state') {
    if (presence.touch(userId)) notePresence(userId);
    settleWinter12(userId);
    settleCards(userId);
    const state = readState(data, userId);
    const xpBefore = Number(state.xp) || 0;
    const visitGain = claimDailyVisit(state);   // 5 điểm/lần vào app đầu tiên trong ngày
    if (visitGain) {
      noteXp(userId, xpBefore, { state });
      writeState(data, userId, state);
      logPoints(data, userId, 'visit', visitGain, state.xp, 'Điểm danh ngày');
      save();
    }
    const gifts = (state.gifts || []).filter((g) => g && !g.seen);
    return sendJson(res, { ok: true, state: stateForClient(state, userId), dailyVisit: visitGain, gifts, notices: unseenNotices(state), cheers: activeCheers(config), rewards: clientRewards(config, userId, state), rate: config.rate, eventWindows: eventWindowsFor(readState(data, userId), config), ...promoFields(state, config), configV: String(config.configV), ...shopFields(state, config), ...xmasFields(config), ...themeFields(config, userId) }, 200, origin);
  }
  if (type === 'ping') {
    if (presence.touch(userId)) notePresence(userId);
    settleWinter12(userId);
    settleCards(userId);
    const stPing = readState(data, userId);
    return sendJson(res, { ok: true, notices: unseenNotices(stPing), cheers: activeCheers(config), rewards: clientRewards(config, userId, stPing), rate: config.rate, eventWindows: eventWindowsFor(stPing, config), ...promoFields(stPing, config), configV: String(config.configV), ...shopFields(stPing, config), ...xmasFields(config), ...themeFields(config, userId) }, 200, origin);
  }
  if (type === 'action' && body.action?.type === 'theme-preview') {
    // Bật thử nghiệm theme — CHỈ đúng user u:quantrandev (sếp 951667333). Kiểm theo session
    // server, không tin client. User khác: 403, không đổi config/theme, không đụng điểm.
    if (userId !== PREVIEW_USER) return sendJson(res, { ok: false, code: 'forbidden', error: 'Chỉ tài khoản thử nghiệm mới dùng được' }, 403, origin);
    const key = body.action?.key == null ? null : String(body.action.key);
    if (key !== null && !THEME_KEYS.includes(key)) return sendJson(res, { ok: false, error: 'Theme không hợp lệ' }, 400, origin);
    const before = previewOf(config, userId);
    if (key !== before) {
      if (key) config.themePreview = key; else delete config.themePreview;
      save();
    }
    const fresh = readState(data, userId);
    return sendJson(res, { ok: true, themePreview: previewOf(config, userId), rewards: clientRewards(config, userId, fresh), rate: config.rate, eventWindows: eventWindowsFor(fresh, config), ...promoFields(fresh, config), ...shopFields(fresh, config), ...xmasFields(config), ...themeFields(config, userId) }, 200, origin);
  }
  if (type === 'action') {
    try {
      settleWinter12(userId);
      settleCards(userId);
      const xpBefore = Number(readState(data, userId).xp) || 0;
      const out = applyAction(data, userId, body.action, clean(body.actionId, 80));
      noteXp(userId, xpBefore, out, body.action);
      if (out.attempt) lessonLog.add(out.attempt);
      if (out.trace) { try { traceLog.add(out.trace); } catch { /* lỗi ghi trace không fail lượt chơi */ } }
      save();
      if (body.action?.type === 'buy' && !out.duplicate) {
        const order = out.state.redemptions.at(-1);
        const boxNote = out.opened ? `\n🎁 Hộp bí ẩn (${order.boxCost}✦) mở ra: ${out.opened.icon} ${out.opened.name} (${out.opened.cost}✦)` : '';
        // KHÔNG await: Telegram treo không được giữ response của user (sếp chốt 2026-12-13
        // — báo tele có thể lỗi, cộng/đổi điểm thì không). Lỗi gửi nuốt, đơn đã lưu rồi.
        if (order) send(`🎁 Đổi quà mới\nUser: ${userId}\nQuà: ${order.icon || '🎁'} ${order.name}\nGiá: ${order.cost}✦${boxNote}\nMã đơn: ${order.rid}\nCòn lại: ${out.state.xp}✦`, orderButtons([{ ...order, userId }])).catch(() => {});
      }
      const fresh = readState(data, userId);
      const { attempt: _logged, trace: _traced, ...clientOut } = out;   // attempt/trace chỉ cho nhật ký, không trả về app
      return sendJson(res, { ok: true, ...clientOut, rewards: clientRewards(config, userId, fresh), rate: config.rate, eventWindows: eventWindowsFor(readState(data, userId), config), ...promoFields(fresh, config), ...shopFields(fresh, config), ...xmasFields(config), ...themeFields(config, userId) }, 200, origin);
    } catch (err) {
      // Ghi log khi bị CHẶN vì hết lượt đổi quà (sếp yêu cầu admin thấy được).
      if (err.code === 'REWARD_LIMIT') {
        try {
          const id = clean(body.action?.rewardId, 80);
          const item = (data.config.rewards || []).find((r) => r.id === id);
          logPoints(data, userId, 'blocked', 0, readState(data, userId).xp, `Chặn: ${item?.name || id} đủ ${err.limit} lượt`);
        } catch { /* log lỗi không được đổi phản hồi */ }
      }
      return sendJson(res, { ok: false, error: err.message }, 400, origin);
    }
  }
  return sendJson(res, { ok: false, error: 'invalid payload' }, 400, origin);
}).listen(cfg.port, '127.0.0.1', () => console.log(`Local server sẵn sàng: http://localhost:${cfg.port}`));

// BOT_POLL=0: máy phụ (test/E2E trên bản sao data, cổng khác) — vẫn phục vụ HTTP nhưng
// KHÔNG giữ long polling Telegram. Hai process cùng token sẽ đá văng nhau (Conflict).
if (process.env.BOT_POLL === '0') {
  console.log('BOT_POLL=0 — không chạy bot Telegram (chỉ HTTP).');
} else {
console.log('Bot admin đang chạy bằng long polling...');
for (;;) {
  try { await pollTelegram(); }
  catch (err) { console.error(`Poll lỗi: ${err.message}`); await new Promise((r) => setTimeout(r, 3000)); }
}
}
