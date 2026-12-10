// Dựng DEM cho một địa danh winter từ AWS Terrain Tiles (terrarium, CC0, không cần key).
// Dùng: node scripts/build-region-dem.mjs <tên> <lat> <lon> <zoom> <out.json> [px]
// Xuất: { N, base, span, b64 } — Int16 chứa MÉT TUYỆT ĐỐI; base/span chỉ là metadata.
// (Bài học 2026-12-10: cộng base lần nữa vào từng mẫu sẽ đẩy đỉnh lên sai hàng nghìn mét.)
//
// ponytail: zoom 14 (5 m/ô) KHÔNG dùng cho Alaska — 512² chỉ phủ 2.5 km, mà vịnh Lituya
// dài ~11 km, nên chỉ thấy một đoạn và trông còn tệ hơn bản 20 m/ô. Giữ zoom 12.
// Nâng zoom khi scene có LOD nhiều mảnh ghép (xem scripts/build-wide.mjs cho cách ghép).
import fs from 'fs';
import { decodePNG } from './decode.mjs';

const [name, latS, lonS, zoomS, outPath, pxS] = process.argv.slice(2);
if (!name) {
  console.error('usage: node scripts/build-region-dem.mjs <name> <lat> <lon> <zoom> <out.json> [px]');
  process.exit(1);
}
const lat = +latS, lon = +lonS, Z = +zoomS, S = +(pxS || 256);

const tileOf = (la, lo, z) => {
  const n = 2 ** z, r = (la * Math.PI) / 180;
  return {
    x: Math.floor(((lo + 180) / 360) * n),
    y: Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n),
  };
};
const center = tileOf(lat, lon, Z);
const T = 3, TS = 256;
const big = new Float32Array(T * TS * T * TS);

for (let ty = 0; ty < T; ty++) {
  for (let tx = 0; tx < T; tx++) {
    const x = center.x + tx - 1, y = center.y + ty - 1;
    const u = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`;
    const r = await fetch(u);
    if (!r.ok) throw new Error(`${u} -> ${r.status}`);
    const img = decodePNG(Buffer.from(await r.arrayBuffer()));
    if (img.w !== TS || img.h !== TS) throw new Error(`${u} size ${img.w}x${img.h}`);
    for (let j = 0; j < TS; j++) {
      for (let i = 0; i < TS; i++) {
        const o = (j * img.w + i) * img.ch;
        big[(ty * TS + j) * (T * TS) + (tx * TS + i)] =
          img.data[o] * 256 + img.data[o + 1] + img.data[o + 2] / 256 - 32768;
      }
    }
  }
}

// Tâm crop: vị trí thật của (lat,lon) trong mosaic, không phải tâm tile.
const MW = T * TS;
const fx = ((lon + 180) / 360) * 2 ** Z * TS - (center.x - 1) * TS;
const fy = (() => {
  const r = (lat * Math.PI) / 180;
  const g = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** Z * TS;
  return g - (center.y - 1) * TS;
})();
const ox = Math.round(fx - S / 2), oy = Math.round(fy - S / 2);

const out = new Int16Array(S * S);
let mn = 1e9, mx = -1e9;
for (let j = 0; j < S; j++) {
  for (let i = 0; i < S; i++) {
    const gx = Math.max(0, Math.min(MW - 1, ox + i));
    const gy = Math.max(0, Math.min(MW - 1, oy + j));
    const v = Math.round(big[gy * MW + gx]);
    out[j * S + i] = v;
    if (v < mn) mn = v;
    if (v > mx) mx = v;
  }
}

// Terrarium có ô hỏng (nodata) — lọt vào lưới thành hố sâu/vách dựng đứng. Thay bằng
// trung vị 5×5 quanh nó. Chỉ đụng pixel lệch > 400 m so với trung vị, địa hình thật giữ nguyên.
let fixed = 0;
{
  const src = out.slice();
  const win = new Int16Array(25);
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      let n = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const yy = Math.max(0, Math.min(S - 1, j + dy));
          const xx = Math.max(0, Math.min(S - 1, i + dx));
          win[n++] = src[yy * S + xx];
        }
      }
      const med = Int16Array.from(win).sort()[12];
      const v = src[j * S + i];
      if (Math.abs(v - med) > 400) { out[j * S + i] = med; fixed++; }
    }
  }
}
mn = 1e9; mx = -1e9;
for (const v of out) { if (v < mn) mn = v; if (v > mx) mx = v; }

const mPerPx = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** Z;
const json = { name, lat, lon, zoom: Z, cell: +mPerPx.toFixed(2), N: S, base: mn, span: mx - mn, b64: Buffer.from(out.buffer).toString('base64') };
fs.mkdirSync('docs/tex', { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(json));
console.log(`${outPath} ${(fs.statSync(outPath).size / 1024).toFixed(0)}KB  ${S}×${S}  ${mPerPx.toFixed(1)}m/px  ${(S * mPerPx / 1000).toFixed(1)}km  ${mn}..${mx}m  (vá ${fixed} ô hỏng)`);

// Sanity: tâm crop phải đúng cao độ điểm đang hỏi.
const mid = out[Math.floor(S / 2) * S + Math.floor(S / 2)];
console.log(`tâm crop = ${mid} m (kỳ vọng ≈ cao độ tại ${lat},${lon})`);
