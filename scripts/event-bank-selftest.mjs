// Helper dùng chung cho den-hung-selftest.mjs / chua-huong-selftest.mjs.
// Không tự chạy: chỉ export hàm kiểm. Chạy npm test sẽ gọi qua 2 script kia.
import assert from 'node:assert/strict';
import { newData, applyAction, readState, isEventType } from './local-state.mjs';
import { STEPS } from '../js/content.js';

export function checkBank({ set, quiz, stages, finalBonus, poolSize }) {
  const index = new Map();
  for (const subj of Object.keys(STEPS)) for (const step of STEPS[subj]) for (const q of step.questions || []) index.set(subj + ':' + q.id, q);
  assert.ok(poolSize() >= 100, `pool phải đủ lớn, đang ${poolSize()}`);
  assert.equal(stages.length, 4);
  assert.equal(finalBonus, 100);
  assert.equal(stages.reduce((s, x) => s + x.rewardPoints, 0) + finalBonus, 200, 'tổng 200 điểm');
  assert.deepEqual(stages.map((s) => s.questionCount), [8, 8, 10, 10]);
  assert.deepEqual(stages.map((s) => s.passCount), [6, 6, 7, 7]);
  assert.deepEqual(stages.map((s) => s.seconds), [75, 75, 90, 90]);
  assert.deepEqual(stages.map((s) => s.rewardPoints), [20, 20, 25, 35]);
  const idsAll = new Set();
  for (const st of stages) {
    for (const t of [0, 1, 2]) {
      const qs = set(st.id, t);
      assert.equal(qs.length, st.questionCount, `chặng ${st.id} try ${t} đủ ${st.questionCount} câu`);
      assert.equal(new Set(qs.map((q) => q.id)).size, qs.length, 'không trùng câu trong lượt');
      for (const q of qs) {
        const src = index.get(q.id);
        assert.ok(src, `câu ${q.id} phải có trong STEPS (không dùng bank nhúng)`);
        assert.equal(q.q, src.q);
        assert.deepEqual(q.options, src.options);
        assert.equal(q.answer, src.answer);
        assert.equal(q.why, src.why);
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options).size, 4);
        assert.ok(q.options.every((o) => String(o).length <= 28));
        idsAll.add(q.id);
      }
    }
    assert.notDeepEqual(set(st.id, 0).map((q) => q.id), set(st.id, 1).map((q) => q.id), 'thử lại phải đổi bộ câu');
  }
  assert.equal(quiz(1, 0).length, stages[0].questionCount);
  assert.ok(idsAll.size >= 30, 'kho dùng đủ đa dạng');
}

export function checkService({ type, set, stages, meta, maxHearts, mainDay, mainDayLabel }) {
  assert.ok(isEventType(type), `phải có loại event ${type}`);
  // Ngày chính lễ giờ VN: 00:00 VN ngày chính lễ là 17:00 UTC hôm trước.
  const mainMs = Date.parse(mainDay + 'T00:00:00+07:00') + 3600 * 1000;
  const prevMs = Date.parse(mainDay + 'T00:00:00+07:00') - 60 * 1000;
  const answersFor = (qs) => Object.fromEntries(qs.map((q) => [q.id, q.answer]));
  const wrongFor = (qs) => Object.fromEntries(qs.map((q) => [q.id, (q.answer + 1) % q.options.length]));
  const nearPass = (sid, qs) => Object.fromEntries(qs.map((q, i) => [q.id, i < stages[sid - 1].passCount ? q.answer : (q.answer + 1) % q.options.length]));

  const data = newData();
  const uid = 'u:' + type;
  data.users[uid] = readState(data, uid);
  const triesOf = () => readState(data, uid)[type].try;

  // 1) Event tắt → chặn.
  assert.throws(() => applyAction(data, uid, { type, stageId: 1, answers: {} }, 'x0'), /chưa mở/);
  data.users[uid].events = { [type]: { on: Date.now() } };

  // 2) Chặng sai + nhảy cóc.
  assert.throws(() => applyAction(data, uid, { type, stageId: 0, answers: {} }, 'x1'), /Chặng không hợp lệ/);
  assert.throws(() => applyAction(data, uid, { type, stageId: 5, answers: {} }, 'x1b'), /Chặng không hợp lệ/);
  assert.throws(() => applyAction(data, uid, { type, stageId: 2, answers: answersFor(set(2, 0)) }, 'x2'), /Chặng trước chưa xong/);
  // 3) Bộ câu khác bộ server đợi → chặn.
  assert.throws(() => applyAction(data, uid, { type, stageId: 1, answers: { 'x-y': 0 } }, 'x3'), /không khớp/);

  // 4) Thiếu 1 câu so ngưỡng → trượt, 0 điểm, try +1, bộ câu sang try kế.
  const s1t0 = set(1, 0);
  const five = answersFor(s1t0.slice(0, 5));
  five[s1t0[5].id] = (s1t0[5].answer + 1) % 4;
  for (const q of s1t0.slice(6)) five[q.id] = (q.answer + 1) % 4;
  const fail = applyAction(data, uid, { type, stageId: 1, answers: five }, 'x4', prevMs);
  assert.equal(fail.passed, false, 'dưới ngưỡng phải trượt');
  assert.equal(fail.gained, 0);
  assert.equal(triesOf()[1], 1, 'trượt tăng try');
  assert.equal(readState(data, uid)[type].done[1], undefined);

  // 5) Đúng ngưỡng 6/8 nhưng sai 3 câu (hết sạch 3 đèn/hoa) → trượt dù đủ số câu đúng.
  //    (try đang 1 → chấp nhận bộ try 0/1/2; gửi bộ try 0 với 6 đúng + 2 sai? Cần 3 sai:
  //     chặng 3 (10 câu, ngưỡng 7): 7 đúng + 3 sai → sai 3 = hết đèn, phải trượt.)
  const uidH = 'u:' + type + '-hearts';
  data.users[uidH] = readState(data, uidH);
  data.users[uidH].events = { [type]: { on: Date.now(), data: { test: true } } };
  const s3 = set(3, 0);
  const sevenThree = Object.fromEntries(s3.map((q, i) => [q.id, i < 7 ? q.answer : (q.answer + 1) % 4]));
  const rh = applyAction(data, uidH, { type, stageId: 3, answers: sevenThree }, 'h1', prevMs);
  assert.equal(rh.passed, false, 'đúng 7/10 nhưng sai 3 câu = hết đèn → trượt');
  assert.equal(rh.gained, 0);
  assert.equal(readState(data, uidH).events ? readState(data, uidH)[type].done[3] : null, undefined);

  // 6) Đúng đúng ngưỡng (6/8, sai 2 < 3 đèn) → qua, +20 (ngày thường).
  const r1 = applyAction(data, uid, { type, stageId: 1, answers: nearPass(1, set(1, 1)) }, 'x6', prevMs);
  assert.equal(r1.passed, true, 'đúng ngưỡng phải qua');
  assert.equal(r1.gained, 20, 'chặng 1 +20');
  // Làm lại chặng đã xong → 0 điểm.
  const replayQs = set(1, readState(data, uid)[type].try[1] || 0);
  const rRe = applyAction(data, uid, { type, stageId: 1, answers: answersFor(replayQs) }, 'x7', prevMs);
  assert.equal(rRe.passed, true);
  assert.equal(rRe.gained, 0, 'làm lại không cộng');

  // 7) Chặng 2, 3 bình thường; chặng 4 đúng ngày chính lễ → ×2, +35×2 + 100×2.
  const r2 = applyAction(data, uid, { type, stageId: 2, answers: answersFor(set(2, 0)) }, 'x8', prevMs);
  assert.equal(r2.gained, 20);
  assert.equal(r2.bonus, 0);
  const r3 = applyAction(data, uid, { type, stageId: 3, answers: answersFor(set(3, 0)) }, 'x9', prevMs);
  assert.equal(r3.gained, 25);
  assert.equal(r3.bonus, 0);
  const r4 = applyAction(data, uid, { type, stageId: 4, answers: answersFor(set(4, 0)) }, 'x10', mainMs);
  assert.equal(r4.gained, 35 * 2 + 100 * 2, 'chặng cuối ngày chính lễ: 35×2 + 100×2');
  assert.equal(r4.bonus, 100 * 2, 'bonus cuối ×2');
  assert.ok(readState(data, uid)[type].rewardAt > 0);

  // 8) Cùng actionId gửi lặp → duplicate, không cộng đôi.
  const dup = applyAction(data, uid, { type, stageId: 4, answers: answersFor(set(4, 0)) }, 'x10', mainMs);
  assert.equal(dup.duplicate, true);
  assert.equal(dup.gained, 0);

  // 9) Cờ test: bỏ khoá tuần tự, vẫn không cộng đôi; ngày thường ×1.
  const uidT = 'u:' + type + '-test';
  data.users[uidT] = readState(data, uidT);
  data.users[uidT].events = { [type]: { on: Date.now(), data: { test: true } } };
  const t3 = applyAction(data, uidT, { type, stageId: 3, answers: answersFor(set(3, 0)) }, 't1', prevMs);
  assert.equal(t3.passed, true);
  assert.equal(t3.gained, 25);
  assert.equal(applyAction(data, uidT, { type, stageId: 3, answers: answersFor(set(3, 0)) }, 't2', prevMs).gained, 0);

  // 9b) Sai đáp án / đúng nhưng sai 3 câu ở chặng 1 (8 câu: 5/8 sai 3 → dưới ngưỡng 6) đã test; chặng 3 sai 3 đúng 7 test ở mục 5.

  // 10) Hết hạn khung ngày → chặn.
  const uidE = 'u:' + type + '-exp';
  data.users[uidE] = readState(data, uidE);
  data.users[uidE].events = { [type]: { on: Date.now() } };
  data.config.eventWindows = { [type]: { endAt: '2000-01-01' } };
  assert.throws(() => applyAction(data, uidE, { type, stageId: 1, answers: answersFor(set(1, 0)) }, 'e1'), /chưa mở/);
  delete data.config.eventWindows;

  // 11) Đáp án sai kiểu / bỏ dở (hết giờ giữa lượt) → không qua.
  const uidP = 'u:' + type + '-part';
  data.users[uidP] = readState(data, uidP);
  data.users[uidP].events = { [type]: { on: Date.now() } };
  const part = answersFor(set(1, 0).slice(0, 6));
  const rp = applyAction(data, uidP, { type, stageId: 1, answers: part }, 'p1', prevMs);
  assert.equal(rp.passed, true, '6/8 đúng, sai 0 < 3, bỏ 2 câu do hết giờ → vẫn đủ ngưỡng và không hết đèn');
  const bad = answersFor(set(1, 0)); bad[Object.keys(bad)[0]] = 9;
  const uidB = 'u:' + type + '-bad';
  data.users[uidB] = readState(data, uidB);
  data.users[uidB].events = { [type]: { on: Date.now() } };
  assert.throws(() => applyAction(data, uidB, { type, stageId: 1, answers: bad }, 'b1', prevMs), /Đáp án không hợp lệ/);

  // 12) Client không tự khai điểm; user khác không ăn ké.
  const uidC = 'u:' + type + '-cheat';
  data.users[uidC] = readState(data, uidC);
  data.users[uidC].events = { [type]: { on: Date.now() } };
  const rc = applyAction(data, uidC, { type, stageId: 1, answers: answersFor(set(1, 0)), gained: 999999, xp: 999999, passed: true }, 'c1', prevMs);
  assert.equal(rc.gained, 20);
  assert.equal(readState(data, uidC).xp, 20);
  const uidO = 'u:' + type + '-other';
  data.users[uidO] = readState(data, uidO);
  data.users[uidO].events = { [type]: { on: Date.now() } };
  applyAction(data, uidC, { type, stageId: 2, answers: answersFor(set(2, 0)) }, 'c2', prevMs);
  assert.equal(readState(data, uidO).xp, 0, 'user khác không ăn ké');
  assert.equal(readState(data, uidO)[type].done[2], undefined);

  // 13) Thiếu try-1: máy cũ giữ số lượt cao hơn server vẫn gửi được (drift).
  const uidL = 'u:' + type + '-drift';
  data.users[uidL] = readState(data, uidL);
  data.users[uidL].events = { [type]: { on: Date.now() } };
  const rd = applyAction(data, uidL, { type, stageId: 1, answers: wrongFor(set(1, 1)) }, 'd1', prevMs);
  assert.equal(rd.passed, false);
  const rd2 = applyAction(data, uidL, { type, stageId: 1, answers: wrongFor(set(1, 0)) }, 'd2', prevMs);
  assert.equal(rd2.passed, false);

  // 14) State cũ thiếu field → normalize.
  const uidN = 'u:' + type + '-norm';
  data.users[uidN] = { events: { [type]: { on: Date.now() } }, [type]: { done: null, try: [], rewardAt: 1700000000000 } };
  const st = readState(data, uidN);
  assert.deepEqual(st[type].done, {});
  assert.deepEqual(st[type].try, {});
  assert.equal(st[type].rewardAt, 1700000000000);
}
