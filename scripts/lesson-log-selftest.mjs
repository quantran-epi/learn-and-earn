// Nhật ký làm bài: ghi 1 dòng/lượt, tóm tắt, và API admin /admin/api/lessons trả đúng.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLessonLog, summarize } from './lesson-log.mjs';
import { newData, readState, writeState, applyAction } from './local-state.mjs';
import { createAdmin } from './admin-api.mjs';
import { activePromo } from './local-state.mjs';

const dir = mkdtempSync(join(tmpdir(), 'lesson-log-'));
const file = join(dir, 'lessons.jsonl');
const log = createLessonLog(file);

// --- Ghi/nối/đọc: mới nhất trước, lọc theo user ---
log.add({ at: 1, userId: 'u:a', mode: 'complete', subject: 'math', stepId: 'm1', items: [{ id: 'm1-q1', ok: true }] });
log.add({ at: 2, userId: 'u:b', mode: 'exam', subject: 'math', items: [{ id: 'm1-q1', ok: false }] });
log.add({ at: 3, userId: 'u:a', mode: 'boss', subject: 'math', items: [] });
assert.equal(log.recent().length, 3);
assert.equal(log.recent()[0].at, 3, 'mới nhất trước');
assert.deepEqual(log.recent({ userId: 'u:a' }).map((e) => e.at), [3, 1]);
assert.equal(readFileSync(file, 'utf8').trim().split('\n').length, 3, 'mỗi lượt một dòng JSONL');

// Dòng hỏng bị bỏ qua, không làm sập cả danh sách.
log.add({ at: 4, userId: 'u:a', mode: 'exam', subject: 'math', items: [] });
const raw = readFileSync(file, 'utf8');
writeFileSync(file, raw + '{not json}\n');
assert.equal(log.recent().length, 4);

// --- Tóm tắt: độ chính xác + câu hay sai ---
const sum = summarize(log.recent());
assert.equal(sum.attempts, 4);
assert.equal(sum.answers, 2);
assert.equal(sum.accuracy, 50);
assert.equal(sum.users, 2);
assert.equal(sum.wrong[0].id, 'm1-q1');
assert.equal(sum.wrong[0].wrong, 1);

// --- applyAction trả `attempt` có đủ câu + đáp án đã chọn (server tự chấm) ---
const data = newData();
const uid = 'u:test';
data.users[uid] = readState(data, uid);
const { STEPS } = await import('../js/content.js');
const step = STEPS.math[0];
const answers = Object.fromEntries(step.questions.map((q) => [q.id, q.answer]));
const out = applyAction(data, uid, { type: 'complete', subject: 'math', stepId: step.id, answers }, 'aid-1');
assert.ok(out.attempt, 'lượt làm bài phải có attempt cho nhật ký');
assert.equal(out.attempt.mode, 'complete');
assert.equal(out.attempt.stepId, step.id);
assert.equal(out.attempt.items.length, step.questions.length);
assert.equal(out.attempt.correct, step.questions.length);
assert.deepEqual(out.attempt.items[0], { ...out.attempt.items[0], ok: true, answer: step.questions[0].answer, picked: step.questions[0].answer });
// Nhật ký phải lưu NỘI DUNG phương án: vị trí phương án bị xáo theo seed câu, nên chỉ số
// trong bản ghi cũ có thể trỏ sang phương án khác. Admin đọc theo nội dung mới đúng.
const q0 = step.questions[0];
assert.equal(out.attempt.items[0].pickedText, q0.options[q0.answer]);
assert.equal(out.attempt.items[0].answerText, q0.options[q0.answer]);
// Không phải lượt làm bài (mua quà...) thì không có attempt.
const data2 = newData();
data2.users[uid] = readState(data2, uid);
assert.equal(applyAction(data2, uid, { type: 'ackShop', version: '1' }, 'aid-2').attempt, null);

// --- Admin: chưa đăng nhập thì 404, đăng nhập rồi thì trả entries + summary ---
const mails = [];
const admin = createAdmin({
  data, save: () => {}, send: async (t) => { mails.push(t); }, readState,
  activePromo, adminDir: new URL('../admin', import.meta.url).pathname,
  backup: null, presence: null, lessonLog: log,
});
const mkRes = () => { const o = { status: 0, headers: {}, body: '' }; return { o, writeHead(s, h) { o.status = s; Object.assign(o.headers, h || {}); return this; }, end(c) { o.body = c == null ? '' : String(c); } }; };
const call = (url, headers = {}) => { const res = mkRes(); admin.get({ method: 'GET', url, headers, socket: {}, on() {}, destroy() {} }, res, new URL(url, 'http://x')); return res; };
const post = (url, body, headers) => { const res = mkRes(); return admin.post({ method: 'POST', url, headers: headers || { 'x-forwarded-for': '203.0.113.9', 'x-forwarded-proto': 'https' }, socket: {}, on() {}, destroy() {} }, res, new URL(url, 'http://x'), body).then(() => res); };
assert.equal(call('/admin/api/lessons').o.status, 404, 'chưa đăng nhập: 404 như mọi route admin');

await post('/admin/api/otp', {});
const code = mails[0].match(/(\d{6})/)[1];
const ok = await post('/admin/api/login', { code });
const cookie = ok.o.headers['Set-Cookie'].split(';')[0];
const body = JSON.parse(call('/admin/api/lessons?user=u:a&limit=10', { cookie }).o.body);
assert.equal(body.ok, true);
assert.equal(body.entries.length, 3, 'chỉ trả lượt của u:a');
assert.ok(body.summary.attempts === 3 && body.summary.answers === 1);
assert.equal(JSON.parse(call('/admin/api/lessons', { cookie }).o.body).entries.length, 4);

console.log('OK — nhật ký làm bài: ghi JSONL, tóm tắt, applyAction trả attempt, admin /lessons cần login + lọc user');
