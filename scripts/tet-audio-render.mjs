// Render bản nhạc Tết ra WAV — thuần Node, KHÔNG cần Chrome/AudioContext.
// Mô phỏng đúng các lớp trong js/tet-audio.js (cùng thang ngũ cung, cùng mảng nốt).
// Dùng: node scripts/tet-audio-render.mjs <out.wav> [giây]
import { writeFileSync } from 'node:fs';
import { TET_BPM, TET_MELODY, TET_FLUTE, TET_DRUM_AT, TET_GONG_AT, TET_GONG_FILL, TET_FIRE_AT, TET_BEATS } from '../js/tet-audio.js';

const SR = 44100;
const beat = 60 / TET_BPM;
const maxSec = Number(process.argv[3]) || 28;
const total = Math.min(maxSec, (TET_BEATS + 2) * beat);
const n = Math.ceil(SR * total);
const L = new Float32Array(n), R = new Float32Array(n);

const put = (i, v, pan) => {
  if (i < 0 || i >= n) return;
  const a = (pan + 1) / 2;
  L[i] += v * Math.sqrt(1 - a); R[i] += v * Math.sqrt(a);
};
// bộ tạo số giả ngẫu nhiên cố định → file render lại giống hệt
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// Trống: sin tụt tần 150→52 Hz, tắt dần.
function drum(at, gain) {
  const s0 = Math.round(at * SR), len = Math.round(0.45 * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 52 + 98 * Math.exp(-t / 0.028);
    const env = Math.exp(-t / 0.12);
    put(s0 + i, Math.sin(2 * Math.PI * f * t) * env * gain, -0.1);
  }
}
// Pháo: nhiễu bandpass đơn giản (lọc 1 cực) tắt cực nhanh.
function firecracker(at, gain) {
  const s0 = Math.round(at * SR), len = Math.round(0.12 * SR);
  let lp = 0, prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR, x = rnd() * 2 - 1;
    lp = lp * 0.55 + x * 0.45;             // lowpass
    const hp = lp - prev * 0.9; prev = lp; // highpass-ish → dải giữa
    put(s0 + i, hp * Math.exp(-t / 0.018) * gain, 0.35);
  }
}
// KÈN suona: saw + vibrato 6 Hz ±1,5% + lọc formant (biquad bandpass 1 cực mô phỏng).
function suona(at, freq, dur, gain, pan = -0.1) {
  const s0 = Math.round(at * SR), len = Math.round(dur * SR);
  const fc = Math.min(1400, freq * 3.2), q = 1.6;
  const w0 = 2 * Math.PI * fc / SR, alpha = Math.sin(w0) / (2 * q);
  const b0 = alpha, b2 = -alpha, a0 = 1 + alpha, a1 = -2 * Math.cos(w0), a2 = 1 - alpha;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const vib = 1 + 0.015 * Math.sin(2 * Math.PI * 6 * t);
    const ph = 2 * Math.PI * freq * vib * t;
    const saw = 2 * (ph / (2 * Math.PI) - Math.floor(ph / (2 * Math.PI) + 0.5));
    const x0 = saw;
    const y0 = (b0 * x0 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
    const rel = Math.max(0.12, dur * 0.5);
    const env = Math.min(1, t / 0.012) * (t > dur - rel ? Math.max(0, (dur - t) / rel) : 1);
    put(s0 + i, y0 * env * gain * 3.2, pan);
  }
}

// Chiêng nhỏ: 2 sin lệch tỉ lệ, tắt nhanh.
function gong(at, freq, gain) {
  const s0 = Math.round(at * SR), len = Math.round(0.6 * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR, env = Math.exp(-t / 0.10);
    const v = Math.sin(2 * Math.PI * freq * t) * env
      + 0.6 * Math.sin(2 * Math.PI * freq * 2.32 * t) * Math.exp(-t / 0.06)
      + 0.3 * Math.sin(2 * Math.PI * freq * 3.6 * t) * Math.exp(-t / 0.04);
    put(s0 + i, v * gain, 0.4);
  }
}

// Đàn tranh pluck (lớp đệm).
function pluck(at, freq, dur, gain, pan = -0.15) {
  const s0 = Math.round(at * SR), len = Math.round(Math.max(0.35, dur * 0.55) * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR, env = Math.exp(-t / (Math.max(0.35, dur * 0.55) / 3.2));
    const tri = (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * freq * t));
    const v = tri * env + 0.25 * Math.sin(2 * Math.PI * freq * 2 * t) * env;
    put(s0 + i, v * gain, pan);
  }
}
// Sáo: sin + vibrato 5 Hz, vào/ra mềm.
function flute(at, freq, dur, gain) {
  const s0 = Math.round(at * SR), len = Math.round(dur * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const vib = 1 + 0.006 * Math.sin(2 * Math.PI * 5 * t);
    const env = Math.min(1, t / 0.35) * Math.min(1, (dur - t) / 0.6);
    put(s0 + i, Math.sin(2 * Math.PI * freq * vib * t) * env * gain, 0.25);
  }
}

for (const b of TET_DRUM_AT) drum(b * beat, b % 4 === 0 ? 0.16 : 0.085);
for (const g of TET_GONG_AT) gong(g * beat, 950, 0.030);
for (const g of TET_GONG_FILL) gong(g * beat, 1150, 0.026);
for (const f of TET_FIRE_AT) firecracker(f * beat, 0.055);
for (const [b, d, f] of TET_MELODY) if (b * beat < total) suona(b * beat, f, d * beat, 0.075);
for (const [b, d, f] of TET_FLUTE) if (b * beat < total) pluck(b * beat, f, d * beat, 0.045);

// Chuẩn hoá + chống vỡ tiếng
let peak = 0;
for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const norm = peak > 0 ? Math.min(1, 0.89 / peak) : 1;

const buf = Buffer.alloc(44 + n * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
let o = 44;
for (let i = 0; i < n; i++) {
  buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(L[i] * norm * 32767))), o); o += 2;
  buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(R[i] * norm * 32767))), o); o += 2;
}
writeFileSync(process.argv[2], buf);
console.log(`OK ${process.argv[2]} · ${total.toFixed(1)}s · ${TET_BPM} BPM · peak trước chuẩn hoá ${peak.toFixed(2)}`);
