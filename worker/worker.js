// Cloudflare Worker cho app Lên 10 Quest.
// Token bot nằm trong secret BOT_TOKEN — không gửi về GitHub Pages.
//
// POST /          → app gọi. type 'config' lấy cấu hình; type 'sync' lấy cấu hình + backup Telegram.
// POST /telegram  → Telegram webhook. Admin dùng bot để đổi RATE / danh sách quà.
//
// Secrets:  BOT_TOKEN, ADMIN_CHAT_ID, TELEGRAM_WEBHOOK_SECRET
// Vars:     ALLOWED_ORIGIN, REWARDS_JSON, RATE
// KV:       CONFIG (bắt buộc để lệnh bot lưu được cấu hình)

const CORS = {
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const DEFAULT_REWARDS = [
  { id: 'sticker-star', icon: '⭐', name: 'Huy hiệu Ngôi sao', cost: 60 },
  { id: 'sticker-rocket', icon: '🚀', name: 'Huy hiệu Tên lửa', cost: 100 },
];

function isAllowedOrigin(origin, allowed) {
  if (!allowed) return true;
  if (!origin) return false;
  try {
    const host = new URL(origin).hostname;
    return host === allowed || host.endsWith(`.${allowed}`);
  } catch {
    return false;
  }
}

function json(body, status = 200, origin = '') {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Access-Control-Allow-Origin': origin || '*', 'Content-Type': 'application/json' },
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

async function send(chatId, text, env) {
  if (!env.BOT_TOKEN || !chatId) return;
  await telegram('sendMessage', { chat_id: chatId, text }, env.BOT_TOKEN);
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
}

const HELP = [
  '🎮 Lên 10 Quest — bảng điều khiển admin',
  '',
  '1️⃣ Kết nối app',
  '• Mở app → Cá nhân.',
  '• Worker URL: https://len10-quest-sync.dev-testmail098.workers.dev',
  '• Mã thiết bị: tên bất kỳ,vd: dien-thoai-quan.',
  '• Bật đồng bộ → bấm Đồng bộ ngay.',
  '• App tự lấy cấu hình mỗi 5 phút. Backup tiến độ gửi về đúng chat admin này.',
  '',
  '2️⃣ Đổi tỉ lệ điểm',
  '/rate — xem tỉ lệ hiện tại.',
  '/setrate 1.5 — đổi tỉ lệ (0.1 đến 10).',
  'Ví dụ: 1.5 nghĩa là 10✦ thưởng thành 15✦.',
  '',
  '3️⃣ Quản lý quà',
  '/rewards — xem danh sách quà + id.',
  '/addreward 150 🌿 Theme Bạc hà — thêm quà.',
  '/delreward bot-1234567890 — xoá quà theo id.',
  '/reset — về cấu hình mặc định.',
  '',
  'Thay đổi lưu vào KV; app nhận ở lần poll tiếp theo (tối đa 5 phút).',
  'Mọi lệnh chỉ phản hồi trong chat admin này.',
].join('\n');

async function handleTelegram(request, env) {
  if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response('forbidden', { status: 403 });
  }
  let update;
  try { update = await request.json(); } catch { return new Response('bad json', { status: 400 }); }

  const chatId = String(update.message?.chat?.id || '');
  if (!chatId || chatId !== String(env.ADMIN_CHAT_ID)) return new Response('ok');

  const text = String(update.message.text || '').trim();
  const [cmd, ...args] = text.split(/\s+/);
  try {
    if (cmd === '/start' || cmd === '/help') {
      await send(chatId, HELP, env);
    } else if (cmd === '/rate') {
      const { rate } = await readConfig(env);
      await send(chatId, `Tỉ lệ đổi điểm hiện tại: ${rate}✦`, env);
    } else if (cmd === '/setrate') {
      const rate = Number(args[0]);
      if (!Number.isFinite(rate) || rate < 0.1 || rate > 10) {
        await send(chatId, 'Dùng: /setrate 1.5 (từ 0.1 đến 10)', env);
      } else {
        const config = await readConfig(env);
        config.rate = rate;
        await writeConfig(env, config);
        await send(chatId, `Đã đổi tỉ lệ thành ${rate}✦. App sẽ nhận trong lần poll tiếp theo.`, env);
      }
    } else if (cmd === '/rewards') {
      const { rewards } = await readConfig(env);
      const list = rewards.map((r) => `${r.id} — ${r.icon} ${r.name}: ${r.cost}✦`).join('\n') || 'Chưa có quà.';
      await send(chatId, list, env);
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
        await send(chatId, `Đã thêm ${icon} ${name} (${Math.round(cost)}✦).`, env);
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
        await send(chatId, `Đã xoá quà ${id}.`, env);
      }
    } else if (cmd === '/reset') {
      await writeConfig(env, { rewards: DEFAULT_REWARDS, rate: 1 });
      await send(chatId, 'Đã về cấu hình mặc định.', env);
    }
  } catch (err) {
    await send(chatId, `Lỗi: ${err.message}`, env);
  }
  return new Response('ok');
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/telegram') return handleTelegram(request, env);

    const origin = request.headers.get('Origin') || '';
    const allowed = isAllowedOrigin(origin, env.ALLOWED_ORIGIN);
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: { ...CORS, 'Access-Control-Allow-Origin': allowed ? origin || '*' : 'null' } });
    }
    if (!allowed) return json({ ok: false, error: 'origin not allowed' }, 403, 'null');

    let body;
    try { body = await request.json(); } catch { return json({ ok: false, error: 'invalid json' }, 400, origin); }
    if (!['sync', 'config'].includes(body?.type) || !body.client || typeof body.client.xp !== 'number') {
      return json({ ok: false, error: 'invalid payload' }, 400, origin);
    }

    const config = await readConfig(env);

    // Chỉ gửi backup tới ADMIN_CHAT_ID. Không tin chatId từ client.
    if (body.type === 'sync' && env.BOT_TOKEN && env.ADMIN_CHAT_ID) {
      const c = body.client;
      const device = typeof body.deviceId === 'string' ? body.deviceId.slice(0, 60) : 'không tên';
      const text = `📚 Lên 10 Quest backup\nThiết bị: ${device}\nXP: ${c.xp} ✦ | Streak: ${c.streak || 0} ngày\nBài xong: ${Object.keys(c.progress || {}).length} | Quà: ${(c.rewards || []).length}\n5 lần thi gần nhất: ${JSON.stringify(c.history || []).slice(0, 400)}\n${new Date().toISOString()}`;
      await send(env.ADMIN_CHAT_ID, text, env).catch(() => {});
    }

    return json({ ok: true, rewards: config.rewards, rate: config.rate }, 200, origin);
  },
};
