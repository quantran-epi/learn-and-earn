// Sinh mặt nạ sông từ chính DEM 440 km → docs/tex/vietnam_water_1481.json
//
// Vì sao cần: vùng DEM này toàn đất liền (min 167 m trong 120 km quanh gốc) → mặt nước
// phẳng ở SEA=0 không bao giờ lọt khung. Sếp yêu cầu "sông hồ" nên nước phải suy ra TỪ
// ĐỊA HÌNH, và suy ra lúc build để client chỉ đọc bit (không sort 2.2 triệu ô trong browser).
//
// Thuật toán: Priority-Flood + epsilon (Barnes 2014) → D8 flow accumulation.
//   - Priority-Flood cho MỌI ô một đường thoát đơn điệu (thêm epsilon), nên không còn
//     mặt phẳng sau fill. Dùng "fill bằng min ô kề" như bản đầu thì D8 tắc trên đồng bằng,
//     sông vụn thành 5531 mảnh rời (đo được) — vô dụng.
//   - D8: ô chảy về ô thấp nhất trong 8 ô kề, dồn lưu vực.
//   - Ô có lưu vực ≥ p99.5 là sông chính; dilate 1 vòng để rộng ~3 ô (880 m).
//
// Chạy: node scripts/build-water-mask.mjs [--no-dilate] [--art]
import fs from 'node:fs';
import { decodeDEM, setWorldExtent, setMacroDEM, HALF } from '../js/openworld-terrain.js';

const root = new URL('..', import.meta.url);
const dem = JSON.parse(fs.readFileSync(new URL('docs/tex/vietnam_dem_440km.json', root), 'utf8'));
const extent = (dem.N - 1) * dem.cell;
setWorldExtent(extent);
const macro = decodeDEM(dem, -HALF, -HALF, 0, 0);
setMacroDEM(macro);

const N = dem.N, cell = dem.cell;
const H = macro.H;                       // Int16Array, đúng lưới gốc — khỏi nội suy
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const EPS = 1e-3;

/* ---------- Priority-Flood + epsilon ---------- */
const Hf = new Float32Array(N * N);
const seen = new Uint8Array(N * N);
const hk = new Int32Array(N * N + 1), hv = new Float64Array(N * N + 1);
let hn = 0;
const push = (k, v) => {
  let i = ++hn; hk[i] = k; hv[i] = v;
  while (i > 1) {
    const p = i >> 1; if (hv[p] <= hv[i]) break;
    const tk = hk[p], tv = hv[p]; hk[p] = hk[i]; hv[p] = hv[i]; hk[i] = tk; hv[i] = tv; i = p;
  }
};
const pop = () => {
  const k = hk[1]; hk[1] = hk[hn]; hv[1] = hv[hn]; hn--;
  let i = 1;
  for (;;) {
    const l = i << 1, r = l + 1; let s = i;
    if (l <= hn && hv[l] < hv[s]) s = l;
    if (r <= hn && hv[r] < hv[s]) s = r;
    if (s === i) break;
    const tk = hk[s], tv = hv[s]; hk[s] = hk[i]; hv[s] = hv[i]; hk[i] = tk; hv[i] = tv; i = s;
  }
  return k;
};
for (let b = 0; b < N; b++) {
  for (let a = 0; a < N; a++) {
    if (a === 0 || b === 0 || a === N - 1 || b === N - 1) {
      const i = b * N + a; Hf[i] = H[i]; seen[i] = 1; push(i, H[i]);
    }
  }
}
while (hn > 0) {
  const i = pop(), b = (i / N) | 0, a = i % N, hb = Hf[i];
  for (const [da, db] of NB) {
    const na = a + da, nb = b + db;
    if (na < 0 || nb < 0 || na >= N || nb >= N) continue;
    const k = nb * N + na;
    if (seen[k]) continue;
    seen[k] = 1; Hf[k] = Math.max(H[k], hb + EPS); push(k, Hf[k]);
  }
}

/* ---------- D8 ---------- */
const ord = Array.from({ length: N * N }, (_, i) => i).sort((p, q) => Hf[q] - Hf[p]);
const acc = new Float32Array(N * N).fill(1);
for (const i of ord) {
  const b = (i / N) | 0, a = i % N;
  let best = -1, bh = Hf[i];
  for (const [da, db] of NB) {
    const na = a + da, nb = b + db;
    if (na < 0 || nb < 0 || na >= N || nb >= N) continue;
    const k = nb * N + na;
    if (Hf[k] < bh) { bh = Hf[k]; best = k; }
  }
  if (best >= 0) acc[best] += acc[i];
}

const s = Float32Array.from(acc).sort();          // tăng dần
const THRESH = +process.env.THRESH || s[Math.floor(s.length * 0.995)];

let on = new Uint8Array(N * N);
for (let i = 0; i < N * N; i++) if (acc[i] >= THRESH) on[i] = 1;

const DILATE = process.argv.includes('--no-dilate') ? 0 : 1;   // 1 vòng: sông ~3 ô = 880 m
for (let pass = 0; pass < DILATE; pass++) {
  const next = on.slice();
  for (let b = 0; b < N; b++) {
    for (let a = 0; a < N; a++) {
      if (on[b * N + a]) continue;
      for (const [da, db] of NB) {
        const na = a + da, nb = b + db;
        if (na < 0 || nb < 0 || na >= N || nb >= N) continue;
        if (on[nb * N + na]) { next[b * N + a] = 1; break; }
      }
    }
  }
  on = next;
}

const bits = new Uint8Array(Math.ceil((N * N) / 8));
let wet = 0;
for (let i = 0; i < N * N; i++) if (on[i]) { bits[i >> 3] |= 1 << (i & 7); wet++; }

const out = {
  N, cell: +cell.toFixed(3), extent: Math.round(extent),
  thresh: Math.round(THRESH), wet,
  b64: Buffer.from(bits).toString('base64'),
};
const path = new URL('docs/tex/vietnam_water_1481.json', root);
fs.writeFileSync(path, JSON.stringify(out));
console.log(`water: N=${N} cell=${out.cell} thresh=${out.thresh} wet=${wet} (${(100 * wet / (N * N)).toFixed(2)}%) ` +
  ` · ${(fs.statSync(path).size / 1024).toFixed(0)} KB`);

if (process.argv.includes('--art')) {
  const CH = 120, CV = 48;
  for (let r = 0; r < CV; r++) {
    let line = '';
    for (let c = 0; c < CH; c++) {
      const a = Math.floor(c * (N / CH)), b = Math.floor(r * (N / CV));
      line += bits[((b * N + a) >> 3)] & (1 << (((b * N + a)) & 7)) ? '~' : '.';
    }
    console.log(line);
  }
}
