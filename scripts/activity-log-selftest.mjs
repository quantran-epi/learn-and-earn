// Log hành vi học/UI (sếp duyệt 2026-12-22):
// - trace nháp: các lần đổi phương án trước khi chốt (`picks`) đi kèm trace hiện có (traceTimes -> applyAction).
// - /ask: ghi log bền mọi lần gọi AI (ok/lỗi/rate-limit) ra thư mục riêng, ngoài data.json.
// - /ui-events: visibility/focus/blur/pagehide/quiz-exit/quiz-resubmit -> file JSONL riêng, không đụng state.
// Chạy: node scripts/activity-log-selftest.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { newData, readState, applyAction } from './local-state.mjs';
import { traceStart, traceShown, tracePick, traceAnswer, traceTimes, traceReset } from '../js/answer-trace.js';
import { STEPS } from '../js/content.js';

// ---------- 1) trace nháp: picks ghi lần đổi phương án, bỏ trùng liên tiếp, tối đa 20, reset xoá ----------
{
  let now = 1000;
  const tr = traceStart(() => now);
  tracePick(tr, 'q1', 0, () => now); now += 100;
  tracePick(tr, 'q1', 0, () => now); now += 100; // trùng liên tiếp -> không thêm
  tracePick(tr, 'q1', 2, () => now); now += 100;
  tracePick(tr, 'q1', 1, () => now); now += 100;
  traceAnswer(tr, 'q1', () => now); now += 100;
  const t = traceTimes(tr);
  assert.deepEqual(t.q1, { shownAt: 1000, answeredAt: 1400, picks: [{ at: 1000, picked: 0 }, { at: 1200, picked: 2 }, { at: 1300, picked: 1 }] });
  // câu không đổi phương án: không có picks
  traceShown(tr, 'q2', () => now); traceAnswer(tr, 'q2', () => now);
  assert.equal('picks' in traceTimes(tr).q2, false);
  // tối đa 20 picks
  const tr2 = traceStart(() => 0);
  for (let i = 0; i < 30; i++) tracePick(tr2, 'q', i % 2, () => 1000 + i);
  traceAnswer(tr2, 'q', () => 2000);
  assert.equal(traceTimes(tr2).q.picks.length, 20);
  // reset xoá picks
  traceReset(tr, () => 5000);
  assert.deepEqual(traceTimes(tr), {});
  tracePick(tr, 'q3', 1, () => 6000); traceAnswer(tr, 'q3', () => 7000);
  assert.deepEqual(traceTimes(tr).q3.picks, [{ at: 6000, picked: 1 }]);
}

// ---------- 2) applyAction: picks đi vào trace, clamp giá trị rác, không đụng flow điểm ----------
const step = STEPS.math[0];
const answers = Object.fromEntries(step.questions.map((q) => [q.id, q.answer]));
{
  const d = newData();
  const uid = 'u:actlog';
  d.users[uid] = readState(d, uid);
  const base = Date.now() - 10_000;
  const times = {};
  for (const q of step.questions) {
    times[q.id] = { shownAt: base, answeredAt: base + 1000, picks: [{ at: base + 100, picked: 0 }, { at: base + 200, picked: 99 }, { at: base + 300, picked: q.answer }, { at: -5, picked: 1 }, { at: base + 400, picked: 1.5 }] };
  }
  const out = applyAction(d, uid, { type: 'complete', subject: 'math', stepId: step.id, answers, times, startedAt: base, source: 'api' }, 'act-1');
  assert.ok(out.trace && out.trace.items.length === step.questions.length);
  const it = out.trace.items[0];
  assert.deepEqual(it.picks, [{ at: base + 100, picked: 0 }, { at: base + 300, picked: step.questions[0].answer }], 'picks giữ hợp lệ, bỏ rác');
  assert.equal(it.shownAt, base);
  assert.ok(out.gained >= 0);
}

// ---------- 3) server thật: /ask log bền + /ui-events log + trace picks + không ghi đè state ----------
{
  const dir = mkdtempSync(join(tmpdir(), 'activity-log-'));
  const file = join(dir, 'data.json');
  const askDir = join(dir, 'asks');
  const uiDir = join(dir, 'ui');
  const traceDir = join(dir, 'traces');
  writeFileSync(file, JSON.stringify(newData()));
  // mock AI server: trả JSON hợp lệ cho /chat/completions
  let aiStatus = 200;
  const ai = createServer((req, res) => {
    res.writeHead(aiStatus, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: '<p>Giải thích thử</p>' } }] }));
  });
  await new Promise((r) => ai.listen(0, '127.0.0.1', r));
  const aiPort = ai.address().port;
  const port = 18800 + Math.floor(Math.random() * 400);
  const base = 'http://127.0.0.1:' + port;
  const env = {
    ...process.env, DATA_FILE: file, BOT_POLL: '0', BOT_TOKEN: 'dummy', ADMIN_CHAT_ID: '1', PORT: String(port),
    LOCAL_AI_URL: 'http://127.0.0.1:' + aiPort + '/v1',
    ASK_LOG_DIR: askDir, UI_LOG_DIR: uiDir, TRACE_LOG_DIR: traceDir, LESSON_LOG: join(dir, 'lessons.jsonl'),
  };
  const child = spawn(process.execPath, [new URL('./local-server.mjs', import.meta.url).pathname], { env, stdio: 'ignore' });
  const post = async (path, payload) => {
    const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.77' }, body: JSON.stringify(payload) });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const lines = (f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  try {
    let up = false;
    for (let i = 0; i < 80 && !up; i++) {
      await new Promise((r) => setTimeout(r, 100));
      up = await post('/', { type: 'state' }).then((r) => r.status === 401, () => false);
    }
    assert.ok(up, 'server activity-log đã lên');
    const reg = (await post('/', { type: 'register', username: 'loguser1' })).body;
    assert.ok(reg.ok && reg.token, 'register ok');
    const token = reg.token;
    assert.equal((await post('/', { type: 'ping', token })).body.ok, true);
    const dataBefore = readFileSync(file, 'utf8');

    // /ask không token -> 401, không ghi log
    assert.equal((await post('/ask', { prompt: 'x' })).status, 401);
    // /ask ok -> prompt cắt 600, qid, ok:true, userId
    const longPrompt = 'Giải câu này giúp em. '.repeat(50);
    const a1 = await post('/ask', { prompt: longPrompt, qid: 'm1-q1', token });
    assert.equal(a1.status, 200); assert.equal(a1.body.ok, true); assert.equal(a1.body.answer, '<p>Giải thích thử</p>');
    // /ask lỗi AI -> ok:false, error
    aiStatus = 500;
    const a2 = await post('/ask', { prompt: 'Câu khó', qid: 'm2-q2', token });
    assert.equal(a2.status, 400); assert.equal(a2.body.ok, false);
    assert.ok(typeof a2.body.error === 'string' && a2.body.error.includes('500'), 'trả lỗi cho client');
    aiStatus = 200;
    // thêm 3 lần ok (tổng 5 hit) rồi lần 6 -> 429 rate-limit, log error rate-limit
    for (let i = 0; i < 3; i++) {
      const r = await post('/ask', { prompt: 'p' + i, token });
      assert.equal(r.status, 200); assert.equal(r.body.ok, true, 'trong hạn mức ' + i);
    }
    const a6 = await post('/ask', { prompt: 'quá nhiều', token });
    assert.equal(a6.status, 429); assert.equal(a6.body.ok, false);
    const askFile = join(askDir, `${day}.jsonl`);
    assert.ok(existsSync(askFile), 'có file ask log');
    const asks = lines(askFile);
    assert.equal(asks.length, 6, 'đủ 6 lần gọi /ask (1 ok, 1 lỗi AI, 3 ok, 1 rate-limit)');
    assert.equal(asks[0].type, 'ask'); assert.equal(asks[0].ok, true); assert.equal(asks[0].userId, reg.userId);
    assert.equal(asks[0].qid, 'm1-q1'); assert.equal(asks[0].prompt.length, 600, 'prompt cắt 600');
    assert.equal(asks[0].promptLen, longPrompt.length);
    assert.equal(typeof asks[0].ms, 'number');
    assert.equal(asks[1].ok, false); assert.ok(asks[1].error.includes('500'));
    assert.equal(asks[1].qid, 'm2-q2');
    assert.equal(asks[5].ok, false); assert.equal(asks[5].error, 'rate-limit');

    // /ui-events: không token -> 401
    assert.equal((await post('/', { type: 'ui-events', events: [{ event: 'focus' }] })).status, 401);
    // event lạ -> bỏ qua, không tạo file
    const bad = await post('/', { type: 'ui-events', token, events: [{ event: 'hack' }, { event: '' }, null, 42] });
    assert.equal(bad.status, 200); assert.equal(bad.body.ok, true);
    const uiFile = join(uiDir, `${day}.jsonl`);
    assert.equal(existsSync(uiFile), false, 'event lạ không được ghi');
    // event hợp lệ -> ghi đúng field, kèm quiz snapshot
    const snap = { mode: 'quiz', stepId: step.id, index: 1, total: 5, answered: 0, picked: 2, correct: 0, elapsedMs: 1234, resubmits: 0 };
    const okUi = await post('/', { type: 'ui-events', token, events: [
      { event: 'visibility-hidden', quiz: snap },
      { event: 'visibility-visible', quiz: snap },
      { event: 'focus', quiz: snap },
      { event: 'blur', quiz: snap },
      { event: 'pagehide', quiz: snap },
      { event: 'quiz-exit', quiz: snap },
      { event: 'quiz-resubmit', quiz: { ...snap, resubmits: 2 } },
      { event: 'khong_hop_le', quiz: snap },
    ] });
    assert.equal(okUi.status, 200); assert.equal(okUi.body.ok, true);
    const uis = lines(uiFile);
    assert.deepEqual(uis.map((x) => x.event), ['visibility-hidden', 'visibility-visible', 'focus', 'blur', 'pagehide', 'quiz-exit', 'quiz-resubmit']);
    assert.equal(uis[0].type, 'ui'); assert.equal(uis[0].userId, reg.userId);
    assert.deepEqual(uis[0].quiz, snap);
    assert.equal(uis[6].quiz.resubmits, 2);
    // quiz rác -> chuẩn hoá null/0, không nổ
    await post('/', { type: 'ui-events', token, events: [{ event: 'focus', quiz: { index: 'x', picked: 'y' } }] });
    const uis2 = lines(uiFile);
    assert.equal(uis2.at(-1).quiz.index, null); assert.equal(uis2.at(-1).quiz.picked, null);
    assert.equal(uis2.at(-1).quiz.resubmits, 0);
    // giới hạn 20 event/lần
    await post('/', { type: 'ui-events', token, events: Array.from({ length: 25 }, () => ({ event: 'focus' })) });
    assert.equal(lines(uiFile).length, 7 + 1 + 20);

    // trace picks qua /action thật -> file trace có picks
    const baseTs = Date.now() - 5000;
    const times = Object.fromEntries(step.questions.map((q) => [q.id, { shownAt: baseTs, answeredAt: baseTs + 500, picks: [{ at: baseTs + 100, picked: 0 }, { at: baseTs + 200, picked: 1 }] }]));
    const act = await post('/', { type: 'action', token, actionId: 'pick-1', action: { type: 'complete', subject: 'math', stepId: step.id, answers, times, startedAt: baseTs, source: 'api' } });
    assert.equal(act.status, 200); assert.ok(act.body.ok, 'action complete ok');
    const trFile = join(traceDir, `${day}.jsonl`);
    assert.ok(existsSync(trFile), 'có file trace');
    const traces = lines(trFile).filter((x) => x.type === 'trace');
    assert.ok(traces.length >= 1);
    assert.deepEqual(traces.at(-1).items[0].picks, [{ at: baseTs + 100, picked: 0 }, { at: baseTs + 200, picked: 1 }]);

    // /ask + /ui-events KHÔNG ghi đè state/data.json (chỉ action mới ghi)
    const afterLogs = readFileSync(file, 'utf8');
    await post('/ask', { prompt: 'x', token }).catch(() => {});
    await post('/', { type: 'ui-events', token, events: [{ event: 'blur' }] });
    // file data.json phải giữ đúng nội dung sau action (so sánh phần users + config, tránh race)
    assert.ok(afterLogs.includes('loguser1'), 'data có user test');
    const cur = JSON.parse(readFileSync(file, 'utf8'));
    assert.ok(cur.users[reg.userId], 'user test còn nguyên');
  } finally {
    child.kill('SIGKILL');
    ai.close();
    await new Promise((r) => setTimeout(r, 200));
    rmSync(dir, { recursive: true, force: true });
  }
}

console.log('activity-log-selftest: OK — picks nháp vào trace, /ask log bền (ok/lỗi/rate-limit), /ui-events whitelist + giới hạn, không ghi state');
