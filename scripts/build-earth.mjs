// Dựng lưới cao độ Trái Đất cho màn mở đầu "vệ tinh thu nhỏ".
// Nguồn: Mapzen/AWS terrarium tiles (CC0), zoom 2 = 16 ô 256px phủ kín thế giới.
// Xuất: docs/tex/earth_dem.json = Int16 base64, 512×256, mét tuyệt đối (equirectangular).
// Quy ước: cột 0 = kinh -180, hàng 0 = vĩ +90. Khớp uv.y của SphereGeometry (flipY mặc định).
import fs from 'fs';
import zlib from 'zlib';
import { decodePNG } from './decode.mjs';

const Z = 2, T = 1 << Z, TS = 256;
const W = 512, H = 256;

const tile = async (x, y) => {
  const u = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`;
  const r = await fetch(u);
  if (!r.ok) throw new Error(`${u} -> ${r.status}`);
  return decodePNG(Buffer.from(await r.arrayBuffer()));
};

const mosaic = Buffer.alloc(T * TS * T * TS * 2); // mét, Int16
for (let ty = 0; ty < T; ty++) {
  for (let tx = 0; tx < T; tx++) {
    const { w, h, ch, data } = await tile(tx, ty);
    if (w !== TS || h !== TS) throw new Error(`tile size ${w}x${h}`);
    for (let y = 0; y < TS; y++) {
      for (let x = 0; x < TS; x++) {
        const o = (y * w + x) * ch;
        const m = Math.round(data[o] * 256 + data[o + 1] + data[o + 2] / 256 - 32768);
        const gx = tx * TS + x, gy = ty * TS + y;
        mosaic.writeInt16LE(Math.max(-12000, Math.min(9000, m)), (gy * (T * TS) + gx) * 2);
      }
    }
  }
}

// Web Mercator → equirectangular. Hàng 0 = vĩ bắc.
const MW = T * TS;
const at = (gx, gy) => mosaic.readInt16LE((gy * MW + gx) * 2);
const out = Buffer.alloc(W * H * 2);
let hMin = Infinity, hMax = -Infinity;
for (let j = 0; j < H; j++) {
  const lat = (0.5 - (j + 0.5) / H) * Math.PI; // +90 → -90
  const merc = Math.log(Math.tan(Math.PI / 4 + lat / 2)); // -∞..∞
  const gy = (0.5 - merc / (2 * Math.PI)) * MW - 0.5;
  for (let i = 0; i < W; i++) {
    const gx = ((i + 0.5) / W) * MW - 0.5;
    const x0 = Math.max(0, Math.min(MW - 2, Math.floor(gx)));
    const y0 = Math.max(0, Math.min(MW - 2, Math.floor(gy)));
    const fx = Math.max(0, Math.min(1, gx - x0)), fy = Math.max(0, Math.min(1, gy - y0));
    const v = at(x0, y0) * (1 - fx) * (1 - fy) + at(x0 + 1, y0) * fx * (1 - fy)
            + at(x0, y0 + 1) * (1 - fx) * fy + at(x0 + 1, y0 + 1) * fx * fy;
    const m = Math.round(v);
    out.writeInt16LE(m, (j * W + i) * 2);
    if (m < hMin) hMin = m;
    if (m > hMax) hMax = m;
  }
}

const json = { w: W, h: H, hMin, hMax, b64: out.toString('base64') };
fs.mkdirSync('docs/tex', { recursive: true });
fs.writeFileSync('docs/tex/earth_dem.json', JSON.stringify(json));
console.log(`docs/tex/earth_dem.json ${(JSON.stringify(json).length / 1024).toFixed(0)}KB  ${W}×${H}  ${hMin}..${hMax}m`);

// Kiểm tra: Alaska (61N, -150) phải là đất, bắc Thái Bình Dương (38N, -146) phải là biển.
const sample = (lat, lon) => {
  const i = Math.round((lon + 180) / 360 * W), j = Math.round((0.5 - lat / 180) * H);
  return out.readInt16LE(((j * W + i) % (W * H)) * 2);
};
console.log('Alaska 61N -150:', sample(61, -150), 'm | Bắc TBD 38N -146:', sample(38, -146), 'm | Everest:', sample(28, 87), 'm');
