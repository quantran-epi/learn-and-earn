// LỖI THẬT 2026-12-13: test notifier xanh mà production không bắn tin, vì 3 đường cộng
// điểm (chain / minigame / algebra) tự cộng xp + logPoints mà KHÔNG gọi noteXp. Test này
// kiểm bằng CODE THẬT: quét local-server.mjs, mỗi logPoints() có gained dương phải có
// noteXp() tương ứng trong cùng scope. Không thể "test notifier rồi tưởng xong".
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('./local-server.mjs', import.meta.url), 'utf8');
const lines = src.split('\n');

// Mọi dòng logPoints(...) có 4 tham số dạng (data, user, type, GAINED, ...) với GAINED
// không phải hằng âm/0 literal. Ta chỉ cần biết "có cộng điểm" ⇒ kiểm noteXp xuất hiện
// trong ±6 dòng quanh nó (cùng khối hàm).
const gainedRe = /logPoints\(\s*data\s*,\s*([\w.]+)\s*,\s*([^,]+),\s*([^,]+),/;
const problems = [];
const sites = [];
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (!line.includes('logPoints(')) continue;
  const m = gainedRe.exec(line);
  if (!m) continue;
  const gainExpr = m[3].trim();
  // Bỏ qua dòng chắc chắn KHÔNG cộng: literal âm hoặc đúng 0, hoặc biến tên 'spent'.
  if (/^-\s*\d+$|^0$|^spent$|^-spent$|^blocked$/.test(gainExpr)) continue;
  sites.push({ line: i + 1, user: m[1], type: m[2].trim(), gain: gainExpr });
  const near = lines.slice(Math.max(0, i - 6), i + 7).join('\n');
  if (!near.includes('noteXp(')) problems.push(`dòng ${i + 1}: logPoints(${m[1]}, ${m[2].trim()}, ${gainExpr}) KHÔNG có noteXp gần đó`);
}

// Phải có ít nhất 3 chỗ cộng điểm thật được phát hiện — nếu regex hỏng, test không được
// im lặng pass (đây chính là kiểu "test pass mà production hỏng").
assert.ok(sites.length >= 3, `chỉ phát hiện ${sites.length} chỗ cộng điểm — regex/parse hỏng?`);
assert.equal(problems.length, 0, 'thiếu noteXp:\n  ' + problems.join('\n  '));

// noteXp phải thật sự gọi xpNotify.add (không phải hàm rỗng).
const noteXpBlock = src.slice(src.indexOf('const noteXp ='), src.indexOf('const noteXp =') + 700);
assert.match(noteXpBlock, /xpNotify\.add\(/, 'noteXp phải gọi xpNotify.add');
assert.match(noteXpBlock, /PRESENCE_EXCLUDE|NOTIFY_USER/, 'noteXp phải lọc theo NOTIFY_USER');

// notifier phải bỏ qua user khác: kiểm bằng code thật của xp-notify.
const { createXpNotifier } = await import('./xp-notify.mjs');
const sent = [];
const n = createXpNotifier({ send: (t) => { sent.push(t); return Promise.resolve(); }, now: () => 1 });
n.add({ userId: 'u:quantrandev', delta: 30, total: 30, type: 'chain' });
n.add({ userId: 'u:khac', delta: 30, total: 30, type: 'chain' });
n.flush();
assert.equal(sent.length, 0, 'user khác không báo');

console.log(`OK — xp-notify phủ đường thật: ${sites.length} chỗ cộng điểm (dòng ${sites.map((s) => s.line).join(', ')}) đều có noteXp; noteXp gọi xpNotify.add; user khác im`);
