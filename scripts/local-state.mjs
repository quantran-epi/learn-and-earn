// Logic thuần cho server local. Không dùng để hiển thị; dễ test bằng Node.
import { DEFAULT_REWARDS, DEFAULT_CHEERS, rollMysteryBox } from '../js/rewards.js';
import { levelFor, levelForCost, isRewardUnlocked } from '../js/levels.js';
import { EXTRA_EXAMS, STEPS } from '../js/content.js';
import { buildExam } from '../js/exam.js';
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

function gradeAnswers(subject, answers, expectedIds = null) {
  const picked = answers && typeof answers === 'object' && !Array.isArray(answers) ? answers : {};
  const entries = Object.entries(picked);
  if (expectedIds) {
    const expected = [...expectedIds].sort();
    const given = entries.map(([id]) => id).sort();
    if (expected.length !== given.length || expected.some((id, i) => id !== given[i])) throw new Error('Đáp án không khớp bài');
  }
  if (!entries.length || entries.length > 30) throw new Error('Số lượng đáp án không hợp lệ');
  let correct = 0;
  let total = 0;
  let fixedExam = false;
  for (const [id, value] of entries) {
    const found = QUESTION_INDEX.get(String(id));
    if (!found || found.subject !== subject || typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= found.q.options.length) {
      throw new Error('Đáp án không hợp lệ');
    }
    total++;
    if (found.fixedExam) fixedExam = true;
    if (value === found.q.answer) correct++;
  }
  return { correct, total, fixedExam };
}
const setKey = (ids) => [...ids].sort().join(',');
export const EMPTY_STATE = () => ({ xp: 0, streak: 0, activeDays: 0, lastActiveDay: '', lastVisitDay: '', gifts: [], daily: { date: '', done: 0, goal: 3, scored: {} }, progress: {}, lastExamIds: {}, issuedExams: [], usedExamSets: [], rewards: [], redemptions: [], history: [] });
export const DAILY_VISIT_XP = 5;
const SUBJECT_NAMES = { math: 'Toán', physics: 'Vật lý', english: 'Tiếng Anh' };
const clean = (s, n = 80) => String(s ?? '').slice(0, n);
const num = (v, max = 1e7) => Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0;
export const day = (ts) => ts ? new Date(ts).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
export const vnToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

export function newData() {
  return { config: { rewards: DEFAULT_REWARDS.map((r) => ({ ...r })), rate: 1, promo: null, cheers: [...DEFAULT_CHEERS], configV: 1 }, users: {}, logins: {}, sessions: {}, idem: {} };
}

// Khuyến mãi tự hết hạn theo thời gian; không cần cron. Giá gốc không bị ghi đè.
export function activePromo(config, now = Date.now()) {
  const p = config?.promo;
  return p && p.percent > 0 && p.endsAt > now ? p : null;
}

export function effectiveRewards(config, now = Date.now()) {
  const promo = activePromo(config, now);
  const list = promo
    ? config.rewards.map((r) => ({ ...r, cost: Math.max(1, Math.round(r.cost * (100 - promo.percent) / 100)), originalCost: r.cost }))
    : config.rewards;
  return [...list].sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
}

// Câu khích lệ hiện khi điểm danh/tặng điểm; luôn có ít nhất 1 câu.
export function activeCheers(config) {
  const list = Array.isArray(config?.cheers) ? config.cheers.filter((c) => typeof c === 'string' && c.trim()) : [];
  return list.length ? list : [...DEFAULT_CHEERS];
}

// Server trộn đề: tối đa 20% câu trùng với đề trước (2/10), lưu lại để lần sau tránh tiếp.
export function makeExam(data, userId, subject) {
  const steps = STEPS[subject];
  if (!steps) throw new Error('Môn không hợp lệ');
  const state = readState(data, userId);
  state.lastExamIds ||= {};
  const prevRaw = state.lastExamIds?.[subject];
  const previous = new Set(Array.isArray(prevRaw) ? prevRaw : []);
  let questions = buildExam(steps, [...previous]);
  for (let i = 0; i < 20 && questions.filter((q) => previous.has(q.id)).length > 2; i++) {
    questions = buildExam(steps, [...previous]);
  }
  const ids = questions.map((q) => q.id);
  state.lastExamIds[subject] = ids;
  state.issuedExams = [...state.issuedExams.filter((e) => isObj(e) && Array.isArray(e.ids) && e.subject !== subject), { subject, ids, key: setKey(ids), at: Date.now() }].slice(-20);
  writeState(data, userId, state);
  return questions;
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function readState(data, userId) {
  const saved = isObj(data.users?.[userId]) ? data.users[userId] : {};
  const base = EMPTY_STATE();
  const state = { ...base, ...saved };
  state.daily = isObj(saved.daily) ? { ...base.daily, ...saved.daily } : base.daily;
  state.daily.scored = isObj(state.daily.scored) ? state.daily.scored : {};
  state.progress = isObj(state.progress) ? state.progress : {};
  state.lastExamIds = isObj(state.lastExamIds) ? state.lastExamIds : {};
  state.issuedExams = Array.isArray(state.issuedExams) ? state.issuedExams : [];
  state.usedExamSets = Array.isArray(state.usedExamSets) ? state.usedExamSets : [];
  for (const key of ['rewards', 'redemptions', 'history', 'gifts']) if (!Array.isArray(state[key])) state[key] = [];
  return state;
}

export function writeState(data, userId, state) {
  data.users[userId] = state;
}

// Điểm danh mỗi ngày: 1 lần/ngày (giờ VN), server tự cộng nên app không tự khai.
export function claimDailyVisit(state) {
  const d = vnToday();
  if (state.lastVisitDay === d) return 0;
  state.lastVisitDay = d;
  state.xp = Math.min(1e7, num(state.xp) + DAILY_VISIT_XP);
  return DAILY_VISIT_XP;
}

export function giftPoints(state, amount, note = '') {
  const g = { id: `g-${Date.now()}-${Math.floor(Math.random() * 1000)}`, amount: Math.round(amount), note: clean(note, 120), at: Date.now(), seen: false };
  state.gifts = [...(state.gifts || []), g].slice(-50);
  return g;
}

export function touchDay(state) {
  const d = vnToday();
  if (state.lastActiveDay !== d) {
    const yesterday = new Date(Date.now() - 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
    state.streak = state.lastActiveDay === yesterday ? state.streak + 1 : 1;
    state.lastActiveDay = d;
    state.activeDays = num(state.activeDays) + 1; // tổng số ngày có học, dùng cho mốc chăm chỉ
  }
  if (state.daily.date !== d) state.daily = { date: d, done: 0, goal: 3, scored: {} };
}

export function applyAction(data, userId, action, actionId) {
  const config = data.config;
  const rate = typeof config.rate === 'number' ? config.rate : 1;
  const idemKey = actionId ? `${userId}:${actionId}` : '';
  if (idemKey && data.idem[idemKey]) {
    const prev = data.idem[idemKey];
    // Trả lại correct/total đã lưu để client không hiện 0% khi mạng đứt sau khi ghi thành công.
    // gained = 0: lần này không cộng thêm điểm.
    return { duplicate: true, gained: 0, limited: !!prev.limited, correct: prev.correct ?? 0, total: prev.total ?? 0, state: readState(data, userId) };
  }
  const state = readState(data, userId);
  const a = action || {};
  let gained = 0;
  let limited = false;
  let correct = 0;
  let total = 0;
  let fixedExam = false;
  let opened = null; // kết quả hộp bí ẩn, trả về cho app hiển thị
  if (a.type === 'complete' || a.type === 'exam') {
    const subject = clean(a.subject, 20);
    if (!SUBJECTS.includes(subject)) throw new Error('Môn không hợp lệ');
    let expectedIds = null;
    let issuedKey = null;
    if (a.type === 'complete') {
      const step = STEPS[subject].find((s) => s.id === clean(a.stepId, 60));
      if (!step) throw new Error('Bài học không hợp lệ');
      expectedIds = step.questions.map((q) => q.id);
    } else {
      const ids = a.answers && typeof a.answers === 'object' && !Array.isArray(a.answers) ? Object.keys(a.answers) : [];
      const fixed = EXTRA_EXAMS.find((e) => e.subject === subject && setKey(e.questions.map((q) => q.id)) === setKey(ids));
      const issued = !fixed && state.issuedExams.find((e) => isObj(e) && e.subject === subject && e.key === setKey(ids) && Array.isArray(e.ids) && !state.usedExamSets.includes(e.key));
      if (!fixed && !issued) throw new Error('Đề thi không hợp lệ hoặc đã dùng');
      expectedIds = fixed ? fixed.questions.map((q) => q.id) : issued.ids;
      issuedKey = issued ? issued.key : null;
    }
    ({ correct, total, fixedExam } = gradeAnswers(subject, a.answers, expectedIds));
    if (issuedKey && !state.usedExamSets.includes(issuedKey)) state.usedExamSets = [...state.usedExamSets, issuedKey].slice(-200);
    const pct = Math.round((correct / total) * 100);
    const stars = pct >= 90 ? 3 : pct >= 60 ? 2 : pct > 0 ? 1 : 0;
    touchDay(state);
    state.daily.date = state.lastActiveDay;
    state.daily.done = num(state.daily.done) + 1;
    let firstCompletion = false;
    if (a.type === 'complete') {
      const key = `${subject}:${clean(a.stepId, 60)}`;
      const prev = state.progress[key] || { stars: 0, best: 0 };
      firstCompletion = prev.stars === 0 && stars > 0;
      state.progress[key] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, stars) };
    } else {
      state.history.unshift({ subject, score: pct, correct, total, at: Date.now() });
      state.history = state.history.slice(0, 30);
    }
    state.daily.scored ||= {};
    const used = num(state.daily.scored[subject]);
    const candidate = a.type === 'complete'
      ? (firstCompletion ? Math.round((10 + stars * 5) * rate) : 0)
      : Math.round(correct * (fixedExam ? 1 : 2) * rate);
    if (candidate > 0 && used < 2) {
      state.daily.scored[subject] = used + 1;
      gained = candidate;
      state.xp = num(state.xp) + gained;
    } else if (candidate > 0) limited = true;
  } else if (a.type === 'buy') {
    const id = clean(a.rewardId, 80);
    const item = effectiveRewards(config).find((r) => r.id === id);
    if (!item) throw new Error('Quà không tồn tại');
    // Khoá theo cấp chăm chỉ: server tự tính, không tin app. Giá tính theo giá đang bán
    // nên khuyến mãi không vô tình mở khoá món cao.
    const level = levelFor(state.activeDays || 0, state.streak || 0);
    const cost = num(item.cost);
    if (!isRewardUnlocked(item, level)) {
      const need = levelForCost(cost);
      throw new Error(`Món này mở ở Cấp ${need.lv} ${need.emoji} — học thêm ${Math.max(0, need.days - Math.max(state.activeDays || 0, state.streak || 0))} ngày nữa nhé`);
    }
    if (state.xp < cost) throw new Error('Chưa đủ điểm');
    state.xp -= cost;
    if (item.mystery) {
      // Hộp bí ẩn: quay ngay ở server, không tin kết quả từ app.
      // Tính cửa sổ trên cùng đơn vị với pool (giá đang bán): promo giảm cả giá mua
      // lẫn giá trị quà theo cùng tỉ lệ nên EV không đổi, không tạo lỗ hổng lời hơn.
      opened = rollMysteryBox(cost, effectiveRewards(config), { boxId: item.id, activeDays: state.activeDays || 0, streak: state.streak || 0, maxCost: level.maxCost });
      if (!state.rewards.includes(opened.id)) state.rewards = [...state.rewards, opened.id].slice(-200);
      state.redemptions = [...state.redemptions, {
        rid: `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        rewardId: opened.id, name: opened.name, icon: opened.icon, cost: num(opened.cost),
        boxCost: cost, boxId: item.id, at: Date.now(), fulfilled: false, fulfilledAt: 0,
      }].slice(-200);
    } else {
      if (!state.rewards.includes(id)) state.rewards = [...state.rewards, id].slice(-200);
      state.redemptions = [...state.redemptions, {
        rid: `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        rewardId: id, name: item.name || 'Quà', icon: item.icon || '🎁', cost,
        at: Date.now(), fulfilled: false, fulfilledAt: 0,
      }].slice(-200);
    }
  } else if (a.type === 'ackGift') {
    const gid = clean(a.giftId, 60);
    const hit = (state.gifts || []).filter((x) => isObj(x) && (gid === '*' || x.id === gid));
    if (!hit.length) throw new Error('Quà không tồn tại');
    hit.forEach((g) => { g.seen = true; });
  } else throw new Error('Hành động không hợp lệ');
  writeState(data, userId, state);
  if (idemKey) data.idem[idemKey] = { at: Date.now(), gained, limited, correct, total };
  return { duplicate: false, gained, limited, correct, total, opened, state };
}

// Admin sửa quà qua bot: chỉ đổi tên/giá/icon, giữ nguyên id và lịch sử đơn.
export function applyRewardEdit(config, id, field, rawValue) {
  const r = (config.rewards || []).find((x) => x.id === id);
  if (!r) throw new Error('Quà không tồn tại');
  const value = String(rawValue ?? '').trim();
  if (field === 'name') {
    const name = [...value].slice(0, 40).join('');
    if (!name) throw new Error('Tên không được để trống');
    if (config.rewards.some((x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) throw new Error(`Đã có quà tên "${name}" rồi`);
    r.name = name;
  } else if (field === 'cost') {
    const cost = Math.round(Number(String(value).trim()));
    if (!Number.isFinite(cost) || cost < 1 || cost > 50000) throw new Error('Giá phải là số từ 1 đến 50000 ✦');
    r.cost = cost;
  } else if (field === 'icon') {
    // Lấy nguyên cụm grapheme để không cắt đôi emoji ZWJ (👨‍👩‍👧) hay cờ.
    const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(String(value))][0]?.segment : Array.from(value)[0];
    const icon = seg;
    if (!icon) throw new Error('Cần một emoji');
    r.icon = icon;
  } else throw new Error('Chỉ sửa được name, cost hoặc icon');
  return r;
}

// Admin quản lý câu khích lệ: thêm/sửa/xoá. Giữ tối thiểu 1 câu để app luôn có gì hiện.
export function applyCheerEdit(config, op, index, text = '') {
  config.cheers = Array.isArray(config.cheers) && config.cheers.length ? config.cheers : [...DEFAULT_CHEERS];
  const i = Number(index);
  const value = clean(text, 160).trim();
  if (op === 'add') {
    if (!value) throw new Error('Câu mới không được để trống');
    if (config.cheers.length >= 40) throw new Error('Tối đa 40 câu, xoá bớt trước nhé');
    config.cheers.push(value);
  } else if (op === 'edit') {
    if (!Number.isInteger(i) || i < 0 || i >= config.cheers.length) throw new Error('Số thứ tự câu không đúng');
    if (!value) throw new Error('Câu mới không được để trống');
    config.cheers[i] = value;
  } else if (op === 'del') {
    if (!Number.isInteger(i) || i < 0 || i >= config.cheers.length) throw new Error('Số thứ tự câu không đúng');
    if (config.cheers.length <= 1) throw new Error('Phải giữ ít nhất 1 câu khích lệ');
    config.cheers.splice(i, 1);
  } else throw new Error('Lệnh không hợp lệ');
  config.configV++;
  return config.cheers;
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
