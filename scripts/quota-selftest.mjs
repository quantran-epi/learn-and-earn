// Quota tính điểm — luật cuối sếp chốt 2026-12-18 (Telegram 951667308/309/316/317):
//   bài luyện: 5 lượt / ĐỀ / tháng dương lịch giờ VN (reset 00:00 ngày 1)
//              VÀ tối đa 3 lượt / MÔN / ngày (reset 00:00 VN) — phải thoả CẢ HAI;
//   đề thi:    2 đề / môn / ngày;  boss: 1/ngày (tổng).
//   Vượt quota: vẫn lưu tiến trình, 0 điểm, không bơm bộ đếm nhiệm vụ; lượt 0 điểm không tiêu quota.
// Chạy: node scripts/quota-selftest.mjs   (KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { newData, applyAction, readState, makeExam, quotaLeft, quotaTotalLeft, quotaTake, scoredOf, QUOTA, lessonQuotaOf, lessonQuotaLeft, lessonQuotaTake } from './local-state.mjs';
import { STEPS } from '../js/content.js';
import { chaptersOf, chapterKey, monthKey } from '../js/progress.js';

const allCorrect = (qs) => Object.fromEntries(qs.map((q) => [q.id, q.answer]));
const justWrong = (qs) => Object.fromEntries(qs.map((q) => [q.id, (q.answer + 1) % q.options.length]));
const takeLesson = (data, uid, subject, step, id, answers = allCorrect(step.questions)) =>
  applyAction(data, uid, { type: 'complete', subject, stepId: step.id, answers }, id);

// ---------- 1) Helper thuần ----------
assert.deepEqual(QUOTA, { lesson: 5, lessonDaily: 3, lessonTotal: 9, exam: 2, examTotal: 6, boss: 1 });
assert.equal(lessonQuotaLeft(undefined, 'math:m1', '2026-12'), 5, 'chưa có field → đủ 5 lượt (không trừ hồi tố)');
assert.equal(lessonQuotaLeft({ month: '2026-11', used: { 'math:m1': 5 } }, 'math:m1', '2026-12'), 5, 'sang tháng mới → reset');
assert.equal(lessonQuotaLeft({ month: '2026-12', used: { 'math:m1': 3 } }, 'math:m1', '2026-12'), 2);
assert.equal(lessonQuotaLeft({ month: '2026-12', used: { 'math:m1': 9 } }, 'math:m1', '2026-12'), 0, 'chặn dưới 0');
assert.equal(lessonQuotaLeft({ month: '2026-12', used: { 'math:m1': 5 } }, 'math:m2', '2026-12'), 5, 'đề khác không dính');
const took = lessonQuotaTake({ month: '2026-12', used: { 'math:m1': 2 } }, 'math:m1', '2026-12');
assert.deepEqual(took, { month: '2026-12', used: { 'math:m1': 3 } });
assert.deepEqual(lessonQuotaOf({ month: '2026-12', used: { 'math:m1': 2, '': 3, 'math:m2': -1 } }, '2026-12'), { month: '2026-12', used: { 'math:m1': 2 } }, 'lọc khoá rỗng/số âm');
// Dạng cũ vẫn đọc được không crash.
assert.deepEqual(scoredOf({ scored: { math: 2 } }), { lesson: { math: 2 }, exam: {}, boss: 0 });
assert.equal(quotaLeft({ scored: {} }, 'exam', 'math'), 2);
assert.equal(quotaLeft({ scored: {} }, 'lesson', 'math'), 3);
assert.deepEqual(quotaTake({ scored: { exam: { math: 2 } } }, 'exam', 'math'), { lesson: {}, exam: { math: 3 }, boss: 0 });
assert.deepEqual(quotaTake({ scored: { lesson: { math: 1 } } }, 'lesson', 'math'), { lesson: { math: 2 }, exam: {}, boss: 0 });
assert.equal(quotaLeft({ scored: { boss: 1 } }, 'boss', 'physics'), 0, 'boss dùng chung mọi môn');
// Trần TỔNG mọi môn: 9 lượt luyện / 6 đề mỗi ngày; boss trả về như quotaLeft.
assert.equal(quotaTotalLeft({ scored: {} }, 'lesson'), 9);
assert.equal(quotaTotalLeft({ scored: { lesson: { math: 3, physics: 3, english: 3 } } }, 'lesson'), 0, '3+3+3 = hết 9');
assert.equal(quotaTotalLeft({ scored: { lesson: { math: 3, physics: 3, english: 2 } } }, 'lesson'), 1);
assert.equal(quotaTotalLeft({ scored: { math: 3, english: 2 } }, 'lesson'), 4, 'dạng cũ tính vào tổng');
assert.equal(quotaTotalLeft({ scored: { exam: { math: 2, physics: 2, english: 2 } } }, 'exam'), 0, '2+2+2 = hết 6');
assert.equal(quotaTotalLeft({ scored: { exam: { math: 2, physics: 1 } } }, 'exam'), 3);
assert.equal(quotaTotalLeft({ scored: { boss: 1 } }, 'boss'), 0, 'boss tổng = quotaLeft');
assert.equal(quotaLeft({ scored: { lesson: { math: 3, physics: 3, english: 3 } } }, 'lesson', 'biology'), 3, 'trần môn vẫn là 3');

// ---------- 2) Trần NGÀY 3 lượt luyện / môn (sếp chốt 951667317) ----------
// Đề A 2 lượt + đề B 1 lượt = 3 lượt môn Toán hôm nay; đề C (mới) lượt đầu = 4º → 0 điểm 'lessonDaily',
// không tiêu quota tháng của đề C, vẫn lưu sao/tiến trình; môn khác vẫn có điểm.
const data = newData();
const uid = 'u:q1';
const lessonA = STEPS.math[1], lessonB = STEPS.math[2], lessonC = STEPS.math[3], lessonD = STEPS.math[4];
assert.equal(takeLesson(data, uid, 'math', lessonA, 'la1').gained, 25, 'lần đầu 3★ = 25');
assert.equal(takeLesson(data, uid, 'math', lessonA, 'la2').gained, 15, 'làm lại 3★ = 15 (stars×5)');
assert.equal(takeLesson(data, uid, 'math', lessonB, 'lb1').gained, 25, 'đề khác cùng môn vẫn có điểm');
const rDaily = takeLesson(data, uid, 'math', lessonC, 'lc1');
assert.equal(rDaily.gained, 0, 'lượt thứ 4 trong ngày của môn Toán = 0 điểm');
assert.equal(rDaily.limited, true);
assert.equal(rDaily.limitReason, 'lessonDaily', 'lý do đúng là hết trần ngày của môn');
assert.ok(readState(data, uid).progress[`math:${lessonC.id}`], 'vẫn lưu tiến trình/3★');
assert.equal(lessonQuotaLeft(readState(data, uid).lessonQuota, `math:${lessonC.id}`, monthKey()), 5, 'vượt trần ngày KHÔNG tiêu quota tháng của đề');
assert.equal(quotaLeft(readState(data, uid).daily, 'lesson', 'math'), 0);
// Môn khác không dính trần ngày của Toán.
const phyLesson = STEPS.physics[0];
assert.equal(takeLesson(data, uid, 'physics', phyLesson, 'p1').gained, 25, 'môn khác vẫn được tính điểm');
// Sang NGÀY mới (00:00 giờ VN): trần ngày reset, đề C còn nguyên 5 lượt tháng → lượt đầu 25 điểm.
{
  const RealDate = globalThis.Date;
  const at = (ms) => {
    class FakeDate extends RealDate {
      constructor(...args) { super(...(args.length ? args : [ms])); }
      static now() { return ms; }
    }
    globalThis.Date = FakeDate;
  };
  // Hôm nay (VN) → 00:00 ngày kế tiếp VN.
  const vnNow = new RealDate().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const next = Date.parse(vnNow + 'T00:00:00+07:00') + 864e5 + 1000;
  try {
    at(next);
    const n1 = takeLesson(data, uid, 'math', lessonC, 'lc-next');
    // Lượt vượt trần ngày vẫn lưu 3★ → ngày mới stars×5 = 15 (không phải 25 lần đầu).
    assert.equal(n1.gained, 15, 'ngày mới: trần ngày reset, đề C còn 5 lượt tháng → 15 (stars×5)');
    assert.equal(n1.limited, false);
    assert.equal(readState(data, uid).daily.scored.lesson.math, 1, 'bộ đếm ngày mới = 1');
  } finally { globalThis.Date = RealDate; }
}

// ---------- 2b) Quota THÁNG 5 lượt / ĐỀ: lượt 6 của cùng đề = 0 điểm, 'lessonQuota' ----------
// Dùng user khác + mỗi ngày 1 lượt qua FakeDate để tránh dính trần ngày.
{
  const RealDate = globalThis.Date;
  const at = (ms) => {
    class FakeDate extends RealDate {
      constructor(...args) { super(...(args.length ? args : [ms])); }
      static now() { return ms; }
    }
    globalThis.Date = FakeDate;
  };
  try {
    const d = newData();
    const u = 'u:q1b';
    const base = Date.parse('2026-12-10T03:00:00Z');
    const gains = [];
    for (let i = 0; i < 5; i++) { at(base + i * 864e5); gains.push(takeLesson(d, u, 'math', lessonA, 'lm' + i).gained); }
    assert.deepEqual(gains, [25, 15, 15, 15, 15], '5 lượt tháng: lần đầu 25, 4 lần lại 15');
    assert.equal(lessonQuotaLeft(readState(d, u).lessonQuota, `math:${lessonA.id}`, monthKey()), 0);
    at(base + 5 * 864e5);
    const r6 = takeLesson(d, u, 'math', lessonA, 'lm6');
    assert.equal(r6.gained, 0, 'lượt thứ 6 của cùng đề (khác ngày) = 0 điểm');
    assert.equal(r6.limited, true);
    assert.equal(r6.limitReason, 'lessonQuota', 'lý do đúng là hết quota tháng của đề');
    assert.ok(readState(d, u).progress[`math:${lessonA.id}`], 'vẫn lưu tiến trình');
    assert.equal(readState(d, u).daily.counters.minutes, 0, 'lượt vượt quota không bơm nhiệm vụ');
    // Cùng ngày đó, đề khác cùng môn vẫn còn trần ngày → 25.
    assert.equal(takeLesson(d, u, 'math', lessonB, 'lb-x').gained, 25, 'đề khác cùng môn vẫn có điểm');
  } finally { globalThis.Date = RealDate; }
}

// ---------- 3) Lượt sai hết (0 điểm) KHÔNG tiêu quota ----------
const uidW = 'u:qw';
const wrongSetup = STEPS.math[4];
const w0 = takeLesson(data, uidW, 'math', wrongSetup, 'w0', justWrong(wrongSetup.questions));
assert.equal(w0.gained, 0, 'sai hết = 0 điểm');
assert.equal(w0.limited, false, 'không bị đánh dấu hết quota');
assert.equal(w0.limitReason, '');
assert.equal(lessonQuotaLeft(readState(data, uidW).lessonQuota, `math:${wrongSetup.id}`, monthKey()), 5, 'sai hết không tiêu lượt');
const wrongs = [w0];
for (let i = 1; i <= 6; i++) wrongs.push(takeLesson(data, uidW, 'math', wrongSetup, 'w' + i, justWrong(wrongSetup.questions)));
assert.ok(wrongs.every((r) => r.gained === 0 && !r.limited), 'sai bao nhiêu lần cũng không bị chặn quota');
assert.equal(lessonQuotaLeft(readState(data, uidW).lessonQuota, `math:${wrongSetup.id}`, monthKey()), 5, 'vẫn đủ 5 lượt');
const wOk = takeLesson(data, uidW, 'math', wrongSetup, 'w-ok');
assert.equal(wOk.gained, 25, 'sau nhiều lượt sai vẫn được 25 điểm lần đầu đúng');

// ---------- 4) Hai user độc lập ----------
const uid2 = 'u:q2';
// uid3 dùng 3 lượt Toán hôm nay → lượt 4 bị chặn; uid2 mới tinh → vẫn có điểm.
const uid3 = 'u:q3d';
for (let i = 0; i < 3; i++) assert.ok(takeLesson(data, uid3, 'math', lessonA, 'u3-' + i).gained > 0, `uid3 lượt ${i + 1} có điểm`);
assert.equal(takeLesson(data, uid3, 'math', lessonC, 'u3-x').limitReason, 'lessonDaily', 'user 1 hết trần ngày Toán');
assert.equal(takeLesson(data, uid2, 'math', lessonC, 'u2-1').gained, 25, 'user 2 vẫn có điểm môn Toán');
assert.equal(takeLesson(data, uid2, 'math', lessonC, 'u2-2').gained, 15, 'user 2 làm lại vẫn có điểm');

// ---------- 5) Đề thi: 2 đề tính điểm / môn / ngày (sếp chốt 951667316/317) ----------
const examId = 'u:q3';
const ex = [];
for (let i = 0; i < 2; i++) ex.push(makeExam(data, examId, 'math'));
const examGain = ex.map((qs, i) => applyAction(data, examId, { type: 'exam', subject: 'math', answers: allCorrect(qs) }, 'e' + i));
examGain.forEach((g, i) => assert.ok(g.gained > 0 && g.limitReason === '', `đề ${i + 1} có điểm, không bị chặn`));
const ex3 = makeExam(data, examId, 'math');
const e3 = applyAction(data, examId, { type: 'exam', subject: 'math', answers: allCorrect(ex3) }, 'e2');
assert.equal(e3.gained, 0, 'đề thứ 3 = 0 điểm');
assert.equal(e3.limited, true);
assert.equal(e3.limitReason, 'examSlots', 'lý do đúng là hết lượt đề thi');
assert.ok(readState(data, examId).history.some((h) => h.subject === 'math' && h.score === 100), 'đề thứ 3 vẫn lưu lịch sử');
assert.equal(quotaLeft(readState(data, examId).daily, 'exam', 'math'), 0);
const exPhy = makeExam(data, examId, 'physics');
assert.ok(applyAction(data, examId, { type: 'exam', subject: 'physics', answers: allCorrect(exPhy) }, 'e-phy').gained > 0, 'quota đề tính theo từng môn');
assert.equal(quotaLeft(readState(data, examId).daily, 'exam', 'physics'), 1);

// ---------- 6) Boss: 1 lượt/ngày tổng (không đổi) ----------
const bossId = 'u:q4';
{
  const st = readState(data, bossId);
  for (const step of STEPS.math) st.progress[`math:${step.id}`] = { stars: 3, best: 3 };
  data.users[bossId] = st;
}
const chs = chaptersOf(STEPS.math);
const answersFor = (idx) => Object.fromEntries(chs[idx].steps.flatMap((s) => s.questions).slice(0, 8).map((q) => [q.id, q.answer]));
const b1 = applyAction(data, bossId, { type: 'boss', subject: 'math', chapterIdx: 0, answers: answersFor(0) }, 'boss-1');
assert.equal(b1.boss.cleared, true, 'boss 1 qua (100% đúng)');
assert.ok(b1.boss.bonus > 0, 'boss 1 trong ngày có thưởng');
assert.equal(b1.limitReason, '', 'lượt boss đầu không bị chặn');
const b2 = applyAction(data, bossId, { type: 'boss', subject: 'math', chapterIdx: 1, answers: answersFor(1) }, 'boss-2');
assert.equal(b2.boss.cleared, true, 'boss 2 vẫn chơi được + vẫn cleared');
assert.equal(b2.boss.bonus, 0, 'boss 2 trong ngày = 0 thưởng');
assert.equal(b2.limitReason, 'bossSlots', 'báo đúng lý do quota boss');
assert.equal(readState(data, bossId).chapters[chapterKey('math', 1)].cleared, true, 'vẫn ghi cleared cho boss 2');

// ---------- 7) Reset theo tháng dương lịch giờ VN: 00:00 ngày 1 mọi đề lại 5 lượt ----------
// 2026-12-31 23:59 VN = 2026-12-31T16:59:00Z · 2027-01-01 00:00 VN = 2026-12-31T17:00:00Z.
{
  const RealDate = globalThis.Date;
  const at = (ms) => {
    class FakeDate extends RealDate {
      constructor(...args) { super(...(args.length ? args : [ms])); }
      static now() { return ms; }
    }
    globalThis.Date = FakeDate;
  };
  try {
    const d = newData();
    const u = 'u:month';
    const step = STEPS.math[5];
    // 5 lượt trong tháng 12, mỗi lượt một ngày khác nhau (tránh trần ngày 3/môn).
    for (let i = 1; i <= 5; i++) {
      at(Date.parse('2026-12-15T03:00:00Z') + (i - 1) * 864e5);
      assert.ok(takeLesson(d, u, 'math', step, 'm-a' + i).gained > 0, `tháng 12 lượt ${i} có điểm`);
    }
    at(Date.parse('2026-12-20T03:00:00Z'));
    assert.equal(takeLesson(d, u, 'math', step, 'm-a6').limitReason, 'lessonQuota', 'hết lượt trong tháng 12 (khác ngày vẫn hết)');
    // 23:59 ngày 31/12 VN vẫn là tháng 12 → vẫn hết lượt.
    at(Date.parse('2026-12-31T16:59:00Z'));
    const stillOld = takeLesson(d, u, 'math', step, 'm-a7');
    assert.equal(stillOld.limited, true, '23:59 31/12 VN vẫn thuộc tháng 12');
    assert.equal(stillOld.gained, 0);
    // 00:00 ngày 1/1 VN → sang tháng mới, mọi đề lại 5 lượt (không cần đợi làm gì).
    at(Date.parse('2026-12-31T17:00:00Z'));
    const newMonth = takeLesson(d, u, 'math', step, 'm-b1');
    assert.ok(newMonth.gained > 0, '00:00 ngày 1 VN: đề lại có lượt tính điểm');
    assert.equal(newMonth.limited, false);
    // 4 lượt còn lại của tháng mới rải qua các ngày (tránh trần ngày 3/môn).
    for (let i = 2; i <= 5; i++) {
      at(Date.parse('2026-12-31T17:00:00Z') + (i - 1) * 864e5);
      assert.ok(takeLesson(d, u, 'math', step, 'm-b' + i).gained > 0, `tháng mới lượt ${i} có điểm`);
    }
    at(Date.parse('2027-01-10T03:00:00Z'));
    assert.equal(takeLesson(d, u, 'math', step, 'm-b6').limitReason, 'lessonQuota', 'tháng mới cũng chỉ 5 lượt/đề');
    assert.equal(readState(d, u).lessonQuota.month, '2027-01', 'field ghi đúng tháng mới');
  } finally { globalThis.Date = RealDate; }
}

// ---------- 8) Dữ liệu cũ không crash, KHÔNG trừ hồi tố ----------
{
  const oldData = newData();
  oldData.users['u:old'] = { xp: 100, daily: { date: '', done: 0, goal: 3, scored: { math: 2, english: 1 } } };
  assert.doesNotThrow(() => readState(oldData, 'u:old'));
  const st = readState(oldData, 'u:old');
  assert.deepEqual(st.daily.scored, { lesson: { math: 2, english: 1 }, exam: {}, boss: 0 }, 'migrate dạng số cũ');
  assert.equal(st.xp, 100, 'xp giữ nguyên');
  assert.equal(lessonQuotaLeft(st.lessonQuota, `math:${STEPS.math[1].id}`, monthKey()), 5, 'user cũ: mọi đề bắt đầu 5 lượt, không trừ hồi tố');
  // Lượt làm bài đầu tiên sau khi có field mới vẫn được tính điểm bình thường.
  const r = takeLesson(oldData, 'u:old', 'math', STEPS.math[1], 'old-1');
  assert.ok(r.gained > 0, 'user cũ làm bài vẫn có điểm như thường');
  // Field rác / tháng cũ bị chuẩn hoá, không crash.
  oldData.users['u:junk'] = { lessonQuota: { month: '1999-01', used: { 'math:m1': 'abc' } }, progress: {}, daily: {} };
  assert.doesNotThrow(() => readState(oldData, 'u:junk'));
  assert.equal(lessonQuotaLeft(readState(oldData, 'u:junk').lessonQuota, 'math:m1', monthKey()), 5, 'field tháng cũ bị bỏ');
}

// ---------- 9) Trần TỔNG mọi môn: 9 lượt luyện / 6 đề mỗi ngày ----------
{
  const d = newData();
  const u = 'u:total-lesson';
  const subj = ['math', 'physics', 'english', 'biology'];
  // 3 môn đầu × 3 lượt = 9; dùng đề khác nhau để không dính quota tháng của đề.
  for (let si = 0; si < 3; si++) {
    const st = STEPS[subj[si]];
    for (let i = 0; i < 3; i++) {
      const r = takeLesson(d, u, subj[si], st[i], `tl-${si}-${i}`);
      assert.ok(r.gained > 0 && !r.limited, `${subj[si]} lượt ${i + 1} có điểm`);
    }
  }
  assert.equal(quotaTotalLeft(readState(d, u).daily, 'lesson'), 0, 'đã dùng đủ 9 lượt tổng');
  const bioStep = STEPS.biology[0];
  const cBefore = JSON.stringify(readState(d, u).daily.counters);
  const rBio = takeLesson(d, u, 'biology', bioStep, 'tl-bio');
  assert.equal(rBio.gained, 0, 'lượt thứ 10 (môn thứ 4) = 0 điểm');
  assert.equal(rBio.limited, true);
  assert.equal(rBio.limitReason, 'lessonTotal', 'lý do đúng là hết trần tổng');
  assert.ok(readState(d, u).progress[`biology:${bioStep.id}`], 'vẫn lưu tiến trình/3★');
  assert.equal(lessonQuotaLeft(readState(d, u).lessonQuota, `biology:${bioStep.id}`, monthKey()), 5, 'vượt trần tổng KHÔNG tiêu quota tháng của đề');
  assert.equal(JSON.stringify(readState(d, u).daily.counters), cBefore, 'lượt vượt trần tổng không bơm nhiệm vụ');
  assert.equal(quotaLeft(readState(d, u).daily, 'lesson', 'biology'), 3, 'trần môn biology vẫn còn 3');
}
{
  const d = newData();
  const u = 'u:total-exam';
  const subj = ['math', 'physics', 'english', 'biology'];
  for (let si = 0; si < 3; si++) {
    for (let i = 0; i < 2; i++) {
      const ex = makeExam(d, u, subj[si]);
      const r = applyAction(d, u, { type: 'exam', subject: subj[si], answers: allCorrect(ex) }, `te-${si}-${i}`);
      assert.ok(r.gained > 0 && !r.limited, `đề ${subj[si]} lượt ${i + 1} có điểm`);
    }
  }
  assert.equal(quotaTotalLeft(readState(d, u).daily, 'exam'), 0, 'đã dùng đủ 6 đề tổng');
  const exBio = makeExam(d, u, 'biology');
  const cBefore = JSON.stringify(readState(d, u).daily.counters);
  const r7 = applyAction(d, u, { type: 'exam', subject: 'biology', answers: allCorrect(exBio) }, 'te-bio');
  assert.equal(r7.gained, 0, 'đề thứ 7 (môn thứ 4) = 0 điểm');
  assert.equal(r7.limited, true);
  assert.equal(r7.limitReason, 'examTotal', 'lý do đúng là hết trần tổng đề');
  assert.ok(readState(d, u).history.some((h) => h.subject === 'biology' && h.score === 100), 'đề thứ 7 vẫn lưu lịch sử');
  assert.equal(JSON.stringify(readState(d, u).daily.counters), cBefore, 'vượt trần tổng không bơm nhiệm vụ');
  assert.equal(quotaLeft(readState(d, u).daily, 'exam', 'biology'), 2, 'trần môn biology vẫn còn 2');
  // Vượt trần tổng cũng không chặn môn khác khỏi quyền chơi (vẫn lưu kết quả, 0 điểm).
  // Sang ngày mới: trần tổng reset.
  const RealDate = globalThis.Date;
  const vnNow = new RealDate().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const next = Date.parse(vnNow + 'T00:00:00+07:00') + 864e5 + 1000;
  class FakeDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [next])); }
    static now() { return next; }
  }
  globalThis.Date = FakeDate;
  try {
    const exBio2 = makeExam(d, u, 'biology');
    const rNext = applyAction(d, u, { type: 'exam', subject: 'biology', answers: allCorrect(exBio2) }, 'te-next');
    assert.ok(rNext.gained > 0 && rNext.limitReason === '', 'ngày mới: trần tổng đề reset');
  } finally { globalThis.Date = RealDate; }
}

// ---------- 10) Trần XP TỐI ĐA/NGÀY: thêm môn Sinh KHÔNG làm tăng trần ----------
// Trần cũ (3 môn Toán/Lý/Anh, chưa có Sinh):
//   luyện 3×3 = 9 lượt/ngày, lần đầu 3★ = 10 + 3×5 = 25đ → 9×25 = 225
//   đề 3×2 = 6 đề/ngày, đúng 10/10 = 10×2×1.25(combo hoàn hảo) = 25đ → 6×25 = 150
//   boss 1 lượt/ngày, phá chương lần đầu = 40đ → 40
//   TỔNG TỐI ĐA = 225 + 150 + 40 = 415đ/ngày.
// Có môn Sinh (4 môn): trần tổng 9 lượt luyện / 6 đề vẫn giữ → tối đa vẫn 415đ/ngày.
const MAX_LESSON = 9 * 25, MAX_EXAM = 6 * 25, MAX_BOSS = 40;
const MAX_DAY = MAX_LESSON + MAX_EXAM + MAX_BOSS;
assert.equal(MAX_DAY, 415, 'trần XP/ngày cũ = 415');
function maxDayRun(subjects) {
  const d = newData();
  const u = 'u:maxday';
  let xp = 0;
  // 3 lượt luyện/môn, lần đầu mỗi đề 3★ (25đ); dừng tính khi hết trần tổng 9.
  for (const subject of subjects) {
    for (let i = 0; i < 3; i++) {
      const step = STEPS[subject][i];
      const r = takeLesson(d, u, subject, step, `md-${subject}-${i}`);
      xp += r.gained;
    }
  }
  // 2 đề/môn, đúng 10/10 hết (25đ/đề); dừng tính khi hết trần tổng 6.
  for (const subject of subjects) {
    for (let i = 0; i < 2; i++) {
      const ex = makeExam(d, u, subject);
      const r = applyAction(d, u, { type: 'exam', subject, answers: allCorrect(ex) }, `md-ex-${subject}-${i}`);
      xp += r.gained;
    }
  }
  return { d, u, xp };
}
// Bản cũ: chỉ 3 môn (không có Sinh) → 225 + 150.
const old3 = maxDayRun(['math', 'physics', 'english']);
assert.equal(old3.xp, MAX_LESSON + MAX_EXAM, '3 môn: luyện + đề = 375đ');
// Bản mới: 4 môn cày hết cả 4 → vẫn chỉ 375đ (9 lượt + 6 đề), KHÔNG cao hơn.
const new4 = maxDayRun(['math', 'physics', 'english', 'biology']);
assert.equal(new4.xp, old3.xp, '4 môn cày max = đúng max cũ (375đ luyện+đề)');
assert.equal(new4.xp, 375);
const st4 = readState(new4.d, new4.u);
assert.equal(quotaTotalLeft(st4.daily, 'lesson'), 0, 'hết trần tổng luyện 9');
assert.equal(quotaTotalLeft(st4.daily, 'exam'), 0, 'hết trần tổng đề 6');
const bioSum = Object.values(scoredOf(st4.daily).lesson).reduce((a, n) => a + n, 0);
assert.equal(bioSum, 9, 'tổng lượt luyện được tính = 9');
// Boss 1/ngày (chưa đổi) → +40 → tổng tối đa 415.
{
  const st = readState(new4.d, new4.u);
  for (const step of STEPS.biology) st.progress[`biology:${step.id}`] = { stars: 3, best: 3 };
  new4.d.users[new4.u] = st;
  const chsB = chaptersOf(STEPS.biology);
  const ans = Object.fromEntries(chsB[0].steps.flatMap((s) => s.questions).slice(0, 8).map((q) => [q.id, q.answer]));
  const xpBefore = readState(new4.d, new4.u).xp + 0;
  const rb = applyAction(new4.d, new4.u, { type: 'boss', subject: 'biology', chapterIdx: 0, answers: ans }, 'md-boss-bio');
  assert.equal(rb.boss.bonus, MAX_BOSS, 'boss lần đầu = 40đ');
  // Bonus boss cộng thẳng vào state.xp (không nằm trong `gained`).
  assert.equal(readState(new4.d, new4.u).xp - xpBefore, MAX_BOSS, 'boss +40 vào xp');
  assert.equal(new4.xp + (readState(new4.d, new4.u).xp - xpBefore), MAX_DAY, 'TỔNG XP tối đa/ngày = 415 = trần cũ');
  // Lượt boss thứ 2 trong ngày = 0.
  const ans2 = Object.fromEntries(chsB[1].steps.flatMap((s) => s.questions).slice(0, 8).map((q) => [q.id, q.answer]));
  const rb2 = applyAction(new4.d, new4.u, { type: 'boss', subject: 'biology', chapterIdx: 1, answers: ans2 }, 'md-boss-bio-2');
  assert.equal(rb2.gained, 0, 'boss thứ 2 = 0đ');
  assert.equal(rb2.boss.bonus, 0, 'boss thứ 2 không thưởng');
}
// ---------- 11) Worker: cùng trần 9 lượt / 6 đề, thêm môn Sinh không vượt ----------
{
  const { default: worker } = await import('../worker/worker.js');
  const kv = new Map();
  const env = {
    ALLOWED_ORIGIN: 'localhost',
    CONFIG: {
      get: async (k, t) => { const v = kv.get(k); return v === undefined ? null : (t === 'json' ? JSON.parse(v) : v); },
      put: async (k, v) => { kv.set(k, v); },
      delete: async (k) => { kv.delete(k); },
      list: async () => ({ keys: [], list_complete: true }),
    },
  };
  const call = async (payload) => {
    const res = await worker.fetch(new Request('https://w.test/', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://localhost' }, body: JSON.stringify(payload) }), env);
    return res.json();
  };
  const wu = '123456789';
  let wx = 0, countedL = 0, countedE = 0;
  const subj = ['math', 'physics', 'english', 'biology'];
  for (const subject of subj) {
    for (let i = 0; i < 3; i++) {
      const r = await call({ type: 'action', userId: wu, actionId: `wl-${subject}-${i}`, action: { type: 'complete', subject, stepId: `${subject}-s${i}`, stars: 3 } });
      wx += r.gained; if (r.gained > 0) countedL++;
    }
  }
  for (const subject of subj) {
    for (let i = 0; i < 2; i++) {
      const r = await call({ type: 'action', userId: wu, actionId: `we-${subject}-${i}`, action: { type: 'exam', subject, correct: 10, total: 10, score: 100 } });
      wx += r.gained; if (r.gained > 0) countedE++;
    }
  }
  assert.equal(countedL, 9, 'worker: chỉ 9 lượt luyện được tính dù thử 12 (4 môn × 3)');
  assert.equal(countedE, 6, 'worker: chỉ 6 đề được tính dù thử 8 (4 môn × 2)');
  assert.equal(wx, 9 * 25 + 6 * 20, 'worker: 9×25 + 6×20 = 345đ (worker không có combo/boss)');
  const sres = await call({ type: 'state', userId: wu });
  assert.equal(quotaTotalLeft(sres.state.daily, 'lesson'), 0);
  assert.equal(quotaTotalLeft(sres.state.daily, 'exam'), 0);
}

console.log('quota-selftest: OK — bài luyện 5 lượt/đề/tháng (reset 00:00 ngày 1) + trần 3 lượt/môn/ngày (reset 00:00), đề thi 2/môn/ngày, boss 1/ngày, trần tổng 9 lượt luyện / 6 đề mọi môn mỗi ngày, sai hết không tiêu, user độc lập, dữ liệu cũ không trừ hồi tố');
