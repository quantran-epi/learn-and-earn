// Server local thay hoàn toàn Cloudflare Worker: API app + bot Telegram admin + AI relay.
// Chạy: node scripts/local-server.mjs
// .env: BOT_TOKEN, ADMIN_CHAT_ID, LOCAL_AI_URL, LOCAL_AI_MODEL, LOCAL_AI_KEY, PORT=8787
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, renameSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { activePromo, applyAction, day, effectiveRewards, formatUserReport, makeExam, newData, readState, writeState } from './local-state.mjs';
import { REWARD_PRESETS } from '../js/rewards.js';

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

let data = existsSync(cfg.file) ? JSON.parse(readFileSync(cfg.file, 'utf8')) : newData();
data.config ||= newData().config;
data.users ||= {};
data.logins ||= {};
data.sessions ||= {};
data.idem ||= {};
const save = () => {
  const tmp = `${cfg.file}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2));
  renameSync(tmp, cfg.file);
};
save();

const clean = (s, n = 80) => String(s ?? '').slice(0, n);
const btn = (text, callback_data) => ({ text: String(text).slice(0, 36), callback_data: String(callback_data).slice(0, 64) });
const kb = (rows) => ({ inline_keyboard: rows });
const mainMenu = () => kb([
  [btn('⏳ Quà chờ', 'menu:pending'), btn('📦 Lịch sử', 'menu:orders')],
  [btn('👥 Users', 'menu:users'), btn('🎁 Quà', 'menu:rewards')],
  [btn('⚙️ Tỉ lệ', 'menu:rate'), btn('🏷️ Khuyến mãi', 'menu:promo')],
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

const HELP = [
  '🎮 Learn and Earn — admin chạy trên máy bạn.',
  '',
  'Mọi thao tác có nút bấm. User nhắn /login để lấy mã đăng nhập app.',
  '⏳ Quà chờ: bấm ✅ trên từng đơn. 👥 Users: xem điểm/tiến trình. 🎁 Quà: thêm/xoá. ⚙️ Tỉ lệ: đổi nhanh.',
  '🏷️ Khuyến mãi: chọn % giảm rồi chọn thời gian (1/6/12/24 giờ hoặc 3 ngày). Hết hạn tự về giá cũ; bấm 🛑 để tắt sớm.',
  '',
  'Lệnh vẫn dùng: /rate, /setrate 1.5, /promo, /setpromo 20, /promohours 24, /stoppromo, /rewards, /addreward 150 🌿 Tên quà, /delreward <id>, /reset, /users, /user <id>, /pending, /done <userId> <orderId>, /orders.',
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

const promoStatus = () => {
  const p = activePromo(data.config);
  if (!p) return 'Không có khuyến mãi nào đang chạy.';
  const mins = Math.ceil((p.endsAt - Date.now()) / 60000);
  return `🏷️ Đang giảm ${p.percent}% toàn bộ quà · còn khoảng ${mins} phút (hết hạn ${new Date(p.endsAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}).`;
};

function callbackText(data) {
  const [kind, ...parts] = String(data || '').split(':');
  const arg = clean(parts[0], 80);
  if (kind === 'menu') return { pending: '/pending', orders: '/orders', users: '/users', rewards: '/rewards', rate: '/rate', promo: '/promo', help: '/help', add: '/menuadd' }[arg] || '';
  if (kind === 'promo') return arg === 'stop' ? '/stoppromo' : (/^\d{1,2}$/.test(arg) && Number(arg) <= 90 ? `/setpromo ${arg}` : '');
  if (kind === 'promoh') return ['1', '6', '12', '24', '72'].includes(arg) ? `/promohours ${arg}` : '';
  if (kind === 'rate') return `/setrate ${clean(arg, 5)}`;
  if (kind === 'add') return presets[arg] ? `/addreward ${presets[arg][0]} ${presets[arg][1]} ${presets[arg][2]}` : '';
  if (kind === 'del') return `/delreward ${clean(arg, 80)}`;
  if (kind === 'user' || kind === 'orders') return /^\d{5,20}$/.test(arg) ? `/${kind === 'user' ? 'user' : 'userorders'} ${arg}` : '';
  if (kind === 'done') {
    const id = clean(parts[0], 20), rid = clean(parts.slice(1).join(':'), 80);
    return /^\d{5,20}$/.test(id) && rid ? `/done ${id} ${rid}` : '';
  }
  return '';
}

let pendingPromoPercent = 0;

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
    data.config.promo = { percent: pendingPromoPercent, endsAt: Date.now() + hours * 3600000 };
    data.config.configV++; save();
    const msg = `✅ Đã mở khuyến mãi: giảm ${pendingPromoPercent}% toàn bộ quà trong ${hours} giờ.\n${promoStatus()}\nApp sẽ tự cập nhật qua ping.`;
    pendingPromoPercent = 0;
    return send(msg, kb([[btn('🏷️ Xem khuyến mãi', 'menu:promo'), btn('🎁 Xem quà', 'menu:rewards')]]));
  }
  if (cmd === '/stoppromo') {
    if (!activePromo(data.config)) return send(`${promoStatus()}`, promoMenu());
    data.config.promo = null; data.config.configV++; save();
    return send(`✅ Đã tắt khuyến mãi. Quà về mức điểm cũ.`, promoMenu());
  }
  if (cmd === '/setrate') {
    const rate = Number(args[0]);
    if (!Number.isFinite(rate) || rate < 0.1 || rate > 10) return send('Dùng: /setrate 1.5 (0.1 đến 10)', rateMenu());
    data.config.rate = rate; data.config.configV++; save();
    return send(`Đã đổi tỉ lệ thành ${rate}✦`, rateMenu());
  }
  if (cmd === '/rewards') {
    const list = effectiveRewards(data.config).map((r) => `${r.id} — ${r.icon} ${r.name}: ${r.cost}✦${r.originalCost ? ` (gốc ${r.originalCost}✦)` : ''}`).join('\n') || 'Chưa có quà.';
    const rows = data.config.rewards.map((r) => [btn(`❌ ${r.name}`, `del:${r.id}`)]);
    rows.push([btn('➕ Quà mẫu', 'menu:add')]);
    return send(`🎁 Danh sách quà\n${list}\n\n${promoStatus()}`, kb(rows));
  }
  if (cmd === '/menuadd') return send('Chọn quà mẫu để thêm:', addMenu());
  if (cmd === '/addreward') {
    const [costRaw, icon, ...rest] = args;
    const cost = Number(costRaw), name = rest.join(' ').trim();
    if (!Number.isFinite(cost) || cost <= 0 || !icon || !name) return send('Dùng: /addreward 150 🌿 Theme Bạc hà');
    data.config.rewards.push({ id: `bot-${Date.now()}`, icon, name, cost: Math.round(cost) });
    data.config.configV++; save();
    return send(`Đã thêm ${icon} ${name} (${Math.round(cost)}✦)`, kb([[btn('🎁 Xem quà', 'menu:rewards')]]));
  }
  if (cmd === '/delreward') {
    const before = data.config.rewards.length;
    data.config.rewards = data.config.rewards.filter((r) => r.id !== args[0]);
    if (data.config.rewards.length === before) return send(`Không tìm thấy quà "${args[0] || ''}"`, kb([[btn('🎁 Xem quà', 'menu:rewards')]]));
    data.config.configV++; save();
    return send(`Đã xoá quà ${args[0]}`, kb([[btn('🎁 Xem quà', 'menu:rewards')]]));
  }
  if (cmd === '/reset') { data.config = newData().config; save(); return send('Đã về cấu hình mặc định.', mainMenu()); }
  if (cmd === '/users') {
    const users = Object.entries(data.users).map(([id, s]) => ({ id, ...readState(data, id) })).sort((a, b) => b.xp - a.xp);
    const lines = users.slice(0, 10).map((u, i) => `${i + 1}. ${u.id} — ${u.xp}✦ · ${u.streak} ngày · ${Object.keys(u.progress || {}).length} bài`);
    const rows = users.slice(0, 10).map((u) => [btn(`👤 ${u.id} · ${u.xp}✦`, `user:${u.id}`)]);
    rows.push([btn('⏳ Quà chờ', 'menu:pending')]);
    return send(`👥 ${users.length} user\n${lines.join('\n') || 'Chưa có user.'}\n\nBấm user để xem chi tiết.`, kb(rows));
  }
  if (cmd === '/user' || cmd === '/userorders') {
    const id = clean(args[0], 20);
    if (!/^\d{5,20}$/.test(id)) return send('Dùng: /user <id>. Xem id qua /users.', kb([[btn('👥 Users', 'menu:users')]]));
    if (cmd === '/user') return send(formatUserReport(id, readState(data, id)), kb([[btn('📦 Đơn của user', `orders:${id}`)], [btn('🔄 Làm mới', `user:${id}`), btn('👥 Users', 'menu:users')]]));
    const orders = (readState(data, id).redemptions || []).slice(-20).reverse();
    const lines = orders.map((r) => `${day(r.at)} · ${r.icon || '🎁'} ${r.name || 'Quà'} · ${r.cost}✦ · ${r.rid} · ${r.fulfilled ? '✅ đã gửi' : '⏳ chờ gửi'}`);
    return send(`🎁 Đơn của ${id}\n${lines.join('\n') || 'Chưa đổi quà.'}`, orderButtons(orders));
  }
  if (cmd === '/pending' || cmd === '/orders') {
    const all = Object.keys(data.users).flatMap((id) => (readState(data, id).redemptions || []).map((r) => ({ ...r, userId: id }))).sort((a, b) => b.at - a.at);
    const orders = cmd === '/pending' ? all.filter((r) => !r.fulfilled).slice(0, 20) : all.slice(0, 20);
    const lines = orders.map((r) => `${day(r.at)} · ${r.userId} · ${r.icon || '🎁'} ${r.name || 'Quà'} · ${r.cost}✦ · ${r.rid} · ${r.fulfilled ? '✅ đã gửi' : '⏳ chờ gửi'}`);
    const heading = cmd === '/pending' ? `⏳ Quà chờ (${orders.length} gần nhất)` : `🎁 Lịch sử (${orders.length} gần nhất)`;
    return send(`${heading}\n${lines.join('\n') || 'Không có đơn.'}\n\nBấm ✅ để duyệt.`, orderButtons(orders));
  }
  if (cmd === '/done') {
    const id = clean(args[0], 20), rid = clean(args[1], 80);
    const state = readState(data, id);
    const order = (state.redemptions || []).find((r) => r.rid === rid);
    if (!/^\d{5,20}$/.test(id) || !order) return send('Dùng: /done <userId> <orderId>. Xem /pending.');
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
      const code = String(Math.floor(100000 + Math.random() * 900000));
      data.logins[code] = { user: chatId, at: Date.now() }; save();
      await tg('sendMessage', { chat_id: chatId, text: `🔑 Mã đăng nhập app: ${code}\nHết hạn sau 10 phút.` });
      continue;
    }
    if (chatId !== String(cfg.admin)) continue;
    try { await adminCommand(text); } catch (err) { await send(`Lỗi: ${err.message}`); }
  }
}

const corsFor = (origin) => ({ 'Access-Control-Allow-Origin': /^(https:\/\/quantran-epi\.github\.io|http:\/\/localhost(:\d+)?)$/.test(origin || '') ? origin : 'null', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' });

const pickAnswer = (raw) => {
  try { return JSON.parse(raw.split('data:')[0].trim())?.choices?.[0]?.message?.content || ''; } catch {}
  for (const chunk of raw.split(/\r?\n/).filter((l) => l.startsWith('data:') && !l.includes('[DONE]')).map((l) => l.slice(5).trim()).reverse()) {
    try {
      const d = JSON.parse(chunk);
      if (d?.choices?.[0]?.message?.content) return d.choices[0].message.content;
      if (d?.choices?.[0]?.delta?.content) return d.choices[0].delta.content;
    } catch {}
  }
  return '';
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
    }),
  });
  const raw = await res.text();
  if (!res.ok) throw new Error(`9router HTTP ${res.status}`);
  const answer = pickAnswer(raw);
  if (!answer) throw new Error('9router không trả nội dung');
  return String(answer).slice(0, 4000);
}

const sendJson = (res, body, status, origin) => {
  res.writeHead(status, { ...corsFor(origin), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

createServer(async (req, res) => {
  const origin = req.headers.origin || '';
  const url = new URL(req.url, 'http://localhost');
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
  try { body = JSON.parse(await new Promise((resolve, reject) => { let s = ''; req.on('data', (c) => s += c); req.on('end', () => resolve(s)); req.on('error', reject); })); }
  catch { return res.writeHead(400, corsFor(origin)).end('bad json'); }

  if (url.pathname === '/ask') { try { return sendJson(res, { ok: true, answer: await askAi(body.prompt) }, 200, origin); } catch (err) { return sendJson(res, { ok: false, error: err.message }, 400, origin); } }

  const sessionUser = () => {
    const token = clean(body?.token, 64);
    const entry = data.sessions[token];
    return entry && Date.now() - entry.at < 30 * 864e5 ? entry.user : '';
  };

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
  if (type === 'login') {
    const code = clean(body.code, 10);
    const entry = data.logins[code];
    if (!/^\d{6}$/.test(code) || !entry || Date.now() - entry.at > 600000) return sendJson(res, { ok: false, error: 'Mã sai hoặc hết hạn' }, 401, origin);
    delete data.logins[code];
    const token = randomBytes(24).toString('hex');
    data.sessions[token] = { user: entry.user, at: Date.now() };
    save();
    return sendJson(res, { ok: true, userId: entry.user, token, rewards: effectiveRewards(data.config), rate: data.config.rate, promo: activePromo(data.config) }, 200, origin);
  }
  const userId = sessionUser();
  if (!userId) return sendJson(res, { ok: false, error: 'Chưa đăng nhập' }, 401, origin);
  const config = data.config;
  if (type === 'state') return sendJson(res, { ok: true, state: readState(data, userId), rewards: effectiveRewards(config), rate: config.rate, promo: activePromo(config), configV: String(config.configV) }, 200, origin);
  if (type === 'ping') return sendJson(res, { ok: true, rewards: effectiveRewards(config), rate: config.rate, promo: activePromo(config), configV: String(config.configV) }, 200, origin);
  if (type === 'action') {
    try {
      const out = applyAction(data, userId, body.action, clean(body.actionId, 80));
      save();
      if (body.action?.type === 'buy' && !out.duplicate) {
        const order = out.state.redemptions.at(-1);
        if (order) await send(`🎁 Đổi quà mới\nUser: ${userId}\nQuà: ${order.icon || '🎁'} ${order.name}\nGiá: ${order.cost}✦\nMã đơn: ${order.rid}\nCòn lại: ${out.state.xp}✦`, orderButtons([{ ...order, userId }])).catch(() => {});
      }
      return sendJson(res, { ok: true, ...out, rewards: effectiveRewards(config), rate: config.rate, promo: activePromo(config) }, 200, origin);
    } catch (err) { return sendJson(res, { ok: false, error: err.message }, 400, origin); }
  }
  return sendJson(res, { ok: false, error: 'invalid payload' }, 400, origin);
}).listen(cfg.port, '0.0.0.0', () => console.log(`Local server sẵn sàng: http://localhost:${cfg.port}`));

console.log('Bot admin đang chạy bằng long polling...');
for (;;) {
  try { await pollTelegram(); }
  catch (err) { console.error(`Poll lỗi: ${err.message}`); await new Promise((r) => setTimeout(r, 3000)); }
}
