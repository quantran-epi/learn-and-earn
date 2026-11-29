import { get, set } from './db.js';

const KEY = 'state:v1';
const defaultState = () => ({
  xp: 0,
  streak: 0,
  lastActiveDay: '',
  daily: { date: '', done: 0, goal: 3 },
  progress: {},   // `${subject}:${stepId}` -> { stars, best }
  rewards: [],    // owned reward ids
  history: [],    // recent quiz/exam results
  bot: { endpoint: '', chatId: '', enabled: false, lastSync: 0, rewards: [], rate: 1 },
});

let state = defaultState();
const listeners = new Set();

export async function loadState() {
  try {
    const saved = await get(KEY);
    if (saved && typeof saved === 'object') state = { ...state, ...saved, bot: { ...state.bot, ...saved.bot } };
  } catch { /* private mode: play in memory */ }
  touchDay();
  return state;
}

export function getState() { return state; }

export async function saveState() {
  try { await set(KEY, state); } catch { /* storage blocked */ }
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function today() { return new Date().toISOString().slice(0, 10); }

function touchDay() {
  const d = today();
  if (state.lastActiveDay !== d) {
    const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    state.streak = state.lastActiveDay === yesterday ? state.streak + 1 : 1;
    state.lastActiveDay = d;
    if (state.daily.date !== d) state.daily = { date: d, done: 0, goal: 3 };
    saveState();
  }
}

export function addActivity(count = 1) {
  touchDay();
  state.daily.date = today();
  state.daily.done += count;
}

export async function addXp(amount) {
  state.xp += amount;
  await saveState();
}

export async function completeStep(subject, stepId, stars) {
  const key = `${subject}:${stepId}`;
  const prev = state.progress[key] || { stars: 0, best: 0 };
  state.progress[key] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, stars) };
  addActivity();
  const reward = Math.round((10 + stars * 5) * (state.bot.rate || 1));
  await addXp(reward);
  return reward;
}

export async function recordResult(entry) {
  state.history.unshift({ ...entry, at: Date.now() });
  state.history = state.history.slice(0, 30);
  addActivity();
  await saveState();
}
