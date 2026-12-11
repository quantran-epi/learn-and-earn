// Kiểm luật lặp đề + bỏ đề fix cứng (sếp chốt 2026-12-11).
// Chạy: node scripts/examrepeat-selftest.mjs   (RAM only, KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { newData, applyAction, readState, makeExam, examRepeatRule, isoAddDays } from './local-state.mjs';
import { STEPS } from '../js/content.js';

const setKeyOfExam = (ids) => [...ids].sort().join(',');

const answersFor = (list) => Object.fromEntries(list.map((q) => [q.id, q.answer]));
const wrongFor = (list) => Object.fromEntries(list.map((q) => [q.id, (q.answer + 1) % 4]));

// ---------- 1) Hàm thuần: công thức 2 ngày liên tiếp → khoá 10 ngày ----------
// Ngày 1: chưa khoá, chu kỳ = 1.
let r = examRepeatRule(null, '2026-12-11');
assert.equal(r.blocked, false); assert.equal(r.half, false); assert.equal(r.rec.run, 1);
// Ngày 2 (liền): vẫn được điểm, mở khoá từ hôm sau +11 ngày.
r = examRepeatRule(r.rec, '2026-12-12');
assert.equal(r.blocked, false, 'ngày thứ 2 liên tiếp vẫn được điểm');
assert.equal(r.rec.run, 2);
assert.equal(r.rec.until, '2026-12-23', 'khoá 10 ngày kế (ngày 2 + 11)');
// Ngày 3 liên tiếp: khoá, không điểm.
r = examRepeatRule(r.rec, '2026-12-13');
assert.equal(r.blocked, true, 'ngày thứ 3 liên tiếp không cộng điểm');
// Vẫn khoá tới sát hạn.
assert.equal(examRepeatRule(r.rec, '2026-12-22').blocked, true, 'ngày 10 sau đó vẫn khoá');
// Hết hạn: mở lại, chu kỳ về 1 (không giữ bộ đếm cũ).
const after = examRepeatRule(r.rec, '2026-12-23');
assert.equal(after.blocked, false, 'hết 10 ngày thì cộng lại');
assert.equal(after.rec.run, 1, 'hết khoá thì bộ đếm liên tiếp reset về 1');
assert.equal(after.rec.until, '', 'khoá được xoá');
// Cùng ngày làm lại lần 2 → half (không phải blocked).
const sameDay = examRepeatRule({ ...r.rec, last: '2026-12-11', run: 1, until: '', scoredDay: '2026-12-11' }, '2026-12-11');
assert.equal(sameDay.half, true, 'cùng đề, lần 2 trong ngày → nửa điểm');
assert.equal(sameDay.blocked, false);
// Cách ngày (không liền) → chu kỳ về 1.
const gap = examRepeatRule({ last: '2026-12-10', run: 2, until: '', scoredDay: '' }, '2026-12-13');
assert.equal(gap.rec.run, 1, 'nghỉ 1 ngày thì đếm lại từ 1');

// ---------- 2) Tích hợp: không còn đề fix cứng, đề phải do server phát ----------
const data = newData();
const uid = 'u:exam-repeat';
data.users[uid] = readState(data, uid);
const lessonQ = STEPS.math[0].questions;
assert.throws(
  () => applyAction(data, uid, { type: 'exam', subject: 'math', answers: answersFor(lessonQ) }, 'e-forged'),
  /Đề thi không hợp lệ/, 'đề không do server phát bị chặn (không còn đề fix cứng)');

// ---------- 3) Cùng đề làm 2 lần trong ngày: lần 2 ×0.5 ----------
const exam = makeExam(data, uid, 'math');
const key = setKeyOfExam(exam.map((q) => q.id));
const first = applyAction(data, uid, { type: 'exam', subject: 'math', answers: answersFor(exam) }, 'e-1');
assert.ok(first.gained > 0, 'lần 1 cộng điểm');
const second = applyAction(data, uid, { type: 'exam', subject: 'math', answers: answersFor(exam) }, 'e-2');
assert.equal(second.gained, Math.round(first.gained / 2), 'lần 2 cùng đề trong ngày chỉ nửa điểm');
assert.equal(readState(data, uid).examDays[key].scoredDay, readState(data, uid).daily.date);

// ---------- 4) Đề trong 10 ngày khoá → 0 điểm, báo examLock, không bơm nhiệm vụ ----------
const data2 = newData();
const uid2 = 'u:exam-lock';
data2.users[uid2] = readState(data2, uid2);
const exam2 = makeExam(data2, uid2, 'physics');
const key2 = setKeyOfExam(exam2.map((q) => q.id));
// Giả lập đề đã luyện 2 ngày liền trước đó, đang khoá.
const st2 = readState(data2, uid2);
const today = st2.daily.date;
st2.examDays[key2] = { last: isoAddDays(today, -1), run: 2, until: isoAddDays(today, 5), scoredDay: '' };
data2.users[uid2] = st2;
const before = readState(data2, uid2).daily.counters;
const locked = applyAction(data2, uid2, { type: 'exam', subject: 'physics', answers: answersFor(exam2) }, 'l-1');
assert.equal(locked.gained, 0, 'đề đang khoá → 0 điểm');
assert.equal(locked.limited, true);
assert.equal(locked.limitReason, 'examLock', 'báo đúng lý do khoá đề');
const afterCounters = readState(data2, uid2).daily.counters;
assert.equal(afterCounters.correct, before.correct, 'lượt bị khoá KHÔNG cộng bộ đếm nhiệm vụ');
assert.equal(afterCounters.minutes, before.minutes, 'lượt bị khoá không cộng phút học');
assert.equal(afterCounters.exams, before.exams, 'lượt bị khoá không cộng số đề');

// ---------- 5) Lượt thứ 3 trong ngày (hết 2 slot) → không cộng nhiệm vụ (phương án B) ----------
const data3 = newData();
const uid3 = 'u:slots';
data3.users[uid3] = readState(data3, uid3);
const m1 = STEPS.math[0];
const m2 = STEPS.math.find((s) => s.id !== m1.id);
applyAction(data3, uid3, { type: 'complete', subject: 'math', stepId: m1.id, answers: answersFor(m1.questions) }, 's-1');
applyAction(data3, uid3, { type: 'complete', subject: 'math', stepId: m2.id, answers: answersFor(m2.questions) }, 's-2');
const cBefore = readState(data3, uid3).daily.counters;
const m3 = STEPS.math.find((s) => s.id !== m1.id && s.id !== m2.id);
const third = applyAction(data3, uid3, { type: 'complete', subject: 'math', stepId: m3.id, answers: answersFor(m3.questions) }, 's-3');
assert.equal(third.gained, 0, 'lượt thứ 3 không cộng điểm');
assert.equal(third.limitReason, 'slots');
const cAfter = readState(data3, uid3).daily.counters;
assert.equal(cAfter.correct, cBefore.correct, 'lượt quá hạn KHÔNG cộng bộ đếm nhiệm vụ');
assert.equal(cAfter.minutes, cBefore.minutes, 'lượt quá hạn không cộng phút');
assert.ok(readState(data3, uid3).progress[`math:${m3.id}`], 'tiến trình vẫn được lưu dù không tính điểm');

console.log('examrepeat-selftest: OK — bỏ đề fix cứng; cùng đề lần 2 ×0.5; 2 ngày liền khoá 10 ngày (ngày 3 không điểm); lượt không tính điểm không bơm nhiệm vụ');
