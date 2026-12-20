// Chạy: node scripts/selftest.js  (không cần dependency)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const contentModule = await import(new URL('../js/content.js', import.meta.url));
const { STEPS, SUBJECTS, REWARDS } = contentModule;
const { REWARD_PRESETS } = await import(new URL('../js/rewards.js', import.meta.url));
const { LEVELS, levelFor, levelForCost, isRewardUnlocked, maskedRewardIds } = await import(new URL('../js/levels.js', import.meta.url));
const { rollMysteryBox, MYSTERY_BOXES } = await import(new URL('../js/mystery-box.js', import.meta.url));
const { buildExam } = await import(new URL('../js/exam.js', import.meta.url));

// Id cố định là hợp đồng lưu tiến trình. Không đổi/xoá id cũ khi bổ sung nội dung.
const LEGACY = {
  math: ['m1', 'm2', 'm7', 'm3', 'm8', 'm9', 'm4', 'm5', 'm10', 'm11', 'm6'],
  physics: ['p1', 'p2', 'p6', 'p3', 'p4', 'p7', 'p8', 'p5', 'p9'],
  english: ['e6', 'e1', 'e2', 'e7', 'e3', 'e4', 'e8', 'e5', 'e9'],
  biology: [],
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
// Đề thi thử CHỈ dùng đề trộn ngẫu nhiên (sếp chốt 2026-12-11): content không còn đề fix cứng.
assert.ok(!('EXTRA_EXAMS' in contentModule), 'js/content.js must no longer export fixed EXTRA_EXAMS');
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
assert.ok(REWARDS.every((r) => r.cost >= 50 && r.cost <= 63000), 'reward cost outside 50-63000 range');
const cashTiers = REWARDS.filter((r) => r.name.includes('Tiền mặt'));
assert.deepEqual(cashTiers.map((r) => r.cost), [...cashTiers.map((r) => r.cost)].sort((a, b) => a - b), 'cash costs must increase with denomination');
assert.equal(new Set(REWARD_PRESETS.map((p) => p[4])).size, REWARD_PRESETS.length, 'duplicate reward preset callback keys');
assert.ok(REWARD_PRESETS.every((p) => REWARDS.some((r) => r.cost === p[1] && r.name === p[3])), 'reward preset must match catalog');
// Trần tuyệt đối: mọi quà ≤ 12.600 (120 ngày x 105 đ/ngày cho người chơi vừa phải).
const DAY_CAP = 120, MED_POINTS = 173;
// Danh mục client (js/rewards.js) không còn quà tối thượng (ultra) — server giữ riêng.
assert.ok(REWARDS.every((r) => !r.ultra && r.cost <= MED_POINTS * DAY_CAP), 'reward must be reachable within 120 days at 105 pts/day');
for (const r of REWARDS.filter((x) => !x.mystery)) {
  const days = Math.max(levelForCost(r.cost).days, Number(r.minDays) || 0, r.cost / MED_POINTS);
  assert.ok(days <= DAY_CAP, `${r.id} needs ${days.toFixed(0)} days, over the ${DAY_CAP}-day cap`);
}
// Không món nào mua được ngay ngày 0: giá thấp nhất phải trên trần cấp 1.
assert.ok(REWARDS.filter((r) => !r.mystery && r.cost > LEVELS[0].maxCost).every((r) => levelForCost(r.cost).days > 0), 'no reward above the day-0 cap may unlock on day 0');
// Không món nào rẻ hơn giá gốc trước mọi đợt tăng giá.
const ORIGINAL_COST = {
  'comic-set-5': 320, 'shirt-premium': 320, badminton: 350, 'cash-250k': 380, powerbank: 380,
  calculator: 400, 'cotton-blanket': 400, 'lego-set': 420, ukelele: 450, 'mini-camera': 450,
  'speaker-mini': 550, 'usb-mic': 620, earbuds: 700, 'keyboard-mini': 800, 'wireless-mouse': 900,
  'art-pro-set': 1150, 'blanket-set': 1300, 'bluetooth-headset': 1500, 'desk-fan': 1600,
  'fashion-watch': 1800, 'cash-500k': 2000, 'study-chair': 2500, bicycle: 3000, 'study-desk': 3500,
  smartwatch: 4000, 'cash-1500k': 4500, 'concert-ticket': 4500, 'mini-projector': 5000,
  tablet: 6000, phone: 9000,
};
for (const [id, base] of Object.entries(ORIGINAL_COST)) {
  const r = REWARDS.find((x) => x.id === id);
  assert.ok(r && r.cost >= base, `${id} priced below its original ${base}`);
}
// Thứ tự giá tăng theo giá gốc. Vé concert nằm trong whitelist (tierOnly, cố ý đắt hơn tầng).
const ORDER_WHITELIST = new Set(['concert-ticket']);
const ordered = Object.keys(ORIGINAL_COST).map((id) => ({ id, base: ORIGINAL_COST[id], cost: REWARDS.find((r) => r.id === id).cost })).sort((a, b) => a.base - b.base);
for (let i = 1; i < ordered.length; i++) {
  const lo = ordered[i - 1], hi = ordered[i];
  if (ORDER_WHITELIST.has(lo.id) || lo.base === hi.base) continue;
  assert.ok(hi.cost >= lo.cost, `price order inverted: ${hi.id} (base ${hi.base}) ${hi.cost} < ${lo.id} (base ${lo.base}) ${lo.cost}`);
}

// Cấp chăm chỉ: mốc ngày tăng dần, trần quà tăng dần, mọi món trong danh mục đều có cấp mở.
for (let i = 1; i < LEVELS.length; i++) {
  assert.ok(LEVELS[i].days > LEVELS[i - 1].days, 'level day thresholds must increase');
  assert.ok(LEVELS[i].maxCost > LEVELS[i - 1].maxCost, 'level reward caps must increase');
  assert.equal(LEVELS[i].lv, LEVELS[i - 1].lv + 1, 'level numbers must be sequential');
}
assert.equal(levelFor(0, 0).lv, 1, 'new user starts at level 1');
assert.equal(levelFor(0, LEVELS.at(-1).days).lv, LEVELS.length, 'streak counts toward the last level');
assert.equal(levelFor(10 ** 6).lv, LEVELS.length, 'level caps at the last tier');
assert.ok(REWARDS.every((r) => levelForCost(r.cost)), 'every reward must be unlockable at some level');
assert.ok(isRewardUnlocked({ cost: 50 }, LEVELS[0]) && !isRewardUnlocked({ cost: 20760 }, LEVELS[0]), 'level 1 locks expensive rewards');

// Ẩn danh quà: luôn ẩn 3 món đắt nhất + 3–4 món khác, cố định theo user, không ẩn hộp/hết còn.
const maskA = maskedRewardIds(REWARDS, 'u:an');
const maskB = maskedRewardIds(REWARDS, 'u:an');
const top3 = [...REWARDS].filter((r) => !r.mystery).sort((a, b) => b.cost - a.cost).slice(0, 3);
assert.ok(top3.every((r) => maskA.has(r.id)), '3 most valuable rewards are always masked');
assert.ok(maskA.size >= 6 && maskA.size <= 9, `mask size should be 6-9 (5 tierOnly + random), got ${maskA.size}`);
assert.ok(REWARDS.filter((r) => r.tierOnly).every((r) => maskA.has(r.id)), 'all tierOnly rewards are always masked');
assert.deepEqual([...maskA].sort(), [...maskB].sort(), 'mask is stable per user');
assert.ok(![...maskA].some((id) => REWARDS.find((r) => r.id === id)?.mystery), 'mystery boxes are not masked');
assert.notDeepEqual([...maskedRewardIds(REWARDS, 'u:an')].sort(), [...maskedRewardIds(REWARDS, 'u:binh')].sort(), 'different users get different masks');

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

// Server local: tự chấm từ nội dung thật, quota 5 lượt/đề luyện/tháng (reset đầu tháng VN), không tin điểm client.
const { activePromo, applyAction: localApply, DEFAULT_REWARDS, effectiveRewards, makeExam, newData: localNewData, readState: localRead, pushNotice, unseenNotices, stateForClient: localStateForClient } = await import(new URL('../scripts/local-state.mjs', import.meta.url));
const { comboFactor, missionsFor, missionProgress, chaptersOf, chapterKey, rankOfLevel, rollCard, collectionOf, setStatus, cardsInRank, SET_THEMES, LIFE_BOX, periodMissions, weekKey, monthKey, WEEKLY_POOL, WEEKLY_POOL_V1, WEEKLY_POOL_V2, WEEKLY_ACTIVE_FROM, weeklyPoolFor, MONTHLY_POOL, MONTHLY_POOL_V1, MONTHLY_POOL_V2, MONTHLY_ACTIVE_FROM, monthlyPoolFor, MISSION_POOL } = await import(new URL('../js/progress.js', import.meta.url));
const allCorrect = (list) => Object.fromEntries(list.map((q) => [q.id, q.answer]));
// Combo: bài toàn đúng (>=4 câu) được x1.25; các test dưới đều làm đúng hết.
const expectCombo = (base, list) => Math.round(base * comboFactor(list.length, list.length, list.length));
const mathLesson = STEPS.math.find((s) => s.id === 'm1');
const mathLesson2 = STEPS.math.find((s) => s.id === 'm2');
const mathLesson3 = STEPS.math.find((s) => s.id === 'm3');
const localData = localNewData();
const localUserId = '555123456';
const localFirst = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm1', answers: allCorrect(mathLesson.questions) }, 'local-1');
assert.equal(localFirst.gained, 25, 'server grades lesson from content (no combo on lessons)');
assert.equal(localFirst.combo, 1, 'lessons do not get a combo multiplier');
const localDup = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm1', answers: allCorrect(mathLesson.questions) }, 'local-1');
assert.equal(localDup.duplicate, true);
assert.equal(localDup.gained, 0);
const localRetry = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm1', answers: allCorrect(mathLesson.questions) }, 'local-retry');
assert.equal(localRetry.gained, 15, 'replaying a lesson still earns practice points (stars x5)');
assert.equal(localRead(localData, localUserId).progress['math:m1'].perfect, true, 'replay keeps the card, no second drop');
// Luật cuối 2026-12-18 (951667308/309/316/317): bài luyện 5 lượt/đề/tháng VÀ tối đa
// 3 lượt/môn/ngày. localUserId đã dùng 3 lượt Toán hôm nay (m1, m1 làm lại, m2) → đề m3
// (mới) bị chặn trần ngày; môn Vật lý vẫn có điểm.
const allWrong = Object.fromEntries(mathLesson2.questions.map((q) => [q.id, (q.answer + 1) % 4]));
const wrongTry = localApply(localData, '555111222', { type: 'complete', subject: 'math', stepId: 'm2', answers: allWrong }, 'local-wrong');
assert.equal(wrongTry.gained, 0, 'all-wrong lesson earns no points');
assert.equal(wrongTry.combo, 1, 'wrong answers break combo');
const localSecond = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm2', answers: allCorrect(mathLesson2.questions) }, 'local-2');
assert.equal(localSecond.gained, 25, 'another lesson in the same subject still earns points under per-lesson quota');
assert.equal(localSecond.limited, false);
const localThird = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm3', answers: allCorrect(mathLesson3.questions) }, 'local-3');
assert.equal(localThird.gained, 0, 'fourth scored math lesson of the day earns nothing');
assert.equal(localThird.limited, true);
assert.equal(localThird.limitReason, 'lessonDaily');
assert.ok(localRead(localData, localUserId).progress['math:m3'], 'over-cap lesson still saves progress/stars');
const physicsLesson = STEPS.physics[0];
const otherSubject = localApply(localData, localUserId, { type: 'complete', subject: 'physics', stepId: physicsLesson.id, answers: allCorrect(physicsLesson.questions) }, 'local-4');
assert.equal(otherSubject.gained, 25, 'physics lesson earns points independently');
// Hôm nay Toán đã đủ 3 lượt tính điểm → làm lại m1 cũng 0 điểm, lý do trần ngày.
const m1Over = localApply(localData, localUserId, { type: 'complete', subject: 'math', stepId: 'm1', answers: allCorrect(mathLesson.questions) }, 'local-m1-over');
assert.equal(m1Over.gained, 0, 'over daily lesson cap earns nothing');
assert.equal(m1Over.limited, true);
assert.equal(m1Over.limitReason, 'lessonDaily');
const randomExam = makeExam(localData, localUserId, 'english');
const randomPoints = localApply(localData, localUserId, { type: 'exam', subject: 'english', answers: allCorrect(randomExam) }, 'local-5');
assert.equal(randomPoints.gained, Math.round(randomExam.length * 2 * comboFactor(randomExam.length, randomExam.length, randomExam.length)), 'random exam pays 2 points per correct answer + combo');
// Đề đã phát: làm lại trong ngày vẫn tính đủ điểm, chỉ bị quota 2 đề/môn chặn.
// (Đề english đã dùng 2/2 lượt hôm nay nên đề math kiểm tra dưới dùng user khác.)
// (Luật khoá 10 ngày + ×0.5 đã bỏ 2026-12-11: đề luôn random nên gần như không chạy.)
const randomReplay = localApply(localData, localUserId, { type: 'exam', subject: 'english', answers: allCorrect(randomExam) }, 'local-replay');
assert.equal(randomReplay.gained, Math.round(randomExam.length * 2 * comboFactor(randomExam.length, randomExam.length, randomExam.length)), 'same-day replay of the same exam pays full while quota lasts');
// Đề lạ (không do server phát) bị chặn — không còn đường "đề fix cứng".
assert.throws(() => localApply(localData, '555777999', { type: 'exam', subject: 'math', answers: { [mathLesson.questions[0].id]: mathLesson.questions[0].answer } }, 'local-forged'), /Đề thi không hợp lệ/, 'unissued exam rejected');
const localExam = makeExam(localData, '555777999', 'math');
const examPoints = localApply(localData, '555777999', { type: 'exam', subject: 'math', answers: allCorrect(localExam) }, 'local-6');
assert.equal(examPoints.gained, Math.round(localExam.length * 2 * comboFactor(localExam.length, localExam.length, localExam.length)), 'random exam pays 2 points per correct answer + combo');
assert.throws(() => localApply(localData, '555777999', { type: 'complete', subject: 'math', stepId: 'fake-step', answers: { [mathLesson.questions[0].id]: 1 } }, 'local-fake'), /Bài học không hợp lệ/, 'fake step rejected');
localData.config.rewards = [{ id: 'test', icon: '🎁', name: 'Quà test', cost: localExam.length }];
const localBuy = localApply(localData, '555777999', { type: 'buy', rewardId: 'test' }, 'local-8');
assert.equal(localBuy.state.xp, examPoints.gained - localExam.length, 'buy deducts cost, leftover from combo stays');
assert.equal(localBuy.state.redemptions[0].fulfilled, false);
// Nhật ký thu nhập: mỗi lần cộng điểm ghi 1 dòng {userId,type,gained,at,after}; không cộng thì không ghi.
assert.ok(Array.isArray(localData.xpLog) && localData.xpLog.length > 0, 'xpLog must record gained points');
assert.ok(localData.xpLog.every((e) => e.userId && e.type && e.gained !== 0 && e.at), 'xpLog rows must be complete');
assert.ok(localData.xpLog.filter((e) => e.gained > 0).every((e) => Number.isFinite(e.after)), 'xpLog rows carry balance after');
const logBefore = localData.xpLog.length;
localData.config.rewards = [{ id: 'log-test', icon: '🎁', name: 'Quà log', cost: 1 }];
const beforeBuy = localRead(localData, '555777999').xp;
localApply(localData, '555777999', { type: 'buy', rewardId: 'log-test' }, 'log-buy');
assert.equal(localData.xpLog.length, logBefore + 1, 'spending points writes one negative ledger row');
const spendRow = localData.xpLog.at(-1);
assert.equal(spendRow.gained, -1, 'spend row is negative');
assert.equal(spendRow.after, beforeBuy - 1, 'spend row records balance after');
assert.equal(localData.xpLog.filter((e) => e.gained > 0).every((e) => e.after > 0), true, 'every award row has a positive balance after');
assert.equal(localRead(localData, '999999999').xp, 0);

// Khoá quà theo cấp: user mới không mua được món trên trần cấp 1, và mua được sau khi đủ ngày.
const gateData = localNewData();
const gateUser = '555444333';
const bigReward = DEFAULT_REWARDS.find((r) => r.cost === 5000) ?? DEFAULT_REWARDS.find((r) => r.cost > 3000);
gateData.config.rewards = [{ ...bigReward }];
gateData.users[gateUser] = { ...localRead(gateData, gateUser), xp: 99999 };
assert.throws(() => localApply(gateData, gateUser, { type: 'buy', rewardId: bigReward.id }, 'gate-1'), /Cấp \d+/, 'level 1 must not buy an over-cap reward');
gateData.users[gateUser] = { ...localRead(gateData, gateUser), activeDays: 90, streak: 10, lastActiveDay: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }), streakDate: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) };
const gateOk = localApply(gateData, gateUser, { type: 'buy', rewardId: bigReward.id }, 'gate-2');
assert.equal(gateOk.state.redemptions.length, 1, 'level 6 unlocks the top reward');

// Quà top (tierOnly) cần đủ mốc ngày: đủ điểm vẫn bị chặn nếu chưa cày đủ ngày.
const secretReward = DEFAULT_REWARDS.find((r) => r.tierOnly);
assert.ok(secretReward, 'catalog must have tierOnly rewards');
const secretData = localNewData();
secretData.config.rewards = [{ ...secretReward }];
const secretUser = '555123000';
secretData.users[secretUser] = { ...localRead(secretData, secretUser), xp: 10_000_000, activeDays: Math.max(0, secretReward.minDays - 1) };
assert.throws(() => localApply(secretData, secretUser, { type: 'buy', rewardId: secretReward.id }, 'secret-1'), /ngày/, 'tierOnly reward needs minDays of real study');
secretData.users[secretUser] = { ...localRead(secretData, secretUser), xp: 10_000_000, activeDays: secretReward.minDays, streak: secretReward.minDays, streakDate: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }), lastActiveDay: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) };
const secretOk = localApply(secretData, secretUser, { type: 'buy', rewardId: secretReward.id }, 'secret-2');
assert.equal(secretOk.state.redemptions.length, 1, 'tierOnly reward unlocks after minDays');
// Hộp bí ẩn không bao giờ ra quà tierOnly, kể cả hộp đắt nhất mở ở cấp cuối.
const tierIds = new Set(DEFAULT_REWARDS.filter((r) => r.tierOnly).map((r) => r.id));
for (let i = 0; i < 3000; i++) {
  const got = rollMysteryBox(2000, DEFAULT_REWARDS, { boxId: 'mystery-box-luxe', activeDays: 200, streak: 200, maxCost: 20760 });
  assert.ok(!tierIds.has(got.id), `mystery box must never give a tierOnly reward (${got.id})`);
}

// Nhiệm vụ ngày: cố định theo ngày+user, gồm 3 bậc, tiến độ theo bộ đếm, chỉ nhận 1 lần.
const missionUser = '555321654';
const missionData = localNewData();
const sampleMissions = missionsFor('2026-12-01', missionUser);
assert.equal(sampleMissions.length, 3, 'three dailies');
assert.deepEqual(sampleMissions.map((m) => m.band), ['easy', 'mid', 'hard'], 'one per difficulty band');
assert.deepEqual(missionsFor('2026-12-01', missionUser).map((m) => m.id), missionsFor('2026-12-01', missionUser).map((m) => m.id), 'missions stable for same day+user');
assert.notDeepEqual(missionsFor('2026-12-02', missionUser).map((m) => m.id), missionsFor('2026-12-01', missionUser).map((m) => m.id), 'missions rotate by day');
// Ba nhiệm vụ trong ngày phải khác metric: "đúng 15 câu" + "đúng 25 câu" cùng lúc là thừa.
for (let i = 0; i < 400; i++) {
  const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
  const metrics = missionsFor(day, `u:probe${i % 7}`).map((m) => m.metric);
  assert.equal(new Set(metrics).size, 3, `dailies must use 3 distinct metrics (${day}: ${metrics.join(',')})`);
}
// Mỗi nhiệm vụ phải có counter thật được server tăng, không có nhiệm vụ "chết".
const LIVE_METRICS = new Set(['correct', 'bestStreak', 'exams', 'examHigh', 'perfect', 'minutes', 'lessons', 'cards', 'hardCards', 'bosses', 'subjects']);
for (const m of MISSION_POOL) assert.ok(LIVE_METRICS.has(m.metric), `mission ${m.id} uses an unincremented counter (${m.metric})`);
// Đa dạng: 2 tuần liên tiếp không lặp lại y nguyên bộ 3 nhiệm vụ.
const sequences = new Set();
for (let i = 0; i < 14; i++) {
  const day = new Date(Date.UTC(2026, 5, 1 + i)).toISOString().slice(0, 10);
  sequences.add(missionsFor(day, missionUser).map((m) => m.id).join('|'));
}
assert.ok(sequences.size >= 10, `dailies should rotate broadly, got ${sequences.size}/14 distinct sets`);
assert.throws(() => localApply(missionData, missionUser, { type: 'claimMission', missionId: 'zzz-not-a-mission' }, 'm-early'), /Nhiệm vụ/, 'unknown mission rejected');
// Nạp sẵn bộ đếm cho hôm nay rồi nhận thưởng — không phụ thuộc nhiệm vụ random của ngày thật.
const todayDate = localRead(missionData, missionUser).daily.date || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
missionData.users[missionUser] = {
  ...localRead(missionData, missionUser),
  daily: { date: todayDate, done: 2, goal: 3, scored: {}, claimed: [], counters: { lessons: 5, exams: 2, correct: 30, subjects: ['math', 'physics', 'english'], bestStreak: 9, examHigh: 2 } },
};
const mRes = localApply(missionData, missionUser, { type: 'complete', subject: 'physics', stepId: STEPS.physics[0].id, answers: allCorrect(STEPS.physics[0].questions) }, 'm-b');
const todayMissions = mRes.missions;
assert.equal(todayMissions.length, 3, 'action returns current dailies');
const doneMission = todayMissions.find((m) => m.progress >= m.target);
assert.ok(doneMission, 'a mission is complete once counters are satisfied');
const reward = localApply(missionData, missionUser, { type: 'claimMission', missionId: doneMission.id }, 'm-claim');
assert.equal(reward.gained, doneMission.reward, 'claim pays the mission reward');
assert.throws(() => localApply(missionData, missionUser, { type: 'claimMission', missionId: doneMission.id }, 'm-claim2'), /đã nhận/, 'mission cannot be claimed twice');
// Claim khi chưa xong bị chặn (dùng user mới, counters rỗng, nhiệm vụ khó).
const freshMission = missionsFor(todayDate, '555321655').find((m) => m.band === 'hard');
assert.throws(() => localApply(localNewData(), '555321655', { type: 'claimMission', missionId: freshMission.id }, 'm-inc'), /hoàn thành/, 'incomplete mission rejected');

// Boss chương: chưa học hết chương thì không vào; học hết + >=80% mới qua, thưởng 1 lần.
const bossUser = '555999111';
const bossData = localNewData();
const bossChapters = chaptersOf(STEPS.math);
const ch0 = bossChapters[0];
const bossQuestions = ch0.steps.flatMap((s) => s.questions).slice(0, 8);
const bossAnswers = Object.fromEntries(bossQuestions.map((q) => [q.id, q.answer]));
assert.throws(() => localApply(bossData, bossUser, { type: 'boss', subject: 'math', chapterIdx: 0, answers: bossAnswers }, 'boss-locked'), /Học hết/, 'boss locked until chapter lessons done');
for (const step of ch0.steps) localApply(bossData, bossUser, { type: 'complete', subject: 'math', stepId: step.id, answers: allCorrect(step.questions) }, `boss-prep-${step.id}`);
const bossWin = localApply(bossData, bossUser, { type: 'boss', subject: 'math', chapterIdx: 0, answers: bossAnswers }, 'boss-win');
assert.equal(bossWin.boss.cleared, true, 'boss cleared at 100%');
assert.ok(bossWin.boss.bonus > 0, 'first boss clear pays a bonus');
assert.ok(bossWin.state.chapters[chapterKey('math', 0)]?.cleared, 'chapter recorded as cleared');
const bossAgain = localApply(bossData, bossUser, { type: 'boss', subject: 'math', chapterIdx: 0, answers: bossAnswers }, 'boss-again');
assert.equal(bossAgain.boss.bonus, 0, 'boss bonus only once');
const bossAnswersWrong = Object.fromEntries(bossQuestions.map((q) => [q.id, (q.answer + 1) % 4]));
const bossLost = localApply(bossData, bossUser, { type: 'boss', subject: 'math', chapterIdx: 0, answers: bossAnswersWrong }, 'boss-lost');
assert.equal(bossLost.boss.cleared, false, 'a losing replay reports loss for this attempt');
assert.ok(bossLost.state.chapters[chapterKey('math', 0)]?.cleared, 'chapter still stays cleared after a losing replay');
assert.equal(bossAgain.boss.firstClear, false, 'replay is not a first clear');
assert.throws(() => localApply(bossData, bossUser, { type: 'boss', subject: 'math', chapterIdx: 0, answers: { 'question-not-in-chapter': 0, ...bossAnswers } }, 'boss-bad'), /chương|Số câu/, 'boss rejects questions outside the chapter');

// Hồi quy: ôn lại boss nâng sao nếu đạt hạng cao hơn, và báo đúng kết quả lượt này.
const brUser = '555000444';
const brData = localNewData();
const brCh = chaptersOf(STEPS.math)[0];
for (const st of brCh.steps) localApply(brData, brUser, { type: 'complete', subject: 'math', stepId: st.id, answers: allCorrect(st.questions) }, `br-${st.id}`);
const brQ = brCh.steps.flatMap((s) => s.questions).slice(0, 8);
const brAns = Object.fromEntries(brQ.map((q) => [q.id, q.answer]));
// Lượt đầu: 8/8 -> 3 sao.
localApply(brData, brUser, { type: 'boss', subject: 'math', chapterIdx: 0, answers: brAns }, 'br-1');
// Giả lập chapter đang có 1 sao, rồi đánh lại 8/8 -> phải lên 3 sao.
brData.users[brUser].chapters[chapterKey('math', 0)] = { cleared: true, stars: 1, at: Date.now() };
const brReplay = localApply(brData, brUser, { type: 'boss', subject: 'math', chapterIdx: 0, answers: brAns }, 'br-2');
assert.equal(brReplay.state.chapters[chapterKey('math', 0)].stars, 3, 'boss replay upgrades stars');
assert.equal(brReplay.boss.firstClear, false, 'replay not a first clear');
assert.equal(brReplay.boss.cleared, true, 'a winning replay reports a win');

// Hồi quy: nhiệm vụ "thi đạt 60%" chỉ tính đề thi, không tính bài học đúng hết.
const ehUser = '555000111';
const ehData = localNewData();
const ehStep = STEPS.math[0];
const ehLesson = localApply(ehData, ehUser, { type: 'complete', subject: 'math', stepId: ehStep.id, answers: allCorrect(ehStep.questions) }, 'eh-1');
assert.equal(ehLesson.state.daily.counters.examHigh, 0, 'a perfect lesson must not satisfy the exam-60% mission');
const ehExam = makeExam(ehData, ehUser, 'math');
const ehExamRes = localApply(ehData, ehUser, { type: 'exam', subject: 'math', answers: allCorrect(ehExam) }, 'eh-2');
assert.ok(ehExamRes.state.daily.counters.examHigh >= 1, 'a 100% exam does satisfy it');

// Hồi quy: boss không tiêu lượt điểm đề thi — sau khi hạ boss vẫn còn lượt đề thi.
const blUser = '555000222';
const blData = localNewData();
const blCh = chaptersOf(STEPS.math)[0];
for (const st of blCh.steps) localApply(blData, blUser, { type: 'complete', subject: 'math', stepId: st.id, answers: allCorrect(st.questions) }, `bl-${st.id}`);
// Dọn lượt đã tiêu khi luyện chương, để đo riêng tác động của boss.
blData.users[blUser].daily.scored = {};
const blExam = makeExam(blData, blUser, 'math');
const blBossQ = blCh.steps.flatMap((s) => s.questions).slice(0, 8);
localApply(blData, blUser, { type: 'boss', subject: 'math', chapterIdx: 0, answers: Object.fromEntries(blBossQ.map((q) => [q.id, q.answer])) }, 'bl-boss');
const blAfter = localRead(blData, blUser);
assert.equal(blAfter.daily.scored.exam?.math || 0, 0, 'boss run does not consume an exam scored slot');
// Lượt điểm vẫn dùng được cho đề thi sau khi hạ boss.
const blExamRes = localApply(blData, blUser, { type: 'exam', subject: 'math', answers: allCorrect(blExam) }, 'bl-exam');
assert.ok(blExamRes.gained > 0, 'points still available after a boss run');

// Hồi quy: gửi lại cùng actionId cho hành động boss trả lại đúng boss/card (không báo "thua oan").
const idemBossUser = '555000333';
const idemBossData = localNewData();
const ibCh = chaptersOf(STEPS.math)[0];
for (const st of ibCh.steps) localApply(idemBossData, idemBossUser, { type: 'complete', subject: 'math', stepId: st.id, answers: allCorrect(st.questions) }, `ib-${st.id}`);
const ib = Object.fromEntries(ibCh.steps.flatMap((s) => s.questions).slice(0, 8).map((q) => [q.id, q.answer]));
const ibFirst = localApply(idemBossData, idemBossUser, { type: 'boss', subject: 'math', chapterIdx: 0, answers: ib }, 'ib-boss');
const ibDup = localApply(idemBossData, idemBossUser, { type: 'boss', subject: 'math', chapterIdx: 0, answers: ib }, 'ib-boss');
assert.equal(ibDup.duplicate, true);
assert.deepEqual(ibDup.boss, ibFirst.boss, 'duplicate boss response still reports cleared state');
assert.equal(ibDup.gained, 0);

// Nhiệm vụ mới: perfect/minutes/bosses được đếm, boss không tính correct.
const nmUser = '555000555';
const nmData = localNewData();
const nmStep = STEPS.math[0];
localApply(nmData, nmUser, { type: 'complete', subject: 'math', stepId: nmStep.id, answers: allCorrect(nmStep.questions) }, 'nm-1');
const nmC = localRead(nmData, nmUser).daily.counters;
assert.equal(nmC.perfect, 1, 'a perfect lesson counts toward the perfect mission');
assert.equal(nmC.minutes, nmStep.questions.length, 'minutes accrue per question');
const nmCh = chaptersOf(STEPS.math)[1]; // chương khác để không đụng chương 0
for (const st of nmCh.steps) localApply(nmData, nmUser, { type: 'complete', subject: 'math', stepId: st.id, answers: allCorrect(st.questions) }, `nm-p-${st.id}`);
const nmBefore = localRead(nmData, nmUser).daily.counters.correct;
const nmBq = nmCh.steps.flatMap((s) => s.questions).slice(0, 8);
localApply(nmData, nmUser, { type: 'boss', subject: 'math', chapterIdx: 1, answers: Object.fromEntries(nmBq.map((q) => [q.id, q.answer])) }, 'nm-boss');
const nmAfter = localRead(nmData, nmUser).daily.counters;
assert.equal(nmAfter.bosses, 1, 'clearing a boss counts toward the boss mission');
assert.equal(nmAfter.correct, nmBefore, 'boss answers do not inflate the correct counter');
// Chơi lại boss: chỉ để chơi — không thưởng điểm, không đếm nhiệm vụ boss lần nữa.
const replay1 = localApply(nmData, nmUser, { type: 'boss', subject: 'math', chapterIdx: 1, answers: Object.fromEntries(nmBq.map((q) => [q.id, q.answer])) }, 'nm-boss2');
assert.equal(replay1.boss.firstClear, false, 'replay is not a first clear');
assert.equal(replay1.boss.bonus, 0, 'replay gives no boss bonus');
assert.equal(replay1.gained, 0, 'replay awards no points');
assert.equal(localRead(nmData, nmUser).daily.counters.bosses, 1, 'replay does not count toward the boss mission again');

// Thẻ sưu tầm: đúng 100% mới mở; thẻ rơi ngẫu nhiên theo RANK của bài; mỗi bài rơi 1 lần.
const cardUser = '555222333';
const cardData = localNewData();
const c1 = STEPS.math.find((st) => st.level === 'Dễ');
const c1Wrong = Object.fromEntries(c1.questions.map((q) => [q.id, (q.answer + 1) % 4]));
const cardNone = localApply(cardData, cardUser, { type: 'complete', subject: 'math', stepId: c1.id, answers: c1Wrong }, 'card-0');
assert.equal(cardNone.card, null, 'all-wrong gives no card');
const cNearAnswers = allCorrect(c1.questions);
cNearAnswers[c1.questions[0].id] = (c1.questions[0].answer + 1) % 4;
const cardNear = localApply(cardData, cardUser, { type: 'complete', subject: 'math', stepId: c1.id, answers: cNearAnswers }, 'card-near');
assert.equal(cardNear.card, null, 'less than 100% gives no card');
assert.equal(localRead(cardData, cardUser).progress[`math:${c1.id}`]?.perfect, undefined, 'no perfect flag below 100%');
const cardGot = localApply(cardData, cardUser, { type: 'complete', subject: 'math', stepId: c1.id, answers: allCorrect(c1.questions) }, 'card-1');
assert.ok(cardGot.card, 'perfect lesson opens a card');
assert.equal(cardGot.card.rank, 'easy', 'easy lesson drops an easy-rank card');
assert.ok(cardsInRank('easy').some((c) => c.key === cardGot.card.key), 'dropped card belongs to the easy rank pool');
assert.equal(cardGot.card.isNew, true, 'first copy is new');
// Bấm lại không rơi thẻ nữa (chống farm).
const cardAgain = localApply(cardData, cardUser, { type: 'complete', subject: 'math', stepId: c1.id, answers: allCorrect(c1.questions) }, 'card-2');
assert.equal(cardAgain.card, null, 'a lesson only drops its card once');
// Bài Khó rơi thẻ rank khó.
const hardStep = STEPS.math.find((st) => st.level === 'Khó');
const hardRes = localApply(cardData, cardUser, { type: 'complete', subject: 'math', stepId: hardStep.id, answers: allCorrect(hardStep.questions) }, 'card-hard');
assert.equal(hardRes.card.rank, 'hard', 'hard lesson drops a hard-rank card');
assert.equal(rankOfLevel('Dễ'), 'easy');
assert.equal(rankOfLevel('Trung bình'), 'mid');
assert.equal(rankOfLevel('Khó'), 'hard');

// Random thuần (sếp chốt 951667310): tỉ lệ không phụ thuộc bộ sưu tập — owned gần đủ
// hay đủ cả pool đều ra cùng phân phối trên pool rank (Monte Carlo 100k, sai số ~5σ).
const easyPool = cardsInRank('easy');
const nearlyFull = Object.fromEntries(easyPool.slice(0, -1).map((c) => [c.key, 1]));
const full = Object.fromEntries(easyPool.map((c) => [c.key, 1]));
const N = 100000, expectKey = N / easyPool.length, tol = 6 * Math.sqrt(expectKey);
const tally = (owned) => {
  const m = new Map(easyPool.map((c) => [c.key, 0]));
  for (let i = 0; i < N; i++) { const k = rollCard('easy', owned).key; m.set(k, m.get(k) + 1); }
  return m;
};
// Cùng một số rand phải ra cùng một thẻ, bất kể bộ sưu tập (không lọc/trọng số theo owned).
for (let i = 0; i < 50; i++) {
  const r = i / 50;
  const a = rollCard('easy', {}, () => r).key;
  assert.equal(rollCard('easy', nearlyFull, () => r).key, a, 'owned không đổi kết quả với cùng rand');
  assert.equal(rollCard('easy', full, () => r).key, a, 'đủ pool vẫn cùng kết quả với cùng rand');
}
for (const [label, owned] of [['0 thẻ', {}], ['gần đủ', nearlyFull], ['đủ pool', full]]) {
  const m = tally(owned);
  assert.equal([...m.values()].reduce((a, b) => a + b, 0), N, `${label}: đủ lượt`);
  for (const [k, v] of m) assert.ok(Math.abs(v - expectKey) <= tol, `${label}: ${k} lệch ${v}/${N} so với kỳ vọng ${expectKey} (không ưu tiên thẻ chưa có)`);
  assert.ok([...m.keys()].every((k) => easyPool.some((c) => c.key === k)), `${label}: chỉ ra thẻ trong pool`);
}
// Khi đã đủ cả pool thì rơi thẻ trùng (không trả về null).
assert.ok(rollCard('easy', full), 'full pool still returns a card (duplicate)');

// Bộ thẻ: đủ 12 thẻ mới đổi được, đổi tiêu 1 bản mỗi loại, bản trùng giữ lại.
const setUser = '555444333';
const setData = localNewData();
const fillSet = (data, user, theme) => {
  const st = localRead(data, user);
  theme.cards.forEach((_, slot) => { st.cardCopies[`${theme.id}:${slot}`] = 1; });
  data.users[user] = st;
};
const easyTheme = SET_THEMES.find((t) => t.rank === 'easy');
assert.throws(() => localApply(setData, setUser, { type: 'claimSet', setId: easyTheme.id }, 'set-early'), /chưa có/, 'cannot redeem an incomplete set');
assert.throws(() => localApply(setData, setUser, { type: 'claimSet', setId: 'nope' }, 'set-bad'), /không tồn tại/, 'unknown set rejected');
fillSet(setData, setUser, easyTheme);
const setClaim = localApply(setData, setUser, { type: 'claimSet', setId: easyTheme.id }, 'set-ok');
assert.equal(setClaim.gained, easyTheme.reward, 'completing a set pays its reward');
assert.equal(localRead(setData, setUser).spentCards[`${easyTheme.id}:0`], 1, 'redeem spends one copy of each card');
assert.throws(() => localApply(setData, setUser, { type: 'claimSet', setId: easyTheme.id }, 'set-again'), /chưa có/, 'no spare copies means no second redeem');
// Bộ có bản trùng: đổi xong còn bản 0 → có thể đổi lần nữa.
const dupData = localNewData();
const dupUser = '555444334';
const dupState = localRead(dupData, dupUser);
easyTheme.cards.forEach((_, slot) => { dupState.cardCopies[`${easyTheme.id}:${slot}`] = slot === 0 ? 2 : 1; });
dupData.users[dupUser] = dupState;
const firstDup = localApply(dupData, dupUser, { type: 'claimSet', setId: easyTheme.id }, 'dup-1');
assert.equal(firstDup.gained, easyTheme.reward);
// Đổi xong: thẻ trùng ở ô 0 còn 1 bản, 11 ô kia về 0 → phải gom lại 11 ô mới đổi tiếp.
const afterDup = collectionOf(localRead(dupData, dupUser).cardCopies, localRead(dupData, dupUser).spentCards).find((x) => x.id === easyTheme.id);
assert.equal(afterDup.slots[0].available, 1, 'spare duplicate remains after the first redeem');
assert.equal(afterDup.slots[0].used, 1, 'the used copy is tracked so the UI can show "còn 1 bản"');
assert.ok(afterDup.slots.every((sl) => sl.available >= 0), 'available copies never go negative');
assert.equal(afterDup.have, 1, 'only the duplicated slot still has a copy');
assert.throws(() => localApply(dupData, dupUser, { type: 'claimSet', setId: easyTheme.id }, 'dup-2'), /Còn 11 loại/, 'must recollect the other 11 to redeem again');
// Thu thêm 1 bản cho 11 ô còn lại → đổi được lần 2.
const r2 = localRead(dupData, dupUser);
for (let slot = 1; slot < easyTheme.cards.length; slot++) r2.cardCopies[`${easyTheme.id}:${slot}`] = (Number(r2.cardCopies[`${easyTheme.id}:${slot}`]) || 0) + 1;
dupData.users[dupUser] = r2;
const secondDup = localApply(dupData, dupUser, { type: 'claimSet', setId: easyTheme.id }, 'dup-3');
assert.equal(secondDup.gained, easyTheme.reward, 'full set again -> redeem again');

// Hộp đổi đời: chỉ mở khi đủ cả 5 bộ, một lần.
const lifeData = localNewData();
const lifeUser = '555444335';
assert.throws(() => localApply(lifeData, lifeUser, { type: 'claimLifeBox' }, 'life-early'), /Chưa đủ/, 'life box locked until all sets are complete');
const lifeState = localRead(lifeData, lifeUser);
for (const theme of SET_THEMES) theme.cards.forEach((_, slot) => { lifeState.cardCopies[`${theme.id}:${slot}`] = 1; });
lifeData.users[lifeUser] = lifeState;
const life = localApply(lifeData, lifeUser, { type: 'claimLifeBox' }, 'life-ok');
assert.ok(life.lifeBox?.item, 'life box gives a real reward item');
assert.equal(life.gained, 0, 'life box does not just pay points');
const lifeOrder = localRead(lifeData, lifeUser).redemptions.at(-1);
assert.equal(lifeOrder.fromLifeBox, true, 'life box reward lands in the gift basket');
assert.ok(lifeOrder.cost > 0 && !lifeOrder.fulfilled, 'life box gift is a real pending order');
assert.ok(localRead(lifeData, lifeUser).xp === 0, 'opening the life box does not add points');
assert.throws(() => localApply(lifeData, lifeUser, { type: 'claimLifeBox' }, 'life-again'), /đã mở/, 'life box opens once');

// Rank pools only contain cards from themes of that rank.
assert.ok(cardsInRank('easy').every((c) => c.theme.rank === 'easy'));
assert.ok(cardsInRank('hard').every((c) => c.theme.rank === 'hard'));
assert.equal(cardsInRank('mid').length, SET_THEMES.filter((t) => t.rank === 'mid').length * 12);

// Nhiệm vụ tuần/tháng: ổn định trong kỳ, đổi khi sang kỳ, thưởng lớn hơn ngày.
assert.equal(weekKey(Date.parse('2026-12-02T05:00:00Z')), '2026-11-30', 'week starts Monday (VN)');
assert.equal(weekKey(Date.parse('2026-12-07T05:00:00Z')), '2026-12-07', 'Monday is its own week');
assert.equal(monthKey(Date.parse('2026-12-02T05:00:00Z')), '2026-12');
const pw = periodMissions('u1');
assert.equal(pw.length, 2);
assert.deepEqual(pw.map((m) => m.period), ['week', 'month']);
assert.deepEqual(pw.map((m) => m.id), periodMissions('u1').map((m) => m.id), 'weekly/monthly missions stable');
assert.equal(new Set([...WEEKLY_POOL, ...MONTHLY_POOL].map((m) => m.id)).size, WEEKLY_POOL.length + MONTHLY_POOL.length, 'period mission ids unique');
assert.ok(Math.min(...WEEKLY_POOL.map((m) => m.reward)) > 100, 'weekly rewards are big');
assert.ok(Math.min(...MONTHLY_POOL.map((m) => m.reward)) > 300, 'monthly rewards are bigger');
const pUser = '555999111';
const pMissions = periodMissions(pUser);
const pData = localNewData();
const pState = localRead(pData, pUser);
pData.users[pUser] = { ...pState, periods: { ...pState.periods, week: { ...pState.periods.week, lessons: 50, correct: 500, exams: 20, bosses: 6, cards: 25, minutes: 900, subjects: ['math', 'physics', 'english'] }, month: { ...pState.periods.month, lessons: 50, correct: 500, exams: 20, bosses: 6, cards: 25, minutes: 900, subjects: ['math', 'physics', 'english'] } } };
const pmState = localApply(pData, pUser, { type: 'claimMission', missionId: pMissions[0].id, period: 'week' }, 'pm-week');
assert.equal(pmState.gained, pMissions[0].reward, 'weekly mission pays its reward');
assert.throws(() => localApply(pData, pUser, { type: 'claimMission', missionId: pMissions[0].id, period: 'week' }, 'pm-week2'), /đã nhận/, 'weekly mission cannot be claimed twice');
const pmMonth = localApply(pData, pUser, { type: 'claimMission', missionId: pMissions[1].id, period: 'month' }, 'pm-month');
assert.equal(pmMonth.gained, pMissions[1].reward, 'monthly mission pays its reward');
// Nhiệm vụ tháng 2 bộ (sếp 951667334/336/337): tháng 12/2026 giữ NGUYÊN bộ cũ; từ 00:00 01/01/2027 VN dùng bộ mới (khó hơn + thưởng giảm).
assert.equal(MONTHLY_ACTIVE_FROM, '2027-01');
assert.deepEqual(MONTHLY_POOL_V1, [
  { id: 'mo-lessons30', metric: 'lessons', target: 30, reward: 400, icon: '🏆', text: 'Hoàn thành 30 bài học mới trong tháng' },
  { id: 'mo-correct300', metric: 'correct', target: 300, reward: 420, icon: '💎', text: 'Trả lời đúng 300 câu trong tháng' },
  { id: 'mo-boss6', metric: 'bosses', target: 6, reward: 450, icon: '👑', text: 'Hạ 6 boss chương trong tháng' },
  { id: 'mo-cards20', metric: 'cards', target: 20, reward: 450, icon: '🎴', text: 'Mở 20 thẻ mới trong tháng' },
  { id: 'mo-minutes600', metric: 'minutes', target: 600, reward: 400, icon: '⌛', text: 'Học đủ 600 phút trong tháng' },
  { id: 'mo-exams15', metric: 'exams', target: 15, reward: 400, icon: '📊', text: 'Làm 15 đề thi thử trong tháng' },
], 'snapshot bộ tháng 12/2026 y hệt hiện tại');
assert.deepEqual(MONTHLY_POOL_V2.map((m) => [m.metric, m.target, m.reward]), [
  ['lessons', 45, 240], ['correct', 450, 260], ['bosses', 10, 280], ['cards', 35, 280], ['minutes', 900, 240], ['exams', 30, 240],
], 'bộ mới 2027: mục tiêu khó hơn, thưởng giảm');
assert.equal(new Set([...WEEKLY_POOL, ...MONTHLY_POOL_V1, ...MONTHLY_POOL_V2].map((m) => m.id)).size, WEEKLY_POOL.length + MONTHLY_POOL_V1.length + MONTHLY_POOL_V2.length, 'ids 2 bộ tháng không trùng');
const decNow = Date.parse('2026-12-31T16:59:59Z'); // 23:59:59 31/12/2026 VN
const janNow = Date.parse('2026-12-31T17:00:00Z'); // 00:00 01/01/2027 VN
assert.equal(monthKey(decNow), '2026-12'); assert.equal(monthKey(janNow), '2027-01');
assert.equal(monthlyPoolFor('2026-12'), MONTHLY_POOL_V1); assert.equal(monthlyPoolFor('2027-01'), MONTHLY_POOL_V2); assert.equal(monthlyPoolFor('2027-06'), MONTHLY_POOL_V2);
for (const u of ['u:quantrandev', 'u:zouk_', 'u1', 'pUser']) {
  const decM = periodMissions(u, decNow).find((m) => m.period === 'month');
  assert.ok(MONTHLY_POOL_V1.includes(decM) || MONTHLY_POOL_V1.some((x) => x.id === decM.id), 'tháng 12/2026 dùng đúng bộ cũ cho ' + u);
  const janM = periodMissions(u, janNow).find((m) => m.period === 'month');
  assert.ok(MONTHLY_POOL_V2.some((x) => x.id === janM.id && x.target === janM.target && x.reward === janM.reward), 'tháng 01/2027 dùng bộ mới cho ' + u);
  const oldM = MONTHLY_POOL_V1.find((x) => x.metric === janM.metric);
  assert.ok(janM.reward <= 280 && janM.reward < oldM.reward && janM.target > oldM.target, 'tháng 1/2027 thưởng giảm + mục tiêu cao hơn bộ cũ');
}
// Tiến trình tháng 12/2026 của user đang dở: stateForClient đúng kỳ tháng đang ghi (bộ cũ), claim thưởng bộ cũ y nguyên.
{
  const pDec = periodMissions('555999111', decNow).find((m) => m.period === 'month');
  const d12 = localNewData();
  const u12 = '555999111';
  const base = localRead(d12, u12);
  d12.users[u12] = { ...base, xp: 100, periods: { ...base.periods, monthKey: '2026-12', month: { ...base.periods.month, lessons: 99, correct: 999, bosses: 99, cards: 99, minutes: 9999, exams: 99, subjects: ['math', 'physics', 'english'] }, claimedMonth: [] } };
  const cl = localApply(d12, u12, { type: 'claimMission', missionId: pDec.id, period: 'month' }, 't12-claim', decNow);
  assert.equal(cl.gained, pDec.reward, 'tháng 12/2026 nhận thưởng theo bộ cũ');
  assert.equal(cl.state.xp, 100 + pDec.reward, 'điểm cộng đúng thưởng cũ');
  assert.ok(cl.state.periods.claimedMonth.includes(pDec.id), 'đã ghi nhận thưởng tháng 12');
  // State tháng 12 chưa readState lại sang tháng 1: stateForClient vẫn theo kỳ tháng đang ghi trong state (bộ cũ), không đổi mục tiêu giữa phiên.
  const svc = localStateForClient(d12.users[u12], u12, janNow);
  assert.equal(svc.periods.monthKey, '2026-12');
  assert.ok(MONTHLY_POOL_V1.some((x) => x.id === svc.periodMissions.find((m) => m.period === 'month').id), 'state kỳ 12/2026 vẫn hiện bộ cũ tới khi sang kỳ');
}
{
  // Sang tháng 01/2027 (readState với now 2027): reset kỳ tháng, nhiệm vụ bộ mới, claim nhận thưởng mới.
  const pJan = periodMissions('555999111', janNow).find((m) => m.period === 'month');
  const dj = localNewData();
  const uj = '555999111';
  const st0 = localRead(dj, uj, decNow);
  dj.users[uj] = { ...st0, xp: 50, periods: { ...st0.periods, monthKey: '2026-12', month: { ...st0.periods.month, exams: 15, cards: 20 }, claimedMonth: ['mo-exams15'] } };
  const stJ = localRead(dj, uj, janNow);
  assert.equal(stJ.periods.monthKey, '2027-01');
  assert.equal(stJ.periods.month.exams, 0, 'sang tháng 1/2027 bộ đếm tháng reset');
  assert.deepEqual(stJ.periods.claimedMonth, [], 'danh sách đã nhận tháng reset');
  dj.users[uj] = { ...stJ, periods: { ...stJ.periods, month: { ...stJ.periods.month, [pJan.metric]: pJan.target } } };
  const clJ = localApply(dj, uj, { type: 'claimMission', missionId: pJan.id, period: 'month' }, 't01-claim', janNow);
  assert.equal(clJ.gained, pJan.reward, 'tháng 1/2027 nhận thưởng theo bộ mới');
  assert.equal(clJ.state.xp, 50 + pJan.reward);
  // ID bộ cũ không claim được ở tháng 1/2027 (đã đổi bộ).
  assert.throws(() => localApply(dj, uj, { type: 'claimMission', missionId: 'mo-exams15', period: 'month' }, 't01-old', janNow), /không hợp lệ/, 'id bộ cũ không còn hợp lệ từ 2027-01');
}
// Nhiệm vụ tuần 2 bộ (sếp 951667338/340): tuần 14–20/12/2026 giữ NGUYÊN bộ cũ; từ 00:00 thứ Hai 21/12/2026 VN dùng bộ mới (giữ tên + mục tiêu, thưởng giảm ~15–20%).
assert.equal(WEEKLY_ACTIVE_FROM, '2026-12-21');
assert.deepEqual(WEEKLY_POOL_V1, [
  { id: 'w-lessons10', metric: 'lessons', target: 10, reward: 120, icon: '📚', text: 'Hoàn thành 10 bài học mới trong tuần' },
  { id: 'w-exams5', metric: 'exams', target: 5, reward: 120, icon: '📝', text: 'Làm 5 đề thi thử trong tuần' },
  { id: 'w-correct100', metric: 'correct', target: 100, reward: 130, icon: '✅', text: 'Trả lời đúng 100 câu trong tuần' },
  { id: 'w-boss2', metric: 'bosses', target: 2, reward: 140, icon: '🐲', text: 'Hạ 2 boss chương trong tuần' },
  { id: 'w-cards6', metric: 'cards', target: 6, reward: 140, icon: '🎴', text: 'Mở 6 thẻ mới trong tuần' },
  { id: 'w-minutes120', metric: 'minutes', target: 120, reward: 130, icon: '⏱️', text: 'Học đủ 120 phút trong tuần' },
  { id: 'w-subjects3', metric: 'subjects', target: 3, reward: 110, icon: '🌈', text: 'Học đủ cả 3 môn trong tuần' },
], 'snapshot bộ tuần 14–20/12/2026 y hệt hiện tại');
assert.deepEqual(WEEKLY_POOL_V2.map((m) => [m.id, m.metric, m.target, m.reward]), [
  ['w-lessons10', 'lessons', 10, 100], ['w-exams5', 'exams', 5, 100], ['w-correct100', 'correct', 100, 105],
  ['w-boss2', 'bosses', 2, 115], ['w-cards6', 'cards', 6, 115], ['w-minutes120', 'minutes', 120, 105], ['w-subjects3', 'subjects', 3, 90],
], 'bộ tuần mới: giữ tên + mục tiêu, thưởng giảm 100/100/105/115/115/105/90');
for (const m2 of WEEKLY_POOL_V2) {
  const m1 = WEEKLY_POOL_V1.find((x) => x.id === m2.id);
  assert.ok(m1 && m1.text === m2.text && m1.icon === m2.icon && m1.metric === m2.metric && m1.target === m2.target, 'giữ nguyên tên/icon/mục tiêu tuần ' + m2.id);
  assert.ok(m2.reward < m1.reward && m2.reward >= Math.round(m1.reward * 0.8) && m2.reward <= Math.round(m1.reward * 0.85), 'thưởng tuần giảm 15–20% ' + m2.id);
}
const sunNow = Date.parse('2026-12-20T16:59:59Z'); // 23:59:59 CN 20/12/2026 VN
const monNow = Date.parse('2026-12-20T17:00:00Z'); // 00:00 thứ Hai 21/12/2026 VN
assert.equal(weekKey(sunNow), '2026-12-14'); assert.equal(weekKey(monNow), '2026-12-21');
assert.equal(weeklyPoolFor('2026-12-14'), WEEKLY_POOL_V1); assert.equal(weeklyPoolFor('2026-12-21'), WEEKLY_POOL_V2); assert.equal(weeklyPoolFor('2027-03-01'), WEEKLY_POOL_V2);
for (const u of ['u:quantrandev', 'u:zouk_', 'u1', 'pUser', '555999111']) {
  const wOld = periodMissions(u, sunNow).find((m) => m.period === 'week');
  const wNew = periodMissions(u, monNow).find((m) => m.period === 'week');
  assert.ok(WEEKLY_POOL_V1.some((x) => x.id === wOld.id && x.reward === wOld.reward), 'tuần 14/12 dùng bộ cũ cho ' + u);
  assert.ok(WEEKLY_POOL_V2.some((x) => x.id === wNew.id && x.reward === wNew.reward), 'tuần 21/12 dùng bộ mới cho ' + u);
  assert.ok(wNew.reward < WEEKLY_POOL_V1.find((x) => x.id === wNew.id).reward, 'tuần 21/12 thưởng thấp hơn bộ cũ cùng nhiệm vụ cho ' + u);
}
{
  // Tuần này (14/12) đang dở: claim vẫn trả thưởng cũ; state tuần cũ hiển thị bộ cũ dù now sang tuần mới; sang 21/12 reset bộ đếm/đã nhận; claim tuần mới trả thưởng mới.
  const wOld = periodMissions('555999111', sunNow).find((m) => m.period === 'week');
  const wNew = periodMissions('555999111', monNow).find((m) => m.period === 'week');
  const dw = localNewData();
  const uw = '555999111';
  const b0 = localRead(dw, uw, sunNow);
  dw.users[uw] = { ...b0, xp: 70, periods: { ...b0.periods, weekKey: '2026-12-14', week: { ...b0.periods.week, lessons: 99, correct: 999, bosses: 99, cards: 99, minutes: 9999, subjects: ['math', 'physics', 'english'], exams: 99 }, claimedWeek: [] } };
  const cOld = localApply(dw, uw, { type: 'claimMission', missionId: wOld.id, period: 'week' }, 'w14-claim', sunNow);
  assert.equal(cOld.gained, wOld.reward, 'tuần 14–20/12 nhận thưởng bộ cũ');
  assert.equal(cOld.state.xp, 70 + wOld.reward);
  const svcW = localStateForClient(dw.users[uw], uw, monNow);
  assert.equal(svcW.periods.weekKey, '2026-12-14');
  const svcWm = svcW.periodMissions.find((m) => m.period === 'week');
  assert.ok(WEEKLY_POOL_V1.some((x) => x.id === svcWm.id && x.reward === svcWm.reward), 'state tuần 14/12 vẫn hiện bộ cũ tới khi sang kỳ');
  // Qua 00:00 thứ Hai 21/12: readState roll tuần, reset bộ đếm + claimed, nhiệm vụ bộ mới.
  const stMon = localRead(dw, uw, monNow);
  assert.equal(stMon.periods.weekKey, '2026-12-21');
  assert.equal(stMon.periods.week.lessons, 0, 'sang tuần 21/12 reset bộ đếm tuần');
  assert.deepEqual(stMon.periods.claimedWeek, [], 'sang tuần 21/12 reset đã nhận tuần');
  dw.users[uw] = { ...stMon, xp: 80, periods: { ...stMon.periods, week: { ...stMon.periods.week, lessons: 99, correct: 999, bosses: 99, cards: 99, minutes: 9999, subjects: ['math', 'physics', 'english'], exams: 99 } } };
  const cNew = localApply(dw, uw, { type: 'claimMission', missionId: wNew.id, period: 'week' }, 'w21-claim', monNow);
  assert.equal(cNew.gained, wNew.reward, 'tuần 21/12 nhận thưởng bộ mới');
  assert.equal(cNew.state.xp, 80 + wNew.reward);
  assert.ok(cNew.state.periods.claimedWeek.includes(wNew.id));
}
// Nhiệm vụ tuần không thể nhận nhầm qua kênh ngày.
assert.throws(() => localApply(pData, pUser, { type: 'claimMission', missionId: pMissions[0].id }, 'pm-wrong'), /không hợp lệ/, 'weekly mission not claimable as daily');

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

// Bán lại quà chưa giao: hoàn 60% giá đã trả, một lần, không bán quà đã giao.
const sellData = localNewData();
sellData.config.rewards = [{ id: 'sell-test', icon: '🎁', name: 'Quà bán', cost: 100 }];
const sellUser = '555666777';
sellData.users[sellUser] = { ...localRead(sellData, sellUser), xp: 100 };
const bought = localApply(sellData, sellUser, { type: 'buy', rewardId: 'sell-test' }, 'sell-buy');
assert.equal(bought.state.xp, 0, 'bought down to zero');
const ridToSell = bought.state.redemptions.at(-1).rid;
const sold = localApply(sellData, sellUser, { type: 'sell', rid: ridToSell }, 'sell-1');
assert.equal(sold.gained, 60, 'sell refunds 60% of cost');
assert.equal(sold.state.xp, 60);
assert.equal(sold.state.redemptions.at(-1).sold, true, 'order marked sold');
assert.throws(() => localApply(sellData, sellUser, { type: 'sell', rid: ridToSell }, 'sell-2'), /đã bán/, 'cannot sell twice');
// Đã giao (fulfilled) thì không bán được.
const fulfillRid = sold.state.redemptions.at(-1).rid;
const st2 = localRead(sellData, sellUser);
st2.redemptions.find((r) => r.rid === fulfillRid).fulfilled = true;
sellData.users[sellUser] = st2;
assert.throws(() => localApply(sellData, sellUser, { type: 'sell', rid: fulfillRid }, 'sell-3'), /đã giao/, 'delivered gift cannot be sold');
assert.throws(() => localApply(sellData, sellUser, { type: 'sell', rid: 'no-such-order' }, 'sell-4'), /Không tìm thấy/, 'unknown order rejected');

// Bán lại idempotent: replay cùng actionId không hoàn 2 lần; quà mở từ hộp không bán.
const sellReplay = localApply(sellData, sellUser, { type: 'sell', rid: ridToSell }, 'sell-1');
assert.equal(sellReplay.duplicate, true, 'replayed sell is a duplicate');
assert.equal(sellReplay.gained, 0, 'replayed sell refunds nothing');
const boxData = localNewData();
// Cần pool quà thật để hộp quay được: giữ vài món thường + hộp.
boxData.config.rewards = [...DEFAULT_REWARDS.filter((r) => !r.mystery && !r.tierOnly).slice(0, 20), { ...DEFAULT_REWARDS.find((r) => r.mystery) }];
boxData.users.mysteryUser = { ...localRead(boxData, 'mysteryUser'), xp: 10_000 };
const boxId = DEFAULT_REWARDS.find((r) => r.mystery).id;
const boxBuy = localApply(boxData, 'mysteryUser', { type: 'buy', rewardId: boxId }, 'box-1');
const boxRid = boxBuy.state.redemptions.at(-1).rid;
// Sếp chốt 951667237: quà mở từ hộp bán lại 30% giá niêm yết món, không lời hơn giá hộp.
const boxOrd = boxBuy.state.redemptions.at(-1);
const boxItem = boxData.config.rewards.find((r) => r.id === boxOrd.rewardId);
const boxSold = localApply(boxData, 'mysteryUser', { type: 'sell', rid: boxRid }, 'box-sell');
assert.equal(boxSold.gained, Math.max(1, Math.round((boxItem?.cost || boxOrd.cost) * 0.3)), 'mystery-box reward sells for 30% of item catalog price');
assert.ok(boxSold.gained < boxOrd.boxCost, 'mystery-box refund never exceeds box price');

// Khuyến mãi: giảm giá hiệu lực, tự hết hạn, giá gốc không bị ghi đè.
const promoData = localNewData();
promoData.config.rewards = [{ id: 'promo-test', icon: '🎁', name: 'Quà test', cost: 100 }];
assert.equal(effectiveRewards(promoData.config).at(0).cost, 100, 'no promo keeps original cost');
promoData.config.promo = { percent: 20, endsAt: Date.now() + 60000 };
assert.equal(effectiveRewards(promoData.config).at(0).cost, 80, '20% promo applies');
assert.equal(effectiveRewards(promoData.config).at(0).originalCost, 100, 'original cost preserved');
assert.equal(promoData.config.rewards[0].cost, 100, 'base catalog unchanged');
// Promo theo phạm vi: ids rỗng/thiếu = toàn bộ (dữ liệu cũ), ids cụ thể = chỉ món đó.
promoData.config.rewards = [
  { id: 'p-a', icon: '🅰️', name: 'A', cost: 1000 },
  { id: 'p-b', icon: '🅱️', name: 'B', cost: 2000 },
];
const noIds = { percent: 30, endsAt: Date.now() + 60000 };          // promo cũ, chưa có trường ids
const emptyIds = { percent: 30, endsAt: Date.now() + 60000, ids: [] };
const someIds = { percent: 30, endsAt: Date.now() + 60000, ids: ['p-b'] };
const priceOf = (cfg, id) => effectiveRewards(cfg).find((r) => r.id === id);
promoData.config.promo = noIds;
assert.equal(priceOf(promoData.config, 'p-a').cost, 700, 'legacy promo without ids discounts everything');
assert.equal(priceOf(promoData.config, 'p-b').cost, 1400, 'legacy promo without ids discounts everything (b)');
promoData.config.promo = emptyIds;
assert.equal(priceOf(promoData.config, 'p-a').cost, 700, 'empty ids means all rewards');
promoData.config.promo = someIds;
assert.equal(priceOf(promoData.config, 'p-a').cost, 1000, 'reward outside promo ids keeps full price');
assert.equal(priceOf(promoData.config, 'p-a').originalCost, undefined, 'no strike-through on rewards outside promo');
assert.equal(priceOf(promoData.config, 'p-b').cost, 1400, 'reward inside promo ids is discounted');
assert.equal(priceOf(promoData.config, 'p-b').originalCost, 2000, 'strike-through on discounted reward');
assert.equal(activePromo(promoData.config).ids.length, 1, 'activePromo exposes the ids scope');
promoData.config.promo = { ...someIds, endsAt: Date.now() - 1000 };
assert.equal(priceOf(promoData.config, 'p-b').cost, 2000, 'expired scoped promo restores full price');
assert.equal(activePromo(promoData.config), null, 'expired promo is not active');
promoData.config.promo = null;
// Trả lại danh mục cho các case promo phía dưới.
promoData.config.rewards = [{ id: 'promo-test', icon: '🎁', name: 'Quà test', cost: 100 }];
promoData.config.promo = { percent: 20, endsAt: Date.now() + 60000 }; // như trước khối phạm vi
// Hộp bí ẩn không bao giờ lời: EV trung bình phải dưới giá hộp.
for (const box of MYSTERY_BOXES) {
  let sum = 0;
  for (let i = 0; i < 4000; i++) sum += rollMysteryBox(box.cost, DEFAULT_REWARDS, { boxId: box.id, activeDays: 300, streak: 300, maxCost: 20760 }).cost;
  assert.ok(sum / 4000 < box.cost, `${box.id} expected value must stay below its price`);
}
const promoUserId = '555777888';
promoData.users[promoUserId] = { ...localRead(promoData, promoUserId), xp: 100 };
const promoBuy = localApply(promoData, promoUserId, { type: 'buy', rewardId: 'promo-test' }, 'promo-1');
assert.equal(promoBuy.state.xp, 20, 'buy uses promo price');
assert.equal(promoBuy.state.redemptions[0].cost, 80, 'order records promo price');
promoData.config.promo = { percent: 20, endsAt: Date.now() - 1 };
assert.equal(activePromo(promoData.config), null, 'expired promo inactive');
assert.equal(effectiveRewards(promoData.config).at(0).cost, 100, 'expired promo restores cost');

// Thông báo hệ thống per-user (951667238): hàng đợi, hiện 1 lần, offline vẫn còn, ack đúng user.
{
  const nd = localNewData();
  const u1 = 'u:noticetest1', u2 = 'u:noticetest2';
  nd.users[u1] = localRead(nd, u1);
  nd.users[u2] = localRead(nd, u2);
  const st = localRead(nd, u1);
  const n = pushNotice(st, 'Hệ thống bồi hoàn 373 điểm. Chúc bạn vui học!');
  assert.equal(unseenNotices(st).length, 1);
  nd.users[u1] = st;
  assert.equal(unseenNotices(localRead(nd, u1)).length, 1, 'offline: lần mở sau vẫn còn thông báo');
  assert.equal(unseenNotices(localRead(nd, u2)).length, 0, 'thông báo chỉ của đúng user');
  assert.throws(() => localApply(nd, u2, { type: 'ackNotice', noticeId: n.id }, 'nt-wrong'), /Không tồn tại|không tồn tại/, 'user khác không ack được');
  assert.equal(unseenNotices(localRead(nd, u1)).length, 1, 'ack sai user không làm mất thông báo');
  localApply(nd, u1, { type: 'ackNotice', noticeId: n.id }, 'nt-ack');
  assert.equal(unseenNotices(localRead(nd, u1)).length, 0, 'ack xong không hiện lại');
  assert.equal(localApply(nd, u1, { type: 'ackNotice', noticeId: n.id }, 'nt-ack').duplicate, true, 'ack lặp idempotent');
  const st2 = localRead(nd, u1);
  for (let i = 0; i < 25; i++) pushNotice(st2, `tb ${i}`);
  assert.ok(st2.notices.length <= 20, 'hàng đợi tối đa 20');
  assert.throws(() => pushNotice(st2, '   '), /trống/);
  assert.equal(unseenNotices({ notices: undefined }).length, 0, 'dữ liệu cũ không có notices vẫn chạy');
}

console.log(`OK — ${Object.keys(STEPS).length} môn, ${lessons} bài, ${questions} câu, đề thi ngẫu nhiên (bỏ đề fix cứng), worker login/server-state/admin/inline-button/AI-bridge checks passed`);
