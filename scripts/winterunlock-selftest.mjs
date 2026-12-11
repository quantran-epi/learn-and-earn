// Luật mở khoá 12 Đêm: test flag mở hết; không flag thì tuần tự.
import assert from 'node:assert/strict';
import { nightUnlocked, testModeOn } from '../js/winter-nights.js';

const test = (done = {}) => ({ done, events: { winter12: { on: 1, data: { test: true } } } });
const seq = (done = {}) => ({ done, events: { winter12: { on: 1, data: {} } } });

// Test flag + chưa xong đêm nào ⇒ mọi đêm 1..12 mở.
for (let n = 1; n <= 12; n++) assert.equal(nightUnlocked(test(), n), true, `test mode night ${n}`);

// Không flag, done rỗng ⇒ chỉ đêm 1.
assert.equal(nightUnlocked(seq(), 1), true);
assert.equal(nightUnlocked(seq(), 2), false);
assert.equal(nightUnlocked(seq(), 12), false);

// done = {1} ⇒ đêm 2 mở, đêm 3 chưa.
assert.equal(nightUnlocked(seq({ 1: { right: 5 } }), 2), true);
assert.equal(nightUnlocked(seq({ 1: { right: 5 } }), 3), false);

// done 1..5 ⇒ đêm 6 mở, đêm 7 chưa.
const d5 = {}; for (let i = 1; i <= 5; i++) d5[i] = { right: 5 };
assert.equal(nightUnlocked(seq(d5), 6), true);
assert.equal(nightUnlocked(seq(d5), 7), false);

// Đã xong đêm nào cũng "mở" (để hiện ✓), kể cả khi tuần tự.
assert.equal(nightUnlocked(seq({ 3: { right: 5 } }), 3), true);

// robustness: thiếu events.winter12 không ném, không mở hết.
assert.doesNotThrow(() => nightUnlocked({ done: {} }, 2));
assert.equal(nightUnlocked({ done: {} }, 2), false);
assert.equal(nightUnlocked({}, 1), true);
assert.equal(nightUnlocked(null, 2), false);
assert.equal(testModeOn(null), false);
assert.equal(testModeOn({ events: { winter12: { data: { test: 'true' } } } }), false); // phải đúng boolean

console.log('winterunlock-selftest: OK');
