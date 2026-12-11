// Build DEM JSON cho open world từ SRTM .hgt (AWS Terrain Tiles, public domain).
// Chạy 1 lần ở máy, KHÔNG chạy trên CI: input .hgt không nằm trong repo.
//
//   node scripts/build-world-dem.mjs /tmp/N20E104.hgt /tmp/N20E105.hgt /tmp/N21E104.hgt /tmp/N21E105.hgt
//
// Output: docs/tex/vietnam_dem_macro.json — format giống docs/tex/*.json hiện có
// (Int16 base64 + N + cell), để code đọc dùng lại nguyên si.
//
// 2°×2° (2 tile lat × 2 tile lon), downsample 4× → 1801×1801, cell ≈ 0.000278° ≈ 30.9 m
// ... thô quá để commit. Ta xuống mức 300 m: lấy mỗi 10 mẫu → 601×601, ~0.7 MB base64.
import { readFileSync, writeFileSync } from 'node:fs';

const files = process.argv.slice(2);
if (!files.length) { console.error('cần đường dẫn .hgt'); process.exit(1); }

const HGT = 3601;            // SRTM 1-arc-second: 3601×3601
const STEP = 10;             // downsample 10× → ~300 m
const OUT_N = 601;           // (3601-1)/10*... = 360 per tile → 2 tiles = 721? xem dưới
// 2 tile lat: 7200 mẫu gốc (0..3600 + 0..3600, bỏ dòng trùng ở biên) = 7201
// downsample 10× → 721 điểm. Dùng 721×721, cell = 3600*30.87/720 ≈ 154 m.
const FULL = 7201;
const N = 721;

const tiles = new Map();
for (const f of files) {
  const m = /N(\d{2})E(\d{3})\.hgt$/.exec(f);
  if (!m) { console.error('tên file không phải NxxExxx.hgt: ' + f); process.exit(1); }
  tiles.set(m[1] + m[2], readFileSync(f));
}

// Đọc 1 điểm theo (latIdx, lonIdx) toàn cục: 0..7200. Tile gốc 3601, chồng 1 dòng/cột biên.
function raw(gi, gj) {
  const lat0 = 21 - Math.floor(gi / 3600);        // bắt đầu từ N21 (bắc nhất)
  const lon0 = 104 + Math.floor(gj / 3600);
  const t = tiles.get(lat0 + '' + String(lon0).padStart(3, '0'));
  if (!t) return null;
  const i = gi % 3600, j = gj % 3600;             // trong tile
  // .hgt: dòng 0 = bắc nhất; chồng biên: hàng 0 của tile nam = hàng 3600 của tile bắc
  const li = i === 0 ? 0 : i;
  return t.readInt16BE((li * HGT + j) * 2);
}

const out = new Int16Array(N * N);
for (let r = 0; r < N; r++) {
  for (let c = 0; c < N; c++) {
    const gi = Math.min(FULL - 1, r * STEP);
    const gj = Math.min(FULL - 1, c * STEP);
    let v = raw(gi, gj);
    if (v === null || v === -32768) v = 0;        // void / ngoài phủ → 0 (biển)
    out[r * N + c] = v;
  }
}

// Thống kê
let mn = 32767, mx = -32768, wet = 0;
for (let k = 0; k < out.length; k++) {
  const v = out[k];
  if (v < mn) mn = v; if (v > mx) mx = v;
  if (v <= 0) wet++;
}

const b64 = Buffer.from(out.buffer).toString('base64');
const json = JSON.stringify({
  // 2°×2° quanh N20-21 E104-105 (Lạng Sơn → vịnh Bắc Bộ), cell ~154 m
  N, cell: 308, src: 'SRTM1 via AWS Terrain Tiles', lat: 20, lon: 104, extent: 222,
  b64,
});
writeFileSync(new URL('../docs/tex/vietnam_dem_macro.json', import.meta.url), json);

console.log(JSON.stringify({
  points: N * N, min: mn, max: mx, wetPct: +(wet / out.length * 100).toFixed(1),
  cellM: 308, extentKm: 222,
  jsonMB: +(json.length / 1048576).toFixed(2),
}, null, 2));
