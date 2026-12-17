// Log trace chi tiết (sếp yêu cầu 951667216): thời gian từng câu, đáp án, đúng/sai,
// tổng thời lượng từng đêm/bài; file JSONL riêng theo ngày VN, ngoài data.json;
// lỗi ghi log không làm fail luồng chơi; không lộ log ra client.
// Chạy: node scripts/trace-log-selftest.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTraceLog } from './trace-log.mjs';
import { newData, applyAction, readState } from './local-state.mjs';
import { winterNight, sponzaSet, SPONZA_PIECE } from '../js/event-pools.js';
import { fishSet } from '../js/fish-data.js';
import { tetNpc, tetSet, TET_NPCS } from '../js/tet-data.js';
import { traceStart, traceShown, traceAnswer, traceTimes, traceReset } from '../js/answer-trace.js';
import { STEPS } from '../js/content.js';

const VN = (ts) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(ts)).replace(' ', 'T');
const uid = 'u:tracetest';
const fresh = () => {
  const d = newData();
  d.users[uid] = readState(d, uid);
  d.users[uid].events = {
    winter12: { on: 1, data: { window: { startAt: '2026-12-01', endAt: '2026-12-31' } } },
    treasure_land: { on: 1, data: { all: true } },
    fish: { on: 1, data: { test: true } },
    sponza: { on: 1, data: {} },
    tet: { on: 1, data: { test: true } },
  };
  return d;
};
const assertTrace = (tr, { event, setId, source, total, right, passed, gained }) => {
  assert.ok(tr && tr.type === 'trace', 'có bản ghi trace');
  assert.equal(tr.event, event);
  assert.equal(tr.setId, setId);
  assert.equal(tr.source, source);
  assert.equal(tr.userId, uid);
  assert.equal(tr.total, total);
  assert.equal(tr.correct, right);
  assert.equal(tr.passed, passed);
  assert.equal(tr.gained, gained);
  assert.ok(tr.at > 0 && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(tr.atIso), 'có mốc server ISO UTC');
  assert.equal(tr.atVn, VN(tr.at), 'giờ VN khớp ISO (UTC+7)');
  assert.ok(tr.endedAt && tr.endedAtIso && tr.endedAtVn);
  assert.ok(Array.isArray(tr.items) && tr.items.length === total, 'đủ từng câu');
  for (const it of tr.items) {
    assert.ok(it.qid && 'picked' in it && 'answer' in it && 'right' in it && 'pickedText' in it && 'answerText' in it);
    assert.equal(typeof it.durationMs === 'number' || it.durationMs === null, true);
  }
};

// ---------- 1) client timer helper ----------
{
  let now = 1000;
  const tr = traceStart(() => now);
  traceShown(tr, 'q1', () => now); now += 5000; traceAnswer(tr, 'q1', () => now);
  now += 1000; traceShown(tr, 'q2', () => now); traceShown(tr, 'q2', () => now + 999); // lần đầu giữ nguyên
  traceAnswer(tr, 'q2', () => now + 2000); traceAnswer(tr, 'q2', () => now + 9999); // trả lời lại không ghi đè
  const t = traceTimes(tr);
  assert.deepEqual(t, { q1: { shownAt: 1000, answeredAt: 6000 }, q2: { shownAt: 7000, answeredAt: 9000 } });
  traceReset(tr, () => 50000);
  assert.equal(tr.startedAt, 50000); assert.deepEqual(traceTimes(tr), {});
  assert.deepEqual(traceTimes(null), {});
}

// ---------- 2) 12 Đêm: từng câu + tổng đêm ----------
{
  const d = fresh();
  const night = winterNight(1);
  const BASE = Date.now() - 3600_000;
  const tr = traceStart(() => BASE);
  const answers = {};
  // client timer: 4 câu đầu đúng, câu 5 sai (30-18% etc.)
  night.qs.forEach((q, i) => {
    const shown = BASE + i * 4000;
    tr.shown[q.id] = shown; tr.answered[q.id] = shown + (i === 4 ? 7000 : 2500);
    answers[q.id] = i === 4 ? (q.answer + 1) % q.options.length : q.answer;
  });
  const out = applyAction(d, uid, { type: 'winter12', night: 1, answers, times: traceTimes(tr), startedAt: tr.startedAt, source: 'api:winter-page' }, 'tr-w1');
  assertTrace(out.trace, { event: 'winter12', setId: 'night-1', source: 'api:winter-page', total: 5, right: 4, passed: true, gained: 30 });
  assert.equal(out.trace.startedAt, BASE, 'startedAt client hợp lệ được giữ');
  assert.equal(out.trace.totalMs, (BASE + 4 * 4000 + 7000) - BASE, 'tổng thời lượng = lần trả lời cuối − bắt đầu');
  assert.equal(out.trace.items[4].right, false, 'câu 5 sai được ghi đúng');
  assert.equal(out.trace.items[4].durationMs, 7000);
  assert.equal(out.trace.items[4].pickedText, night.qs[4].options[(night.qs[4].answer + 1) % night.qs[4].options.length]);
  assert.equal(out.trace.items[4].answerText, night.qs[4].options[night.qs[4].answer]);
  // KHÔNG trả trace ra client: khối này do server tách trước khi sendJson (kiểm ở mục 8).
  // Gửi lại cùng actionId (mất mạng, client retry) → duplicate, không tạo trace/trace mới.
  const dup = applyAction(d, uid, { type: 'winter12', night: 1, answers, times: traceTimes(tr), startedAt: tr.startedAt, source: 'api:winter-page' }, 'tr-w1');
  assert.equal(dup.duplicate, true);
  assert.equal(dup.trace, undefined, 'retry không sinh trace thứ hai');
  assert.equal(dup.gained, 0, 'retry không cộng điểm');
}

// ---------- 3) Edge: thiếu/sai times (refresh giữa câu, đồng hồ lệch, tab khác) ----------
{
  const d = fresh();
  const night = winterNight(1);
  const answers = Object.fromEntries(night.qs.map((q) => [q.id, q.answer]));
  const now = Date.now();
  // a) Không gửi times gì cả → vẫn log, các field thời gian null, không nổ.
  let out = applyAction(d, uid, { type: 'winter12', night: 1, answers }, 'tr-notimes');
  assert.equal(out.passed, true);
  assert.equal(out.trace.totalMs, null, 'thiếu times → totalMs null');
  assert.ok(out.trace.items.every((it) => it.durationMs === null && it.shownAt === null));
  // b) times rác: âm, NaN, tương lai, chuỗi → null, không clamp sai; thời lượng âm/khổng lồ bị kẹp.
  d.users[uid].winter12 = { done: {} };
  d.idem = {};
  const junk = {};
  night.qs.forEach((q, i) => {
    junk[q.id] = [
      { shownAt: -5, answeredAt: NaN },
      { shownAt: now + 999999999, answeredAt: now },
      { shownAt: now - 100, answeredAt: now - 500 },
      { shownAt: 'abc', answeredAt: now },
      { shownAt: now - 999999999, answeredAt: now },
    ][i];
  });
  out = applyAction(d, uid, { type: 'winter12', night: 1, answers, times: junk, startedAt: now + 123456789, source: 'api:x' }, 'tr-junk');
  const it = out.trace.items;
  assert.equal(it[0].shownAt, null); assert.equal(it[0].answeredAt, null);
  assert.equal(it[1].shownAt, null, 'shownAt tương lai bị bỏ');
  assert.equal(it[2].durationMs, 0, 'answered trước shown bị kẹp 0');
  assert.equal(it[3].shownAt, null);
  assert.equal(it[4].durationMs, 6 * 3600 * 1000, 'duration kẹp trần 6h');
  assert.ok(out.trace.startedAt !== now + 123456789, 'startedAt tương lai bị bỏ');
  assert.equal(out.trace.startedAt, now - 100, 'rơi về shownAt hợp lệ sớm nhất');
  // c) 2 tab: tab A mở câu 1..5, tab B mở lại câu 3..5; gửi 2 lượt khác actionId → 2 bản ghi riêng, mỗi bản ghi đúng times của tab đó.
  d.users[uid].winter12 = { done: {} };
  d.idem = {};
  const tabA = { startedAt: now - 50000, times: Object.fromEntries(night.qs.map((q, i) => [q.id, { shownAt: now - 50000 + i * 1000, answeredAt: now - 49000 + i * 1000 }])) };
  const tabB = { times: { [night.qs[2].id]: { shownAt: now - 4000, answeredAt: now - 3500 }, [night.qs[3].id]: { shownAt: now - 3000, answeredAt: now - 2500 }, [night.qs[4].id]: { shownAt: now - 2000, answeredAt: now - 1500 } } };
  out = applyAction(d, uid, { type: 'winter12', night: 1, answers, ...tabA, source: 'api:tabA' }, 'tr-tabA');
  assert.equal(out.trace.startedAt, now - 50000);
  assert.equal(out.trace.totalMs, (now - 49000 + 4000) - (now - 50000), 'tab A tổng ~9000ms');
  // tab B cùng lượt đêm 1 (đã xong → gained 0, passed true) vẫn có trace riêng từ times tab B.
  out = applyAction(d, uid, { type: 'winter12', night: 1, answers, ...tabB, source: 'api:tabB' }, 'tr-tabB');
  assert.equal(out.trace.source, 'api:tabB');
  assert.equal(out.trace.startedAt, now - 4000, 'startedAt tab B lấy từ shownAt sớm nhất');
  assert.equal(out.trace.items[0].durationMs, null, 'tab B không hiện câu 1 → null');
  assert.equal(out.trace.items[2].durationMs, 500);
  assert.equal(out.gained, 0, 'đêm đã xong không cộng lại');
}

// ---------- 4) Các event khác: region, fish (trượt giữa chừng / hết giờ), sponza, tet ----------
{
  const d = fresh();
  const now = Date.now();
  // region (vùng đất): bộ câu theo seed — dựng times theo đúng bộ câu server rút.
  const { regionSet } = await import('./vung1-pool.mjs');
  const { QUESTION_INDEX } = await import('./local-state.mjs').then(() => ({ QUESTION_INDEX: null })).catch(() => ({ QUESTION_INDEX: null }));
  // lấy bộ câu qua 1 lượt cố định: gửi sai hết để biết bộ câu từ answered? Đơn giản: dùng regionSet + pool index như server.
  const { VUNG1_POOL } = await import('./vung1-pool.mjs');
  const { default: fs } = await import('node:fs');
  // Build answer map from server's expected set by reading pool: use regionSet ids then answer from pool question answer.
  const setIds = regionSet(uid, 'sondoong', 0);
  const answersR = {};
  const timesR = {};
  // server chấm theo QUESTION_INDEX (content). Tra đáp án đúng qua STEPS theo id.
  const byId = new Map();
  for (const steps of Object.values(STEPS)) for (const s of steps) for (const q of s.questions) byId.set(q.id, q);
  // vung pool questions may have different id? regionSet returns ids from VUNG1_POOL; find answer via pool map too
  for (const qid of setIds) {
    const q = byId.get(qid) || (VUNG1_POOL.sondoong?.qs || []).find((x) => x.id === qid);
    const ans = q ? (q.answer ?? q.i) : 0;
    answersR[qid] = ans;
    timesR[qid] = { shownAt: now - 20000 + 1000, answeredAt: now - 20000 + 4000 };
  }
  let out = applyAction(d, uid, { type: 'region', kind: 'story', landmarkId: 'sondoong', answers: answersR, times: timesR, startedAt: now - 20000, source: 'api:vung-map' }, 'tr-reg');
  assert.equal(out.passed, true, 'region story passed');
  assert.equal(out.trace.event, 'treasure_land');
  assert.equal(out.trace.setId, 'sondoong:try0');
  assert.equal(out.trace.total, setIds.length);
  assert.equal(out.trace.gained, 30);
  assert.equal(out.trace.items[0].durationMs, 3000);

  // fish: hết giờ giữa chừng → chỉ gửi câu đã trả lời (subset); trace vẫn ghi các câu đó.
  const fset = fishSet(1, 0);
  const fAns = { [fset[0].id]: fset[0].answer, [fset[1].id]: (fset[1].answer + 1) % fset[1].options.length };
  const fTimes = { [fset[0].id]: { shownAt: now - 30000, answeredAt: now - 28000 }, [fset[1].id]: { shownAt: now - 27000, answeredAt: now - 26000 } };
  out = applyAction(d, uid, { type: 'fish', zone: 1, answers: fAns, times: fTimes, startedAt: now - 30000, source: 'api:fish-game' }, 'tr-fish');
  assert.equal(out.passed, false, 'chưa đủ 10 câu → trượt');
  assert.equal(out.trace.event, 'fish');
  assert.equal(out.trace.total, 2, 'chỉ ghi câu đã trả lời');
  assert.equal(out.trace.correct, 1);
  assert.equal(out.trace.items[1].right, false);
  assert.equal(out.trace.totalMs, 4000);

  // sponza
  const sset = sponzaSet('lantern');
  const sAns = Object.fromEntries(sset.map((q) => [q.id, q.answer]));
  const sTimes = Object.fromEntries(sset.map((q, i) => [q.id, { shownAt: now - 100000 + i * 5000, answeredAt: now - 96000 + i * 5000 }]));
  out = applyAction(d, uid, { type: 'sponza', itemId: 'lantern', answers: sAns, times: sTimes, startedAt: now - 100000, source: 'api:sponza-page' }, 'tr-sponza');
  assert.equal(out.passed, true);
  assert.equal(out.trace.event, 'sponza');
  assert.equal(out.trace.setId, 'lantern');
  assert.equal(out.trace.total, sset.length);
  assert.equal(out.trace.gained, SPONZA_PIECE);

  // tet npc (4 câu hiện cùng lúc → shownAt giống nhau)
  const npc = TET_NPCS[0];
  const tset = tetSet(npc.id);
  const tAns = Object.fromEntries(tset.map((q) => [q.id, q.answer]));
  const tTimes = Object.fromEntries(tset.map((q, i) => [q.id, { shownAt: now - 60000, answeredAt: now - 60000 + (i + 1) * 3000 }]));
  out = applyAction(d, uid, { type: 'tet', op: 'npc', npcId: npc.id, answers: tAns, times: tTimes, startedAt: now - 60000, source: 'api:tet-page' }, 'tr-tet');
  assert.equal(out.trace.event, 'tet');
  assert.equal(out.trace.setId, 'npc-' + npc.id);
  assert.equal(out.trace.total, tset.length);
  assert.equal(out.trace.passed, true);
  assert.equal(out.trace.items[0].durationMs, 3000);
}

// ---------- 5) Bài học/đề/boss (app) ----------
{
  const d = fresh();
  const step = STEPS.math[0];
  const now = Date.now();
  const answers = Object.fromEntries(step.questions.map((q) => [q.id, q.answer]));
  const times = Object.fromEntries(step.questions.map((q, i) => [q.id, { shownAt: now - 40000 + i * 4000, answeredAt: now - 37000 + i * 4000 }]));
  const out = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step.id, answers, times, startedAt: now - 40000, source: 'api:app' }, 'tr-lesson');
  assert.equal(out.trace.event, 'complete');
  assert.equal(out.trace.setId, step.id);
  assert.equal(out.trace.total, step.questions.length);
  assert.equal(out.trace.correct, step.questions.length);
  assert.ok(out.attempt, 'lesson attempt log vẫn còn');
  assert.equal(out.trace.items[0].durationMs, 3000);
}

// ---------- 6) File log theo ngày VN + tách khỏi data.json ----------
{
  const dir = mkdtempSync(join(tmpdir(), 'tracelog-'));
  const log = createTraceLog(dir);
  // Mốc 23:59:59 16/12 VN (16:59:59 UTC) và 00:00:00 17/12 VN (17:00:00 UTC) → 2 file khác nhau.
  const tA = Date.parse('2026-12-16T23:59:59+07:00');
  const tB = Date.parse('2026-12-17T00:00:00+07:00');
  assert.equal(log.add({ type: 'trace', at: tA, userId: 'u:a', note: 'a' }), true);
  assert.equal(log.add({ type: 'trace', at: tB, userId: 'u:b', note: 'b' }), true);
  const fa = join(dir, '2026-12-16.jsonl'), fb = join(dir, '2026-12-17.jsonl');
  assert.ok(existsSync(fa) && existsSync(fb), 'tách file theo ngày VN');
  assert.equal(JSON.parse(readFileSync(fa, 'utf8').trim()).note, 'a');
  assert.equal(JSON.parse(readFileSync(fb, 'utf8').trim()).note, 'b');
  // Ghi nối tiếp nhiều dòng cùng ngày.
  log.add({ type: 'trace', at: tA - 1000, userId: 'u:a', note: 'a2' });
  assert.equal(readFileSync(fa, 'utf8').trim().split('\n').length, 2);
  // Lỗi ghi (dir là file, không tạo được thư mục) → add trả false, KHÔNG ném.
  const badFile = join(dir, 'not-a-dir');
  writeFileSync(badFile, 'x');
  const bad = createTraceLog(join(badFile, 'sub'));
  assert.doesNotThrow(() => bad.add({ type: 'trace', at: tA }));
  assert.equal(bad.add({ type: 'trace', at: tA }), false);
}

// ---------- 7) File log thật của server không phình data.json ----------
{
  assert.ok(existsSync(new URL('./trace-log.mjs', import.meta.url)));
  const { readFileSync: rf } = await import('node:fs');
  const serverSrc = rf(new URL('./local-server.mjs', import.meta.url), 'utf8');
  assert.ok(serverSrc.includes('traceLog.add(out.trace)'), 'server ghi trace ra file riêng');
  assert.ok(/try\s*\{\s*traceLog\.add\(out\.trace\)/.test(serverSrc), 'ghi trace bọc try/catch, không fail lượt chơi');
  assert.ok(serverSrc.includes('trace: _traced'), 'trace bị tách khỏi response trả client');
  const stateSrc = rf(new URL('./local-state.mjs', import.meta.url), 'utf8');
  assert.ok(!/state\.trace|state\.traces/.test(stateSrc), 'không nhét trace vào state/data.json');
  // Ghi ra thư mục không ghi được cũng không ảnh hưởng applyAction (trace chỉ nằm trong biến out).
  const d = fresh();
  const night = winterNight(1);
  const answers = Object.fromEntries(night.qs.map((q) => [q.id, q.answer]));
  const out = applyAction(d, uid, { type: 'winter12', night: 1, answers }, 'tr-nofail');
  assert.equal(out.gained, 30, 'gặp lỗi log (nếu có) lượt chơi vẫn tính điểm');
  assert.ok(out.trace, 'trace được tạo để server tự ghi riêng');
}

console.log('trace-log-selftest: OK — trace từng câu/đêm/event + file JSONL theo ngày VN + lỗi log không fail luồng chơi');
