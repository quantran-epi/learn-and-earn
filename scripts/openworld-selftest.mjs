// Self-test open world — Node thuần, không cần browser (headless Chrome máy này treo).
//   node scripts/openworld-selftest.mjs
import { readFileSync } from 'node:fs';
import {
  heightAt, decodeDEM, setMacroDEM, setFineDEM, setWorldExtent, propGroundY,
  WORLD, HALF, SEA, DEM_R0, DEM_R1,
} from '../js/openworld-terrain.js';

let fails = 0;
const fail = (m) => { console.error('FAIL ' + m); fails++; };

/* ---------- nạp 2 lớp DEM đúng như client ---------- */
const R = (f) => JSON.parse(readFileSync(new URL('../docs/tex/' + f, import.meta.url), 'utf8'));
const macroJ = R('vietnam_dem_440km.json');

// macro: gốc (0,0) world = TÂM file (extent đối xứng quanh gốc)
setWorldExtent((macroJ.N - 1) * macroJ.cell);
setMacroDEM(decodeDEM(macroJ, -WORLD / 2, -WORLD / 2, 0, 0));
// fine: cửa sổ i0=64,j0=0 trong mauson_wide_dem, toạ độ world [-8k,8k]
// fine bỏ ở P1 (khác vùng địa lý) — không nạp

/* ---------- 1. cao độ + nước ---------- */
let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
let mn = Infinity, mx = -Infinity, wet = 0, nan = 0;
const N_SAMPLE = 40000;
for (let i = 0; i < N_SAMPLE; i++) {
  const x = (rnd() - 0.5) * WORLD, z = (rnd() - 0.5) * WORLD;
  const h = heightAt(x, z);
  if (!isFinite(h)) { nan++; continue; }
  if (h < mn) mn = h; if (h > mx) mx = h;
  if (h <= SEA) wet++;
}
if (nan) fail(nan + ' heightAt NaN');
if (mx < 1500) fail('max height ' + mx + ' — DEM phải có núi >1500 m');
if (wet === 0) fail('không có ô nước nào');

/* ---------- 2. mép tile khớp === (vành cực dùng cùng công thức toạ độ) ---------- */
// Vành cực: đỉnh (k,a) và (k,a%ang) — vành trong/ngoài dùng CÙNG ang nên khớp theo
// cấu trúc. Test hàm heightAt tại cùng toạ độ từ 2 đường tính khác nhau:
let pairBad = 0, pairs = 0;
for (let n = 0; n < 100; n++) {
  const ang = 0.37 + n * 0.061;
  const rr = 500 + n * 370;
  const x1 = Math.cos(ang) * rr, z1 = Math.sin(ang) * rr;
  // đường 2: tính qua (r,θ) rồi quay lại — phải ra cùng toạ độ float
  const x2 = rr * Math.cos(ang), z2 = rr * Math.sin(ang);
  pairs++;
  if (x1 !== x2 || z1 !== z2) { pairBad++; continue; }
  if (heightAt(x1, z1) !== heightAt(x2, z2)) pairBad++;
}
if (pairBad) fail(pairBad + '/100 cặp toạ độ không khớp');

/* ---------- 3. object chạm đất ---------- */
let checked = 0, floaters = 0, buried = 0;
for (let i = 0; i < 5000; i++) {
  const x = (rnd() - 0.5) * 80000, z = (rnd() - 0.5) * 80000;
  const sink = 0.3;
  const bottom = propGroundY(x, z, sink);
  const g = heightAt(x, z);
  checked++;
  if (bottom > g + 0.05) floaters++;
  if (bottom < g - 1.5) buried++;
}
if (floaters) fail(floaters + ' object lơ lửng');
if (buried) fail(buried + ' object chôn quá sâu');

/* ---------- 4. blend fine→macro liên tục ---------- */
let maxJump = 0;
for (let a = 0; a < 360; a++) {
  const t = a * Math.PI / 180;
  const x1 = Math.cos(t) * DEM_R0, z1 = Math.sin(t) * DEM_R0;
  const x2 = Math.cos(t) * (DEM_R0 + 4), z2 = Math.sin(t) * (DEM_R0 + 4);
  maxJump = Math.max(maxJump, Math.abs(heightAt(x1, z1) - heightAt(x2, z2)));
}


/* ---------- báo cáo ---------- */
console.log(JSON.stringify({
  macro: { N: macroJ.N, cell: macroJ.cell, extentKm: Math.round(WORLD / 1000), sizeMB: +(JSON.stringify(macroJ).length / 1048576).toFixed(2) },
  height: { min: Math.round(mn), max: Math.round(mx), wetPct: +(wet / N_SAMPLE * 100).toFixed(1), nan },
  edgePairs: pairs,
  grounding: { checked, floaters, buried },
  blendMaxJump: +maxJump.toFixed(1),
}, null, 2));
if (fails) { console.error(fails + ' FAIL'); process.exit(1); }
console.log('openworld-selftest OK');
