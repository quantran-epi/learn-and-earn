// Thế giới mở (extent lấy từ DEM, hiện 432 km) — P1: địa hình + camera bay.
// Trang: docs/openworld.html. Chỉ three.js. Logic địa hình thuần ở js/openworld-terrain.js
// (test bằng node: scripts/openworld-selftest.mjs).
//
// KIẾN TRÚC ĐỊA HÌNH: VÒNG CỰC quanh camera (polar rings), không phải tile.
//   Vì sao: 432 km mà tile 2 km = 46k tile → không thể ≤60 draw call và streaming sẽ
//   luôn giật. Vòng cực cho đúng độ phân giải theo khoảng cách, 3 mesh tổng, không
//   bookkeeping tile, không pop-in từng ô. Mọi đỉnh dùng heightAt (hàm thuần của toạ độ
//   thế giới) nên vành ghép khớp tuyệt đối; mép trong/ngoài mỗi vành dùng CÙNG số đoạn
//   góc nên không hở.
//   Vành: A 0–3 km (128 góc × 24 dòng), B 3–10 km (128×16), C 10–40 km (128×10).
//   Ngoài 40 km: không vẽ — sương đục hoàn toàn ở 25 km nên mép world không bao giờ lộ.
//
// CAMERA: free-fly MẶC ĐỊNH (joystick trái bay, phải xoay, ×1/×10/×50; WASD+Shift).
//   Auto (cinematic) là nút bật: bay theo Catmull-Rom qua các điểm đẹp, bấm là cầm lái.
//   Chống giật: velocity smoothing, FOV theo tốc độ, dt-based, không lookAt threshold.
import * as THREE from 'three';
import {
  heightAt, propGroundY, setMacroDEM, setWorldExtent, decodeDEM, SEA, WORLD, HALF, VERT,
  setWaterMask, wetAt,
} from './openworld-terrain.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Nhiễu 2D TẦN SỐ THẤP cho MẢNG màu — KHÔNG phụ thuộc cao độ. Bảng màu theo cao độ
// không phá được mảng ở tầm gần (cả khung nằm trong 2 dải liền kề → mắt đọc ra "1 màu",
// sếp chê 2026-12-12). Đây là thứ tạo đốm đất trống / cỏ khô / đá lộ rải rác bất kể độ cao.
const mhash = (i, k) => {
  let s = Math.imul(i | 0, 374761393) + Math.imul(k | 0, 668265263) + 0x9e3779b9;
  s = Math.imul(s ^ (s >>> 13), 1274126177);
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
};
function mnoise(x, z, wl, seed) {
  const a = x / wl + seed * 37.1, b = z / wl - seed * 21.7;
  const i = Math.floor(a), k = Math.floor(b);
  const tx = a - i, tz = b - k;
  const u = tx * tx * (3 - 2 * tx), v = tz * tz * (3 - 2 * tz);
  const s0 = seed * 7919;
  const n00 = mhash(i + s0, k), n10 = mhash(i + 1 + s0, k);
  const n01 = mhash(i + s0, k + 1), n11 = mhash(i + 1 + s0, k + 1);
  return (n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v;
}

/* ---------- nạp DEM (SRTM thật, 222 km) ---------- */
async function loadWorldDEM(base, progress) {
  const res = await fetch(base + 'vietnam_dem_440km.json');
  if (!res.ok) throw new Error('DEM ' + res.status);
  // Đọc stream để báo % thật (1.32 MB; mạng 3G vẫn mất vài giây).
  const total = +res.headers.get('content-length') || 1386000;
  // CHỈ lấy reader khi thực sự đọc stream — gọi getReader() rồi lại res.text() là
  // body đã bị khoá → TypeError (ảnh kiểm 2026-12-12).
  // ?nostream=1: bỏ stream. Headless --virtual-time-budget treo khi chờ reader.read().
  const useStream = !!(progress && res.body && res.body.getReader && !/[?&]nostream=1\b/.test(location.search));
  let text;
  if (useStream) {
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      progress(Math.min(99, got / total * 90));
    }
    const buf = new Uint8Array(got);
    let off = 0;
    for (const c of chunks) { buf.set(c, off); off += c.length; }
    text = new TextDecoder().decode(buf);
  } else {
    text = await res.text();
  }
  const j = JSON.parse(text);
  // Gốc (0,0) world = tâm file.
  if (progress) progress(94);
  setWorldExtent((j.N - 1) * (j.cell || 20));
  setMacroDEM(decodeDEM(j, -HALF, -HALF, 0, 0));
  // Mặt nạ sông 357 KB, cùng lưới. Không có cũng chạy (chỉ mất sông) → lỗi thì bỏ qua.
  try {
    const wr = await fetch(base + 'vietnam_water_1481.json');
    if (wr.ok) {
      const wj = await wr.json();
      const wExtent = (wj.N - 1) * wj.cell;
      setWaterMask(wj, -wExtent / 2, -wExtent / 2);
    }
  } catch (e) { console.warn('water mask:', e); }
  if (progress) progress(100);
  await new Promise((r) => setTimeout(r, 120));   // để thanh kịp chạy tới 100%
  return j;
}

/* ---------- vòng cực ---------- */
// Mật độ: ảnh kiểm 2026-12-12 cho thấy 128 góc × 26 hàng để lại mặt phẳng trơn như
// búp bê — tăng gần gấp đôi; vẫn <= ~8 draw call và +~40k tris.
const RINGS = [
  { r0: 4, r1: 3000, ang: 192, rows: 44 },      // sát camera, mịn
  { r0: 3000, r1: 10000, ang: 192, rows: 26 },  // trung
  // Dày HẲN: bản 14 hàng × 160 góc cho ô 2 km × 790 m ở 20 km → khối tuyết thành mặt
  // giấy gấp. 80 × 384 → ô ~313 m, đủ mượt ở tầm nhìn 20 km, chỉ +57k tam giác.
  { r0: 10000, r1: 40000, ang: 384, rows: 80 }, // xa
];
const FOG_NEAR = 250, FOG_FAR = 25000, FAR_PLANE = 60000;

function buildRing(ring, cx, cz) {
  const { r0, r1, ang, rows } = ring;
  const nv = (rows + 1) * ang;
  const pos = new Float32Array(nv * 3);
  const col = new Float32Array(nv * 3);
  const uv = new Float32Array(nv * 2);
  const idx = [];
  // BẢNG MÀU THEO ĐỚI CAO ĐỘ THẬT (sếp: "phủ 1 màu xanh ngọc"). Trước đây chỉ có
  // grassLo→grassHi = cùng 1 sắc xanh, nên 90 % diện tích là một màu.
  // Màu lấy theo địa hình Việt Nam: đồng bằng lúa, đồi cỏ khô, núi thông, đá vôi sáng.
  // Mốc phải theo PHÂN BỐ CAO ĐỘ THẬT của vùng nhìn (đo: 1400–1800 m chiếm 70 % khung
  // vista), không theo cảm tính — đặt tuyết ở 1300 m là biến nửa khung thành màu bạc.
  // VÙNG THẤP (0–500 m) LẤY BẢNG MÀU ẤM CỦA CHỢ TẾT — nâu gỗ, cam đất, vàng rơm, đỏ son.
  // Sếp khen chợ Tết và chê open world "xanh ô-liu lạnh"; lạnh chỉ bắt đầu từ 500 m.
  const BANDS = [
    { h: 0,    c: [0.353, 0.259, 0.149] },   // #5a4226 đất nâu ấm (đồng bằng)
    { h: 90,   c: [0.541, 0.416, 0.239] },   // #8a6a3d đất nâu sáng / đường đất
    { h: 200,  c: [0.659, 0.537, 0.290] },   // #a8894a cỏ vàng rơm
    { h: 330,  c: [0.478, 0.353, 0.208] },   // #7a5a35 đất đỏ — vạt trượt, bờ ruộng
    { h: 500,  c: [0.330, 0.310, 0.110] },   // 200–500: cỏ ấm ngả vàng, CHƯA lạnh
    { h: 750,  c: [0.180, 0.255, 0.095] },   // chuyển sang xanh ấm
    { h: 1000, c: [0.100, 0.180, 0.105] },   // 750–1000: xanh lạnh hơn
    { h: 1450, c: [0.090, 0.165, 0.090] },   // rừng kín, xanh già
    { h: 1750, c: [0.245, 0.230, 0.150] },   // cỏ núi cao ngả vàng nâu
    { h: 2050, c: [0.330, 0.320, 0.300] },   // đá lộ
  ];
  const rock = [0.52, 0.50, 0.45], snow = [0.86, 0.90, 0.99];   // đá vôi VN sáng, không phải bazan
  for (let k = 0; k <= rows; k++) {
    const t = k / rows;
    const r = r0 * Math.pow(r1 / r0, t);          // giãn theo log → gần dày, xa thưa
    for (let a = 0; a < ang; a++) {
      const th = (a / ang) * Math.PI * 2;
      const x = cx + Math.cos(th) * r, z = cz + Math.sin(th) * r;
      const y = heightAt(x, z);
      const vi = k * ang + a;
      pos[vi * 3] = x; pos[vi * 3 + 1] = y; pos[vi * 3 + 2] = z;
      uv[vi * 2] = x / 220; uv[vi * 2 + 1] = z / 220;  // vân đá 220 m/lần lặp

      const e = Math.max(4, r * 0.004);
      const slope = Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
      const real = (y - SEA) / VERT;          // cao độ thật, để ngưỡng màu không lệch theo VERT
      // Nội suy mượt giữa các đới: lấy 2 mốc kẹp real rồi lerp.
      let cr = BANDS[0].c[0], cg = BANDS[0].c[1], cb = BANDS[0].c[2];
      for (let i = 0; i < BANDS.length; i++) {
        const cur = BANDS[i];
        if (real <= cur.h || i === BANDS.length - 1) {
          const prev = i ? BANDS[i - 1] : { h: 0, c: cur.c };
          const span = Math.max(1, cur.h - prev.h);
          const t2 = clamp((real - prev.h) / span, 0, 1);
          cr = prev.c[0] + (cur.c[0] - prev.c[0]) * t2;
          cg = prev.c[1] + (cur.c[1] - prev.c[1]) * t2;
          cb = prev.c[2] + (cur.c[2] - prev.c[2]) * t2;
          break;
        }
      }
      // Nhiễu màu ±12 % theo toạ độ — địa hình thật không bao giờ phẳng một màu.
      const cn = 0.88 + 0.24 * (0.5 + 0.5 * Math.sin(x * 0.0131 + z * 0.0097)
        * Math.sin(x * 0.0029 - z * 0.0041));
      cr *= cn; cg *= cn; cb *= cn;
      // --- PHÁ MẢNG bằng nhiễu 2D, KHÔNG theo cao độ (sếp: tầm 30 m vẫn "một màu") ---
      // 1) đất trống / vết trượt: mảng nâu-đỏ, bước sóng 900 m, chuyển sắc mềm.
      const bare = clamp((mnoise(x, z, 900, 1) - 0.52) / 0.26, 0, 1);
      cr += (0.30 - cr) * bare * 0.85; cg += (0.22 - cg) * bare * 0.85; cb += (0.13 - cb) * bare * 0.85;
      // 2) cỏ khô: mảng vàng rơm, bước sóng 520 m, lệch pha với (1).
      const dry = clamp((mnoise(x, z, 520, 2) - 0.55) / 0.28, 0, 1);
      cr += (0.36 - cr) * dry * 0.70; cg += (0.32 - cg) * dry * 0.70; cb += (0.14 - cb) * dry * 0.70;
      // 3) đá lộ trên sườn THOẢI: cùng ngưỡng dốc nhưng cộng thêm mảng nhiễu 380 m.
      const rk = clamp((slope / VERT - 0.72) / 0.42, 0, 1);   // >36° bắt đầu lộ đá, >57° đá hẳn
      // Mảng đá lộ ở tầm gần dùng màu ĐẤT ĐÁ ẤM, không dùng rock[0.52] (đá vôi trắng —
      // ở 30 m nó thành mảng phấn trắng, ảnh kiểm 2026-12-12).
      const patch = clamp((mnoise(x, z, 380, 3) - 0.68) / 0.14, 0, 1) * 0.55;
      const rocky = Math.max(rk, patch);
      cr += (rock[0] - cr) * rocky; cg += (rock[1] - cg) * rocky; cb += (rock[2] - cb) * rocky;
      // vết đất đá ấm chồng lên (chỉ ở mảng nhiễu, không đụng vách dốc thật)
      cr += (0.34 - cr) * patch * 0.6; cg += (0.30 - cg) * patch * 0.6; cb += (0.24 - cb) * patch * 0.6;
      // Đẩy bão hoà: kéo mỗi kênh ra xa mức xám của nó → hết cảm giác "xanh ngọc mờ".
      const lum = (cr + cg + cb) / 3;
      cr = lum + (cr - lum) * 1.45; cg = lum + (cg - lum) * 1.45; cb = lum + (cb - lum) * 1.45;
      // Tuyết không phủ vách đứng: dốc > ~40° vẫn lộ đá, cho khối núi có vân.
      // DEM 292 m ở 20 km quá mượt → khối tuyết thành tấm trắng phẳng; thêm vân đá
      // dạng sóng để mắt đọc ra "núi" chứ không phải bức tường (0 draw call thêm).
      const snowRib = 0.5 + 0.5 * Math.sin((x * 0.021 + z * 0.017) * 3.0);
      const sn = clamp((real - 1850) / 300, 0, 1) * (1 - clamp((slope / VERT - 1.60) / 0.55, 0, 1))
               * (1 - 0.45 * clamp((snowRib - 0.55) / 0.4, 0, 1) * clamp(real / 1800, 0, 1));
      cr += (snow[0] - cr) * sn; cg += (snow[1] - cg) * sn; cb += (snow[2] - cb) * sn;
      // Sông: xanh nước, hơi sáng hơn cỏ để đọc được ở 300 m.
      const wtr = wetAt(x, z);
      if (wtr > 0.5) {
        const k = clamp((wtr - 0.5) / 0.25, 0, 1);
        cr += (0.055 - cr) * k; cg += (0.115 - cg) * k; cb += (0.165 - cb) * k;
      }
      // Vân tán rừng cho rặng xa (cây thật chỉ tới 2 km): mottled 60–220 m, tất định.
      const canopy = 0.86 + 0.28 * ((Math.sin((x * 0.071 + z * 0.053) * 2.1) * 0.5 + 0.5) * 0.6
        + (Math.sin((x * 0.031 - z * 0.067) * 1.7) * 0.5 + 0.5) * 0.4);
      const wet = real < 3 ? 0.25 : 1;
      col[vi * 3] = cr * wet * canopy; col[vi * 3 + 1] = cg * wet * canopy; col[vi * 3 + 2] = cb * wet * canopy;
    }
  }
  for (let k = 0; k < rows; k++) {
    for (let a = 0; a < ang; a++) {
      const a2 = (a + 1) % ang;
      const v00 = k * ang + a, v01 = k * ang + a2;
      const v10 = (k + 1) * ang + a, v11 = (k + 1) * ang + a2;
      // Winding NGƯỢC trước đây → normal hướng XUỐNG; với FrontSide (vừa đổi) toàn bộ
      // mặt đất bị cull, ảnh chỉ còn tấm nước đen (sếp chê 2026-12-12).
      idx.push(v00, v01, v10, v01, v11, v10);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/* ---------- cây/bụi quanh camera: ô thế giới 512 m, deterministic ---------- */
function mulberry(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6D2B79F5;
    let r = t;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
// Ô 384 m, bán kính 2 km: dày gấp ~4 lần bản trước (khoảng cách cây ~30 m → đọc ra
// RỪNG chứ không phải bãi cỏ điểm cây). Xa hơn 2 km cây chỉ còn vài pixel.
const CELL = 384, PROP_R = 2000;

function treeGeometries() {
  // Cây rừng nhiệt đới: thân thấp, tán tròn xếp tầng, dính nhau thành khối rừng liền.
  const trunk = new THREE.CylinderGeometry(0.022, 0.05, 0.34, 5, 1, true); trunk.translate(0, 0.17, 0);
  const b1 = new THREE.IcosahedronGeometry(0.34, 0); b1.scale(1.1, 1.0, 1.1); b1.translate(0, 0.60, 0);
  const b2 = new THREE.IcosahedronGeometry(0.26, 0); b2.scale(1.05, 0.95, 1.05); b2.translate(0.17, 0.84, -0.10);
  const b3 = new THREE.IcosahedronGeometry(0.23, 0); b3.scale(1.1, 0.9, 1.1); b3.translate(-0.16, 0.44, 0.14);
  // Silhouette: thân tối, tán sáng dần lên đỉnh (vertex color, 0 draw call thêm).
  return mergeParts([trunk, b1, b2, b3], [0.42, 1.0, 0.86, 0.72]);
}


// Thông: 3 nón chồng + thân trụ. Cùng cách merge để chỉ tốn 1 draw call nữa.
function pineGeometry() {
  const trunk = new THREE.CylinderGeometry(0.02, 0.04, 0.55, 4, 1, true); trunk.translate(0, 0.27, 0);
  const c1 = new THREE.ConeGeometry(0.34, 0.55, 6); c1.translate(0, 0.62, 0);
  const c2 = new THREE.ConeGeometry(0.26, 0.46, 6); c2.translate(0, 0.92, 0);
  const c3 = new THREE.ConeGeometry(0.17, 0.38, 6); c3.translate(0, 1.18, 0);
  return mergeParts([trunk, c1, c2, c3], [0.35, 0.80, 0.95, 1.0]);
}

// Gộp nhiều geometry thành 1, kèm vertex color (thân tối, tán sáng dần lên đỉnh).
function mergeParts(parts, partShade) {
  let total = 0; for (const g of parts) total += g.attributes.position.count;
  const P = new Float32Array(total * 3), Nn = new Float32Array(total * 3), C = new Float32Array(total * 3);
  const idx = []; let off = 0;
  parts.forEach((g, pi) => {
    P.set(g.attributes.position.array, off * 3);
    Nn.set(g.attributes.normal.array, off * 3);
    const shade = partShade[pi];
    const pa = g.attributes.position.array;
    let ymax = 0.9; for (let i = 1; i < pa.length; i += 3) if (pa[i] > ymax) ymax = pa[i];
    for (let i = 0; i < g.attributes.position.count; i++) {
      const y = pa[i * 3 + 1];
      const k = shade * (pi === 0 ? 1 : 0.66 + 0.34 * clamp(y / ymax, 0, 1));
      C[(off + i) * 3] = k; C[(off + i) * 3 + 1] = k; C[(off + i) * 3 + 2] = k;
    }
    const ix = g.index;
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + off);
    else for (let i = 0; i < g.attributes.position.count; i++) idx.push(i + off);
    off += g.attributes.position.count;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.setIndex(idx); out.computeBoundingSphere();
  return out;
}

export async function mountOpenWorld(host, opts) {
  const O = opts || {};
  const ui = O.ui || {};
  const demInfo = await loadWorldDEM(O.texBase || 'tex/', ui.progress);
  if (ui.loading) { ui.loading.classList.add('gone'); }

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(ratio);
  renderer.setSize(host.clientWidth || innerWidth, host.clientHeight || innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;   // như Kailash: không tonemap thì màu bệt
  host.appendChild(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';

  // MIST phải bằng MÀU SKY THỰC SỰ RENDER RA ở chân trời, không phải màu uniform.
  // Đo ảnh 1500 m: uniform c = 0x1d3550 nhưng qua tone mapping + colorspace sky ra
  // #072546, còn fog pha thẳng ra #1d3550 → dải xám ngang sáng hơn trời. Đo rồi đặt
  // MIST = #072546; đổi tonemapping/exposure thì phải đo lại.
  // Chân trời phải SÁNG hơn địa hình đã pha sương thì mới không thành băng ngang.
  // Đo ảnh: terrain có sương ở 40–60 % ra lum 56–60, trời cũ = 33 → dải sáng. Đặt sương
  // = màu chân trời MỚI (lum ~66) thì mọi khoảng cách đều ≤ trời. Trời đêm thật cũng có
  // dải sáng ở chân trời (tán xạ) — Kailash cũng vậy.
  // Sương = đúng màu chân trời, và CẢ HAI đều không tonemap nên render ra cùng một
  // mã màu. Sương tối hơn trời = ban đêm đúng nghĩa (sếp: sương đêm không được sáng hơn trời).
  const MIST = 0x0a1f33;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(MIST);
  // Sương tuyến tính tới 25 km: mép vành xa (40 km) luôn bị nuốt, không bao giờ thấy chân trời cắt.
  // Sương bắt đầu từ 3 km (trước là 250 m → cả mặt đất gần cũng bị pha sương, đọc ra 'mờ tịt').
  // far 26 km để rặng 10–20 km còn lớp lớp. Nhưng sương CHỈ ĐỦ 50–70 % ở khoảng đó thì
  // địa hình xanh trộn với sương ra SÁNG HƠN trời (đo: lum 57 vs 33) → vẫn là băng ngang.
  // near 4 km để gần không bị bạc; far giữ 26 km nhưng xem lại nếu band quay lại.
  scene.fog = new THREE.Fog(MIST, 5000, 46000);   // 46 km: khối núi 20–25 km còn đọc được (sếp yêu cầu)
  const camera = new THREE.PerspectiveCamera(58, 1, 1, FAR_PLANE);   // 58° như Kailash-ish: ít méo, chi tiết to hơn
  camera.rotation.order = 'YXZ';

  scene.add(new THREE.HemisphereLight(0x9fb4cc, 0x2a3324, 0.85));
  scene.add(new THREE.AmbientLight(0x3a4a5c, 0.55));   // tán cây phía khuất không đen tuyền
  // Trăng THẤP (cao độ ~17°): nguồn sáng nghiêng tạo mảng sáng/tối lớn trên sườn —
  // đây là thứ cho chiều sâu mạnh nhất mà 0 draw call thêm (sếp 2026-12-12).
  const sunDir = new THREE.Vector3(-0.62, 0.30, 0.72).normalize();
  const sun = new THREE.DirectionalLight(0xa8bcd8, 1.70);   // trăng — đủ mạnh để bắt khối
  sun.position.copy(sunDir).multiplyScalar(1000);
  scene.add(sun);
  // Rim + fill như winter-scene: khối núi có viền sáng, vách không bệt một màu.
  const rim = new THREE.DirectionalLight(0x9fb6d8, 0.80);
  rim.position.set(2.4, 0.55, -2.2);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x6f86a8, 0.30);
  fill.position.set(-2.6, 1.2, 2.0);
  scene.add(fill);

  // ---------- trời: gradient + SAO + NGÂN HÀ + sao băng ----------
  // Shader sao/Ngân Hà copy từ js/winter-scene.js (Kailash) — đã xử lý đúng các lỗi
  // "sao xếp hàng" (hash số nguyên thay sin) và lưới kinh–vĩ độ. Skydome GẮN camera
  // mỗi frame (position.copy(camera)) → không parallax khi bay nhanh 400 km.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(FAR_PLANE * 0.85, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      a: { value: new THREE.Color(0x04070f) },        // thiên đỉnh tối
      b: { value: new THREE.Color(0x0a1426) },
      c: { value: new THREE.Color(MIST) },            // chân trời === sương
      mw: { value: 1.45 },   // dải hẹp + halo mỏng rồi thì 1.45 đã rất rõ, không bông
      aur: { value: 0.0 },
      t: { value: 0 },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      varying vec3 vP; uniform vec3 a,b,c; uniform float mw, aur, t;
      float hash(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
      // hash số nguyên cho sao: sin-hash mất chính xác ở toạ độ ô lớn → sao xếp hàng
      // thành dải thẳng (sếp bắt ở winter-scene 2026-12-11).
      float hashA(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float starCell(vec3 d, float nAz, float nEl, float thresh, float radRad, float seed, float tt){
        float el = asin(clamp(d.y, -1.0, 1.0));
        vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.5, el / 3.14159265 + 0.5) * vec2(nAz, nEl);
        vec2 cell = floor(uv), f = fract(uv);
        vec3 k = vec3(cell, seed);
        float mag = hashA(k + 3.0);
        if (mag < thresh) return 0.0;
        vec2 rnd = vec2(hashA(k + 11.0), hashA(k + 19.0)) * 0.5 + 0.25;
        float da = (f.x - rnd.x) * (6.2831853 / nAz) * max(0.08, cos(el));
        float de = (f.y - rnd.y) * (3.14159265 / nEl);
        float cellAng = 3.14159265 / nEl;
        float rad = min(radRad, cellAng * 0.4);
        float gain = 0.6 + 0.4 * hashA(k + 29.0);
        float tw = 0.88 + 0.12 * sin(tt * (1.3 + 2.7 * hashA(k + 37.0)) + mag * 40.0);
        return smoothstep(rad * gain, 0.0, length(vec2(da, de))) * tw;
      }
      float n3(vec3 p){
        vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        float n = 0.0;
        for(int z=0;z<2;z++)for(int y=0;y<2;y++)for(int x=0;x<2;x++){
          vec3 o = vec3(float(x),float(y),float(z));
          n += (1.0-abs(o.x-f.x))*(1.0-abs(o.y-f.y))*(1.0-abs(o.z-f.z))*hash(i+o);
        }
        return n;
      }
      float fbm3(vec3 p){ float s=0.0,am=0.5; for(int k=0;k<5;k++){ s+=am*n3(p); p*=2.03; am*=0.5; } return s; }
      void main(){
        vec3 dir = normalize(vP);
        float h = dir.y*0.5+0.5;
        // h = dir.y*0.5+0.5 → đường chân trời là h=0.5. Sương cảnh = đúng màu c, nên sky
        // PHẢI giữ nguyên c suốt từ h=0 tới ~0.56; trước đây có thêm
        // mix(c, col, smoothstep(0.38,0.58,h)) làm h=0.5 chỉ còn 50 % c → trời tối hơn
        // sương đúng một dải ngay trên rặng (sếp thấy 2026-12-12). Bỏ dòng đó.
        vec3 col = mix(c, b, smoothstep(0.56,0.82,h));
        col = mix(col, a, smoothstep(0.76,0.99,h));
        // --- Ngân Hà ---
        vec3 bandN = normalize(vec3(0.62, 0.58, 0.0));
        float dist = dot(dir, bandN);
        // Dải hẹp + làn bụi tối dọc giữa. fbm chỉ được ĐIỀU CHỈNH độ sáng trong dải
        // (0.45..1.0), không được tự tạo khối sáng — nếu không nó đọc ra đám mây bông.
        float band = exp(-pow(dist * 7.5, 2.0));
        float halo = exp(-pow(dist * 3.0, 2.0)) * 0.07;   // halo mỏng: 0.16 làm thành mây
        float dustN = fbm3(vec3(dir.x * 4.0, dir.y * 9.0, dir.z * 4.0));
        float dust = smoothstep(0.30, 0.62, dustN) * exp(-pow(dist * 9.0, 2.0));
        // Tần số CAO + biên độ THẤP = hạt, không phải mây tích. Ở 4–6 octave tần số thấp
        // mắt đọc ra 'mây'; hạt mịn mới đọc ra 'dải sao dày'.
        // Cấu trúc SỢI: 2 lớp nhiễu lệch pha × một lớp hạt rất cao chỉ ăn trong lõi
        // dải. Biên độ rộng (0.35–1.15) để dải có chỗ dày chỗ thưa, không phải khối đều.
        float n1 = fbm3(dir * 55.0);
        float n2 = fbm3(dir * 97.0 + vec3(11.3, 7.1, 3.7));
        float fibre = smoothstep(0.30, 0.68, n1 * 0.55 + n2 * 0.45);
        float grainHi = fbm3(dir * 260.0);
        float core = exp(-pow(dist * 11.0, 2.0));
        float cloud = (0.35 + 0.80 * fibre) * (1.0 + 0.35 * core * (grainHi - 0.5) * 2.0);
        cloud = clamp(cloud, 0.0, 1.15);
        float bandMask = (band + halo) * (1.0 - dust * 0.85);
        vec3 mwCol = mix(vec3(0.34, 0.44, 0.72), vec3(1.00, 0.96, 0.88), band);
        col += mwCol * bandMask * cloud * 0.37 * mw;
        col += vec3(0.90,0.92,1.0) * bandMask * mw * 0.55 * starCell(dir, 1100.0, 550.0, 0.93, 0.0018, 5.0, t);
        col += vec3(0.85,0.88,1.0) * bandMask * mw * 0.20 * starCell(dir, 1700.0, 850.0, 0.93, 0.0016, 6.0, t);
        // --- Sao: 3 tầng mật độ ---
        float stars = 0.0;
        stars += starCell(dir,  520.0,  260.0, 0.980, 0.0022, 1.0, t) * 1.00;
        stars += starCell(dir,  890.0,  445.0, 0.995, 0.0017, 2.0, t) * 0.45;
        stars += starCell(dir, 1386.0,  693.0, 0.990, 0.0015, 3.0, t) * 0.18;
        stars *= smoothstep(0.46, 0.70, h) * (0.75 + 0.45 * (1.0 - abs(dist)));
        col += vec3(0.88, 0.92, 1.0) * stars;
        col += vec3(0.95, 0.96, 1.0) * smoothstep(0.50, 0.66, h) * starCell(dir, 150.0, 75.0, 0.975, 0.0045, 4.0, t);
        gl_FragColor = vec4(col, 1.0);
        // KHÔNG tonemap: three chèn fog_fragment SAU tonemapping, nên sương luôn ở dạng
        // chưa tonemap. Sky không tonemap → chân trời sky ra đúng màu uniform MIST, khớp
        // tuyệt đối với sương. Có tonemap thì trời tối hơn sương → dải ngang.
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1;
  scene.add(sky);

  /* ---------- sao băng: 2–4 vệt mỗi 15–40 s, tôn trọng reduced-motion ----------
     1 BufferGeometry LineSegments cho TOÀN BỘ vệt đang bay (tối đa 4) → 1 draw call.
     Mỗi vệt: đầu + đuôi (2 đỉnh), alpha theo material (LineBasicMaterial không có
     gradient theo đỉnh nên dùng màu đỉnh + additive blending để đuôi mờ dần). */
  const METEORS = reduced ? 0 : 4;
  const meteorGeo = new THREE.BufferGeometry();
  meteorGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(METEORS * 2 * 3), 3));
  meteorGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(METEORS * 2 * 3), 3));
  const meteorMesh = new THREE.LineSegments(meteorGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  meteorMesh.frustumCulled = false;
  meteorMesh.renderOrder = 2;
  scene.add(meteorMesh);
  const meteors = [];
  for (let i = 0; i < METEORS; i++) meteors.push({ alive: false, t: 0, next: 2 + Math.random() * 20, from: new THREE.Vector3(), dir: new THREE.Vector3() });
  const _skyR = FAR_PLANE * 0.80;
  function spawnMeteor(m) {
    const az = Math.random() * Math.PI * 2;
    const el = 0.35 + Math.random() * 0.7;                 // cao trên trời
    m.from.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    const tAz = az + (Math.random() - 0.5) * 1.2;
    const tEl = el - 0.25 - Math.random() * 0.35;
    m.dir.set(Math.cos(tAz) * Math.cos(tEl), Math.sin(tEl), Math.sin(tAz) * Math.cos(tEl)).sub(m.from).normalize();
    m.t = 0; m.alive = true;
    m.life = 0.7 + Math.random() * 0.8;
  }
  function updateMeteors(dt, elapsed) {
    if (!METEORS) return;
    const pos = meteorGeo.attributes.position.array;
    const col = meteorGeo.attributes.color.array;
    let any = false;
    for (let i = 0; i < METEORS; i++) {
      const m = meteors[i];
      if (!m.alive) {
        m.next -= dt;
        if (m.next <= 0) { spawnMeteor(m); m.next = 15 + Math.random() * 25; }
      }
      const o = i * 6;
      if (!m.alive) { for (let k = 0; k < 6; k++) { pos[o + k] = 0; col[o + k] = 0; } continue; }
      any = true;
      m.t += dt;
      const u = m.t / m.life;
      if (u >= 1) { m.alive = false; for (let k = 0; k < 6; k++) { pos[o + k] = 0; col[o + k] = 0; } continue; }
      const head = m.from.clone().addScaledVector(m.dir, u * 0.9);
      const tail = head.clone().addScaledVector(m.dir, -0.06 - Math.random() * 0.001);
      // gắn vào camera (skydome): vị trí tương đối quanh mắt
      pos[o] = px + head.x * _skyR; pos[o + 1] = py + head.y * _skyR; pos[o + 2] = pz + head.z * _skyR;
      pos[o + 3] = px + tail.x * _skyR; pos[o + 4] = py + tail.y * _skyR; pos[o + 5] = pz + tail.z * _skyR;
      const a = Math.sin(Math.PI * u);                  // mờ dần hai đầu
      col[o] = 1.0 * a; col[o + 1] = 0.95 * a; col[o + 2] = 0.85 * a;
      col[o + 3] = 0.35 * a; col[o + 4] = 0.4 * a; col[o + 5] = 0.5 * a;
    }
    meteorGeo.attributes.position.needsUpdate = true;
    meteorGeo.attributes.color.needsUpdate = true;
  }

  // MeshStandardMaterial như Kailash (roughness/metalness ăn sáng đúng), FrontSide để
  // khỏi tốn 2× fillrate và khỏi sai normal.
  // Vân đá: tái dùng rock030_normal.jpg của Kailash — 1 texture, không thêm file.
  const nrm = new THREE.TextureLoader().load((O.texBase || 'tex/') + 'rock030_normal.jpg');
  nrm.wrapS = nrm.wrapT = THREE.RepeatWrapping;
  // Không dùng rock030_color làm map: nó nhân vào vertexColors → tối đi 4–5 lần.
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.92, metalness: 0,
    normalMap: nrm, normalScale: new THREE.Vector2(0.55, 0.55),
  });
  const ringMeshes = RINGS.map((r) => {
    const m = new THREE.Mesh(buildRing(r, 0, 0), terrainMat);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });

  // Nước: một tấm phẳng ở mực SEA, CHỈ phủ tới vành địa hình xa nhất (40 km).
  // Phủ cả 432 km thì khi bay cao sẽ thấy "đại dương" vô tận vì ngoài vành không có
  // đất vẽ (ảnh kiểm 2026-12-12). Ngoài 40 km sương đã đục hoàn toàn.
  {
    const WR = RINGS[RINGS.length - 1].r1 * 1.02;
    const w = new THREE.Mesh(
      new THREE.PlaneGeometry(WR * 2, WR * 2, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x0a1216, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.92 })
    );
    w.rotation.x = -Math.PI / 2;
    w.position.y = SEA;
    scene.add(w);
  }

  /* ---------- props: cây + bụi, gom theo ô 512 m quanh camera ---------- */
  const treeGeo = treeGeometries();
  const bushGeo = new THREE.IcosahedronGeometry(0.5, 0); bushGeo.scale(1.1, 0.85, 1.1); bushGeo.translate(0, 0.30, 0);
  const CAP_TREES = 18000, CAP_BUSH = 11000;
  const leafMat = () => new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true });
  // Thông là InstancedMesh RIÊNG (hình khác, không chung geometry) → +1 draw call.
  const pineGeo = pineGeometry();
  const CAP_PINE = 9000;
  const trees = new THREE.InstancedMesh(treeGeo, leafMat(), CAP_TREES);
  const pines = new THREE.InstancedMesh(pineGeo, leafMat(), CAP_PINE);
  const bushes = new THREE.InstancedMesh(bushGeo, leafMat(), CAP_BUSH);
  for (const m of [trees, pines, bushes]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(m);
  }
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const _m4 = new THREE.Matrix4();
  const _p = new THREE.Vector3();

  function cellProps(ix, iz) {
    const rng = mulberry((ix * 73856093) ^ (iz * 19349663) ^ 0x9e3779b9);
    const x0 = (ix - 0.5) * CELL, z0 = (iz - 0.5) * CELL;
    const list = [];
    const want = 190;
    for (let k = 0; k < want * 4 && list.length < want; k++) {
      const x = x0 + 6 + rng() * (CELL - 12);
      const z = z0 + 6 + rng() * (CELL - 12);
      const h = heightAt(x, z);
      if (h < SEA + 1.5 || h > 1700) continue;               // dưới nước / trên đường cây
      if (wetAt(x, z) > 0.25) continue;                      // không trồng cây dưới sông
      const e = 4;
      const slope = Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
      if (slope > 1.4) continue;                             // vách đá trần
      if (fbmLocal(x, z) < 0.12) continue;                   // chỉ ~12% bãi trống: rừng kín
      const s = 6 + rng() * 7;
      // Loại cây theo đới cao độ thật: thông chiếm núi thấp–trung (400–1700 m),
      // cây lá rộng giữ đồi thấp. Cả hai đều là instance nên chỉ +1 draw call.
      const real = h / VERT;
      const pine = real > 420 && rng() < clamp((real - 420) / 700, 0, 0.85);
      list.push({ x, z, y: propGroundY(x, z, 0.35), s, rot: rng() * 6.283, tint: rng(), pine, bush: !pine && rng() < 0.75 });
    }
    return list;
  }
  // nhiễu riêng cho lô rừng (không phụ thuộc module terrain để giữ nhanh)
  function fbmLocal(x, z) {
    const n = (a, b) => {
      const xi = Math.floor(a), zi = Math.floor(b);
      const xf = a - xi, zf = b - zi;
      const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
      const h = (i, k) => { let s = i * 374761393 + k * 668265263; s = (s ^ (s >> 13)) * 1274126177; return ((s ^ (s >> 16)) >>> 0) / 4294967295; };
      const a1 = h(xi, zi), b1 = h(xi + 1, zi), c1 = h(xi, zi + 1), d1 = h(xi + 1, zi + 1);
      return a1 * (1 - u) * (1 - v) + b1 * u * (1 - v) + c1 * (1 - u) * v + d1 * u * v;
    };
    return (n(x / 300, z / 300) * 0.6 + n(x / 90 + 7, z / 90 + 3) * 0.4);
  }

  const propCells = new Map();
  let propsDirty = true;

  function updateProps(cx, cz) {
    const ax = Math.round(cx / CELL), az = Math.round(cz / CELL);
    const rad = Math.ceil(PROP_R / CELL);
    const want = new Set();
    for (let dz = -rad; dz <= rad; dz++) {
      for (let dx = -rad; dx <= rad; dx++) {
        if ((dx * dx + dz * dz) * CELL * CELL > PROP_R * PROP_R) continue;
        want.add((ax + dx) + ',' + (az + dz));
      }
    }
    let changed = false;
    for (const k of propCells.keys()) if (!want.has(k)) { propCells.delete(k); changed = true; }
    for (const k of want) {
      if (propCells.has(k)) continue;
      const [ix, iz] = k.split(',').map(Number);
      propCells.set(k, cellProps(ix, iz));
      changed = true;
    }
    if (changed) propsDirty = true;
  }

  function rebuildProps() {
    let ti = 0, pi = 0, bi = 0;
    for (const list of propCells.values()) {
      for (const c of list) {
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, c.rot, 0);
        dummy.scale.setScalar(c.s);
        dummy.updateMatrix();
        if (c.pine) {
          if (pi < CAP_PINE) {
            pines.setMatrixAt(pi, dummy.matrix);
            col.setHex(0x5c8452).offsetHSL((c.tint - 0.5) * 0.03, (c.tint - 0.5) * 0.10, (c.tint - 0.5) * 0.14);
            pines.setColorAt(pi, col);
            pi++;
          }
        } else if (ti < CAP_TREES) {
          trees.setMatrixAt(ti, dummy.matrix);
          col.setHex(0x7d9c58).offsetHSL((c.tint - 0.5) * 0.06, (c.tint - 0.5) * 0.16, (c.tint - 0.5) * 0.22);
          trees.setColorAt(ti, col);
          ti++;
        }
        if (c.bush && bi < CAP_BUSH) {
          dummy.position.y = propGroundY(c.x + 3, c.z + 2, 0.25);
          dummy.scale.setScalar(c.s * 0.22);
          dummy.updateMatrix();
          bushes.setMatrixAt(bi, dummy.matrix);
          col.setHex(0x8aa863);
          bushes.setColorAt(bi, col);
          bi++;
        }
      }
    }
    trees.count = ti; pines.count = pi; bushes.count = bi;
    for (const m of [trees, pines, bushes]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    propsDirty = false;
  }

  /* ---------- người chơi / camera ---------- */
  let px = 0, pz = 0, py = heightAt(0, 0) + 30;
  let yaw = 0.7, pitch = -0.06;
  let vel = new THREE.Vector3();          // smoothing
  let speedMul = 100;                     // m/s, mặc định 100
  let auto = false, autoT = 0;
  const EYE_MIN = 3;                      // không chui dưới đất khi bay thấp
  let fovTarget = 58;
  let lastCX = 1e9, lastCZ = 1e9;

  // Đường auto: vòng tròn lớn bán kính 18 km quanh gốc, cao độ theo terrain + sóng nhẹ.
  // (P1: path cố định; P2 thay bằng waypoint đỉnh/thung lũng theo biome.)
  function autoPose(t) {
    const R = 18000, a = t * 0.011;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    return {
      x, z,
      y: Math.max(heightAt(x, z) + 900, SEA + 600),
      yaw: Math.atan2(-Math.sin(a + 0.02), -Math.cos(a + 0.02)) + Math.PI * 0.5,
      pitch: -0.18,
    };
  }

  /* ---------- input ---------- */
  const keys = Object.create(null);
  let jx = 0, jy = 0, lift = 0;
  let stickId = null, lookId = null, lookX = 0, lookY = 0;
  const stick = ui.stick || null, knob = ui.knob || null;
  const R = 48;
  function showStick(on, x, y) {
    if (!stick) return;
    stick.style.display = on ? 'block' : 'none';
    if (on) { stick.style.left = x + 'px'; stick.style.top = y + 'px'; }
    if (knob) knob.style.transform = 'translate(-50%,-50%)';
  }
  function onDown(e) {
    if (orbitMode) return;
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.5 && stickId === null) {
      stickId = e.pointerId; lookX = e.clientX; lookY = e.clientY;
      showStick(true, e.clientX, e.clientY);
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* cũ */ }
    } else if (lookId === null) {
      lookId = e.pointerId; lookX = e.clientX; lookY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* cũ */ }
    }
  }
  function onMove(e) {
    if (orbitMode) return;
    if (e.pointerId === stickId) {
      let dx = e.clientX - lookX, dy = e.clientY - lookY;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      jx = dx / R; jy = -dy / R;
      if (knob) knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    } else if (e.pointerId === lookId) {
      if (auto) { auto = false; syncAutoCtl(); }     // cầm lái là thoát auto, không giật
      yaw -= (e.clientX - lookX) * 0.0032;
      pitch = clamp(pitch - (e.clientY - lookY) * 0.0028, -1.3, 1.3);
      lookX = e.clientX; lookY = e.clientY;
    }
  }
  function onUp(e) {
    if (e.pointerId === stickId) { stickId = null; jx = 0; jy = 0; showStick(false); }
    if (e.pointerId === lookId) lookId = null;
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    if (orbitMode) return;                 // để OrbitControls lo zoomToCursor
    e.preventDefault();
    speedMul = clamp(speedMul * (e.deltaY < 0 ? 1.25 : 0.8), 10, 8000);
    updateHud();
  }, { passive: false });

  /* ---------- chế độ XEM: OrbitControls (cùng bộ tham số chợ Tết) ---------- */
  // Bay là mặc định; Xem cho phép xoay quanh điểm nhìn + zoom theo con trỏ — thứ mà
  // free-fly tự viết không có (sếp yêu cầu 2026-12-12).
  let ctl = null, orbitMode = false;
  async function setOrbit(on) {
    if (on === orbitMode) return;
    orbitMode = on;
    if (on) {
      try {
        if (!ctl) {
          const mod = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js');
          ctl = new mod.OrbitControls(camera, canvas);
          ctl.enableDamping = true; ctl.dampingFactor = 0.055;
          ctl.rotateSpeed = 0.55; ctl.zoomSpeed = 0.85;
          ctl.zoomToCursor = true;
          ctl.minDistance = 60; ctl.maxDistance = 9000;
          ctl.minPolarAngle = 0.18; ctl.maxPolarAngle = Math.PI / 2.04;
          ctl.screenSpacePanning = true;
        }
        // target = điểm trước mặt 1.2 km, ngang tầm mắt → orbit quanh khối núi đang nhìn.
        const d = 1200;
        ctl.target.set(px - Math.sin(yaw) * d, py - 200, pz - Math.cos(yaw) * d);
        ctl.enabled = true;
        ctl.update();
      } catch (err) { console.warn('OrbitControls:', err); orbitMode = false; }
    } else if (ctl) {
      ctl.enabled = false;
      // trả vị trí/góc về free-fly để không giật khi chuyển lại
      py = camera.position.y;
      px = camera.position.x; pz = camera.position.z;
      yaw = camera.rotation.y; pitch = clamp(camera.rotation.x, -1.3, 1.3);
      vel.set(0, 0, 0);
      lastCX = 1e9; lastCZ = 1e9;
    }
    syncOrbitCtl();
  }

  const onKey = (e, down) => {
    keys[e.code] = down;
    if (down && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault();
    if (down && e.code === 'KeyT') { auto = !auto; syncAutoCtl(); }
  };
  const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false);
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);

  /* ---------- HUD ---------- */
  const speedEl = ui.speed || null;
  const autoBtn = ui.auto || null;
  function updateHud() {
    if (speedEl) speedEl.textContent = '×' + (speedMul >= 1000 ? (speedMul / 1000) + 'k' : speedMul) + ' m/s';
  }
  function syncAutoCtl() {
    if (autoBtn) {
      autoBtn.textContent = auto ? 'Auto: BẬT' : 'Auto: TẮT';
      autoBtn.classList.toggle('on', auto);
    }
  }
  function setAuto(on) { auto = !!on; syncAutoCtl(); }
  const orbitBtn = ui.orbit || null;
  function syncOrbitCtl() {
    if (orbitBtn) {
      orbitBtn.textContent = orbitMode ? 'Xem: BẬT' : 'Xem: TẮT';
      orbitBtn.classList.toggle('on', orbitMode);
    }
  }
  if (orbitBtn) orbitBtn.addEventListener('click', () => setOrbit(!orbitMode));
  if (autoBtn) autoBtn.addEventListener('click', () => setAuto(!auto));
  if (ui.speedDown) ui.speedDown.addEventListener('click', () => { speedMul = clamp(speedMul / 10, 10, 8000); updateHud(); });
  if (ui.speedUp) ui.speedUp.addEventListener('click', () => { speedMul = clamp(speedMul * 10, 10, 8000); updateHud(); });
  updateHud();
  syncAutoCtl();

  /* ---------- resize ---------- */
  function resize() {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.fov = (camera.aspect < 1 ? 70 : 58) + (fovTarget - 58);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // khởi tạo vòng + prop
  function recenter(cx, cz) {
    for (let i = 0; i < RINGS.length; i++) {
      ringMeshes[i].geometry.dispose();
      ringMeshes[i].geometry = buildRing(RINGS[i], cx, cz);
    }
    lastCX = cx; lastCZ = cz;
  }
  recenter(px, pz);
  updateProps(px, pz);
  rebuildProps();

  /* ---------- vòng lặp ---------- */
  const clock = new THREE.Clock();
  let raf = 0, running = true, elapsed = 0, propsT = 0, hudT = 0;
  const samples = [];
  let p95 = 0, lowered = false;
  const perfEl = ui.perf || null;
  const _fwd = new THREE.Vector3(), _right = new THREE.Vector3();

  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    if (orbitMode) {
      // Xem: OrbitControls tự lo camera (damping). Chỉ cần đồng bộ px/pz để vòng địa
      // hình + prop bám theo camera, và giữ skydome gắn camera.
      ctl.update();
      px = camera.position.x; pz = camera.position.z; py = camera.position.y;
      const movedSq0 = (px - lastCX) ** 2 + (pz - lastCZ) ** 2;
      if (movedSq0 > 1500 * 1500) recenter(px, pz);
      propsT += dt;
      if (propsT > 0.6) { propsT = 0; updateProps(px, pz); }
      if (propsDirty) rebuildProps();
      sky.position.copy(camera.position);
      sky.material.uniforms.t.value = elapsed;
      updateMeteors(dt, elapsed);
      renderer.render(scene, camera);
      return;
    }
    // --- chế độ auto: chạy theo path, mượt tuyệt đối (không phụ thuộc input) ---
    if (auto) {
      autoT += dt;
      const p = autoPose(autoT);
      // smoothing nội suy về pose path (tránh giật khi bật)
      const k = Math.min(1, dt * 1.6);
      px += (p.x - px) * k; pz += (p.z - pz) * k; py += (p.y - py) * k;
      let dy = p.yaw - yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      yaw += dy * k; pitch += (p.pitch - pitch) * k;
      vel.set(0, 0, 0);
    } else {
      // --- free-fly ---
      const boost = keys.ShiftLeft || keys.ShiftRight ? 6 : 1;
      const sp = speedMul * boost;
      let mf = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + jy;
      let ms = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + jx;
      let mv = (keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0) + lift;
      const mag = Math.hypot(mf, ms, mv);
      if (mag > 1) { mf /= mag; ms /= mag; mv /= mag; }
      // hướng bay = hướng nhìn (pitch ảnh hưởng độ cao) + trục lên
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp2 = Math.sin(pitch);
      const fx = -sy * cp, fy = sp2, fz = -cy * cp;
      const rx = cy, rz = -sy;
      const tvx = (fx * mf + rx * ms) * sp;
      const tvy = (fy * mf + mv) * sp;
      const tvz = (fz * mf + rz * ms) * sp;
      // velocity smoothing: tăng tốc/giảm tốc mượt, không giật
      const vk = Math.min(1, dt * 6);
      vel.x += (tvx - vel.x) * vk;
      vel.y += (tvy - vel.y) * vk;
      vel.z += (tvz - vel.z) * vk;
      px += vel.x * dt; py += vel.y * dt; pz += vel.z * dt;
      // chặn xuyên đất: giữ mắt trên mặt đất
      const g = heightAt(px, pz) + EYE_MIN;
      if (py < g) { py = g; if (vel.y < 0) vel.y = 0; }
      px = clamp(px, -HALF + 500, HALF - 500);
      pz = clamp(pz, -HALF + 500, HALF - 500);
    }

    // FOV theo tốc độ thực: nhanh → rộng hơn (cảm giác tốc độ), mượt bằng dt
    const vmag = auto ? 0 : Math.hypot(vel.x, vel.y, vel.z);
    fovTarget = 58 + clamp(vmag / 60, 0, 20);
    camera.fov = (camera.aspect < 1 ? 70 : 58) + (fovTarget - 58);
    camera.updateProjectionMatrix();

    camera.position.set(px, py, pz);
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
    sky.position.copy(camera.position);
    sky.material.uniforms.t.value = elapsed;
    updateMeteors(dt, elapsed);

    // dời vòng + prop khi bay xa (rebuild vòng chỉ khi >1.5 km: đổi đỉnh dưới chân ít thấy)
    const movedSq = (px - lastCX) ** 2 + (pz - lastCZ) ** 2;
    if (movedSq > 1500 * 1500) recenter(px, pz);
    propsT += dt;
    if (propsT > 0.6) { propsT = 0; updateProps(px, pz); }
    if (propsDirty) rebuildProps();

    renderer.render(scene, camera);

    samples.push(dt);
    if (samples.length > 120) samples.shift();
    hudT += dt;
    if (hudT > 0.5) {
      hudT = 0;
      const s = samples.slice().sort((a, b) => a - b);
      p95 = s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] * 1000 : 0;
      // Hạ pixelRatio chậm rãi: 1.5 → 1.25 (KHÔNG nhảy về 1.0), và chỉ khi p95 > 32 ms
      // — hạ về 1.0 làm cảnh mờ hẳn trên máy mạnh (sếp chê 2026-12-12).
      if (!lowered && p95 > 32 && samples.length === 120 && ratio > 1.25) {
        lowered = true; ratio = 1.25; renderer.setPixelRatio(ratio); resize();
      }
      if (perfEl) {
        const i = renderer.info.render;
        perfEl.textContent = (1000 / (s.reduce((a, b) => a + b, 0) / (s.length || 1))).toFixed(0) + ' fps · p95 ' +
          p95.toFixed(1) + ' ms · ' + (i.triangles / 1000).toFixed(0) + 'k tris · ' + i.calls + ' calls · ' +
          Math.round(py) + ' m · ' + (auto ? 'AUTO' : 'FREE') + ' ×' + speedMul;
      }
    }
  }
  raf = requestAnimationFrame(frame);

  /* ---------- API ---------- */
  function stats() {
    const i = renderer.info.render;
    return {
      tris: i.triangles, calls: i.calls,
      props: trees.count + pines.count + bushes.count, dem: demInfo && demInfo.N,
      extentKm: Math.round(WORLD / 1000),
      p95, ratio, auto, speed: speedMul,
      pos: { x: Math.round(px), y: Math.round(py), z: Math.round(pz) },
    };
  }
  function setPose(x, z, y2, p2, y3) {
    px = x; pz = z; if (y3 !== undefined) py = y3; else py = Math.max(heightAt(x, z) + 30, SEA + 40);
    if (y2 !== undefined) yaw = y2;
    if (p2 !== undefined) pitch = p2;
    auto = false; syncAutoCtl();
    vel.set(0, 0, 0);
    recenter(px, pz); updateProps(px, pz); rebuildProps();
  }
  function dispose() {
    running = false; cancelAnimationFrame(raf);
    if (ctl) ctl.dispose();
    removeEventListener('keydown', kd); removeEventListener('keyup', ku);
    ro.disconnect();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
    renderer.dispose();
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }

  return { dispose, stats, setPose, setAuto, heightAt, SEA, camera, renderer };
}
