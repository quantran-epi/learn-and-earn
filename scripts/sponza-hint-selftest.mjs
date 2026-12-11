// Ngôi Đền Không Tên: không lộ vị trí vật phẩm. (a) state gửi client không có toạ độ,
// (b) trang không còn sprite icon xuyên tường / quầng to / câu gợi ý vị trí,
// (c) vẫn đủ 4 vật + logic ngắm-bấm còn nguyên, (d) server vẫn chấm đúng 1 mảnh +30.
// Chạy: node scripts/sponza-hint-selftest.mjs   (RAM only, KHÔNG đụng scripts/data.json)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { newData, readState, stateForClient, applyAction } from './local-state.mjs';
import { sponzaSet, SPONZA_PIECE } from '../js/event-pools.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = readFileSync(root + 'docs/sponza-secret.html', 'utf8');

// ---------- (a) state client không mang toạ độ ----------
const data = newData();
const uid = 'u:sponza-hint';
const st = readState(data, uid);
st.sponza.found = { lantern: { right: 5, total: 5, at: Date.now() } };
st.events = { sponza: { on: Date.now() } };
data.users[uid] = st;
const client = JSON.parse(JSON.stringify(stateForClient(readState(data, uid), uid)));
assert.deepEqual(Object.keys(client.sponza).filter((k) => k !== 'found' && k !== 'finalAt'), [],
  'state.sponza chỉ được có found + finalAt');
const walk = (v, path) => {
  if (v && typeof v === 'object') {
    for (const [k, val] of Object.entries(v)) {
      assert.ok(!/^(pos|position|x|y|z|hint|items)$/i.test(k),
        `state.sponza lộ khoá toạ độ: ${path}.${k}`);
      walk(val, `${path}.${k}`);
    }
  }
};
walk(client.sponza, 'sponza');

// ---------- (b) trang không còn beacon chỉ vị trí ----------
assert.ok(!src.includes('icon.position.y = 0.46'), 'còn sprite icon nhấc lên trên vật');
assert.ok(!src.includes('depthTest: false'), 'còn sprite xuyên tường (depthTest:false)');
// icon KHÔNG được đưa vào sprite/canvas trong vòng dựng vật phẩm
const loop = src.slice(src.indexOf('for (const it of ITEMS)'), src.indexOf('/* ---------- nhìn vào vật'));
assert.ok(!loop.includes('it.icon'), 'item icon còn bị vẽ lên sprite trong vòng dựng vật phẩm');
assert.ok(!loop.includes("createElement('canvas')"), 'vòng dựng vật phẩm còn vẽ emoji lên canvas');
assert.ok(!src.includes('setScalar(1.5)'), 'quầng còn phóng to 1.5');
assert.ok(src.includes('setScalar(0.42)'), 'quầng phải nhỏ (0.42)');
assert.ok(!src.includes('đang ở quanh đây'), 'còn câu gợi ý "đang ở quanh đây"');
assert.ok(!src.includes('vẫn còn phát sáng'), 'còn câu gợi ý "vẫn còn phát sáng"');

// ---------- (c) vẫn đủ 4 vật + logic ngắm-bấm ----------
const itemsBlock = src.slice(src.indexOf('const ITEMS = ['), src.indexOf('];', src.indexOf('const ITEMS = [')));
const posLines = [...itemsBlock.matchAll(/pos:\s*\[([^\]]+)\]/g)];
assert.equal(posLines.length, 4, 'phải còn 4 vật với 4 toạ độ');
for (const m of posLines) {
  const nums = m[1].split(',').map((s) => Number(s.trim()));
  assert.equal(nums.length, 3);
  assert.ok(nums.every(Number.isFinite), `pos không hợp lệ: ${m[1]}`);
}
assert.ok(src.includes('intersectObjects'), 'raycast còn nguyên');
assert.ok(src.includes('p.core'), 'vẫn raycast vào core');
assert.ok(src.includes('window.__aimAt') && src.includes('window.__items'), 'giữ hook debug');

// ---------- (d) server vẫn chấm đúng 1 mảnh +30 ----------
const data2 = newData();
const uid2 = 'u:sponza-hint-fresh';
const st2 = readState(data2, uid2);
st2.events = { sponza: { on: Date.now() } };
data2.users[uid2] = st2;
const answers = Object.fromEntries(sponzaSet('lantern').map((q) => [q.id, q.answer]));
const r = applyAction(data2, uid2, { type: 'sponza', itemId: 'lantern', answers }, 'sp-hint-1');
assert.equal(r.passed, true);
assert.equal(r.gained, SPONZA_PIECE, 'mở 1 mảnh phải được +30');
assert.ok(readState(data2, uid2).sponza.found.lantern, 'mảnh phải được ghi vào state');

console.log('sponza-hint-selftest: OK');
