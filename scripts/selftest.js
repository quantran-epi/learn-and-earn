// Chạy: node scripts/selftest.js  (không cần dependency)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { STEPS, SUBJECTS, REWARDS, EXTRA_EXAMS } = await import(new URL('../js/content.js', import.meta.url));
const { buildExam } = await import(new URL('../js/exam.js', import.meta.url));

// Id cố định là hợp đồng lưu tiến trình. Không đổi/xoá id cũ khi bổ sung nội dung.
const LEGACY = {
  math: ['m1', 'm2', 'm7', 'm3', 'm8', 'm9', 'm4', 'm5', 'm10', 'm11', 'm6'],
  physics: ['p1', 'p2', 'p6', 'p3', 'p4', 'p7', 'p8', 'p5', 'p9'],
  english: ['e6', 'e1', 'e2', 'e7', 'e3', 'e4', 'e8', 'e5', 'e9'],
};
const ID_RE = /^[a-z0-9][a-z0-9_-]{1,79}$/;
const allLessonIds = new Set();
const allQuestionIds = new Set();
const allExamIds = new Set();
const validateQuestions = (questions, owner) => {
  for (const q of questions) {
    assert.match(q.id || '', ID_RE, `${owner}: question id must be a fixed literal`);
    assert.ok(!allQuestionIds.has(q.id), `duplicate question id ${q.id}`);
    allQuestionIds.add(q.id);
    assert.equal(q.options.length, 4, `${owner}: need 4 options`);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, `${owner}: bad answer`);
    assert.ok(q.q && q.why, `${owner}: missing question or explanation`);
    assert.equal(new Set(q.options).size, 4, `${owner}: duplicate options in "${q.q}"`);
  }
};
let questions = 0;
let lessons = 0;
for (const [subject, steps] of Object.entries(STEPS)) {
  assert.ok(SUBJECTS[subject], `missing subject ${subject}`);
  assert.ok(steps.length >= 20, `${subject} has too few steps`);
  for (const legacy of LEGACY[subject]) assert.ok(steps.some((s) => s.id === legacy), `${subject}: legacy id ${legacy} was removed`);
  for (const step of steps) {
    lessons++;
    assert.match(step.id || '', ID_RE, `${subject}: lesson id must be a fixed literal`);
    assert.ok(!allLessonIds.has(step.id), `duplicate lesson id ${step.id}`);
    allLessonIds.add(step.id);
    assert.ok(step.title && step.idea && step.formula && Array.isArray(step.facts), `incomplete step ${step.id}`);
    assert.ok(step.questions.length >= 4 && step.questions.length <= 5, `${step.id}: need 4-5 questions`);
    questions += step.questions.length;
    validateQuestions(step.questions, step.id);
  }
}
assert.ok(lessons >= 80, `content too small: ${lessons} lessons`);
assert.ok(questions >= 350, `content too small: ${questions} questions`);
for (const exam of EXTRA_EXAMS) {
  assert.match(exam.id || '', ID_RE, 'exam id must be a fixed literal');
  assert.ok(!allExamIds.has(exam.id), `duplicate exam id ${exam.id}`);
  allExamIds.add(exam.id);
  assert.ok(SUBJECTS[exam.subject], `exam ${exam.id}: unknown subject`);
  assert.ok(exam.title && Array.isArray(exam.questions) && exam.questions.length, `exam ${exam.id}: incomplete`);
  validateQuestions(exam.questions, exam.id);
}
assert.equal(new Set(REWARDS.map((r) => r.id)).size, REWARDS.length, 'duplicate reward ids');
assert.ok(REWARDS.every((r) => r.cost > 0), 'reward cost must be positive');

// Mỗi đề thi ngẫu nhiên phải có 10 câu, không trùng id và không trùng nội dung.
for (const [subject, steps] of Object.entries(STEPS)) {
  for (let i = 0; i < 500; i++) {
    const exam = buildExam(steps);
    assert.equal(exam.length, 10, `${subject}: exam must have 10 questions`);
    assert.equal(new Set(exam.map((q) => q.id)).size, 10, `${subject}: duplicate question id in exam`);
    assert.equal(new Set(exam.map((q) => String(q.q).trim().replace(/\s+/g, ' '))).size, 10, `${subject}: duplicate question text in exam`);
    const next = buildExam(steps, exam.map((q) => q.id));
    assert.equal(next.filter((q) => exam.some((p) => p.id === q.id)).length, 0, `${subject}: consecutive exams must not repeat`);
  }
}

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
    async get(key) { const v = this.data.get(key); return v === undefined ? null : JSON.parse(v); },
    async put(key, value) { this.data.set(key, value); },
    async delete(key) { this.data.delete(key); },
    async list({ prefix }) {
      return { keys: [...this.data.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true };
    },
  },
};
const appReq = (payload, origin = 'https://user.github.io') => new Request('https://example.workers.dev/', {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
});

const worker = globalThis.__worker;
const hookReq = (text, chatId = '-100', secret = 'secret-123') => new Request('https://example.workers.dev/telegram', {
  method: 'POST',
  headers: { 'X-Telegram-Bot-Api-Secret-Token': secret },
  body: JSON.stringify({ message: { chat: { id: chatId }, text } }),
});
await worker.fetch(hookReq('/start'), env);
assert.match(telegramCalls.at(-1).payload.text, /Đăng nhập app/);

// /login phát mã 1 lần, gắn đúng user Telegram.
await worker.fetch(hookReq('/login', '555123456'), env);
const code = telegramCalls.at(-1).payload.text.match(/(\d{6})/)[1];
const login = await (await worker.fetch(appReq({ type: 'login', code }), env)).json();
assert.equal(login.userId, '555123456');
assert.equal((await worker.fetch(appReq({ type: 'login', code }), env)).status, 401, 'code must be single use');

const userId = login.userId;
assert.equal((await worker.fetch(appReq({ type: 'state', userId: 'khong-hop-le' }), env)).status, 401);
const initial = await (await worker.fetch(appReq({ type: 'state', userId }), env)).json();
assert.equal(initial.state.xp, 0);

const action = async (a, id = userId) => (await worker.fetch(appReq({ type: 'action', userId: id, action: a }), env)).json();
let r = await action({ type: 'complete', subject: 'math', stepId: 'm1', stars: 3 });
assert.equal(r.gained, 50, 'server awards rate * stars, ignores client xp');
r = await action({ type: 'exam', subject: 'math', score: 80, correct: 4, total: 10 });
assert.equal(r.gained, 16);
assert.equal(r.state.xp, 66);
assert.equal(r.state.progress['math:m1'].stars, 3);
assert.equal(r.state.history.length, 1);
assert.equal((await worker.fetch(appReq({ type: 'action', userId, action: { type: 'buy', rewardId: 'custom' } }), env)).ok, true);
assert.match(telegramCalls.at(-1).payload.text, /Đổi quà mới/);
assert.match(telegramCalls.at(-1).payload.text, /Quà bot/);
r = await (await worker.fetch(appReq({ type: 'unknown', userId }), env)).json();
assert.equal(r.ok, false, 'unknown type rejected');
const afterBuy = await (await worker.fetch(appReq({ type: 'state', userId }), env)).json();
assert.equal(afterBuy.state.xp, 41);
assert.ok(afterBuy.state.redemptions.length >= 1);
assert.equal(afterBuy.state.redemptions[0].fulfilled, false);
assert.equal((await action({ type: 'buy', rewardId: 'custom' })).ok, true, 'can buy again while pending');
assert.equal((await action({ type: 'complete', subject: 'math', stepId: 'm1', stars: 3, xp: 999999 })).state.xp, 66, 'client xp ignored');

await worker.fetch(hookReq('/user 555123456'), env);
assert.match(telegramCalls.at(-1).payload.text, /555123456/);
assert.match(telegramCalls.at(-1).payload.text, /Quà bot/);
assert.match(telegramCalls.at(-1).payload.text, /⏳ chờ gửi/);
await worker.fetch(hookReq('/pending'), env);
assert.match(telegramCalls.at(-1).payload.text, /order-/);
assert.match(telegramCalls.at(-1).payload.text, /⏳ chờ gửi/);
const rid = afterBuy.state.redemptions[0].rid;
await worker.fetch(hookReq(`/done 555123456 ${rid}`), env);
assert.match(telegramCalls.at(-1).payload.text, /đã chuyển/);
const afterDone = await (await worker.fetch(appReq({ type: 'state', userId }), env)).json();
assert.equal(afterDone.state.redemptions[0].fulfilled, true);
assert.equal((await action({ type: 'buy', rewardId: 'custom' })).ok, true, 'can buy same reward again after admin marks done');
const afterRepeat = await (await worker.fetch(appReq({ type: 'state', userId }), env)).json();
assert.equal(afterRepeat.state.redemptions.length, afterDone.state.redemptions.length + 1);
assert.equal(afterRepeat.state.redemptions.at(-1).fulfilled, false);
const idem = 'test-action-1';
const firstIdem = await (await worker.fetch(appReq({ type: 'action', userId, actionId: idem, action: { type: 'exam', subject: 'math', score: 60, correct: 3, total: 10 } }), env)).json();
const secondIdem = await (await worker.fetch(appReq({ type: 'action', userId, actionId: idem, action: { type: 'exam', subject: 'math', score: 60, correct: 3, total: 10 } }), env)).json();
assert.equal(secondIdem.duplicate, true, 'duplicate actionId must not award twice');
assert.equal(secondIdem.state.xp, firstIdem.state.xp);
await worker.fetch(hookReq('/pending'), env);
assert.match(telegramCalls.at(-1).payload.text, /order-/);
await worker.fetch(hookReq('/orders'), env);
assert.match(telegramCalls.at(-1).payload.text, /✅ đã gửi/);
await worker.fetch(hookReq('/users'), env);
assert.match(telegramCalls.at(-1).payload.text, /555123456/);

const bad = await worker.fetch(appReq({ type: 'state', userId }, 'https://evil.example'), env);
assert.equal(bad.status, 403);
const beforeIgnore = telegramCalls.length;
await worker.fetch(hookReq('/setrate 9', '555123456'), env);
assert.equal(telegramCalls.length, beforeIgnore, 'non-admin cannot change rate');
const forbiddenHook = await worker.fetch(hookReq('/setrate 9', '-100', 'wrong'), env);
assert.equal(forbiddenHook.status, 403);

await worker.fetch(hookReq('/setrate 1.7'), env);
assert.equal((await (await worker.fetch(appReq({ type: 'ping', userId }), env)).json()).rate, 1.7);
await worker.fetch(hookReq('/addreward 80 🌙 Quà đêm'), env);
const added = (await (await worker.fetch(appReq({ type: 'ping', userId }), env)).json()).rewards.at(-1);
assert.equal(added.name, 'Quà đêm');
await worker.fetch(hookReq(`/delreward ${added.id}`), env);
assert.equal((await (await worker.fetch(appReq({ type: 'ping', userId }), env)).json()).rewards.some((x) => x.id === added.id), false);

// IndexedDB wrapper: get() phải đọc được giá trị đã put (onsuccess nằm trên request).
const kv = new Map();
const store = {
  get(key) { const req = {}; queueMicrotask(() => { req.result = kv.get(key); req.onsuccess?.({ target: req }); }); return req; },
  put(value, key) { const req = {}; queueMicrotask(() => { kv.set(key, value); req.result = key; req.onsuccess?.({ target: req }); }); return req; },
};
globalThis.indexedDB = {
  open() {
    const req = {};
    queueMicrotask(() => {
      req.result = { objectStoreNames: new Set(['kv']), close() {}, transaction: () => ({ objectStore: () => store }) };
      req.onsuccess?.();
    });
    return req;
  },
};
const { get, set } = await import(new URL('../js/db.js?selftest=1', import.meta.url));
await set('auth:v1', { userId: '555123456' });
assert.deepEqual(await get('auth:v1'), { userId: '555123456' }, 'IndexedDB get must resolve the stored value');
assert.equal(await get('missing'), undefined);

console.log(`OK — ${Object.keys(STEPS).length} môn, ${questions} câu, worker login/server-state/admin checks passed`);
