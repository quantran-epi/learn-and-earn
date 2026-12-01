// Chạy: node scripts/selftest.js  (không cần dependency)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { STEPS, SUBJECTS, REWARDS, EXTRA_EXAMS } = await import(new URL('../js/content.js', import.meta.url));
const { REWARD_PRESETS } = await import(new URL('../js/rewards.js', import.meta.url));
const { LEVELS, levelFor, levelForCost, isRewardUnlocked } = await import(new URL('../js/levels.js', import.meta.url));
const { rollMysteryBox } = await import(new URL('../js/mystery-box.js', import.meta.url));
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
const allQuestionTexts = new Set();
const allExamIds = new Set();
const normText = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
const validateQuestions = (questions, owner) => {
  for (const q of questions) {
    assert.match(q.id || '', ID_RE, `${owner}: question id must be a fixed literal`);
    assert.ok(!allQuestionIds.has(q.id), `duplicate question id ${q.id}`);
    allQuestionIds.add(q.id);
    const text = normText(q.q);
    assert.ok(!allQuestionTexts.has(text), `duplicate question text: "${q.q}"`);
    allQuestionTexts.add(text);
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
  const rank = { 'Dễ': 0, 'Trung bình': 1, 'Khó': 2 };
  for (let i = 1; i < steps.length; i++) assert.ok((rank[steps[i - 1].level] ?? 3) <= (rank[steps[i].level] ?? 3), `${subject}: lessons must run easy to hard (${steps[i - 1].id} → ${steps[i].id})`);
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
assert.ok(lessons >= 145, `content too small: ${lessons} lessons`);
assert.ok(questions >= 650, `content too small: ${questions} questions`);
for (const exam of EXTRA_EXAMS) {
  assert.match(exam.id || '', ID_RE, 'exam id must be a fixed literal');
  assert.ok(!allExamIds.has(exam.id), `duplicate exam id ${exam.id}`);
  allExamIds.add(exam.id);
  assert.ok(SUBJECTS[exam.subject], `exam ${exam.id}: unknown subject`);
  assert.ok(exam.title && Array.isArray(exam.questions) && exam.questions.length, `exam ${exam.id}: incomplete`);
  validateQuestions(exam.questions, exam.id);
}
const examQuestions = EXTRA_EXAMS.reduce((n, e) => n + e.questions.length, 0);
assert.ok(EXTRA_EXAMS.length >= 9, `too few fixed exams: ${EXTRA_EXAMS.length}`);
assert.ok(examQuestions >= 135, `too few fixed exam questions: ${examQuestions}`);
assert.equal(new Set(REWARDS.map((r) => r.id)).size, REWARDS.length, 'duplicate reward ids');
assert.equal(new Set(REWARDS.map((r) => r.name.toLowerCase())).size, REWARDS.length, 'duplicate reward names');
assert.ok(REWARDS.every((r) => r.cost > 0), 'reward cost must be positive');
assert.deepEqual(REWARDS.map((r) => r.cost), [...REWARDS.map((r) => r.cost)].sort((a, b) => a - b), 'catalog must be sorted by cost');
// Hệ thống quà: tiền mặt nhiều mệnh giá, truyện, sticker, quần áo, giày dép, đồ ăn, đồ công nghệ.
assert.ok(REWARDS.filter((r) => r.name.includes('Tiền mặt')).length >= 6, 'too few cash tiers');
assert.ok(REWARDS.some((r) => /truyện/i.test(r.name)), 'missing comic rewards');
assert.ok(REWARDS.some((r) => /sticker/i.test(r.name)), 'missing sticker rewards');
assert.ok(REWARDS.some((r) => /áo|mũ/i.test(r.name)), 'missing clothing rewards');
assert.ok(REWARDS.some((r) => /giày|dép/i.test(r.name)), 'missing shoes rewards');
assert.ok(REWARDS.some((r) => /gà rán|bánh tráng|trà sữa/i.test(r.name)), 'missing food rewards');
assert.ok(REWARDS.some((r) => r.mystery), 'missing mystery box reward');
assert.ok(!REWARDS.some((r) => /buổi|khoá kỹ năng|vé xem/i.test(r.name)), 'only physical rewards allowed');
assert.ok(REWARDS.some((r) => /tai nghe|máy tính bảng/i.test(r.name)), 'missing tech rewards');
assert.ok(REWARDS.length >= 25, `too few rewards: ${REWARDS.length}`);
assert.ok(!REWARDS.some((r) => /huy hiệu|theme|vương miện/i.test(r.name)), 'badge/theme rewards must be removed');
assert.equal(Math.min(...REWARDS.map((r) => r.cost)), 50, 'lowest reward cost must be 50');
assert.ok(REWARDS.every((r) => r.cost >= 50 && r.cost <= 9000), 'reward cost outside 50-9000 range');
const cashTiers = REWARDS.filter((r) => r.name.includes('Tiền mặt'));
assert.deepEqual(cashTiers.map((r) => r.cost), [...cashTiers.map((r) => r.cost)].sort((a, b) => a - b), 'cash costs must increase with denomination');
assert.equal(new Set(REWARD_PRESETS.map((p) => p[4])).size, REWARD_PRESETS.length, 'duplicate reward preset callback keys');
assert.ok(REWARD_PRESETS.every((p) => REWARDS.some((r) => r.cost === p[1] && r.name === p[3])), 'reward preset must match catalog');

// Cấp chăm chỉ: mốc ngày tăng dần, trần quà tăng dần, mọi món trong danh mục đều có cấp mở.
for (let i = 1; i < LEVELS.length; i++) {
  assert.ok(LEVELS[i].days > LEVELS[i - 1].days, 'level day thresholds must increase');
  assert.ok(LEVELS[i].maxCost > LEVELS[i - 1].maxCost, 'level reward caps must increase');
  assert.equal(LEVELS[i].lv, LEVELS[i - 1].lv + 1, 'level numbers must be sequential');
}
assert.equal(levelFor(0, 0).lv, 1, 'new user starts at level 1');
assert.equal(levelFor(0, 90).lv, LEVELS.length, 'streak counts toward level');
assert.equal(levelFor(10 ** 6).lv, LEVELS.length, 'level caps at the last tier');
assert.ok(REWARDS.every((r) => levelForCost(r.cost)), 'every reward must be unlockable at some level');
assert.ok(isRewardUnlocked({ cost: 50 }, LEVELS[0]) && !isRewardUnlocked({ cost: 9000 }, LEVELS[0]), 'level 1 locks expensive rewards');

// Hộp bí ẩn không bao giờ vượt trần quà của cấp hiện tại.
for (let i = 0; i < 4000; i++) {
  const got = rollMysteryBox(1000, REWARDS, { boxId: 'mystery-box-plus', activeDays: 21, streak: 0, maxCost: 1500 });
  assert.ok(got.cost <= 1500, `mystery box leaked a locked reward worth ${got.cost}`);
}
// Hộp đắt hơn trần cấp: vẫn trả quà trong trần, không nổ.
const capped = rollMysteryBox(2000, REWARDS, { boxId: 'mystery-box-luxe', activeDays: 7, streak: 0, maxCost: 300 });
assert.ok(capped.cost <= 300, 'over-cap box must still respect the level cap');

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
  AI_BRIDGE_BOT_TOKEN: 'bridge-token',
  AI_BRIDGE_CHAT_ID: '-200',
  AI_BRIDGE_SECRET: 'bridge-secret',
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
assert.match(telegramCalls.at(-1).payload.text, /nhắn \/login trong bot/);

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
assert.ok(telegramCalls.at(-1).payload.reply_markup?.inline_keyboard?.flat().some((b) => b.callback_data.startsWith('done:')), 'reward alert must have one-tap approve button');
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

// Inline button admin: mọi tác vụ chính có nút bấm, không cần gõ lệnh.
const cbReq = (data, chatId = '-100') => new Request('https://example.workers.dev/telegram', {
  method: 'POST',
  headers: { 'X-Telegram-Bot-Api-Secret-Token': 'secret-123' },
  body: JSON.stringify({ callback_query: { id: 'cb-1', from: { id: Number(chatId) || 0 }, message: { chat: { id: chatId } }, data } }),
});
await worker.fetch(cbReq('menu:users'), env);
const userButtons = telegramCalls.at(-1).payload.reply_markup.inline_keyboard.flat();
assert.ok(userButtons.some((b) => b.callback_data === `user:${userId}`), 'users list must have inline buttons');
await worker.fetch(cbReq(`user:${userId}`), env);
assert.match(telegramCalls.at(-1).payload.text, /Lịch sử đổi quà/);
assert.match(telegramCalls.at(-1).payload.reply_markup.inline_keyboard.flat().find((b) => b.callback_data.startsWith('orders:')).callback_data, /^orders:\d+$/);
await worker.fetch(cbReq('menu:pending'), env);
assert.match(telegramCalls.at(-1).payload.text, /Quà chờ chuyển/);
const doneButton = telegramCalls.at(-1).payload.reply_markup.inline_keyboard.flat().find((b) => b.callback_data.startsWith('done:'));
assert.ok(doneButton, 'pending list must have one-tap done buttons');
await worker.fetch(cbReq(doneButton.callback_data), env);
assert.match(telegramCalls.at(-1).payload.text, /Đã đánh dấu/);
const afterCbDone = await (await worker.fetch(appReq({ type: 'state', userId }), env)).json();
assert.ok(afterCbDone.state.redemptions.some((r) => r.fulfilled), 'inline done must update server state');
const doneRid = doneButton.callback_data.split(':').slice(2).join(':');
const doneAt = afterCbDone.state.redemptions.find((r) => r.rid === doneRid)?.fulfilledAt;
await worker.fetch(cbReq(doneButton.callback_data), env);
assert.match(telegramCalls.at(-1).payload.text, /đã được đánh dấu đã gửi/, 'stale done button must be a no-op');
const afterRepeatDone = await (await worker.fetch(appReq({ type: 'state', userId }), env)).json();
assert.equal(afterRepeatDone.state.redemptions.find((r) => r.rid === doneRid)?.fulfilledAt, doneAt, 'stale done button must not rewrite timestamp');
await worker.fetch(cbReq('menu:rewards'), env);
assert.ok(telegramCalls.at(-1).payload.reply_markup.inline_keyboard.flat().some((b) => b.callback_data === 'menu:add'));
await worker.fetch(cbReq('menu:add'), env);
assert.ok(telegramCalls.at(-1).payload.reply_markup.inline_keyboard.flat().some((b) => b.callback_data === 'add:p1'));
await worker.fetch(cbReq('rate:2'), env);
assert.equal((await (await worker.fetch(appReq({ type: 'ping', userId }), env)).json()).rate, 2, 'inline rate button must update config');
const beforeForeignCb = telegramCalls.length;
await worker.fetch(cbReq('menu:pending', '777777'), env);
assert.equal(telegramCalls.length, beforeForeignCb + 1, 'only answerCallbackQuery for non-admin');
assert.doesNotMatch(telegramCalls.at(-1).payload.text || '', /Quà chờ chuyển/, 'non-admin cannot use admin buttons');

const bad = await worker.fetch(appReq({ type: 'state', userId }, 'https://evil.example'), env);
assert.equal(bad.status, 403);
const beforeIgnore = telegramCalls.length;
await worker.fetch(hookReq('/setrate 9', '555123456'), env);
assert.equal(telegramCalls.length, beforeIgnore, 'non-admin cannot change rate');
const forbiddenHook = await worker.fetch(hookReq('/setrate 9', '-100', 'wrong'), env);
assert.equal(forbiddenHook.status, 403);

// AI bridge: app gửi câu hỏi → bot cầu nối → local trả kết quả → app đọc lại.
const aiRid = 'ai-selftest-0001';
const aiAsk = await (await worker.fetch(appReq({ type: 'aiAsk', userId, rid: aiRid, prompt: 'Giải thích căn bậc hai' }), env)).json();
assert.equal(aiAsk.ok, true, 'aiAsk must be accepted');
const pendingReq = (secret) => new Request('https://example.workers.dev/ai/pending', { headers: { 'X-AI-Bridge-Secret': secret } });
assert.equal((await worker.fetch(pendingReq('wrong'), env)).status, 403);
const pending = await (await worker.fetch(pendingReq('bridge-secret'), env)).json();
assert.ok(pending.items.some((x) => x.rid === aiRid), 'AI queue must contain the request');
assert.equal((await (await worker.fetch(appReq({ type: 'aiStatus', userId, rid: aiRid }), env)).json()).status, 'pending');
const resultReq = (secret) => new Request('https://example.workers.dev/ai/result', {
  method: 'POST',
  headers: { 'X-AI-Bridge-Secret': secret, 'Content-Type': 'application/json' },
  body: JSON.stringify({ rid: aiRid, answer: 'Vì a² = 9 nên a = ±3.' }),
});
assert.equal((await worker.fetch(resultReq('wrong'), env)).status, 403);
assert.equal((await worker.fetch(resultReq('bridge-secret'), env)).status, 200);
const aiDone = await (await worker.fetch(appReq({ type: 'aiStatus', userId, rid: aiRid }), env)).json();
assert.equal(aiDone.status, 'done');
assert.match(aiDone.answer, /a = ±3/);
assert.equal((await (await worker.fetch(pendingReq('bridge-secret'), env)).json()).items.some((x) => x.rid === aiRid), false, 'completed AI request must leave the queue');
const leakBody = await (await worker.fetch(appReq({ type: 'aiStatus', userId: '999999999', rid: aiRid }), env)).json();
assert.equal(leakBody.ok, false, 'AI result must not leak across users');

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

// Server local: tự chấm từ nội dung thật, giới hạn 2 lượt/môn/ngày, không tin điểm client.
const { activePromo, applyAction: localApply, DEFAULT_REWARDS, effectiveRewards, makeExam, newData: localNewData, readState: localRead } = await import(new URL('../scripts/local-state.mjs', import.meta.url));
const allCorrect = (list) => Object.fromEntries(list.map((q) => [q.id, q.answer]));
const mathLesson = STEPS.math.find((s) => s.id === 'm1');
const mathLesson2 = STEPS.math.find((s) => s.id === 'm2');
const mathLesson3 = STEPS.math.find((s) => s.id === 'm3');
const localData = localNewData();
const localUserId = '555123456';
const localFirst = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm1', answers: allCorrect(mathLesson.questions) }, 'local-1');
assert.equal(localFirst.gained, 25, 'server grades lesson from content');
const localDup = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm1', answers: allCorrect(mathLesson.questions) }, 'local-1');
assert.equal(localDup.duplicate, true);
assert.equal(localDup.gained, 0);
const localRetry = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm1', answers: allCorrect(mathLesson.questions) }, 'local-retry');
assert.equal(localRetry.gained, 0, 'same lesson cannot farm points twice');
const allWrong = Object.fromEntries(mathLesson2.questions.map((q) => [q.id, (q.answer + 1) % 4]));
const wrongTry = localApply(localData, '555111222', { type: 'complete', subject: 'math', stepId: 'm2', answers: allWrong }, 'local-wrong');
assert.equal(wrongTry.gained, 0, 'all-wrong lesson earns no points');
const localSecond = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm2', answers: allCorrect(mathLesson2.questions) }, 'local-2');
assert.equal(localSecond.gained, 25, 'second scored practice slot');
const localThird = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm3', answers: allCorrect(mathLesson3.questions) }, 'local-3');
assert.equal(localThird.gained, 0, 'third practice slot earns nothing');
assert.equal(localThird.limited, true);
assert.ok(localThird.state.progress['math:m3'], 'progress still saved when point limit reached');
const physicsLesson = STEPS.physics[0];
const otherSubject = localApply(localData, localUserId, { type: 'complete', subject: 'physics', stepId: physicsLesson.id, answers: allCorrect(physicsLesson.questions) }, 'local-4');
assert.equal(otherSubject.gained, 25, 'limit is per subject');
const randomExam = makeExam(localData, localUserId, 'english');
const randomPoints = localApply(localData, localUserId, { type: 'exam', subject: 'english', answers: allCorrect(randomExam) }, 'local-5');
assert.equal(randomPoints.gained, randomExam.length * 2, 'random exam pays 2 points per correct answer');
assert.throws(() => localApply(localData, localUserId, { type: 'exam', subject: 'english', answers: allCorrect(randomExam) }, 'local-replay'), /Đề thi không hợp lệ hoặc đã dùng/, 'issued exam cannot be replayed');
const fixedExam = EXTRA_EXAMS.find((e) => e.subject === 'math');
const fixedPoints = localApply(localData, '555777999', { type: 'exam', subject: 'math', answers: allCorrect(fixedExam.questions) }, 'local-6');
assert.equal(fixedPoints.gained, fixedExam.questions.length, 'fixed exam pays 1 point per correct answer');
assert.throws(() => localApply(localData, '555777999', { type: 'exam', subject: 'math', answers: { [fixedExam.questions[0].id]: 99 } }, 'local-7'), /Đề thi không hợp lệ/, 'partial forged exam rejected');
assert.throws(() => localApply(localData, '555777999', { type: 'complete', subject: 'math', stepId: 'fake-step', answers: { [mathLesson.questions[0].id]: 1 } }, 'local-fake'), /Bài học không hợp lệ/, 'fake step rejected');
localData.config.rewards = [{ id: 'test', icon: '🎁', name: 'Quà test', cost: fixedExam.questions.length }];
const localBuy = localApply(localData, '555777999', { type: 'buy', rewardId: 'test' }, 'local-8');
assert.equal(localBuy.state.xp, 0);
assert.equal(localBuy.state.redemptions[0].fulfilled, false);
assert.equal(localRead(localData, '999999999').xp, 0);

// Khoá quà theo cấp: user mới không mua được món trên trần cấp 1, và mua được sau khi đủ ngày.
const gateData = localNewData();
const gateUser = '555444333';
const bigReward = DEFAULT_REWARDS.find((r) => r.cost === 5000) ?? DEFAULT_REWARDS.find((r) => r.cost > 3000);
gateData.config.rewards = [{ ...bigReward }];
gateData.users[gateUser] = { ...localRead(gateData, gateUser), xp: 99999 };
assert.throws(() => localApply(gateData, gateUser, { type: 'buy', rewardId: bigReward.id }, 'gate-1'), /Cấp \d+/, 'level 1 must not buy an over-cap reward');
gateData.users[gateUser] = { ...localRead(gateData, gateUser), activeDays: 90 };
const gateOk = localApply(gateData, gateUser, { type: 'buy', rewardId: bigReward.id }, 'gate-2');
assert.equal(gateOk.state.redemptions.length, 1, 'level 6 unlocks the top reward');

// Server trộn đề: mỗi đề 10 câu, không trùng quá 20% với đề ngay trước.
const examData = localNewData();
const examUser = '555888999';
let previousExam = [];
for (let i = 0; i < 50; i++) {
  const exam = makeExam(examData, examUser, 'math');
  assert.equal(exam.length, 10, 'server exam has 10 questions');
  assert.equal(new Set(exam.map((q) => q.id)).size, 10, 'server exam has no duplicate ids');
  const overlap = exam.filter((q) => previousExam.includes(q.id)).length;
  assert.ok(overlap <= 2, `consecutive exam overlap must be <= 20%, got ${overlap}`);
  previousExam = exam.map((q) => q.id);
}
assert.deepEqual(localRead(examData, examUser).lastExamIds.math, previousExam, 'server remembers last exam');

// Khuyến mãi: giảm giá hiệu lực, tự hết hạn, giá gốc không bị ghi đè.
const promoData = localNewData();
promoData.config.rewards = [{ id: 'promo-test', icon: '🎁', name: 'Quà test', cost: 100 }];
assert.equal(effectiveRewards(promoData.config).at(0).cost, 100, 'no promo keeps original cost');
promoData.config.promo = { percent: 20, endsAt: Date.now() + 60000 };
assert.equal(effectiveRewards(promoData.config).at(0).cost, 80, '20% promo applies');
assert.equal(effectiveRewards(promoData.config).at(0).originalCost, 100, 'original cost preserved');
assert.equal(promoData.config.rewards[0].cost, 100, 'base catalog unchanged');
const promoUserId = '555777888';
promoData.users[promoUserId] = { ...localRead(promoData, promoUserId), xp: 100 };
const promoBuy = localApply(promoData, promoUserId, { type: 'buy', rewardId: 'promo-test' }, 'promo-1');
assert.equal(promoBuy.state.xp, 20, 'buy uses promo price');
assert.equal(promoBuy.state.redemptions[0].cost, 80, 'order records promo price');
promoData.config.promo = { percent: 20, endsAt: Date.now() - 1 };
assert.equal(activePromo(promoData.config), null, 'expired promo inactive');
assert.equal(effectiveRewards(promoData.config).at(0).cost, 100, 'expired promo restores cost');

console.log(`OK — ${Object.keys(STEPS).length} môn, ${lessons} bài, ${questions} câu, ${EXTRA_EXAMS.length} đề/${examQuestions} câu, worker login/server-state/admin/inline-button/AI-bridge checks passed`);
