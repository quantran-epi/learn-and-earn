// Kiểm asset NPC GLB + hợp đồng lazy-load. Chạy: node scripts/tet-npc-selftest.mjs
// Không đụng mạng, không đụng scripts/data.json.
import assert from 'node:assert/strict';
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const npcDir = join(root, 'assets', 'npc');

function glbJson(file) {
  const b = readFileSync(file);
  assert.equal(b.readUInt32LE(0), 0x46546C67, `${file}: magic glTF`);
  const len = b.readUInt32LE(12);
  return { json: JSON.parse(b.subarray(20, 20 + len).toString('utf8')), bytes: b.length };
}

for (const base of ['male', 'female']) {
  const { json, bytes } = glbJson(join(npcDir, base + '.glb'));
  const names = new Set(json.nodes.map((n) => n.name));
  for (const bone of ['root', 'pelvis', 'spine_02', 'neck_01', 'Head', 'hand_l', 'hand_r', 'thigh_l', 'foot_r']) {
    assert.ok(names.has(bone), `${base}.glb thiếu bone ${bone}`);
  }
  assert.equal(json.skins.length, 1, `${base}.glb phải có đúng 1 skin`);
  assert.ok(json.meshes.length >= 2, `${base}.glb phải có thân + mắt`);
  assert.ok(bytes < 800 * 1024, `${base}.glb quá nặng: ${(bytes / 1024) | 0} KB`);
}

const { json: clips, bytes: clipBytes } = glbJson(join(npcDir, 'clips.glb'));
const clipNames = clips.animations.map((a) => a.name);
for (const c of ['Idle_Loop', 'Crouch_Idle_Loop', 'Sitting_Idle_Loop', 'Walk_Loop']) {
  assert.ok(clipNames.includes(c), 'clips.glb thiếu clip ' + c);
}
assert.ok(clipBytes < 200 * 1024, `clips.glb quá nặng: ${(clipBytes / 1024) | 0} KB`);
// Clip phải bind theo tên bone của body (không phải mixamo) — nếu gltfpack đổi tên thì gãy.
const clipBones = new Set(clips.nodes.map((n) => n.name));
for (const b of ['pelvis', 'spine_02', 'Head', 'hand_r']) assert.ok(clipBones.has(b), 'clips.glb thiếu node ' + b);

const total = readdirSync(npcDir).reduce((s, f) => s + statSync(join(npcDir, f)).size, 0);
assert.ok(total < 1.6 * 1024 * 1024, `tổng asset NPC ${(total / 1024 / 1024).toFixed(2)} MB > 1.6 MB`);

// Lazy-load: asset KHÔNG được nằm trong SHELL của sw.js (cache.addAll 404 sẽ hỏng SW).
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
assert.ok(!/assets\/npc/.test(sw), 'sw.js không được precache assets/npc');

// Loader phải có timeout + trả null (fallback primitive) chứ không ném.
const mod = readFileSync(join(root, 'js', 'tet-npc-models.js'), 'utf8');
assert.ok(/TIMEOUT\s*=\s*8000/.test(mod), 'loader phải có timeout 8s');
assert.ok(/catch\(function \(\) \{ return null; \}\)/.test(mod), 'fetch lỗi phải trả null');
assert.ok(/export async function loadNpcModel/.test(mod), 'thiếu export loadNpcModel');

console.log(`tet-npc OK — 6 NPC, asset ${(total / 1024).toFixed(0)} KB, clips ${clipNames.join(',')}`);
