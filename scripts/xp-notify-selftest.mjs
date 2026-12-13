// Test thông báo cộng điểm u:zouk_ — đúng 1 tin, delta/tổng đúng, im khi tiêu điểm,
// im với user khác, gộp nhiều action liên tiếp thành 1 tin (không mất, không spam).
import assert from 'node:assert/strict';
import { createXpNotifier } from './xp-notify.mjs';

const run = () => {
  const sent = [];
  let t = 1_700_000_000_000;
  const n = createXpNotifier({ send: (text) => { sent.push(text); return Promise.resolve(); }, now: () => t });
  return { sent, n, tick: (ms) => { t += ms; } };
};

// (a) 1 action cộng điểm -> đúng 1 tin, delta + tổng đúng.
{
  const { sent, n } = run();
  assert.equal(n.add({ userId: 'u:zouk_', delta: 25, total: 5225, type: 'complete', stepId: 'm6' }), true);
  n.flush();
  assert.equal(sent.length, 1, 'đúng 1 tin');
  assert.match(sent[0], /\+25 ✦/, 'delta đúng');
  assert.match(sent[0], /tổng 5225 ✦/, 'tổng đúng');
  assert.match(sent[0], /u:zouk_/, 'có user id');
  assert.match(sent[0], /Luyện bài m6/, 'có tên việc + lessonId');
}

// (b) tiêu điểm (delta âm) -> KHÔNG báo.
{
  const { sent, n } = run();
  assert.equal(n.add({ userId: 'u:zouk_', delta: -20, total: 5000, type: 'buy' }), false);
  n.flush();
  assert.equal(sent.length, 0, 'tiêu điểm không báo');
}

// (c) user khác (kể cả quantrandev) -> KHÔNG báo.
{
  const { sent, n } = run();
  assert.equal(n.add({ userId: 'u:quantrandev', delta: 50, total: 999, type: 'complete' }), false);
  assert.equal(n.add({ userId: 'u:ai_khac', delta: 50, total: 999, type: 'complete' }), false);
  n.flush();
  assert.equal(sent.length, 0, 'user khác không báo');
}

// (d) 2 action liên tiếp trong 1s -> gộp 1 tin, delta cộng dồn, không mất.
{
  const { sent, n, tick } = run();
  n.add({ userId: 'u:zouk_', delta: 25, total: 5025, type: 'complete', stepId: 'm6' });
  tick(1000);
  n.add({ userId: 'u:zouk_', delta: 5, total: 5030, type: 'mission' });
  assert.equal(sent.length, 0, 'chưa flush thì chưa gửi (đang gộp)');
  n.flush();
  assert.equal(sent.length, 1, 'gộp thành 1 tin');
  assert.match(sent[0], /\+30 ✦/, 'cộng dồn delta 25+5');
  assert.match(sent[0], /tổng 5030 ✦/, 'tổng lấy lần mới nhất');
  assert.match(sent[0], /Luyện bài m6 \+ Nhiệm vụ/, 'gộp tên cả 2 nguồn');
}

// (e) 1 action cộng nhiều nguồn (bài + thưởng boss) gửi 2 lần add cùng type -> 1 tin.
{
  const { sent, n } = run();
  n.add({ userId: 'u:zouk_', delta: 40, total: 5040, type: 'boss' });
  n.add({ userId: 'u:zouk_', delta: 40, total: 5080, type: 'boss' });  // thưởng first-clear cùng action
  n.flush();
  assert.equal(sent.length, 1);
  assert.match(sent[0], /\+80 ✦/, 'cộng dồn 2 nguồn');
  assert.match(sent[0], /tổng 5080 ✦/);
}

// (f) fail-closed: send throw / reject không làm add/flush ném lỗi.
{
  const n1 = createXpNotifier({ send: () => { throw new Error('mạng'); }, now: () => 1 });
  n1.add({ userId: 'u:zouk_', delta: 5, total: 5, type: 'visit' });
  assert.doesNotThrow(() => n1.flush(), 'send throw không ném');
  const n2 = createXpNotifier({ send: () => Promise.reject(new Error('mạng')), now: () => 1 });
  n2.add({ userId: 'u:zouk_', delta: 5, total: 5, type: 'visit' });
  assert.doesNotThrow(() => n2.flush(), 'send reject không ném');
  await new Promise((r) => setTimeout(r, 10));   // nuốt unhandled rejection
}

// (g) Telegram treo (send không bao giờ resolve) -> KHÔNG chặn luồng cộng điểm.
// Sếp chốt: báo tele tuyệt đối không được làm ảnh hưởng việc cộng điểm.
{
  const n = createXpNotifier({ send: () => new Promise(() => {}), now: () => 1 });
  const t0 = Date.now();
  assert.equal(n.add({ userId: 'u:zouk_', delta: 5, total: 5, type: 'visit' }), true);
  const text = n.flush();
  assert.ok(Date.now() - t0 < 50, 'add/flush trả về ngay, không chờ Telegram');
  assert.match(String(text), /\+5 ✦/, 'vẫn trả text để log nếu cần');
  assert.equal(n.pending(), null, 'buffer đã xả dù send treo');
}

// (h) 2 ván thắng cách nhau <5s (mini game rồi nối từ) -> 1 tin, delta CỘNG DỒN đúng,
// parts liệt kê đủ 2 tên. Sếp/peer hỏi đúng ca bấm nhanh nhiều game liên tiếp.
{
  const { sent, n, tick } = run();
  n.add({ userId: 'u:zouk_', delta: 30, total: 5300, type: 'chain' });
  tick(1800);
  n.add({ userId: 'u:zouk_', delta: 45, total: 5345, type: 'game' });
  n.flush();
  assert.equal(sent.length, 1, '2 ván <5s gộp 1 tin');
  assert.match(sent[0], /\+75 ✦/, 'delta 30+45 = 75');
  assert.match(sent[0], /tổng 5345 ✦/, 'tổng lấy ván mới nhất');
  assert.match(sent[0], /Nối từ \+ Mini game/, 'liệt kê đủ 2 nguồn');
}

console.log('OK — xp-notify: 1 tin khi cộng điểm, im khi tiêu điểm/user khác, gộp liên tiếp, fail-closed, send treo không chặn');
