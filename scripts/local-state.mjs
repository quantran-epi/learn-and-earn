// Logic thuần cho server local. Không dùng để hiển thị; dễ test bằng Node.
const CORS = {};
export const DEFAULT_REWARDS = [
  { id: 'sticker-star', icon: '⭐', name: 'Huy hiệu Ngôi sao', cost: 60 },
  { id: 'sticker-rocket', icon: '🚀', name: 'Huy hiệu Tên lửa', cost: 100 },
];
export const EMPTY_STATE = () => ({ xp: 0, streak: 0, lastActiveDay: '', daily: { date: '', done: 0, goal: 3 }, progress: {}, rewards: [], redemptions: [], history: [] });
const SUBJECT_NAMES = { math: 'Toán', physics: 'Vật lý', english: 'Tiếng Anh' };
const clean = (s, n = 80) => String(s ?? '').slice(0, n);
const num = (v, max = 1e7) => Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0;
export const day = (ts) => ts ? new Date(ts).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
export const vnToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

export function newData() {
  return { config: { rewards: DEFAULT_REWARDS, rate: 1, configV: 1 }, users: {}, logins: {}, idem: {} };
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
  if (state.lastActiveDay === d) return;
  const yesterday = new Date(Date.now() - 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  state.streak = state.lastActiveDay === yesterday ? state.streak + 1 : 1;
  state.lastActiveDay = d;
  if (state.daily.date !== d) state.daily = { date: d, done: 0, goal: 3 };
}

export function applyAction(data, userId, action, actionId) {
  const config = data.config;
  const rate = typeof config.rate === 'number' ? config.rate : 1;
  if (actionId && data.idem[`${userId}:${actionId}`]) return { duplicate: true, gained: 0, state: readState(data, userId) };
  const state = readState(data, userId);
  const a = action || {};
  let gained = 0;
  if (a.type === 'complete') {
    touchDay(state);
    const key = `${clean(a.subject, 20)}:${clean(a.stepId, 60)}`;
    const stars = Math.min(3, Math.max(1, Math.round(num(a.stars, 3))));
    const prev = state.progress[key] || { stars: 0, best: 0 };
    state.progress[key] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, stars) };
    state.daily.date = state.lastActiveDay;
    state.daily.done = num(state.daily.done) + 1;
    gained = Math.round((10 + stars * 5) * rate);
    state.xp = num(state.xp) + gained;
  } else if (a.type === 'exam') {
    touchDay(state);
    state.history.unshift({
      subject: clean(a.subject, 20),
      score: Math.min(100, Math.round(num(a.score, 100))),
      correct: num(a.correct, 100), total: num(a.total, 100), at: Date.now(),
    });
    state.history = state.history.slice(0, 30);
    state.daily.date = state.lastActiveDay;
    state.daily.done = num(state.daily.done) + 1;
    gained = Math.round(num(a.correct, 100) * 2 * rate);
    state.xp = num(state.xp) + gained;
  } else if (a.type === 'buy') {
    const id = clean(a.rewardId, 80);
    const item = config.rewards.find((r) => r.id === id);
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
  return { duplicate: false, gained, state };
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
