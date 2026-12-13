// Presence: phiên gộp theo khoảng ping, online <60s, ghi gộp, giữ 30 ngày.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPresence } from './presence.mjs';

const file = join(mkdtempSync(join(tmpdir(), 'presence-')), 'presence.json');
const p = createPresence(file);
const t0 = 1_700_000_000_000;

// Ping liên tiếp trong 15s -> cùng 1 phiên, không phình.
// touch() trả TRUE chỉ khi MỞ phiên mới — local-server dùng cờ này báo admin 1 lần/phiên,
// không báo mỗi ping 15s (tính năng "user online").
assert.equal(p.touch('u:a', t0), true, 'ping đầu mở phiên -> true');
assert.equal(p.touch('u:a', t0 + 15_000), false, 'nối phiên đang mở -> false (không báo lại)');
assert.equal(p.touch('u:a', t0 + 30_000), false, 'nối phiên -> false');
let snap = p.snapshot(t0 + 30_000);
assert.equal(snap.length, 1);
assert.equal(snap[0].sessions.length, 1, 'gộp 3 lần ping vào 1 phiên');
assert.equal(snap[0].online, true);
assert.equal(snap[0].todayMinutes >= 0, true);

// Im 61s -> offline, phiên cũ đã đóng; ping lại tạo phiên MỚI và báo true.
assert.equal(p.touch('u:a', t0 + 91_000), true, 'im quá 60s -> phiên mới -> true');
snap = p.snapshot(t0 + 91_000);
assert.equal(snap[0].sessions.length, 2, 'im quá 60s -> phiên mới');
// snapshot sắp phiên mới nhất trước.
assert.equal(snap[0].sessions[0].open, true);
assert.equal(snap[0].sessions[1].open, false);

// Offline sau 60s.
snap = p.snapshot(t0 + 91_000 + 61_000);
assert.equal(snap[0].online, false);

// Chưa ghi đĩa cho tới khi flush; flush rồi thì đọc lại được.
assert.equal(existsSync(file), false, 'không ghi đĩa mỗi ping');
p.flush();
assert.equal(existsSync(file), true);
const raw = JSON.parse(readFileSync(file, 'utf8'));
assert.ok(raw.lastSeen['u:a']);
const p2 = createPresence(file);
assert.equal(p2.snapshot(t0 + 91_000).length, 1, 'nạp lại được từ file');

// Phiên quá 30 ngày bị dọn khi flush.
p2.touch('u:old', t0 - 40 * 864e5);
p2.flush();
const p3 = createPresence(file);
const oldSnap = p3.snapshot(t0);
assert.equal(oldSnap.some((u) => u.sessions.some((s) => s.startAt === t0 - 40 * 864e5)), false, 'phiên quá 30 ngày bị dọn');

// Chống spam "user online": touch() chỉ trả true 1 lần/phiên. 10 ping trong 1 phiên -> 1 true.
{
  const q = createPresence(join(mkdtempSync(join(tmpdir(), 'presence2-')), 'p.json'));
  const trues = [0, 15, 30, 45, 50].map((dt) => q.touch('u:spam', t0 + dt * 1000)).filter(Boolean).length;
  assert.equal(trues, 1, '5 ping cùng phiên chỉ báo online 1 lần');
  // user rỗng không báo.
  assert.equal(q.touch(''), false, 'userId rỗng -> không báo');
  q.stop();
}

console.log('OK — presence: gộp ping thành phiên, online <60s, ghi gộp 1 lần, giữ 30 ngày, cờ mở-phiên 1 lần/phiên');
