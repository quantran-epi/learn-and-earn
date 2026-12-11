// Build DEM macro 4°×4° (~444 km, cell 300 m) cho open world.
// Nguồn: AWS Terrain Tiles (terrarium, CC0, không cần key) — cùng nguồn với build-region-dem.mjs.
// Chạy 1 lần ở máy, KHÔNG chạy trên CI (cần mạng, 144 tile).
//
//   node scripts/build-dem.mjs            # mặc định 18–22°N, 102–106°E, N=1481, cell 300 m
//
// Output MỚI: docs/tex/vietnam_dem_440km.json
//   Vì sao không ghi đè vietnam_dem_macro.json: file cũ là 222 km và khớp hằng WORLD=222000
//   trong js/openworld-terrain.js. Ghi đè mà chưa đổi WORLD sẽ làm địa hình sai tỉ lệ 2 lần.
//   openworld đổi đồng thời: tên file + WORLD = 444000 + HALF = 222000.
//
// Format giống hệt các file DEM khác: { N, cell, lat, lon, b64 } — Int16 mét tuyệt đối, base64.
// KHÔNG có base/span: decodeDEM() dùng thẳng từng mẫu.
import { writeFileSync } from 'node:fs';
import { decodePNG } from './decode.mjs';

const LAT0 = 18, LAT1 = 22, LON0 = 102, LON1 = 106;   // 4°×4°
const N = 1481;                                        // lẻ → có ô chính giữa
const Z = 10;                                          // ~135 m/px ở 20°N, hạ mẫu → 300 m
const TS = 256;

if (N % 2 === 0) throw new Error('N phải lẻ để có ô giữa');

// --- vùng tile cần tải (mép ngoài cùng, clobber 1 ô) ---
const lonToX = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const latToY = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
};
const x0 = Math.floor(lonToX(LON0, Z)), x1 = Math.floor(lonToX(LON1, Z));
const y0 = Math.floor(latToY(LAT1, Z)), y1 = Math.floor(latToY(LAT0, Z));   // lat ngược chiều y
const W = (x1 - x0 + 1) * TS, H = (y1 - y0 + 1) * TS;
console.log(`tile ${x1 - x0 + 1}×${y1 - y0 + 1} = ${(x1 - x0 + 1) * (y1 - y0 + 1)} ảnh → mosaic ${W}×${H}`);

const mosaic = new Float32Array(W * H);
for (let ty = y0; ty <= y1; ty++) {
  for (let tx = x0; tx <= x1; tx++) {
    const u = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`;
    let img = null;
    for (let attempt = 0; attempt < 3 && !img; attempt++) {
      try {
        const r = await fetch(u);
        if (!r.ok) throw new Error(String(r.status));
        img = decodePNG(Buffer.from(await r.arrayBuffer()));
      } catch (e) { if (attempt === 2) throw new Error(`${u}: ${e.message}`); await new Promise((s) => setTimeout(s, 800 * (attempt + 1))); }
    }
    if (img.w !== TS || img.h !== TS) throw new Error(`${u} kích thước ${img.w}×${img.h}`);
    const ox = (tx - x0) * TS, oy = (ty - y0) * TS;
    for (let j = 0; j < TS; j++) {
      for (let i = 0; i < TS; i++) {
        const o = (j * img.w + i) * img.ch;
        // terrarium: R*256 + G + B/256 - 32768
        mosaic[(oy + j) * W + ox + i] = img.data[o] * 256 + img.data[o + 1] + img.data[o + 2] / 256 - 32768;
      }
    }
  }
  process.stdout.write(`\r  hàng tile ${ty - y0 + 1}/${y1 - y0 + 1}`);
}
console.log('');

// --- lấy mẫu lưới N×N bằng nội suy song tuyến ---
const fx0 = lonToX(LON0, Z) * TS - x0 * TS;
const fy0 = latToY(LAT1, Z) * TS - y0 * TS;
const fx1 = lonToX(LON1, Z) * TS - x0 * TS;
const fy1 = latToY(LAT0, Z) * TS - y0 * TS;
const sample = (px, py) => {
  const cx = Math.max(0, Math.min(W - 1, px)), cy = Math.max(0, Math.min(H - 1, py));
  const i = Math.floor(cx), j = Math.floor(cy);
  const tx = cx - i, ty = cy - j;
  const i2 = Math.min(W - 1, i + 1), j2 = Math.min(H - 1, j + 1);
  const a = mosaic[j * W + i] * (1 - tx) + mosaic[j * W + i2] * tx;
  const b = mosaic[j2 * W + i] * (1 - tx) + mosaic[j2 * W + i2] * tx;
  return a * (1 - ty) + b * ty;
};

const out = new Int16Array(N * N);
for (let r = 0; r < N; r++) {
  const py = fy0 + (fy1 - fy0) * (r / (N - 1));
  for (let c = 0; c < N; c++) {
    const px = fx0 + (fx1 - fx0) * (c / (N - 1));
    out[r * N + c] = Math.max(-32768, Math.min(32767, Math.round(sample(px, py))));
  }
}

// --- lọc ô hỏng (terrarium nodata) bằng trung vị 5×5, ngưỡng 400 m — như build-region-dem ---
let fixed = 0;
{
  const src = out.slice();
  const win = new Int16Array(25);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      let k = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const yy = Math.max(0, Math.min(N - 1, r + dy)), xx = Math.max(0, Math.min(N - 1, c + dx));
        win[k++] = src[yy * N + xx];
      }
      const med = Int16Array.from(win).sort()[12];
      if (Math.abs(src[r * N + c] - med) > 400) { out[r * N + c] = med; fixed++; }
    }
  }
}

let mn = 32767, mx = -32768, wet = 0;
for (let k = 0; k < out.length; k++) {
  const v = out[k];
  if (v < mn) mn = v;
  if (v > mx) mx = v;
  if (v <= 0) wet++;
}

// cell thật (mét) — vĩ độ tính trung bình, kinh độ co theo cos(lat)
const cellLatM = (111320 * (LAT1 - LAT0)) / (N - 1);
const cellLonM = (111320 * Math.cos((((LAT0 + LAT1) / 2) * Math.PI) / 180) * (LON1 - LON0)) / (N - 1);
const cell = Math.round((cellLatM + cellLonM) / 2);

const b64 = Buffer.from(out.buffer, out.byteOffset, out.byteLength).toString('base64');
const json = JSON.stringify({ N, cell, lat: LAT0, lon: LON0, src: 'SRTM via AWS Terrain Tiles (terrarium)', b64 });
const outPath = new URL('../docs/tex/vietnam_dem_440km.json', import.meta.url);
writeFileSync(outPath, json);

const extentKm = +(cell * (N - 1) / 1000).toFixed(1);
console.log(JSON.stringify({
  N, cell, extentKm,
  points: N * N, minElev: mn, maxElev: mx, wetPct: +(wet / out.length * 100).toFixed(1),
  nodataFixed: fixed, jsonMB: +(json.length / 1048576).toFixed(2), out: 'docs/tex/vietnam_dem_440km.json',
}, null, 2));

// --- assert: dùng lại đúng logic decodeDEM() của game để chắc file đọc được ---
const back = JSON.parse(json);
const bin = Buffer.from(back.b64, 'base64');
const H2 = new Int16Array(bin.buffer, bin.byteOffset, back.N * back.N);
if (H2.length !== N * N) throw new Error('assert: số ô sai');
if (H2[H2.length >> 1] !== out[out.length >> 1]) throw new Error('assert: ô giữa lệch sau round-trip');
if (mx > 3143) throw new Error(`assert: đỉnh ${mx} m cao hơn Fansipan (3143 m) — nghi nodata`);
if (mn < -500) throw new Error(`assert: ${mn} m quá thấp — nghi nodata`);
if (extentKm < 400 || extentKm > 480) throw new Error(`assert: extent ${extentKm} km ngoài 400–480`);
console.log('assert OK — file đọc lại được, cao độ hợp lý, extent ' + extentKm + ' km');
