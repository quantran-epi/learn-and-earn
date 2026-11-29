// Logic thuần cho server local. Không dùng để hiển thị; dễ test bằng Node.
import { DEFAULT_REWARDS } from '../js/rewards.js';
import { EXTRA_EXAMS, STEPS } from '../js/content.js';
const CORS = {};
export { DEFAULT_REWARDS };

// Server tự tra đáp án từ nội dung thật; không tin điểm do app gửi lên.
const QUESTION_INDEX = new Map();
for (const [subject, steps] of Object.entries(STEPS)) {
  for (const step of steps) for (const q of step.questions) QUESTION_INDEX.set(q.id, { q, subject });
}
for (const exam of EXTRA_EXAMS) {
  for (const q of exam.questions) QUESTION_INDEX.set(q.id, { q, subject: exam.subject, fixedExam: true });
}
const SUBJECTS = ['math', 'physics', 'english'];

function gradeAnswers(subject, answers) {
  const picked = answers && typeof answers === 'object' && !Array.isArray(answers) ? answers : {};
  const entries = Object.entries(picked).slice(0, 30);
  if (!entries.length) throw new Error('Thiếu đáp án');
  let correct = 0;
  let total = 0;
  let fixedExam = false;
  for (const [id, value] of entries) {
    const found = QUESTION_INDEX.get(String(id));
    const choice = Number(value);
    if (!found || found.subject !== subject || !Number.isInteger(choice) || choice < 0 || choice >= found.q.options.length) {
      throw new Error('Đáp án không hợp lệ');
    }
    total++;
    if (found.fixedExam) fixedExam = true;
    if (choice === found.q.answer) correct++;
  }
  return { correct, total, fixedExam };
}
export const EMPTY_STATE = () => ({ xp: 0, streak: 0, lastActiveDay: '', daily: { date: '', done: 0, goal: 3, scored: {} }, progress: {}, rewards: [], redemptions: [], history: [] });
const SUBJECT_NAMES = { math: 'Toán', physics: 'Vật lý', english: 'Tiếng Anh' };
const clean = (s, n = 80) => String(s ?? '').slice(0, n);
const num = (v, max = 1e7) => Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0;
export const day = (ts) => ts ? new Date(ts).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
export const vnToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

export function newData() {
  return { config: { rewards: DEFAULT_REWARDS, rate: 1, promo: null, configV: 1 }, users: {}, logins: {}, idem: {} };
}

// Khuyến mãi tự hết hạn theo thời gian; không cần cron. Giá gốc không bị ghi đè.
export function activePromo(config, now = Date.now()) {
  const p = config?.promo;
  return p && p.percent > 0 && p.endsAt > now ? p : null;
}

export function effectiveRewards(config, now = Date.now()) {
  const promo = activePromo(config, now);
  if (!promo) return config.rewards;
  return config.rewards.map((r) => ({ ...r, cost: Math.max(1, Math.round(r.cost * (100 - promo.percent) / 100)), originalCost: r.cost }));
}

export function readState(data, userId) {
  const saved = data.users?.[userId];
  return saved && typeof saved === 'object' ? { ...EMPTY_STATE(), ...saved } : EMPTY_STATE();
}

export function writeState(data, userId, state) {
  data.users[userId] = state;
}

export function touchDay(state) {
  const d = vnToday();
  if (state.lastActiveDay !== d) {
    const yesterday = new Date(Date.now() - 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
    state.streak = state.lastActiveDay === yesterday ? state.streak + 1 : 1;
    state.lastActiveDay = d;
  }
  if (state.daily.date !== d) state.daily = { date: d, done: 0, goal: 3, scored: {} };
}

export function applyAction(data, userId, action, actionId) {
  const config = data.config;
  const rate = typeof config.rate === 'number' ? config.rate : 1;
  if (actionId && data.idem[`${userId}:${actionId}`]) return { duplicate: true, gained: 0, limited: false, state: readState(data, userId) };
  const state = readState(data, userId);
  const a = action || {};
  let gained = 0;
  let limited = false;
  let correct = 0;
  let total = 0;
  let fixedExam = false;
  if (a.type === 'complete' || a.type === 'exam') {
    const subject = clean(a.subject, 20);
    if (!SUBJECTS.includes(subject)) throw new Error('Môn không hợp lệ');
    ({ correct, total, fixedExam } = gradeAnswers(subject, a.answers));
    const pct = Math.round((correct / total) * 100);
    const stars = pct >= 90 ? 3 : pct >= 60 ? 2 : 1;
    touchDay(state);
    state.daily.date = state.lastActiveDay;
    state.daily.done = num(state.daily.done) + 1;
    if (a.type === 'complete') {
      const key = `${subject}:${clean(a.stepId, 60)}`;
      const prev = state.progress[key] || { stars: 0, best: 0 };
      state.progress[key] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, stars) };
    } else {
      state.history.unshift({ subject, score: pct, correct, total, at: Date.now() });
      state.history = state.history.slice(0, 30);
    }
    state.daily.scored ||= {};
    const used = num(state.daily.scored[subject]);
    if (used < 2) {
      state.daily.scored[subject] = used + 1;
      // Luyện bài: 15/20/25đ. Thi ngẫu nhiên 2đ/câu; luyện đề cố định có đáp án nên 1đ/câu.
      gained = a.type === 'complete' ? Math.round((10 + stars * 5) * rate) : Math.round(correct * (fixedExam ? 1 : 2) * rate);
      state.xp = num(state.xp) + gained;
    } else limited = true;
  } else if (a.type === 'buy') {
    const id = clean(a.rewardId, 80);
    const item = effectiveRewards(config).find((r) => r.id === id);
    if (!item) throw new Error('Quà không tồn tại');
    const cost = num(item.cost);
    if (state.xp < cost) throw new Error('Chưa đủ điểm');
    state.xp -= cost;
    if (!state.rewards.includes(id)) state.rewards = [...state.rewards, id].slice(-200);
    state.redemptions = [...state.redemptions, {
      rid: `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      rewardId: id, name: item.name || 'Quà', icon: item.icon || '🎁', cost,
      at: Date.now(), fulfilled: false, fulfilledAt: 0,
    }].slice(-200);
  } else throw new Error('Hành động không hợp lệ');
  writeState(data, userId, state);
  if (actionId) data.idem[`${userId}:${actionId}`] = Date.now();
  return { duplicate: false, gained, limited, correct, total, state };
}

export function formatUserReport(userId, state) {
  const progress = Object.entries(state.progress || {});
  const bySubject = {};
  const stars = { 1: 0, 2: 0, 3: 0 };
  for (const [key, v] of progress) {
    const [subject] = key.split(':');
    bySubject[subject] = (bySubject[subject] || 0) + 1;
    stars[v.stars] = (stars[v.stars] || 0) + 1;
  }
  const subjects = Object.entries(bySubject).map(([k, n]) => `${SUBJECT_NAMES[k] || k}: ${n}`).join(', ') || 'chưa có';
  const exams = (state.history || []).slice(0, 5).map((h) => `${SUBJECT_NAMES[h.subject] || h.subject} ${h.score}% (${day(h.at)})`).join(', ') || 'chưa có';
  const rewards = (state.redemptions || []).slice(0, 8).map((r) => `${r.icon || '🎁'} ${r.name || r.id} · ${r.cost}✦ · ${day(r.at)} · ${r.fulfilled ? '✅ đã gửi' : '⏳ chờ gửi'}`).join('\n  ') || 'chưa đổi';
  return [
    `👤 User ${userId}`,
    `✦ ${state.xp} điểm | 🔥 streak ${state.streak} ngày | hôm nay ${state.daily?.done || 0}/${state.daily?.goal || 3}`,
    `📚 ${progress.length} bài xong (${subjects}) · ★: ${stars[1] || 0} / ★★: ${stars[2] || 0} / ★★★: ${stars[3] || 0}`,
    `📝 Thi gần đây: ${exams}`,
    `🎁 Lịch sử đổi quà:\n  ${rewards}`,
  ].join('\n');
}
