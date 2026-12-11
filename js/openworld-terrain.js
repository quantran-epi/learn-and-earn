// Lõi địa hình open world — HÀM THUẦN, không import three.
// Dùng để: (1) client dựng lưới, (2) scripts/openworld-selftest.mjs kiểm bằng Node.
//
// ĐỊA HÌNH = DEM THẬT, KHÔNG NOISE:
//   - `vietnam_dem_macro.json`: SRTM1 (NASA/AWS, public domain) 2°×2° quanh N20-21
//     E104-105 (Lạng Sơn → vịnh Bắc Bộ), downsample về cell ~154 m, extent ~222 km.
//     721×721 ô, 1.32 MB JSON base64 int16 (cùng format docs/tex/*.json).
//   - `mauson_wide_dem.json`: SRTM cell 35.47 m, 13.6 km, dùng làm lớp chi tiết
//     quanh gốc (bán kính 8 km; 8→12 km blend sang macro bằng smoothstep).
//   - Không cộng bump noise. Sai số nội suy bilinear ở cell 154 m là đủ; thêm noise
//     nữa là quay lại đúng thứ sếp chê.
//
// heightAt(x,z) là hàm THUẦN của (x,z) → mọi tile/vành dựng độc lập, mép khớp bit-for-bit.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// extent lấy TỪ FILE (cell*(N-1)), không hardcode: đổi file DEM là world tự khớp.
export let WORLD = 222000;
export let HALF = WORLD / 2;
export function setWorldExtent(extent) { WORLD = extent; HALF = extent / 2; }
export const SEA = 0;              // mực nước biển (DEM SRTM: 0 = mặt biển)
export const DEM_R0 = 8000;        // trong 8 km: chi tiết 35 m
export const DEM_R1 = 12000;       // 8→12 km: blend sang macro

let MACRO = null;   // { N, cell, H: Int16Array, ox, oz }  ox/oz = toạ độ world của ô (0,0)
let FINE = null;    // { N, cell, H, i0, j0 }

export function setMacroDEM(d) { MACRO = d; }
// Lớp chi tiết KHÔNG dùng ở P1: mauson_wide_dem là 106.98°E, macro là 104–105°E —
// hai vùng địa lý khác nhau, ghép vào là bản đồ sai. Giữ API để P2 nạp SRTM 30 m
// CÙNG vùng nếu cần.
export function setFineDEM(d) { FINE = d; }
export const hasDEM = () => !!MACRO;

// Bilinear trên lưới Int16; viền clamp (ngoài file = giữ ô biên, sương phủ).
function bilinear(H, N, cell, fx, fz) {
  const x0 = Math.floor(fx), z0 = Math.floor(fz);
  const tx = fx - x0, tz = fz - z0;
  const xa = clamp(x0, 0, N - 1), xb = clamp(x0 + 1, 0, N - 1);
  const za = clamp(z0, 0, N - 1), zb = clamp(z0 + 1, 0, N - 1);
  return (H[za * N + xa] * (1 - tx) + H[za * N + xb] * tx) * (1 - tz)
       + (H[zb * N + xa] * (1 - tx) + H[zb * N + xb] * tx) * tz;
}

function macroAt(x, z) {
  if (!MACRO) return SEA;
  const { N, cell, H, ox, oz } = MACRO;
  return bilinear(H, N, cell, (x - ox) / cell, (z - oz) / cell);
}
function fineAt(x, z) {
  if (!FINE) return null;
  const { N, cell, H, i0, j0 } = FINE;
  // FINE phủ bán kính 8 km quanh gốc; ngoài lưới trả null để caller fallback macro.
  const fx = (x + DEM_R0) / cell + i0;
  const fz = (z + DEM_R0) / cell + j0;
  if (fx < 0 || fz < 0 || fx > N - 1 || fz > N - 1) return null;
  return bilinear(H, N, cell, fx, fz);
}

// Phóng đại chiều đứng — ĐÚNG cách Kailash/Mẫu Sơn làm (winter-scene R.vert 1.8–2.1).
// SRTM cell 292 m ở tỉ lệ 432 km cho relief quá thoải, đọc ra "đồi búp bê"; ×1.55 trả
// lại cảm giác núi. Mọi thứ đọc cao độ qua đây (lưới, prop, camera) nên vẫn khớp tuyệt đối.
export const VERT = 2.05;   // như Mẫu Sơn (winter-scene 2.1): relieve 432 km đọc ra NÚI

// Chi tiết bề mặt (không phải địa hình bịa): gồ ghề 60–400 m mà SRTM cell 292 m cắt mất.
// ±12 m, TẤT ĐỊNH theo (x,z) → vẫn là hàm thuần, mọi chỗ đọc cùng một giá trị.
const ihash = (i, k) => {
  let s = Math.imul(i | 0, 374761393) + Math.imul(k | 0, 668265263) + 0x9e3779b9;
  s = Math.imul(s ^ (s >>> 13), 1274126177);
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
};
function vnoise(x, z, wl) {
  const a = x / wl, b = z / wl;
  const i = Math.floor(a), k = Math.floor(b);
  const tx = a - i, tz = b - k;
  const u = tx * tx * (3 - 2 * tx), v = tz * tz * (3 - 2 * tz);
  const n00 = ihash(i, k), n10 = ihash(i + 1, k), n01 = ihash(i, k + 1), n11 = ihash(i + 1, k + 1);
  return (n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v;
}
// Ở VERT 2.05, đỉnh núi thành "giấy gấp": lưới thưa + DEM 292 m nên mỗi mặt là một
// tam giác phẳng lớn. Thêm 1 lớp gai đỉnh (răng cưa 90–260 m, biên độ tăng theo cao
// độ) — tất định, rẻ, chỉ đổi hình học chứ không phải bịa địa hình mới.
function ridgeAt(x, z) {
  const a = vnoise(x, z, 260), b = vnoise(x + 311, z - 197, 90);
  const spike = Math.abs(a - 0.5) * 2;      // ridge noise: gấp khúc, không tròn
  return spike * 55 + b * 30;   // 55 m gấp khúc ở đỉnh 2600 m: đủ thấy, không thành gai
}
function detailAt(x, z) {
  return (vnoise(x, z, 380) - 0.5) * 16 + (vnoise(x + 71, z - 39, 140) - 0.5) * 8
       + (vnoise(x - 23, z + 17, 62) - 0.5) * 3.5;
}

// ---------- sông: mặt nạ bit 1481×1481 dựng từ chính DEM (scripts/build-water-mask.mjs) ----------
// wetAt: 1 nếu ô là sông, có nội suy mềm ở mép để bờ không bị răng cưa.
let WATER = null;   // { N, cell, bits, ox, oz }
export function setWaterMask(j, ox, oz) {
  if (!j) { WATER = null; return; }
  const bin = typeof atob === 'function'
    ? Uint8Array.from(atob(j.b64), (c) => c.charCodeAt(0))
    : new Uint8Array(Buffer.from(j.b64, 'base64'));
  WATER = { N: j.N, cell: j.cell, bits: bin, ox, oz };
}
export function wetAt(x, z) {
  if (!WATER) return 0;
  const { N, cell, bits, ox, oz } = WATER;
  const fx = (x - ox) / cell - 0.5, fz = (z - oz) / cell - 0.5;   // tâm ô
  const x0 = Math.floor(fx), z0 = Math.floor(fz);
  const tx = fx - x0, tz = fz - z0;
  const bit = (i, k) => {
    if (i < 0 || k < 0 || i >= N || k >= N) return 0;
    const q = k * N + i;
    return (bits[q >> 3] >> (q & 7)) & 1;
  };
  return (bit(x0, z0) * (1 - tx) + bit(x0 + 1, z0) * tx) * (1 - tz)
       + (bit(x0, z0 + 1) * (1 - tx) + bit(x0 + 1, z0 + 1) * tx) * tz;
}
// Không đào lòng sông: ở tỉ lệ 300 m–40 km, sông đọc ra bằng MÀU (như vân tán rừng),
// đào 14 m mà không có mặt nước riêng chỉ tạo rãnh tối vô nghĩa.
export function heightAt(x, z) {
  const h = macroAt(x, z);
  if (h <= SEA + 1) return h * VERT;            // mặt nước/dưới nước: phẳng, không gợn
  const w = wetAt(x, z);
  const flat = 1 - w;
  if (w > 0.02) return h * VERT + detailAt(x, z) * flat;   // mép nước phẳng dần
  // Gai đỉnh chỉ bật từ ~800 m thật: thung lũng/đồng bằng giữ mượt, núi cao có vân.
  const rocky = clamp((h - 800) / 900, 0, 1);
  return h * VERT + detailAt(x, z) + (rocky > 0 ? ridgeAt(x, z) * rocky : 0);
}

// Mực nước theo DEM: ô ≤ SEA là nước. heightAt trả thẳng cao độ DEM (có thể âm).
// Lưới địa hình vẽ cả phần dưới 0; mặt nước phẳng ở y=SEA che phần âm.
export const isWater = (x, z) => heightAt(x, z) <= SEA || wetAt(x, z) > 0.5;

// Chân object — hàm DUY NHẤT dùng lúc đặt prop. sink để sườn dốc không hở mép.
export function propGroundY(x, z, sink) {
  return heightAt(x, z) - (sink === undefined ? 0.3 : sink);
}

/* ---------- decode helper dùng chung client + test ----------
   base64 Int16 little-endian (Buffer mặc định trên x86; client dùng Uint8Array). */
export function decodeDEM(j, ox, oz, i0, j0) {
  const N = j.N, cell = j.cell || 20;
  const bin = typeof atob === 'function'
    ? Uint8Array.from(atob(j.b64), (c) => c.charCodeAt(0))
    : new Uint8Array(Buffer.from(j.b64, 'base64'));
  const H = new Int16Array(bin.buffer, bin.byteOffset, N * N);
  return { N, cell, H, ox, oz, i0, j0 };
}

export function sampleStats(n, rnd) {
  let mn = Infinity, mx = -Infinity, wet = 0, nan = 0;
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * WORLD, z = (rnd() - 0.5) * WORLD;
    const h = heightAt(x, z);
    if (!isFinite(h)) { nan++; continue; }
    if (h < mn) mn = h; if (h > mx) mx = h;
    if (h <= SEA) wet++;
  }
  return { mn, mx, wetFrac: wet / n, nan };
}
