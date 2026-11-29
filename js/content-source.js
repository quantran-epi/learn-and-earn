// Nguồn nội dung: server local là chính, IndexedDB là cache offline, bundle là fallback.
import { STEPS as FALLBACK_STEPS } from './content.js';
import { get, set } from './db.js';

const META_KEY = 'content:meta:v1';
const docKey = (key) => `content:doc:${key}`;
let meta = null;
let docs = {};

const safeGet = async (key) => { try { return await get(key); } catch { return null; } };
const safeSet = async (key, value) => { try { await set(key, value); } catch {} };

export async function loadContentCache() {
  meta = await safeGet(META_KEY);
  if (!meta || !Array.isArray(meta.items)) { docs = {}; return false; }
  docs = {};
  for (const item of meta.items) docs[item.key] = await safeGet(docKey(item.key));
  return true;
}

export async function syncContent(endpoint) {
  if (!endpoint) return false;
  let manifest;
  try {
    const res = await fetch(`${endpoint.replace(/\/$/, '')}/content/manifest`);
    if (!res.ok) return false;
    manifest = await res.json();
  } catch { return false; }
  if (!manifest?.ok || !manifest.version) return false;
  const current = await safeGet(META_KEY);
  if (current?.version === manifest.version && docs[manifest.items?.[0]?.key]) return false;
  const next = {};
  for (const item of manifest.items || []) {
    try {
      const res = await fetch(`${endpoint.replace(/\/$/, '')}/content/${item.key}`);
      if (!res.ok) continue;
      const doc = await res.json();
      if (Array.isArray(doc.steps)) next[item.key] = doc;
    } catch {}
  }
  if (!Object.keys(next).length) return false;
  for (const [key, doc] of Object.entries(next)) await safeSet(docKey(key), doc);
  const nextMeta = { version: manifest.version, items: manifest.items, at: Date.now() };
  await safeSet(META_KEY, nextMeta);
  meta = nextMeta;
  docs = next;
  return true;
}

export function getSteps(subject, grade = 'grade9') {
  const doc = docs[`${grade}:${subject}`];
  return Array.isArray(doc?.steps) ? doc.steps : (FALLBACK_STEPS[subject] || []);
}

export function getGrades() {
  const grades = new Set(['grade9']);
  for (const item of meta?.items || []) if (item.grade) grades.add(item.grade);
  return [...grades];
}

export function getContentVersion() { return meta?.version || 'bundle'; }
