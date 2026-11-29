// Cầu nối AI local: poll hàng đợi trên Worker, gọi 9router trên máy này, gửi kết quả về Worker.
// Chạy: node scripts/ai-bridge.mjs  (tự đọc .env cạnh script hoặc ở thư mục repo)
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
  secret: process.env.AI_BRIDGE_SECRET,
  worker: process.env.AI_WORKER_URL,
  base: (process.env.LOCAL_AI_URL || 'http://localhost:3000/v1').replace(/\/$/, ''),
  model: process.env.LOCAL_AI_MODEL || 'local-model',
  key: process.env.LOCAL_AI_KEY || '',
};
for (const [name, value] of Object.entries({ AI_BRIDGE_SECRET: cfg.secret, AI_WORKER_URL: cfg.worker })) {
  if (!value) { console.error(`Thiếu ${name} trong .env`); process.exit(1); }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const workerUrl = cfg.worker.replace(/\/$/, '');

async function pending() {
  const res = await fetch(`${workerUrl}/ai/pending`, { headers: { 'X-AI-Bridge-Secret': cfg.secret } });
  if (!res.ok) throw new Error(`Worker trả ${res.status}`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Worker lỗi');
  return data.items || [];
}

async function askLocal(prompt) {
  const res = await fetch(`${cfg.base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}) },
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        { role: 'system', content: 'Bạn là gia sư lớp 9 Việt Nam đang ôn thi vào lớp 10. Giải thích cặn kẽ, từng bước, dễ hiểu, dùng tiếng Việt tự nhiên và từ ngữ lớp 9. Nêu kiến thức cần dùng, lý do đáp án đúng và lý do các đáp án sai. Trả lời bằng HTML ngắn gọn để app hiển thị đẹp: dùng <p>, <strong>, <ul><li>, <code>; không dùng <script>, <style>, <img>, <a>, thuộc tính, class hay id. Không dùng kiến thức ngoài chương trình, tối đa 400 từ.' },
        { role: 'user', content: prompt },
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
  // 9router có thể trả JSON thường hoặc SSE: data: {...}\n\ndata: [DONE]
  let data;
  const jsonPart = raw.split('data:')[0].trim();
  try { data = JSON.parse(jsonPart); }
  catch {
    const chunks = raw.split(/\r?\n/).filter((l) => l.startsWith('data:') && !l.includes('[DONE]')).map((l) => l.slice(5).trim());
    for (const chunk of chunks.reverse()) {
      try { const parsed = JSON.parse(chunk); if (parsed?.choices?.length) { data = parsed; break; } } catch {}
    }
  }
  const answer = data?.choices?.[0]?.message?.content;
  if (!answer) throw new Error('9router không trả nội dung');
  return String(answer).slice(0, 4000);
}

async function postResult(rid, answer, error = '') {
  const res = await fetch(`${workerUrl}/ai/result`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-AI-Bridge-Secret': cfg.secret },
    body: JSON.stringify({ rid, answer, error }),
  });
  if (!res.ok) throw new Error(`Worker trả ${res.status}`);
}

console.log('AI bridge sẵn sàng. Đang poll Worker...');
for (;;) {
  try {
    const items = await pending();
    for (const { rid, prompt } of items) {
      console.log(`AI ${rid}: đang hỏi 9router`);
      try {
        await postResult(rid, await askLocal(prompt));
        console.log(`AI ${rid}: đã trả kết quả`);
      } catch (err) {
        console.error(`AI ${rid}: ${err.message}`);
        await postResult(rid, '', err.message).catch((e) => console.error(`Không báo lỗi được: ${e.message}`));
      }
    }
    if (!items.length) await sleep(1000);
  } catch (err) {
    console.error(`Poll lỗi: ${err.message}`);
    await sleep(3000);
  }
}
