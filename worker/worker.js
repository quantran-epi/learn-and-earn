// Cloudflare Worker — server-side cho Learn and Earn.
// Token bot nằm trong secret BOT_TOKEN — không gửi về GitHub Pages.
//
// POST /telegram  → webhook: admin quản lý quà/tỉ lệ; anyone /login lấy mã.
// POST /          → app: login, state (đọc), action (ghi điểm/tiến trình/quà), ping.
//
// Secrets: BOT_TOKEN, ADMIN_CHAT_ID, TELEGRAM_WEBHOOK_SECRET
// Vars:    ALLOWED_ORIGIN, REWARDS_JSON, RATE
// KV:      CONFIG (cấu hình + mã login + state user + license key)

const CORS = {
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const REWARD_LIMIT = 200;
const DEFAULT_REWARDS = [
  { id: 'sticker-star', icon: '⭐', name: 'Huy hiệu Ngôi sao', cost: 60 },
  { id: 'sticker-rocket', icon: '🚀', name: 'Huy hiệu Tên lửa', cost: 100 },
];
const EMPTY_STATE = () => ({ xp: 0, streak: 0, lastActiveDay: '', daily: { date: '', done: 0, goal: 3 }, progress: {}, regions: {}, regionTry: {}, events: {}, rewards: [], redemptions: [], history: [] });
const SUBJECT_NAMES = { math: 'Toán', physics: 'Vật lý', english: 'Tiếng Anh', biology: 'Sinh học' };
// Event vùng đất: id địa danh là nguồn thật để chặn request tự chế.
// Chỉ để chặn id lạ; worker không có ngân hàng câu hỏi nên chấm story bị từ chối.
const REGION_PIECES = { sondoong: 8, sapa: 7, thanhho: 6, ghenh: 5, babie: 6, bautrang: 5, v2dongvan: 7, v2mapileng: 6, v2lungcu: 5, v2vuong: 6, v2saphin: 5, v3cuchi: 6, v3quangtri: 5, v3dongloc: 5, v3longbien: 6, v3pacbo: 5, v4culaocham: 6, v4condao: 5, v4lyson: 5, v4phuquoc: 6, v4nhathang: 5, v5hue: 6, v5hoian: 5, v5myson: 5, v5baidinh: 6, v5ponagar: 5, v6wall: 6, v6colosseum: 5, v6machu: 6, v6giza: 5, v6eiffel: 6 };
// Vùng của một địa danh: tiền tố vN, không có tiền tố thì là vùng 1.
const regionOfId = (id) => { const m = /^v(\d)/.exec(String(id)); return m ? 'v' + m[1] : 'v1'; };
const day = (ts) => ts ? new Date(ts).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
const vnToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const num = (v, max = 1e7) => Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0;
const clean = (s, n = 80) => String(s ?? '').slice(0, n);
const AI_RID_RE = /^[a-zA-Z0-9_-]{8,80}$/;
const aiPrompt = (s) => clean(s, 4000);
async function readAi(userId, rid, env) {
  const [req, done] = await Promise.all([
    env.CONFIG.get(`ai:${userId}:${rid}`, 'json'),
    env.CONFIG.get(`ai:done:${rid}`, 'json'),
  ]);
  if (!req) return { ok: false, error: 'Không tìm thấy yêu cầu AI' };
  if (done) return { ok: true, status: 'done', answer: done.answer || '', error: done.error || '' };
  return { ok: true, status: 'pending' };
}

function isAllowedOrigin(origin, allowed) {
  if (!allowed) return true;
  if (!origin) return false;
  try {
    const host = new URL(origin).hostname;
    return host === allowed || host.endsWith(`.${allowed}`);
  } catch { return false; }
}

function json(body, status = 200, origin = '') {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Access-Control-Allow-Origin': origin || '*', 'Content-Type': 'application/json', 'Vary': 'Origin', 'Cache-Control': 'no-store' },
  });
}

async function telegram(method, payload, token) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

async function send(chatId, text, env, replyMarkup) {
  if (!env.BOT_TOKEN || !chatId) return;
  const payload = { chat_id: chatId, text };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  await telegram('sendMessage', payload, env.BOT_TOKEN);
}

const btn = (text, callback_data) => ({ text: String(text).slice(0, 36), callback_data: String(callback_data).slice(0, 64) });
const kb = (rows) => ({ inline_keyboard: rows });
const MAIN_MENU = () => kb([
  [btn('⏳ Quà chờ', 'menu:pending'), btn('📦 Lịch sử', 'menu:orders')],
  [btn('👥 Users', 'menu:users'), btn('🎁 Quà', 'menu:rewards')],
  [btn('⚙️ Tỉ lệ', 'menu:rate'), btn('❔ Trợ giúp', 'menu:help')],
]);
const RATE_MENU = () => kb([
  [btn('1✦', 'rate:1'), btn('1.5✦', 'rate:1.5'), btn('2✦', 'rate:2')],
  [btn('3✦', 'rate:3'), btn('5✦', 'rate:5'), btn('🔄 Xem lại', 'menu:rate')],
]);
const REWARD_PRESETS = {
  p1: [50, '💰', 'Tiền mặt 20.000đ'],
  p2: [70, '💰', 'Tiền mặt 30.000đ'],
  p3: [100, '💵', 'Tiền mặt 50.000đ'],
  p4: [160, '💎', 'Tiền mặt 100.000đ'],
  p5: [130, '📚', 'Bộ truyện tranh tuỳ chọn'],
  p6: [50, '✨', 'Sticker dễ thương'],
  p7: [180, '👕', 'Áo thun tuỳ chọn'],
  p8: [260, '👟', 'Giày tuỳ chọn'],
  p10: [2000, '👑', 'Tiền mặt 500.000đ'],
  p11: [4500, '👑', 'Tiền mặt 1.500.000đ'],
};
const ADD_MENU = () => kb([
  [btn('💰 50', 'add:p1'), btn('💰 70', 'add:p2')],
  [btn('💵 100', 'add:p3'), btn('💎 160', 'add:p4')],
  [btn('📚 130', 'add:p5'), btn('✨ 50', 'add:p6')],
  [btn('👕 180', 'add:p7'), btn('👟 260', 'add:p8')],
  [btn('👑 2000', 'add:p10'), btn('👑 4500', 'add:p11')],
  [btn('🔄 Xem lại', 'menu:rewards')],
]);
const orderButtons = (orders, back = 'menu:pending') => {
  const rows = [];
  for (let i = 0; i < orders.length; i += 2) {
    rows.push(orders.slice(i, i + 2).map((r) => btn(`✅ ${r.name || 'Quà'} · ${r.userId}`, `done:${r.userId}:${r.rid}`)));
  }
  rows.push([btn('🔄 Làm mới', `menu:${back}`), btn('📦 Lịch sử', 'menu:orders')]);
  return kb(rows);
};

function callbackText(data) {
  const [kind, ...parts] = String(data || '').split(':');
  const arg = clean(parts[0], 80);
  if (kind === 'menu') return { pending: '/pending', orders: '/orders', users: '/users', add: '/menuadd', rewards: '/rewards', rate: '/rate', help: '/help' }[arg] || '';
  if (kind === 'rate') return `/setrate ${clean(arg, 5)}`;
  if (kind === 'add') return REWARD_PRESETS[arg] ? `/addreward ${REWARD_PRESETS[arg][0]} ${REWARD_PRESETS[arg][1]} ${REWARD_PRESETS[arg][2]}` : '';
  if (kind === 'del') return `/delreward ${clean(arg, 80)}`;
  if (kind === 'user' || kind === 'orders') return /^\d{5,20}$/.test(arg) ? `/${kind === 'user' ? 'user' : 'userorders'} ${arg}` : '';
  if (kind === 'done') {
    const userId = clean(parts[0], 20);
    const rid = clean(parts.slice(1).join(':'), 80);
    return /^\d{5,20}$/.test(userId) && rid ? `/done ${userId} ${rid}` : '';
  }
  return '';
}

async function readConfig(env) {
  if (env.CONFIG) {
    const saved = await env.CONFIG.get('config', 'json');
    if (saved && Array.isArray(saved.rewards) && typeof saved.rate === 'number') return saved;
  }
  let rewards = DEFAULT_REWARDS;
  try { if (env.REWARDS_JSON) rewards = JSON.parse(env.REWARDS_JSON); } catch { /* keep defaults */ }
  return { rewards, rate: Number(env.RATE) || 1 };
}

async function writeConfig(env, config) {
  if (!env.CONFIG) throw new Error('Chưa gắn KV CONFIG cho Worker');
  await env.CONFIG.put('config', JSON.stringify(config));
  // Bump config version: app biết cần poll ngay thay vì chờ 5 phút.
  await env.CONFIG.put('config:v', String(Number(await env.CONFIG.get('config:v') || 0) + 1));
}

async function readState(env, userId) {
  if (!env.CONFIG) throw new Error('Chưa gắn KV CONFIG cho Worker');
  const saved = await env.CONFIG.get(`user:${userId}`, 'json');
  return saved && typeof saved === 'object' ? { ...EMPTY_STATE(), ...saved } : EMPTY_STATE();
}

async function writeState(env, userId, state) {
  await env.CONFIG.put(`user:${userId}`, JSON.stringify(state));
  await env.CONFIG.put(`user:${userId}:v`, String(Date.now()));
}

async function listUserIds(env) {
  const ids = [];
  let cursor;
  do {
    const page = await env.CONFIG.list({ prefix: 'user:', cursor });
    for (const k of page.keys) {
      if (k.name.endsWith(':v')) continue;
      const id = k.name.slice(5);
      if (/^\d{5,20}$/.test(id)) ids.push(id);
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return ids;
}

function formatUserReport(userId, state, config) {
  const progress = Object.entries(state.progress || {});
  const bySubject = {};
  const starsCount = { 1: 0, 2: 0, 3: 0 };
  for (const [key, v] of progress) {
    const [subject] = key.split(':');
    bySubject[subject] = (bySubject[subject] || 0) + 1;
    starsCount[v.stars] = (starsCount[v.stars] || 0) + 1;
  }
  const subjects = Object.entries(bySubject).map(([k, n]) => `${SUBJECT_NAMES[k] || k}: ${n}`).join(', ') || 'chưa có';
  const exams = (state.history || []).slice(0, 5).map((h) => `${SUBJECT_NAMES[h.subject] || h.subject} ${h.score}% (${day(h.at)})`).join(', ') || 'chưa có';
  const rewards = (state.redemptions || []).slice(0, 8).map((r) => `${r.icon || '🎁'} ${r.name || r.id} · ${r.cost}✦ · ${day(r.at)} · ${r.fulfilled ? '✅ đã gửi' : '⏳ chờ gửi'}`).join('\n  ') || 'chưa đổi';
  return [
    `👤 User ${userId}`,
    `✦ ${state.xp} điểm | 🔥 streak ${state.streak} ngày | hôm nay ${state.daily?.done || 0}/${state.daily?.goal || 3}`,
    `📚 ${progress.length} bài xong (${subjects}) · ★: ${starsCount[1] || 0} / ★★: ${starsCount[2] || 0} / ★★★: ${starsCount[3] || 0}`,
    `📝 Thi gần đây: ${exams}`,
    `🎁 Lịch sử đổi quà:\n  ${rewards}`,
  ].join('\n');
}

const HELP = [
  '🎮 Learn and Earn — bảng điều khiển admin',
  '',
  'Tất cả thao tác đều có nút bấm bên dưới tin nhắn. Chỉ cần bấm — không phải gõ lệnh.',
  '',
  '⏳ Quà chờ: bấm ✅ Đã gửi ngay trên từng đơn. User đổi quà là bot báo kèm nút duyệt.',
  '👥 Users: bấm một user để xem điểm, tiến trình, lịch sử thi/đổi quà.',
  '🎁 Quà: bấm ➕ để thêm quà mẫu, ❌ để xoá quà.',
  '⚙️ Tỉ lệ: bấm chọn 1 / 1.5 / 2 / 3 / 5✦.',
  '',
  'Lệnh vẫn dùng được nếu cần: /rate, /setrate 1.5, /rewards, /addreward 150 🌿 Tên quà, /delreward <id>, /reset, /users, /user <id>, /pending, /done <userId> <orderId>, /orders.',
  'Người dùng nhắn /login trong bot để lấy mã đăng nhập app; mã dùng 1 lần trong 10 phút.',
  '',
  'Thay đổi lưu vào KV; app nhận ở lần poll tiếp theo.',
  'Mọi lệnh quản trị chỉ phản hồi trong chat admin này.',
].join('\n');

async function handleTelegram(request, env) {
  if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response('forbidden', { status: 403 });
  }
  let update;
  try { update = await request.json(); } catch { return new Response('bad json', { status: 400 }); }

  if (update.callback_query) {
    const cb = update.callback_query;
    const answerCb = (text) => telegram('answerCallbackQuery', { callback_query_id: cb.id, text }, env.BOT_TOKEN).catch(() => {});
    const cbChat = String(cb.message?.chat?.id || '');
    // Inline button chỉ có tác dụng trong chat admin; user thường không điều khiển được bot.
    if (cbChat !== String(env.ADMIN_CHAT_ID)) {
      await answerCb('Chỉ admin dùng được nút này');
      return new Response('ok');
    }
    const cbText = callbackText(cb.data);
    if (!cbText) {
      await answerCb('Nút cũ hoặc không hợp lệ');
      return new Response('ok');
    }
    await answerCb('Đang xử lý...');
    update = { message: { chat: { id: cbChat }, text: cbText } };
  }

  const chatId = String(update.message?.chat?.id || '');
  if (!chatId) return new Response('ok');
  const text = String(update.message.text || '').trim();
  const [rawCmd, ...args] = text.split(/\s+/);
  const cmd = rawCmd.split('@')[0];

  if (cmd === '/login') {
    if (!env.CONFIG) return send(chatId, 'Server chưa gắn KV. Báo admin cấu hình lại.', env).then(() => new Response('ok'));
    const user = String(chatId);
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await env.CONFIG.put(`login:${code}`, JSON.stringify({ user, at: Date.now() }), { expirationTtl: 600 });
    await send(chatId, `🔑 Mã đăng nhập app: ${code}\nHết hạn sau 10 phút. Không chia sẻ mã này.`, env);
    return new Response('ok');
  }

  if (chatId !== String(env.ADMIN_CHAT_ID)) return new Response('ok');

  try {
    if (cmd === '/start' || cmd === '/help') {
      await send(chatId, HELP, env, MAIN_MENU());
    } else if (cmd === '/rate') {
      const { rate } = await readConfig(env);
      await send(chatId, `Tỉ lệ đổi điểm hiện tại: ${rate}✦
Chọn tỉ lệ nhanh:
(đổi ở lần poll tiếp theo của app)`, env, RATE_MENU());
    } else if (cmd === '/setrate') {
      const rate = Number(args[0]);
      if (!Number.isFinite(rate) || rate < 0.1 || rate > 10) {
        await send(chatId, 'Dùng: /setrate 1.5 (từ 0.1 đến 10)', env);
      } else {
        const config = await readConfig(env);
        config.rate = rate;
        await writeConfig(env, config);
        await send(chatId, `Đã đổi tỉ lệ thành ${rate}✦. App sẽ nhận trong lần poll tiếp theo.`, env, RATE_MENU());
      }
    } else if (cmd === '/rewards') {
      const { rewards } = await readConfig(env);
      const list = rewards.map((r) => `${r.id} — ${r.icon} ${r.name}: ${r.cost}✦`).join('\n') || 'Chưa có quà.';
      const rows = rewards.map((r) => [btn(`❌ ${r.name}`, `del:${clean(r.id, 59)}`)]);
      rows.push([btn('➕ Quà mẫu', 'menu:add')]);
      await send(chatId, `🎁 Danh sách quà\n${list}\n\nBấm ❌ để xoá, hoặc ➕ để thêm quà mẫu.`, env, kb(rows));
    } else if (cmd === '/addreward') {
      const [costRaw, icon, ...rest] = args;
      const cost = Number(costRaw);
      const name = rest.join(' ').trim();
      if (!Number.isFinite(cost) || cost <= 0 || !icon || !name) {
        await send(chatId, 'Dùng: /addreward 150 🌿 Theme Bạc hà', env);
      } else {
        const config = await readConfig(env);
        config.rewards = [...config.rewards, { id: `bot-${Date.now()}`, icon, name, cost: Math.round(cost) }];
        await writeConfig(env, config);
        await send(chatId, `Đã thêm ${icon} ${name} (${Math.round(cost)}✦).`, env, kb([[btn('🎁 Xem quà', 'menu:rewards')]]));
      }
    } else if (cmd === '/delreward') {
      const id = args[0];
      const config = await readConfig(env);
      const next = config.rewards.filter((r) => r.id !== id);
      if (next.length === config.rewards.length) {
        await send(chatId, `Không tìm thấy quà "${id || ''}". Xem /rewards.`, env);
      } else {
        config.rewards = next;
        await writeConfig(env, config);
        await send(chatId, `Đã xoá quà ${id}.`, env, kb([[btn('🎁 Xem quà', 'menu:rewards')]]));
      }
    } else if (cmd === '/reset') {
      await writeConfig(env, { rewards: DEFAULT_REWARDS, rate: 1 });
      await send(chatId, 'Đã về cấu hình mặc định.', env, MAIN_MENU());
    } else if (cmd === '/users') {
      const ids = await listUserIds(env);
      const users = await Promise.all(ids.map(async (id) => ({ id, ...(await readState(env, id)) })));
      users.sort((a, b) => b.xp - a.xp);
      const lines = users.slice(0, 10).map((u, i) => `${i + 1}. ${u.id} — ${u.xp}✦ · ${u.streak} ngày · ${Object.keys(u.progress || {}).length} bài`);
      const rows = users.slice(0, 10).map((u) => [btn(`👤 ${u.id} · ${u.xp}✦`, `user:${u.id}`)]);
      rows.push([btn('⏳ Quà chờ', 'menu:pending')]);
      await send(chatId, `👥 ${ids.length} user đã đồng bộ\n${lines.join('\n') || 'Chưa có user nào.'}\n\nBấm một user để xem chi tiết.`, env, kb(rows));
    } else if (cmd === '/user') {
      const id = clean(args[0], 20);
      if (!/^\d{5,20}$/.test(id)) {
        await send(chatId, 'Dùng: /user <id> (vd: /user 555123456). Xem id qua /users.', env);
      } else {
        const config = await readConfig(env);
        await send(chatId, formatUserReport(id, await readState(env, id), config), env, kb([
          [btn('📦 Đơn của user', `orders:${id}`)],
          [btn('🔄 Làm mới', `user:${id}`), btn('👥 Users', 'menu:users')],
        ]));
      }
    } else if (cmd === '/pending' || cmd === '/orders' || cmd === '/userorders') {
      const singleUserId = cmd === '/userorders' ? clean(args[0], 20) : '';
      if (cmd === '/userorders' && !/^\d{5,20}$/.test(singleUserId)) {
        await send(chatId, 'Dùng nút 👤 User trong /users để xem đơn.', env, kb([[btn('👥 Users', 'menu:users')]]));
      } else {
      const ids = singleUserId ? [singleUserId] : await listUserIds(env);
      const all = (await Promise.all(ids.map(async (id) => {
        const s = await readState(env, id);
        return (s.redemptions || []).map((r) => ({ ...r, userId: id }));
      }))).flat().sort((a, b) => b.at - a.at);
      const orders = cmd === '/pending' ? all.filter((r) => !r.fulfilled).slice(0, 20) : all.slice(0, 20);
      const lines = orders.map((r) => `${day(r.at)} · ${r.userId} · ${r.icon || '🎁'} ${r.name || 'Quà'} · ${r.cost}✦ · ${r.rid} · ${r.fulfilled ? '✅ đã gửi' : '⏳ chờ gửi'}`);
      const heading = cmd === '/userorders' ? `🎁 Đơn của ${singleUserId}` : cmd === '/pending' ? `⏳ Quà chờ chuyển (${orders.length} gần nhất)` : `🎁 Lịch sử đổi quà (${orders.length} gần nhất)`;
      const empty = cmd === '/pending' ? 'Không có quà chờ.' : cmd === '/userorders' ? 'User chưa đổi quà.' : 'Chưa có lượt đổi nào.';
      await send(chatId, `${heading}\n${lines.join('\n') || empty}\n\nBấm ✅ để đánh dấu đã gửi quà.`, env, orderButtons(orders, cmd === '/pending' ? 'pending' : 'orders'));
      }
    } else if (cmd === '/menuadd') {
      await send(chatId, 'Chọn quà mẫu để thêm (hoặc dùng /addreward cho quà tuỳ ý):', env, ADD_MENU());
    } else if (cmd === '/done') {
      const [idRaw, rewardRaw] = args;
      const id = clean(idRaw, 20);
      const rewardId = clean(rewardRaw, 80);
      const state = await readState(env, id);
      const order = (state.redemptions || []).find((r) => r.rid === rewardId);
      if (!/^\d{5,20}$/.test(id) || !rewardId || !order) {
        await send(chatId, 'Dùng: /done <userId> <orderId>. Xem orderId qua /pending.', env);
      } else if (order.fulfilled) {
        await send(chatId, `Đơn ${order.rid} đã được đánh dấu đã gửi từ ${day(order.fulfilledAt)} — không đổi lại thời gian.`, env, kb([btn('⏳ Quà chờ', 'menu:pending')]));
      } else {
        order.fulfilled = true;
        order.fulfilledAt = Date.now();
        await writeState(env, id, state);
        await send(chatId, `✅ Đã đánh dấu ${order.icon || '🎁'} ${order.name || order.rewardId} cho ${id} là đã chuyển. User có thể đổi tiếp quà này.`, env, kb([
          [btn('⏳ Quà chờ', 'menu:pending')],
          [btn(`👤 ${id}`, `user:${id}`), btn('📦 Lịch sử', 'menu:orders')],
        ]));
      }
    }
  } catch (err) {
    await send(chatId, `Lỗi: ${err.message}`, env);
  }
  return new Response('ok');
}

function touchDay(state) {
  const d = vnToday();
  if (state.lastActiveDay === d) return;
  const yesterday = new Date(Date.now() - 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  state.streak = state.lastActiveDay === yesterday ? state.streak + 1 : 1;
  state.lastActiveDay = d;
  if (state.daily.date !== d) state.daily = { date: d, done: 0, goal: 3, scored: {}, counters: {} };
}

// Quota tính điểm — bản tối giản của js/quota.js cho Worker độc lập (luật giống hệt:
// bài luyện 5/đề/tháng, 3/môn/ngày, 9 TỔNG/ngày; đề thi 2/môn/ngày, 6 TỔNG/ngày).
// `daily.scored` cùng dạng { lesson: {môn: n}, exam: {môn: n}, boss: n }; dạng cũ { math: 2 } = lesson.
function scoredOf(daily) {
  const raw = daily && typeof daily.scored === 'object' && daily.scored && !Array.isArray(daily.scored) ? daily.scored : {};
  const out = { lesson: {}, exam: {}, boss: 0 };
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'lesson' || k === 'exam') {
      if (v && typeof v === 'object' && !Array.isArray(v)) for (const [sub, n] of Object.entries(v)) out[k][sub] = num(n);
    } else if (k === 'boss') out.boss = num(v);
    else if (typeof v === 'number') out.lesson[k] = num(v);
  }
  return out;
}
const QUOTA = { lesson: 5, lessonDaily: 3, lessonTotal: 9, exam: 2, examTotal: 6 };
const lessonMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).slice(0, 7);
const usedLessonsOfStep = (state, step, month) => {
  const q = state.lessonQuota;
  if (!q || q.month !== month || !q.used || typeof q.used !== 'object') return 0;
  return Math.floor(num(q.used[step]));
};
// Trả true nếu lượt này ĐƯỢC tính điểm và đã trừ quota tương ứng.
function takeQuota(state, mode, subject, stepKey) {
  const s = scoredOf(state.daily);
  const sum = (o) => Object.values(o).reduce((a, n) => a + n, 0);
  if (mode === 'lesson') {
    const month = lessonMonth();
    if (QUOTA.lesson - usedLessonsOfStep(state, stepKey, month) <= 0) return false;
    if (QUOTA.lessonDaily - num(s.lesson[subject]) <= 0 || QUOTA.lessonTotal - sum(s.lesson) <= 0) return false;
    state.lessonQuota = { month, used: { ...(state.lessonQuota && state.lessonQuota.month === month ? state.lessonQuota.used : {}), [stepKey]: usedLessonsOfStep(state, stepKey, month) + 1 } };
    s.lesson[subject] = num(s.lesson[subject]) + 1;
  } else {
    if (QUOTA.exam - num(s.exam[subject]) <= 0 || QUOTA.examTotal - sum(s.exam) <= 0) return false;
    s.exam[subject] = num(s.exam[subject]) + 1;
  }
  state.daily.scored = s;
  return true;
}

function applyAction(state, action, config) {
  const rate = typeof config.rate === 'number' ? config.rate : 1;
  const a = action || {};
  if (a.type === 'complete') {
    touchDay(state);
    const subject = clean(a.subject, 20);
    const stepId = clean(a.stepId, 60);
    const key = `${subject}:${stepId}`;
    const stars = Math.min(3, Math.max(1, Math.round(num(a.stars, 3))));
    const prev = state.progress[key] || { stars: 0, best: 0 };
    state.progress[key] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, stars) };
    // Vượt quota: vẫn lưu tiến trình, 0 điểm (và không tính vào done).
    const gained = takeQuota(state, 'lesson', subject, key) ? Math.round((10 + stars * 5) * rate) : 0;
    if (gained) {
      state.daily.date = state.lastActiveDay;
      state.daily.done = num(state.daily.done) + 1;
      state.xp = num(state.xp) + gained;
    }
    return gained;
  }
  if (a.type === 'exam') {
    touchDay(state);
    const subject = clean(a.subject, 20);
    const entry = {
      subject,
      score: Math.min(100, Math.round(num(a.score, 100))),
      correct: num(a.correct, 100), total: num(a.total, 100), at: Date.now(),
    };
    state.history.unshift(entry);
    state.history = state.history.slice(0, 30);
    const correct = num(a.correct, 100);
    const gained = correct > 0 && takeQuota(state, 'exam', subject, '') ? Math.round(correct * 2 * rate) : 0;
    if (gained) {
      state.daily.date = state.lastActiveDay;
      state.daily.done = num(state.daily.done) + 1;
      state.xp = num(state.xp) + gained;
    }
    return gained;
  }
  if (a.type === 'region') {
    // Event vùng đất: 30đ câu chuyện + 20đ bức tranh cho mỗi địa danh (300đ/vùng).
    // Khoá theo landmarkId+kind: gọi lại không cộng đôi, client không gửi điểm.
    // Worker KHÔNG có ngân hàng câu hỏi nên không chấm được bộ đố (ngưỡng 70%) — bản chạy
    // thật là local server (scripts/local-state.mjs). Ở đây chỉ nhận bức tranh, để không
    // ai mở truyện bằng cách gọi thẳng.
    const id = clean(a.landmarkId, 40);
    const kind = a.kind === 'painting' ? 'painting' : 'story';
    if (!Object.hasOwn(REGION_PIECES, id)) throw new Error('Địa danh không hợp lệ');
    if (!state.events || !state.events.treasure_land || !state.events.treasure_land.on) throw new Error('Sự kiện chưa mở cho tài khoản này');
    const tlData = state.events.treasure_land.data || {};
    if (!tlData.all && !(tlData.regions || {})[regionOfId(id)]) throw new Error('Vùng này chưa mở cho tài khoản này');
    if (kind === 'story') throw new Error('Worker không chấm được bộ đố vùng đất — cần server local');
    touchDay(state);
    state.regions = state.regions && typeof state.regions === 'object' ? state.regions : {};
    const rec = state.regions[id] && typeof state.regions[id] === 'object' ? state.regions[id] : (state.regions[id] = {});
    if (rec[kind]) return 0;
    rec[kind] = Date.now();
    const gained = Math.round(20 * rate);
    state.xp = num(state.xp) + gained;
    return gained;
  }
  if (a.type === 'buy') {
    const id = clean(a.rewardId, 80);
    const item = (config.rewards || []).find((r) => r.id === id);
    if (!item) throw new Error('Quà không tồn tại');
    const cost = num(item.cost);
    if (state.xp < cost) throw new Error('Chưa đủ điểm');
    state.xp -= cost;
    if (!state.rewards.includes(id)) state.rewards = [...state.rewards, id].slice(-REWARD_LIMIT);
    state.redemptions = [...(state.redemptions || []), {
      rid: `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      rewardId: id, name: item.name || 'Quà', icon: item.icon || '🎁', cost,
      at: Date.now(), fulfilled: false, fulfilledAt: 0,
    }].slice(-REWARD_LIMIT);
    return 0;
  }
  throw new Error('Hành động không hợp lệ');
}

async function handleApp(request, env, origin) {
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'invalid json' }, 400, origin); }

  if (body?.type === 'login') {
    if (!env.CONFIG) return json({ ok: false, error: 'Chưa gắn KV CONFIG' }, 500, origin);
    const ip = clean(request.headers.get('CF-Connecting-IP') || request.headers.get('x-forwarded-for') || 'unknown', 60);
    const triesKey = `login:try:${ip}`;
    const fail = async () => {
      const tries = Number(await env.CONFIG.get(triesKey) || 0) + 1;
      await env.CONFIG.put(triesKey, String(tries), { expirationTtl: 600 });
    };
    const tries = Number(await env.CONFIG.get(triesKey) || 0);
    if (tries >= 10) return json({ ok: false, error: 'Thử mã quá nhiều. Đợi 10 phút rồi lấy mã mới.' }, 429, origin);
    const code = clean(body.code, 10);
    if (!/^\d{6}$/.test(code)) { await fail(); return json({ ok: false, error: 'Mã không hợp lệ' }, 400, origin); }
    const entry = await env.CONFIG.get(`login:${code}`, 'json');
    if (!entry || Date.now() - entry.at > 600000) { await fail(); return json({ ok: false, error: 'Mã sai hoặc hết hạn' }, 401, origin); }
    await env.CONFIG.delete(`login:${code}`);
    await env.CONFIG.delete(triesKey);
    const config = await readConfig(env);
    return json({ ok: true, userId: entry.user, rewards: config.rewards, rate: config.rate }, 200, origin);
  }

  const userId = clean(body?.userId, 60);
  if (!/^\d{5,20}$/.test(userId)) return json({ ok: false, error: 'Chưa đăng nhập' }, 401, origin);
  const config = await readConfig(env);

  if (body.type === 'state') {
    const state = await readState(env, userId);
    return json({ ok: true, state, rewards: config.rewards, rate: config.rate, configV: await env.CONFIG?.get('config:v') || '' }, 200, origin);
  }

  if (body.type === 'action') {
    const actionId = clean(body.actionId, 80);
    const idemKey = actionId ? `action:${userId}:${actionId}` : '';
    if (idemKey && await env.CONFIG.get(idemKey)) {
      return json({ ok: true, duplicate: true, gained: 0, state: await readState(env, userId), rewards: config.rewards, rate: config.rate }, 200, origin);
    }
    const state = await readState(env, userId);
    // Server là nguồn thật: mọi số liệu điểm/tiến trình do Worker tính lại.
    let gained;
    try { gained = applyAction(state, body.action, config); }
    catch (err) { return json({ ok: false, error: err.message }, 400, origin); }
    await writeState(env, userId, state);
    if (idemKey) await env.CONFIG.put(idemKey, '1', { expirationTtl: 86400 });
    if (env.BOT_TOKEN && env.ADMIN_CHAT_ID && body.action?.type === 'buy') {
      const order = body.action?.type === 'buy' ? (state.redemptions || []).at(-1) : null;
      const text = order
        ? `🎁 Đổi quà mới\nUser: ${userId}\nQuà: ${order.icon || '🎁'} ${order.name || order.rewardId}\nGiá: ${order.cost}✦\nMã đơn: ${order.rid}\nCòn lại: ${state.xp}✦\n${new Date(order.at).toLocaleString('vi-VN')}\nDuyệt: /pending · /done ${userId} ${order.rid}`
        : `📚 ${userId} · ${body.action?.type}: ${clean(body.action?.rewardId || body.action?.stepId || body.action?.subject, 60)} · +${gained}✦ · tổng ${state.xp}✦`;
      await send(env.ADMIN_CHAT_ID, text, env, orderButtons([order], 'pending')).catch(() => {});
    }
    return json({ ok: true, gained, state, rewards: config.rewards, rate: config.rate }, 200, origin);
  }

  if (body.type === 'aiAsk') {
    if (!env.CONFIG || !env.AI_BRIDGE_SECRET) return json({ ok: false, error: 'AI chưa được cấu hình' }, 503, origin);
    const rid = clean(body.rid, 80);
    if (!AI_RID_RE.test(rid)) return json({ ok: false, error: 'Mã yêu cầu không hợp lệ' }, 400, origin);
    const prompt = aiPrompt(body.prompt);
    if (!prompt) return json({ ok: false, error: 'Thiếu nội dung câu hỏi' }, 400, origin);
    const hourKey = `ai:rate:${userId}:${new Date().toISOString().slice(0, 13)}`;
    const used = Number(await env.CONFIG.get(hourKey) || 0);
    if (used >= 20) return json({ ok: false, error: 'Đã hỏi AI quá nhiều trong giờ này. Thử lại sau.' }, 429, origin);
    await env.CONFIG.put(hourKey, String(used + 1), { expirationTtl: 3600 });
    await env.CONFIG.put(`ai:${userId}:${rid}`, JSON.stringify({ at: Date.now(), prompt: prompt.slice(0, 200) }), { expirationTtl: 3600 });
    await env.CONFIG.put(`ai:queue:${rid}`, JSON.stringify({ prompt, at: Date.now() }), { expirationTtl: 3600 });
    return json({ ok: true, rid }, 200, origin);
  }

  if (body.type === 'aiStatus') {
    if (!env.CONFIG) return json({ ok: false, error: 'Chưa gắn KV' }, 500, origin);
    const rid = clean(body.rid, 80);
    if (!AI_RID_RE.test(rid)) return json({ ok: false, error: 'Mã yêu cầu không hợp lệ' }, 400, origin);
    return json(await readAi(userId, rid, env), 200, origin);
  }

  if (body.type === 'ping') {
    return json({ ok: true, rewards: config.rewards, rate: config.rate, configV: await env.CONFIG?.get('config:v') || '' }, 200, origin);
  }

  return json({ ok: false, error: 'invalid payload' }, 400, origin);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/telegram') return handleTelegram(request, env);
    if (pathname === '/ai/result') {
      if (request.method !== 'POST') return new Response('method not allowed', { status: 405 });
      if (request.headers.get('X-AI-Bridge-Secret') !== env.AI_BRIDGE_SECRET) return new Response('forbidden', { status: 403 });
      let body;
      try { body = await request.json(); } catch { return new Response('bad json', { status: 400 }); }
      const rid = clean(body?.rid, 80);
      if (!AI_RID_RE.test(rid)) return json({ ok: false, error: 'bad rid' }, 400);
      await env.CONFIG.put(`ai:done:${rid}`, JSON.stringify({
        answer: aiPrompt(body.answer || ''),
        error: aiPrompt(body.error || ''),
        at: Date.now(),
      }), { expirationTtl: 3600 });
      await env.CONFIG.delete(`ai:queue:${rid}`);
      await env.CONFIG.delete(`ai:claim:${rid}`);
      return json({ ok: true }, 200);
    }
    if (pathname === '/ai/pending') {
      if (request.headers.get('X-AI-Bridge-Secret') !== env.AI_BRIDGE_SECRET) return new Response('forbidden', { status: 403 });
      if (!env.CONFIG) return json({ ok: false, error: 'Chưa gắn KV' }, 500);
      const page = await env.CONFIG.list({ prefix: 'ai:queue:' });
      const items = [];
      for (const key of page.keys) {
        const rid = key.name.slice(9);
        if (!AI_RID_RE.test(rid)) continue;
        if (await env.CONFIG.get(`ai:done:${rid}`)) { await env.CONFIG.delete(key.name); continue; }
        if (await env.CONFIG.get(`ai:claim:${rid}`)) continue;
        await env.CONFIG.put(`ai:claim:${rid}`, '1', { expirationTtl: 120 });
        const req = await env.CONFIG.get(`ai:queue:${rid}`, 'json');
        if (req?.prompt) items.push({ rid, prompt: req.prompt });
      }
      return json({ ok: true, items }, 200);
    }

    const origin = request.headers.get('Origin') || '';
    const allowed = isAllowedOrigin(origin, env.ALLOWED_ORIGIN);
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: { ...CORS, 'Access-Control-Allow-Origin': allowed ? origin || '*' : 'null', 'Vary': 'Origin' } });
    }
    if (!allowed) return json({ ok: false, error: 'origin not allowed' }, 403, 'null');
    if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405, origin);
    return handleApp(request, env, origin);
  },
};
