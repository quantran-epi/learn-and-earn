// Câu/step đã gỡ khỏi bank (ngoài chương trình lớp 9) KHÔNG được làm hỏng đề đã phát.
//
// Bối cảnh thật: issuedExams/lastExamIds chỉ lưu ID câu. Nếu xoá hẳn khỏi QUESTION_INDEX
// thì user mở lại đề cũ sẽ bị "Đáp án không hợp lệ" và mất lượt. Vì vậy câu gỡ ra nằm ở
// RETIRED_QUESTIONS (vẫn chấm được, không phát đề mới), step gỡ ra giữ chỗ trong STEPS với
// cờ `hidden` (không xáo chương, boss chương không đổi nội dung).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { newData, readState, applyAction, makeExam } from './local-state.mjs';
import { STEPS, VISIBLE_STEPS, RETIRED_QUESTIONS, HIDDEN_STEP_IDS } from '../js/content.js';

const root = fileURLToPath(new URL('..', import.meta.url));

// 1) Đề thật đã phát cho 2 user chính: nộp lại phải chấm được, đủ số câu, không throw.
const real = JSON.parse(readFileSync(`${root}scripts/data.json`, 'utf8'));
const data = newData();
const uid = 'u:retiredtest';
data.users[uid] = readState(data, uid);
let exams = 0;
for (const [user, st] of Object.entries(real.users)) {
  for (const e of st.issuedExams || []) {
    if (!e || !Array.isArray(e.ids) || !e.ids.length) continue;
    data.users[uid].issuedExams = [{ subject: e.subject, ids: e.ids, key: [...e.ids].sort().join(','), at: Date.now() }];
    const answers = Object.fromEntries(e.ids.map((id) => [id, 0]));
    const out = applyAction(data, uid, { type: 'exam', subject: e.subject, answers }, `aid-${user}-${e.key}`);
    assert.equal(out.total, e.ids.length, `${user}: đề cũ phải chấm đủ ${e.ids.length} câu, được ${out.total}`);
    exams++;
  }
}

// 2) Câu đã gỡ phải tra được để chấm (không phát vào đề mới).
for (const [subject, list] of Object.entries(RETIRED_QUESTIONS)) {
  for (const q of list) {
    assert.ok(q.id && Array.isArray(q.options) && q.options.length === 4, `${subject}/${q.id}: câu gỡ thiếu dữ liệu`);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, `${subject}/${q.id}: đáp án gỡ không hợp lệ`);
    assert.ok(!STEPS[subject].some((s) => s.questions.some((x) => x.id === q.id)), `${subject}/${q.id}: câu đã gỡ vẫn còn trong bank`);
  }
}

// 3) Step ẩn phải còn trong STEPS (giữ chỗ chương) nhưng KHÔNG có trong VISIBLE_STEPS.
for (const id of HIDDEN_STEP_IDS) {
  const inAll = Object.values(STEPS).some((steps) => steps.some((s) => s.id === id));
  const inVisible = Object.values(VISIBLE_STEPS).some((steps) => steps.some((s) => s.id === id));
  assert.ok(inAll, `step ẩn ${id} mất khỏi STEPS — sẽ xáo lại toàn bộ chương`);
  assert.ok(!inVisible, `step ẩn ${id} vẫn nằm trong danh sách hiển thị`);
}

// 4) Đề MỚI không được rút câu của step đã ẩn.
const hiddenQs = new Set(Object.values(STEPS).flat().filter((s) => s.hidden).flatMap((s) => s.questions.map((q) => q.id)));
for (let i = 0; i < 60; i++) {
  const ex = makeExam(data, uid, ['math', 'physics', 'english'][i % 3]);
  const bad = ex.filter((q) => hiddenQs.has(q.id)).map((q) => q.id);
  assert.equal(bad.length, 0, `đề mới lọt câu ngoài chương trình: ${bad.join(', ')}`);
}

// 5) Mọi chương vẫn có ít nhất 1 bài hiển thị (không có "chương ma" bấm vào rỗng).
const { chaptersOf } = await import('../js/progress.js');
for (const [subject, steps] of Object.entries(VISIBLE_STEPS)) {
  for (const ch of chaptersOf(steps)) {
    assert.ok(ch.steps.length > 0, `${subject}: chương ${ch.idx + 1} rỗng sau khi ẩn step`);
  }
}

// 6) Mọi nhóm đã gỡ phải thật sự chấm được: dựng đề giả từ toàn bộ câu gỡ rồi cho điểm.
for (const [subject, list] of Object.entries(RETIRED_QUESTIONS)) {
  if (!list.length) continue;
  const ids = list.map((q) => q.id);
  data.users[uid].issuedExams = [{ subject, ids, key: [...ids].sort().join(','), at: Date.now() }];
  const answers = Object.fromEntries(list.map((q) => [q.id, q.answer]));
  const out = applyAction(data, uid, { type: 'exam', subject, answers }, `aid-retired-${subject}`);
  assert.equal(out.total, list.length, `${subject}: đề gồm toàn câu đã gỡ phải chấm đủ ${list.length} câu, được ${out.total}`);
  assert.equal(out.correct, out.total, `${subject}: trả lời đúng hết thì phải đúng hết`);
}

const retired = Object.values(RETIRED_QUESTIONS).reduce((n, a) => n + a.length, 0);
console.log(`Câu gỡ giữ để chấm: ${retired} · step ẩn: ${HIDDEN_STEP_IDS.size} · nộp lại ${exams} đề cũ OK · đề mới 60 lượt sạch — OK`);
