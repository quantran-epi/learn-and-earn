// Chạy: node scripts/selftest.js  (không cần dependency)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { STEPS, SUBJECTS, REWARDS } = await import(new URL('../js/content.js', import.meta.url));

let questions = 0;
for (const [subject, steps] of Object.entries(STEPS)) {
  assert.ok(SUBJECTS[subject], `missing subject ${subject}`);
  assert.ok(steps.length >= 5, `${subject} has too few steps`);
  const seen = new Set();
  for (const step of steps) {
    assert.ok(step.id && step.title && step.idea && step.formula, `incomplete step ${step.id}`);
    assert.ok(!seen.has(step.id), `duplicate step ${step.id}`);
    seen.add(step.id);
    assert.ok(step.questions.length >= 4, `${step.id} has too few questions`);
    for (const q of step.questions) {
      questions++;
      assert.equal(q.options.length, 4, `${step.id}: need 4 options`);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, `${step.id}: bad answer`);
      assert.ok(q.q && q.why, `${step.id}: missing question or explanation`);
      assert.equal(new Set(q.options).size, 4, `${step.id}: duplicate options in "${q.q}"`);
    }
  }
}
assert.equal(new Set(REWARDS.map((r) => r.id)).size, REWARDS.length, 'duplicate reward ids');
assert.ok(REWARDS.every((r) => r.cost > 0), 'reward cost must be positive');

// Worker: tách export để chạy trong Node, mock Telegram API.
const workerSrc = readFileSync(root + 'worker/worker.js', 'utf8').replace('export default', 'globalThis.__worker =');
globalThis.__worker = null;
new Function('globalThis', workerSrc)(globalThis);
const telegramCalls = [];
globalThis.fetch = async (url, init) => {
  telegramCalls.push({ url, payload: JSON.parse(init.body) });
  return new Response(JSON.stringify({ ok: true }), { status: 200 });
};

const env = {
  BOT_TOKEN: 'test-token',
  ADMIN_CHAT_ID: '-100',
  ALLOWED_ORIGIN: 'user.github.io',
  REWARDS_JSON: JSON.stringify([{ id: 'custom', icon: '🎁', name: 'Quà bot', cost: 25 }]),
  RATE: '2',
  TELEGRAM_WEBHOOK_SECRET: 'secret-123',
  CONFIG: {
    data: new Map(),
    async get(key) { return this.data.has(key) ? JSON.parse(this.data.get(key)) : null; },
    async put(key, value) { this.data.set(key, value); },
  },
};
const req = (type, extra = {}) => new Request('https://example.workers.dev/', {
  method: 'POST',
  headers: { Origin: 'https://user.github.io', 'Content-Type': 'application/json' },
  body: JSON.stringify({ type, client: { xp: 10, ...extra.client }, deviceId: 'phone-1' }),
});

const worker = globalThis.__worker;
const config = await worker.fetch(req('config'), env);
const configData = await config.json();
assert.equal(configData.rate, 2);
assert.equal(configData.rewards[0].id, 'custom');
assert.equal(telegramCalls.length, 0, 'config poll must not send Telegram');

const sync = await worker.fetch(req('sync', { client: { streak: 3, progress: { 'math:m1': { stars: 2 } } } }), env);
assert.equal((await sync.json()).ok, true);
assert.equal(telegramCalls.length, 1, 'sync must send one Telegram backup');
assert.equal(telegramCalls[0].payload.chat_id, '-100', 'must use admin chat, never client chat');
assert.match(telegramCalls[0].payload.text, /phone-1/);

const bad = await worker.fetch(new Request('https://example.workers.dev/', {
  method: 'POST',
  headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'config', client: { xp: 0 } }),
}), env);
assert.equal(bad.status, 403);

const hookReq = (text, chatId = '-100', secret = 'secret-123') => new Request('https://example.workers.dev/telegram', {
  method: 'POST',
  headers: { 'X-Telegram-Bot-Api-Secret-Token': secret },
  body: JSON.stringify({ message: { chat: { id: chatId }, text } }),
});
await worker.fetch(hookReq('/help'), env);
assert.match(telegramCalls.at(-1).payload.text, /setrate/);
await worker.fetch(hookReq('/start'), env);
assert.match(telegramCalls.at(-1).payload.text, /Kết nối app/);
assert.match(telegramCalls.at(-1).payload.text, /Worker URL/);
await worker.fetch(hookReq('/setrate 1.7'), env);
assert.equal((await readConfigFromApp()).rate, 1.7);
await worker.fetch(hookReq('/addreward 80 🌙 Quà đêm'), env);
const afterAdd = await readConfigFromApp();
assert.equal(afterAdd.rewards.at(-1).name, 'Quà đêm');
const addedId = afterAdd.rewards.at(-1).id;
await worker.fetch(hookReq(`/delreward ${addedId}`), env);
assert.equal((await readConfigFromApp()).rewards.some((r) => r.id === addedId), false);
const beforeIgnore = telegramCalls.length;
await worker.fetch(hookReq('/setrate 9', '-999'), env);
assert.equal(telegramCalls.length, beforeIgnore, 'ignores non-admin chat');
const forbiddenHook = await worker.fetch(hookReq('/setrate 9', '-100', 'wrong'), env);
assert.equal(forbiddenHook.status, 403);

async function readConfigFromApp() {
  const res = await worker.fetch(req('config'), env);
  return res.json();
}

console.log(`OK — ${Object.keys(STEPS).length} môn, ${questions} câu, worker config/sync/origin/bot checks passed`);
