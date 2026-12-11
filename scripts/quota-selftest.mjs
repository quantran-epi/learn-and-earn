// Quota tính điểm trong ngày — luật sếp chốt 2026-12-11:
//   bài luyện 2/môn · đề 3/môn · boss 1/ngày (tổng). Vượt quota: vẫn lưu tiến trình,
//   0 điểm, không bơm bộ đếm nhiệm vụ. Luật khoá 10 ngày và ×0.5 cho đề đã BỎ.
// Chạy: node scripts/quota-selftest.mjs   (KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { newData, applyAction, readState, makeExam, quotaLeft, quotaTake, scoredOf, QUOTA } from './local-state.mjs';
import { STEPS } from '../js/content.js';
import { chaptersOf, chapterKey } from '../js/progress.js';

const allCorrect = (qs) => Object.fromEntries(qs.map((q) => [q.id, q.answer]));

// ---------- 1) Helper thuần ----------
assert.deepEqual(QUOTA, { lesson: 2, exam: 3, boss: 1 });
// Dạng cũ { math: 2 } = 2 lượt BÀI LUYỆN đã dùng, exam rỗng, boss 0.
assert.deepEqual(scoredOf({ scored: { math: 2 } }), { lesson: { math: 2 }, exam: {}, boss: 0 });
// Dạng mới giữ nguyên.
assert.deepEqual(scoredOf({ scored: { lesson: { math: 1 }, exam: { math: 2 }, boss: 1 } }),
  { lesson: { math: 1 }, exam: { math: 2 }, boss: 1 });
assert.equal(quotaLeft({ scored: { math: 3 } }, 'lesson', 'math'), 0, 'dạng cũ đã hết lượt luyện');
assert.equal(quotaLeft({ scored: {} }, 'lesson', 'math'), 2);
assert.equal(quotaLeft({ scored: {} }, 'exam', 'math'), 3, 'quota đề riêng, không dính bài luyện');
assert.equal(quotaLeft({ scored: { boss: 1 } }, 'boss', 'math'), 0, 'boss quota tổng');
assert.equal(quotaLeft({ scored: { boss: 1 } }, 'boss', 'physics'), 0, 'boss dùng chung mọi môn');
assert.deepEqual(quotaTake({ scored: { lesson: { math: 2 } } }, 'lesson', 'math'), { lesson: { math: 3 }, exam: {}, boss: 0 });
assert.deepEqual(quotaTake({ scored: { boss: 1 } }, 'boss', 'math'), { lesson: {}, exam: {}, boss: 2 });

// ---------- 2) Bài luyện: 2 lượt rồi lượt thứ 3 = 0 điểm, 'lessonSlots' ----------
const data = newData();
const uid = 'u:q1';
const lessonA = STEPS.math[1], lessonB = STEPS.math[2], lessonC = STEPS.math[3];
let r = applyAction(data, uid, { type: 'complete', subject: 'math', stepId: lessonA.id, answers: allCorrect(lessonA.questions) }, 'l1');
assert.ok(r.gained > 0, 'bài luyện 1 có điểm');
r = applyAction(data, uid, { type: 'complete', subject: 'math', stepId: lessonB.id, answers: allCorrect(lessonB.questions) }, 'l2');
assert.ok(r.gained > 0, 'bài luyện 2 có điểm');
const rowsBefore = readState(data, uid).daily.counters.minutes;
r = applyAction(data, uid, { type: 'complete', subject: 'math', stepId: lessonC.id, answers: allCorrect(lessonC.questions) }, 'l3');
assert.equal(r.gained, 0, 'bài luyện thứ 3 = 0 điểm');
assert.equal(r.limited, true);
assert.equal(r.limitReason, 'lessonSlots', 'lý do đúng là hết lượt bài luyện');
assert.ok(readState(data, uid).progress[`math:${lessonC.id}`], 'vẫn lưu tiến trình');
assert.equal(readState(data, uid).daily.counters.minutes, rowsBefore, 'lượt vượt quota không bơm nhiệm vụ');

// ---------- 3) Đề thi: quota RIÊNG 3 đề/môn ----------
const examId = 'u:q2';
const ex = [];
for (let i = 0; i < 3; i++) ex.push(makeExam(data, examId, 'math'));
const examGain = ex.map((qs, i) => applyAction(data, examId, { type: 'exam', subject: 'math', answers: allCorrect(qs) }, 'e' + i));
examGain.forEach((g, i) => assert.ok(g.gained > 0, `đề ${i + 1} có điểm (bài luyện không dính)`));
// Đề thứ 4 (cùng môn) = 0 điểm, 'examSlots'. Phải phát đề mới trước (server chỉ nhận đề đã phát).
const ex4 = makeExam(data, examId, 'math');
const e4 = applyAction(data, examId, { type: 'exam', subject: 'math', answers: allCorrect(ex4) }, 'e3');
assert.equal(e4.gained, 0, 'đề thứ 4 = 0 điểm');
assert.equal(e4.limitReason, 'examSlots');
// Môn khác vẫn còn quota.
const exPhy = makeExam(data, examId, 'physics');
assert.ok(applyAction(data, examId, { type: 'exam', subject: 'physics', answers: allCorrect(exPhy) }, 'e-phy').gained > 0, 'quota đề tính theo từng môn');

// ---------- 4) Boss: 1 lượt/ngày tổng ----------
// Boss chỉ mở khi mọi bài trong chương đã có sao → gài tiến trình trực tiếp.
const bossId = 'u:q3';
{
  const st = readState(data, bossId);
  for (const [sx, list] of Object.entries(STEPS)) {
    if (sx !== 'math') continue;
    for (const step of list) st.progress[`${sx}:${step.id}`] = { stars: 3, best: 3 };
  }
  data.users[bossId] = st;
}
const chs = chaptersOf(STEPS.math);
const answersFor = (idx) => {
  const qs = chs[idx].steps.flatMap((s) => s.questions).slice(0, 8);   // server đòi 8–12 câu
  return Object.fromEntries(qs.map((q) => [q.id, q.answer]));
};
const b1 = applyAction(data, bossId, { type: 'boss', subject: 'math', chapterIdx: 0, answers: answersFor(0) }, 'boss-1');
assert.equal(b1.boss.cleared, true, 'boss 1 qua (100% đúng)');
assert.ok(b1.boss.bonus > 0, 'boss 1 trong ngày có thưởng');
assert.equal(b1.limitReason, '', 'lượt boss đầu không bị chặn');
const b2 = applyAction(data, bossId, { type: 'boss', subject: 'math', chapterIdx: 1, answers: answersFor(1) }, 'boss-2');
assert.equal(b2.boss.cleared, true, 'boss 2 vẫn chơi được + vẫn cleared');
assert.equal(b2.boss.bonus, 0, 'boss 2 trong ngày = 0 thưởng');
assert.equal(b2.limitReason, 'bossSlots', 'báo đúng lý do quota boss');
assert.equal(readState(data, bossId).chapters[chapterKey('math', 1)].cleared, true, 'vẫn ghi cleared cho boss 2');
// Boss đã cleared chơi lại: vẫn 0 điểm (luật cũ giữ nguyên).
const b3 = applyAction(data, bossId, { type: 'boss', subject: 'math', chapterIdx: 0, answers: answersFor(0) }, 'boss-3');
assert.equal(b3.boss.bonus, 0, 'chơi lại boss đã cleared = 0 thưởng');

// ---------- 5) Sang ngày mới: cả 2 quota reset ----------
const st2 = readState(data, uid);
st2.daily.date = '2000-01-01';   // giả lập hôm qua
data.users[uid] = st2;
const l4 = applyAction(data, uid, { type: 'complete', subject: 'math', stepId: STEPS.math[4].id, answers: allCorrect(STEPS.math[4].questions) }, 'newday');
assert.ok(l4.gained > 0, 'ngày mới có lại 2 lượt bài luyện');

// ---------- 6) Dữ liệu cũ không crash ----------
const oldData = newData();
oldData.users['u:old'] = { daily: { date: '', done: 0, goal: 3, scored: { math: 2, english: 1 } } };
assert.doesNotThrow(() => readState(oldData, 'u:old'));
assert.deepEqual(readState(oldData, 'u:old').daily.scored, { lesson: { math: 2, english: 1 }, exam: {}, boss: 0 }, 'migrate dạng số cũ');

console.log('quota-selftest: OK — bài luyện 2/môn, đề 3/môn, boss 1/ngày tổng; vượt quota vẫn lưu tiến trình + không bơm nhiệm vụ; ngày mới reset; dữ liệu cũ migrate');
