// NPC chợ Tết bằng model GLB thật (Quaternius "Universal Base Characters" + "Universal
// Animation Library", CC0 1.0). Lazy-load: lần đầu fetch, lần sau Cache API.
// Lỗi/mất mạng/không có file → null, chỗ gọi giữ figure() primitive cũ.
// KHÔNG đưa asset vào SHELL của sw.js (lần trước cache.addAll 404 làm hỏng SW).
import * as THREE from 'three';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/SkeletonUtils.js';

const BASE = new URL('../assets/npc/', import.meta.url).href;
const CACHE = 'npc-models-v3';
const TIMEOUT = 8000;
// model cao 1.81 m; NPC primitive đứng ~1.5 m → nhân 0.83 cho khớp quầy.
const UNIT = 0.83;

// 0 = bà Tư … 5 = bé Na (thứ tự NPC_SHAPE trong tet-market.js)
export const NPC_DEF = [
  { base: 'female', scale: 0.88, clip: 'Sitting_Idle_Loop', hair: 'hair_buns' },      // bà Tư
  { base: 'male', scale: 0.90, clip: 'Sitting_Idle_Loop', hair: 'hair_beard' },       // cụ Đồ
  { base: 'female', scale: 1.00, clip: 'Idle_Loop', hair: 'hair_long' },               // cô Hạnh
  { base: 'male', scale: 1.10, clip: 'Walk_Loop', hair: 'hair_buzzed' },               // chú Bảy
  { base: 'male', scale: 1.00, clip: 'Idle_Loop', hair: 'hair_simpleparted' },         // anh Tám
  { base: 'female', scale: 0.72, clip: 'Idle_Loop', hair: 'hair_buns' },               // bé Na
];

const loader = new GLTFLoader();
const pending = {};   // tên file -> Promise<GLTF|null> (giữ nguyên, clone ở chỗ gọi)

async function fetchGlb(name) {
  const url = BASE + name;
  let store = null;
  if (typeof caches !== 'undefined') {
    try {
      store = await caches.open(CACHE);
      const hit = await store.match(url);
      if (hit) return hit.arrayBuffer();
    } catch (e) { store = null; }
  }
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT);
  try {
    const res = await fetch(url, ctl ? { signal: ctl.signal } : undefined);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const buf = await res.arrayBuffer();
    if (store) { try { await store.put(url, new Response(buf.slice(0))); } catch (e) { /* đầy/quota */ } }
    return buf;
  } finally { clearTimeout(timer); }
}

function parse(buf) {
  return new Promise(function (ok, fail) { loader.parse(buf, BASE, ok, fail); });
}

function loadGlb(name) {
  if (!pending[name]) {
    pending[name] = fetchGlb(name).then(parse).catch(function () { return null; });
  }
  return pending[name];
}

// Tên bone ở đây KHÔNG phải mixamo: root, pelvis, spine_01..03, neck_01, Head,
// clavicle/upperarm/lowerarm/hand_l/r, thigh/calf/foot_l/r. So khớp lỏng để chịu
// được biến thể `.L`/`L`/`Left`.
export function findBone(root, name) {
  const want = name.replace(/[^a-z0-9]/gi, '').toLowerCase();
  let hit = null;
  root.traverse(function (o) {
    if (hit || !o.isBone) return;
    if (o.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === want) hit = o;
  });
  return hit;
}

// Trả { root, mixer, clip, scale } — root là bản clone dùng riêng cho 1 NPC.
// Không có model/clip → null (fallback primitive).
// Tô màu quần áo lên chính mesh thân theo bone mà đỉnh đó thuộc về.
// May đồ bằng cách này thì áo/quần tự vừa mọi dáng, không hở khe, không "phồng".
// groups: { shirt: [bone...], pants: [bone...], skin: [bone...] } (tên bone → set)
const SKIN_BONES = ['Head', 'neck_01', 'hand_l', 'hand_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r'];
const SHIRT_BONES = ['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r',
  'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r'];
const PANTS_BONES = ['thigh_l', 'thigh_r', 'calf_l', 'calf_r',
  'index_01_l', 'middle_01_l', 'ring_01_l', 'pinky_01_l', 'thumb_01_l',
  'index_01_r', 'middle_01_r', 'ring_01_r', 'pinky_01_r', 'thumb_01_r'];

// Bán kính thân quanh từng bone (phân vị 90, hệ bone trục Y) → áo may vừa.
export function measureBones(root) {
  const meshes = [];
  root.traverse(function (o) { if (o.isSkinnedMesh) meshes.push(o); });
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4(), v = new THREE.Vector3(), acc = {};
  for (let mi = 0; mi < meshes.length; mi++) {
    const mesh = meshes[mi];
    if (/eye|brow|hair/i.test(mesh.name)) continue;
    const pos = mesh.geometry.attributes.position;
    const si = mesh.geometry.attributes.skinIndex;
    const sw = mesh.geometry.attributes.skinWeight;
    if (!si || !sw || !mesh.skeleton) continue;
    const bones = mesh.skeleton.bones;
    for (let i = 0; i < pos.count; i++) {
      let bi = 0, bw = -1;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k); } }
      const bone = bones[bi];
      if (!bone) continue;
      inv.copy(bone.matrixWorld).invert();
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);
      const r = Math.sqrt(v.x * v.x + v.z * v.z);
      if (!acc[bone.name]) acc[bone.name] = [];
      acc[bone.name].push(r);
    }
  }
  const out = {};
  for (const k in acc) {
    const a = acc[k].sort(function (x, y) { return x - y; });
    out[k] = a[Math.min(a.length - 1, Math.floor(a.length * 0.9))];
  }
  return out;
}

// Tô màu áo/quần lên mesh THÂN (mesh lớn nhất, có nhiều bone). Tóc và mắt là mesh
// riêng trong file GLB nên giữ nguyên texture — không tô đè.
// Màu trộn theo weight nên chỗ chuyển bone (vai, hông) không bị vệt cứng.
export function paintBody(root, shirtHex, pantsHex, skinHex, shirtCoversHips) {
  const cat = {};
  const mark = function (list, hex) { for (let i = 0; i < list.length; i++) cat[list[i]] = hex; };
  mark(SHIRT_BONES, shirtHex); mark(PANTS_BONES, pantsHex); mark(SKIN_BONES, skinHex);
  cat.pelvis = shirtCoversHips ? shirtHex : pantsHex;
  const shirt = new THREE.Color(shirtHex), pants = new THREE.Color(pantsHex), skin = new THREE.Color(skinHex);
  const c = new THREE.Color(), t = new THREE.Color();

  let body = null, best = 0;
  root.traverse(function (m) {
    if (!m.isSkinnedMesh || /eye|brow|hair/i.test(m.name)) return;
    const cnt = m.geometry.attributes.position.count;
    if (cnt > best) { best = cnt; body = m; }
  });
  if (!body) return;
  const geo = body.geometry.clone();
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  if (!si || !sw || !body.skeleton) return;
  const bones = body.skeleton.bones;
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    c.setRGB(0, 0, 0);
    let total = 0;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (w <= 0) continue;
      const bn = bones[si.getComponent(i, k)];
      const hex = bn ? cat[bn.name] : undefined;
      t.copy(hex === shirtHex ? shirt : hex === pantsHex ? pants : skin);
      c.r += t.r * w; c.g += t.g * w; c.b += t.b * w;
      total += w;
    }
    if (total > 0) { c.r /= total; c.g /= total; c.b /= total; } else c.copy(skin);
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));

  // Tóc nằm trong chính mesh thân và dùng texture của da → phải giữ texture cho phần
  // đầu/cổ, chỉ tô màu phần thân. Tách index thành 2 group.
  const idx = geo.getIndex();
  const a = idx ? idx.array : null;
  if (a) {
    const domIsHead = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      let bi = 0, bw = -1;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k); } }
      const bn = bones[bi];
      domIsHead[i] = bn && (bn.name === 'Head' || bn.name === 'neck_01') ? 1 : 0;
    }
    const head = [], rest = [];
    for (let t = 0; t < a.length; t += 3) {
      if (domIsHead[a[t]] && domIsHead[a[t + 1]] && domIsHead[a[t + 2]]) head.push(a[t], a[t + 1], a[t + 2]);
      else rest.push(a[t], a[t + 1], a[t + 2]);
    }
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(head.concat(rest)), 1));
    geo.clearGroups();
    if (head.length) geo.addGroup(0, head.length, 0);
    if (rest.length) geo.addGroup(head.length, rest.length, 1);
    body.geometry = geo;
    body.material = [
      body.material,   // giữ texture gốc: tóc, mặt
      new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 16, specular: 0x161310, emissive: 0x0b0907 }),
    ];
    return;
  }
  body.geometry = geo;
  body.material = new THREE.MeshPhongMaterial({
    vertexColors: true, shininess: 16, specular: 0x161310, emissive: 0x0b0907,
  });
}

// Tóc là file GLB riêng dùng CHUNG bộ rig (65 joint, cùng thứ tự). Gắn vào NPC bằng
// cách rebind skeleton của mesh tóc sang bone của NPC — nếu không nó sẽ chạy theo
// skeleton của file tóc (không animate) và lơ lửng.
function attachHair(root, hairScene) {
  root.updateMatrixWorld(true);
  const byName = {};
  root.traverse(function (o) { if (o.isBone) byName[o.name] = o; });
  hairScene.traverse(function (m) {
    if (!m.isSkinnedMesh) return;
    const src = m.skeleton;
    const bones = [];
    let ok = true;
    for (let i = 0; i < src.bones.length; i++) {
      const b = byName[src.bones[i].name];
      if (!b) { ok = false; break; }
      bones.push(b);
    }
    if (!ok) return;
    m.bind(new THREE.Skeleton(bones, src.boneInverses), m.bindMatrix);
  });
  root.add(hairScene);
}

export async function loadNpcModel(id) {
  const def = NPC_DEF[id];
  if (!def) return null;
  try {
    let base = await loadGlb(def.base + '.glb');
    const lib = await loadGlb('clips.glb');
    if (!base || !lib) return null;
    const clip = lib.animations.filter(function (a) { return a.name === def.clip; })[0] || null;
    const root = cloneSkeleton(base.scene);
    const mixer = new THREE.AnimationMixer(root);
    if (clip) mixer.clipAction(clip).play();
    if (def.hair) {
      const hairGltf = await loadGlb(def.hair + '.glb');
      // clone: 2 NPC dùng chung file (bà Tư + bé Na cùng hair_buns) — add thẳng
      // scene gốc thì NPC sau kéo mất tóc của NPC trước.
      if (hairGltf) attachHair(root, cloneSkeleton(hairGltf.scene));
    }
    return { root: root, mixer: mixer, clip: clip, scale: UNIT * def.scale, hair: def.hair, radii: measureBones(root) };
  } catch (e) { return null; }
}
