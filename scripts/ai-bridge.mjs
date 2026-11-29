// AI relay chạy trên máy bạn: app → Cloudflare Tunnel → relay này → 9router.
// Chạy: node scripts/ai-bridge.mjs  (tự đọc .env cạnh script hoặc ở repo)
// .env: LOCAL_AI_URL=http://localhost:3000/v1
//       LOCAL_AI_MODEL=<tên model>
//       LOCAL_AI_KEY=<api key nếu có>
//       PORT=8787 (tuỳ chọn)
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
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
  port: Number(process.env.PORT || 8787),
  base: (process.env.LOCAL_AI_URL || 'http://localhost:3000/v1').replace(/\/$/, ''),
  model: process.env.LOCAL_AI_MODEL || 'local-model',
  key: process.env.LOCAL_AI_KEY || '',
};

const cors = {
  'Access-Control-Allow-Origin': 'https://quantran-epi.github.io',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Vary': 'Origin',
};

function pickAnswer(raw) {
  const jsonPart = raw.split('data:')[0].trim();
  try {
    const data = JSON.parse(jsonPart);
    return data?.choices?.[0]?.message?.content;
  } catch {}
  const chunks = raw.split(/\r?\n/).filter((l) => l.startsWith('data:') && !l.includes('[DONE]')).map((l) => l.slice(5).trim());
  for (const chunk of chunks.reverse()) {
    try {
      const data = JSON.parse(chunk);
      if (data?.choices?.[0]?.message?.content) return data.choices[0].message.content;
      if (data?.choices?.[0]?.delta?.content) return data.choices[0].delta.content;
    } catch {}
  }
  return '';
}

async function askLocal(prompt) {
  const res = await fetch(`${cfg.base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}) },
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        { role: 'system', content: 'Bạn là gia sư lớp 9 Việt Nam đang ôn thi vào lớp 10. Giải thích cặn kẽ, từng bước, dễ hiểu, dùng tiếng Việt tự nhiên. Nêu kiến thức cần dùng, lý do đáp án đúng và lý do các đáp án sai. Trả lời bằng HTML ngắn gọn: chỉ dùng <p>, <strong>, <ul>, <li>, <code>. Không dùng script, style, ảnh, link, thuộc tính, class, id. Tối đa 400 từ.' },
        { role: 'user', content: String(prompt || '').slice(0, 4000) },
      ],
      temperature: 0.3,
    }),
  });
  const raw = await res.text();
  if (!res.ok) {
    let msg = `9router HTTP ${res.status}`;
    try { msg = JSON.parse(raw)?.error?.message || msg; } catch {}
    throw new Error(msg);
  }
  const answer = pickAnswer(raw);
  if (!answer) throw new Error('9router không trả nội dung');
  return String(answer).slice(0, 4000);
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  if (req.method !== 'POST' || url.pathname !== '/ask') {
    return res.writeHead(405, cors).end(JSON.stringify({ ok: false, error: 'method not allowed' }));
  }
  try {
    let body = '';
    for await (const chunk of req) body += chunk;
    const prompt = JSON.parse(body).prompt;
    if (!prompt) throw new Error('Thiếu prompt');
    const answer = await askLocal(prompt);
    res.writeHead(200, { ...cors, 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, answer }));
  } catch (err) {
    res.writeHead(400, { ...cors, 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: err.message }));
  }
}).listen(cfg.port, '127.0.0.1', () => console.log(`AI relay sẵn sàng: http://localhost:${cfg.port}/ask`));
