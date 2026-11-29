// Cầu nối AI local: poll bot Telegram, gọi 9router trên máy này, gửi kết quả về Worker.
// Không cần dependency. Chạy: node scripts/ai-bridge.mjs
// Env bắt buộc:
//   AI_BRIDGE_BOT_TOKEN   token bot cầu nối (không phải bot admin)
//   AI_BRIDGE_CHAT_ID     chat nhận lệnh (chat riêng với bot cầu nối)
//   AI_BRIDGE_SECRET      cùngsecret với Worker
//   AI_WORKER_URL         https://<worker>/  (có dấu / cuối)
// Env tuỳ chọn:
//   LOCAL_AI_URL          mặc định http://localhost:3000/v1
//   LOCAL_AI_MODEL        tên model trong 9router
//   LOCAL_AI_KEY          nếu 9router yêu cầuAuthorization
//   AI_OFFSET_FILE        mặc định .ai-bridge-offset

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

// Tự nạp .env cạnh file hoặc .env ở thư mục hiện tại. Không cần export biến.
for (const file of [new URL('../.env', import.meta.url), new URL('./.env', import.meta.url)]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  break;
}

const cfg = {
  token: process.env.AI_BRIDGE_BOT_TOKEN,
  chatId: process.env.AI_BRIDGE_CHAT_ID,
  secret: process.env.AI_BRIDGE_SECRET,
  worker: process.env.AI_WORKER_URL,
  base: (process.env.LOCAL_AI_URL || 'http://localhost:3000/v1').replace(/\/$/, ''),
  model: process.env.LOCAL_AI_MODEL || 'local-model',
  key: process.env.LOCAL_AI_KEY || '',
  offsetFile: process.env.AI_OFFSET_FILE || '.ai-bridge-offset',
};
for (const [name, value] of Object.entries(cfg)) {
  if (['token', 'chatId', 'secret', 'worker'].includes(name) && !value) {
    console.error(`Thiếu biến môi trường ${name}`);
    process.exit(1);
  }
}

let offset = 0;
try { if (existsSync(cfg.offsetFile)) offset = Number(readFileSync(cfg.offsetFile, 'utf8')) || 0; } catch {}
const saveOffset = (value) => { offset = value; try { writeFileSync(cfg.offsetFile, String(value)); } catch {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tg = async (method, payload) => {
  const res = await fetch(`https://api.telegram.org/bot${cfg.token}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw new Error(data.description || `Telegram ${method} failed`);
  return data.result;
};

async function askLocal(prompt) {
  const res = await fetch(`${cfg.base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}) },
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        { role: 'system', content: 'Bạn là gia sư lớp 9 Việt Nam. Giải thích ngắn gọn, đúng chương trình lớp 9, tự nhiên, tối đa 200 từ. Chỉ trả lời bằng tiếng Việt.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.3,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `9router HTTP ${res.status}`);
  const answer = data?.choices?.[0]?.message?.content;
  if (!answer) throw new Error('9router không trả nội dung');
  return String(answer).slice(0, 4000);
}

async function postResult(rid, answer, error = '') {
  const res = await fetch(`${cfg.worker.replace(/\/$/, '')}/ai/result`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-AI-Bridge-Secret': cfg.secret },
    body: JSON.stringify({ rid, answer, error }),
  });
  if (!res.ok) throw new Error(`Worker trả ${res.status}`);
}

async function loop() {
  const updates = await tg('getUpdates', { offset, timeout: 20, allowed_updates: ['message'] });
  for (const update of updates) {
    saveOffset(update.update_id + 1);
    const text = String(update.message?.text || '');
    if (cfg.chatId && String(update.message?.chat?.id) !== String(cfg.chatId)) continue;
    const match = text.match(/^AI ([a-zA-Z0-9_-]{8,80})\n([\s\S]+)$/);
    if (!match) continue;
    const [, rid, prompt] = match;
    console.log(`AI ${rid}: đang hỏi 9router`);
    try {
      const answer = await askLocal(prompt);
      await postResult(rid, answer);
      console.log(`AI ${rid}: đã trả kết quả`);
    } catch (err) {
      console.error(`AI ${rid}: ${err.message}`);
      await postResult(rid, '', err.message).catch((e) => console.error(`Không báo lỗi được: ${e.message}`));
    }
  }
}

console.log('AI bridge sẵn sàng. Đang poll bot...');
for (;;) {
  try { await loop(); }
  catch (err) { console.error(`Poll lỗi: ${err.message}`); await sleep(3000); }
}
