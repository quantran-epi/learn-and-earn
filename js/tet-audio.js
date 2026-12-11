// Âm thanh Tết cổ truyền — TỔNG HỢP bằng Web Audio, không tải file nào.
// Thang NGŨ CUNG VIỆT: đô – rê – fa – sol – la (C D F G A), KHÔNG dùng thang Trung (có mi).
// Một câu nhạc CỐ ĐỊNH 8 ô nhịp (32 phách), không random — nghe ra giai điệu chứ không phải tiếng ồn.
// Lớp: trống hội (phách 1 & 3), pháo (mở màn + cuối câu), đàn tranh (pluck giai điệu),
// sáo (sine + vibrato, đối âm giữ nốt dài). Không dùng ?. ?? Array.at Object.fromEntries.

var N = {
  C4: 261.63, D4: 293.66, F4: 349.23, G4: 392.00, A4: 440.00,
  E4: 329.63, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00,
};
export var TET_BPM = 136;
export var TET_BARS = 16;
export var TET_BEATS = TET_BARS * 4;

// Bản nhạc TẾT GỐC — phong cách nhạc HỘI CHỢ XUÂN rộn ràng (kèn + trống + chiêng).
// KHÔNG chép giai điệu của bất kỳ bài nào có bản quyền; đây là tác phẩm mới.
// Thang ngũ cung C–D–E–G–A cho ra chất kèn hội chợ (khác bản ngũ cung Việt trước đó),
// nhưng vẫn KHÔNG có nửa cung nên không "tây".
// [phách, số phách ngân, tần số]
export var TET_MELODY = [
  // --- câu dẫn 4 ô nhịp (0–15): motif lặp ngắn, nhấn nốt cao ---
  [0, 0.5, N.G4], [0.5, 0.5, N.A4], [1, 0.5, N.C5], [1.5, 0.5, N.C5], [2, 1, N.D5], [3, 1, N.C5],
  [4, 0.5, N.A4], [4.5, 0.5, N.C5], [5, 0.5, N.D5], [5.5, 0.5, N.D5], [6, 2, N.E5],
  [8, 0.5, N.D5], [8.5, 0.5, N.C5], [9, 0.5, N.A4], [9.5, 0.5, N.G4], [10, 1, N.A4], [11, 1, N.C5],
  [12, 0.5, N.C5], [12.5, 0.5, N.C5], [13, 0.5, N.C5], [13.5, 0.5, N.C5], [14, 2, N.G4],
  // --- cao trào 8 ô nhịp (16–47): lên quãng 8, chạy móc ---
  [16, 0.5, N.G5], [16.5, 0.5, N.E5], [17, 0.5, N.D5], [17.5, 0.5, N.E5], [18, 1, N.G5], [19, 1, N.E5],
  [20, 0.5, N.D5], [20.5, 0.5, N.C5], [21, 0.5, N.A4], [21.5, 0.5, N.C5], [22, 2, N.D5],
  [24, 0.5, N.E5], [24.5, 0.5, N.E5], [25, 0.5, N.G5], [25.5, 0.5, N.E5], [26, 1, N.D5], [27, 1, N.C5],
  [28, 0.5, N.A4], [28.5, 0.5, N.C5], [29, 0.5, N.D5], [29.5, 0.5, N.E5], [30, 2, N.G5],
  [32, 0.5, N.A5], [32.5, 0.5, N.G5], [33, 0.5, N.E5], [33.5, 0.5, N.D5], [34, 2, N.E5],
  [36, 0.5, N.D5], [36.5, 0.5, N.E5], [37, 0.5, N.G5], [37.5, 0.5, N.E5], [38, 1, N.D5], [39, 1, N.C5],
  [40, 0.5, N.A4], [40.5, 0.5, N.A4], [41, 0.5, N.C5], [41.5, 0.5, N.C5], [42, 2, N.D5],
  [44, 0.5, N.E5], [44.5, 0.5, N.D5], [45, 0.5, N.C5], [45.5, 0.5, N.A4], [46, 2, N.G4],
  // --- kết 4 ô nhịp (48–63): nhấn "tết tết tết tết" rồi bật lên, kết về đô ---
  [48, 0.5, N.C5], [48.5, 0.5, N.C5], [49, 0.5, N.C5], [49.5, 0.5, N.C5], [50, 1, N.D5], [51, 1, N.E5],
  [52, 0.5, N.G5], [52.5, 0.5, N.G5], [53, 0.5, N.G5], [53.5, 0.5, N.G5], [54, 2, N.E5],
  [56, 1, N.D5], [57, 1, N.C5], [58, 1, N.A4], [59, 1, N.G4],
  [60, 0.5, N.C5], [60.5, 0.5, N.C5], [61, 0.5, N.C5], [61.5, 0.5, N.C5], [62, 2, N.C5],
];
// Đàn tranh đệm: chạy móc rải hợp âm nền (đô–sol–la–fa), nghe dày mà không chỏi kèn.
export var TET_FLUTE = [
  [0, 0.5, N.C5], [1, 0.5, N.G4], [2, 0.5, N.C5], [3, 0.5, N.G4],
  [4, 0.5, N.A4], [5, 0.5, N.E4], [6, 0.5, N.A4], [7, 0.5, N.E4],
  [8, 0.5, N.F4], [9, 0.5, N.C5], [10, 0.5, N.F4], [11, 0.5, N.C5],
  [12, 0.5, N.G4], [13, 0.5, N.D5], [14, 0.5, N.G4], [15, 0.5, N.D5],
  [16, 0.5, N.C5], [17, 0.5, N.G4], [18, 0.5, N.C5], [19, 0.5, N.G4],
  [20, 0.5, N.A4], [21, 0.5, N.E5], [22, 0.5, N.A4], [23, 0.5, N.E5],
  [24, 0.5, N.F4], [25, 0.5, N.C5], [26, 0.5, N.F4], [27, 0.5, N.C5],
  [28, 0.5, N.G4], [29, 0.5, N.D5], [30, 0.5, N.G4], [31, 0.5, N.D5],
  [32, 0.5, N.C5], [33, 0.5, N.G4], [34, 0.5, N.C5], [35, 0.5, N.G4],
  [36, 0.5, N.A4], [37, 0.5, N.E5], [38, 0.5, N.A4], [39, 0.5, N.E5],
  [40, 0.5, N.F4], [41, 0.5, N.C5], [42, 0.5, N.F4], [43, 0.5, N.C5],
  [44, 0.5, N.G4], [45, 0.5, N.D5], [46, 0.5, N.G4], [47, 0.5, N.D5],
  [48, 0.5, N.C5], [49, 0.5, N.G4], [50, 0.5, N.C5], [51, 0.5, N.G4],
  [52, 0.5, N.G4], [53, 0.5, N.D5], [54, 0.5, N.G4], [55, 0.5, N.D5],
  [56, 0.5, N.A4], [57, 0.5, N.E5], [58, 0.5, N.F4], [59, 0.5, N.C5],
  [60, 0.5, N.C5], [61, 0.5, N.G4], [62, 0.5, N.C5],
];
// Trống: đều mỗi phách (hội chợ dày), phách 1 mạnh.
export var TET_DRUM_AT = [];
for (var b = 0; b < TET_BEATS; b++) TET_DRUM_AT.push(b);
// Chiêng nhỏ: mỗi 2 phách, và fill dồn cuối mỗi 4 ô nhịp.
export var TET_GONG_AT = [];
for (var g0 = 0; g0 < TET_BEATS; g0 += 2) TET_GONG_AT.push(g0);
export var TET_GONG_FILL = [14, 14.5, 15, 15.5, 30, 30.5, 31, 31.5, 46, 46.5, 47, 47.5, 62, 62.5, 63, 63.5];
export var TET_FIRE_AT = [0, 0.4, 15.2, 15.6, 31.2, 31.6, 47.2, 47.6, 63.0, 63.4];

function ctxOf() {
  var AC = window.AudioContext || window.webkitAudioContext;
  return AC ? new AC() : null;
}

// Trống hội: sin tụt tần nhanh 150→52 Hz = tiếng "thịch" có thân.
function drum(ac, out, at, gain) {
  var o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(150, at);
  o.frequency.exponentialRampToValueAtTime(52, at + 0.10);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
  o.connect(g); g.connect(out);
  o.start(at); o.stop(at + 0.45);
}

// Pháo: nhiễu trắng tắt cực nhanh qua bandpass = "đốp".
function firecracker(ac, out, at, gain) {
  var len = Math.floor(ac.sampleRate * 0.11);
  var buf = ac.createBuffer(1, len, ac.sampleRate);
  var d = buf.getChannelData(0);
  for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 8);
  var src = ac.createBufferSource(); src.buffer = buf;
  var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.9;
  var g = ac.createGain(); g.gain.value = gain;
  src.connect(bp); bp.connect(g); g.connect(out);
  src.start(at);
}

// KÈN (suona) lead: sawtooth qua lọc bandpass "formant" ~1,4 kHz + vibrato mạnh.
// Saw cho hài phong phú; bandpass tạo tiếng kèn đồng; vibrato 6 Hz sâu 1,5% cho ra chất kèn.
function suona(ac, out, at, freq, dur, gain) {
  var o = ac.createOscillator(), g = ac.createGain(), bp = ac.createBiquadFilter();
  var lfo = ac.createOscillator(), lg = ac.createGain();
  o.type = 'sawtooth'; o.frequency.value = freq;
  bp.type = 'bandpass'; bp.frequency.value = Math.min(1400, freq * 3.2); bp.Q.value = 1.6;
  lfo.type = 'sine'; lfo.frequency.value = 6.0; lg.gain.value = freq * 0.015;
  lfo.connect(lg); lg.connect(o.frequency);
  var rel = Math.max(0.12, dur * 0.5);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012);          // vào gắt = chất kèn
  g.gain.setValueAtTime(gain * 0.92, at + Math.max(0.02, dur - rel));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(bp); bp.connect(g); g.connect(out);
  o.start(at); o.stop(at + dur + 0.05);
  lfo.start(at); lfo.stop(at + dur + 0.05);
}

// Đàn tranh pluck ngắn (dùng cho lớp đệm).
function pluck(ac, out, at, freq, dur, gain) {
  [1, 2].forEach(function (mul, k) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = freq * mul;
    var peak = gain / (k === 0 ? 1 : 3);
    var dec = Math.max(0.35, dur * 0.55) / (k === 0 ? 1 : 2);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dec);
    o.connect(g); g.connect(out);
    o.start(at); o.stop(at + dec + 0.05);
  });
}

// Chiêng nhỏ: 2 sin lệch tỉ lệ không nguyên, tắt nhanh (ngoài trời nên ngân ngắn).
function gong(ac, out, at, freq, gain) {
  [1, 2.32, 3.6].forEach(function (mul, k) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = freq * mul;
    var peak = gain / (k + 1.4);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.55 / (k * 0.5 + 1));
    o.connect(g); g.connect(out);
    o.start(at); o.stop(at + 0.6);
  });
}

// Sáo: sine + vibrato 5 Hz (LFO điều tần), lên/vào mềm nên không "bụp".
function flute(ac, out, at, freq, dur, gain) {
  var o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  lfo.type = 'sine'; lfo.frequency.value = 5.0;
  lg.gain.value = freq * 0.006;                 // ±0,6% — rung nhẹ như hơi thở
  lfo.connect(lg); lg.connect(o.frequency);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.35);   // vào hơi chậm
  g.gain.setValueAtTime(gain, at + Math.max(0.4, dur - 0.6));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(out);
  o.start(at); o.stop(at + dur + 0.05);
  lfo.start(at); lfo.stop(at + dur + 0.05);
}

// Lên lịch TRỌN 1 câu 8 nhịp vào context bất kỳ, bắt đầu ở `t0` (giây).
// Dùng chung cho phát trực tiếp (AudioContext) và render demo (OfflineAudioContext).
export function scheduleTetScore(ac, out, t0, opts) {
  var o = opts || {};
  var beat = 60 / TET_BPM;
  var g = typeof o.gain === 'number' ? o.gain : 1;
  // Mốc âm (2 nhịp mở màn) là 0 tuyệt đối ⇒ dồn cả câu về sau cho khỏi thời gian âm.
  var shift = 0;
  for (var i = 0; i < TET_DRUM_AT.length; i++) {
    var b = TET_DRUM_AT[i];
    drum(ac, out, t0 + (b + shift) * beat, (b % 4 === 0 ? 0.16 : 0.085) * g);
  }
  for (var f = 0; f < TET_FIRE_AT.length; f++) firecracker(ac, out, t0 + (TET_FIRE_AT[f] + shift) * beat, 0.05 * g);
  for (var gg = 0; gg < TET_GONG_AT.length; gg++) gong(ac, out, t0 + (TET_GONG_AT[gg] + shift) * beat, 950, 0.035 * g);
  for (var gf = 0; gf < TET_GONG_FILL.length; gf++) gong(ac, out, t0 + (TET_GONG_FILL[gf] + shift) * beat, 1150, 0.03 * g);
  for (var m = 0; m < TET_MELODY.length; m++) {
    var e = TET_MELODY[m];
    suona(ac, out, t0 + (e[0] + shift) * beat, e[2], e[1] * beat, 0.085 * g);
  }
  for (var q = 0; q < TET_FLUTE.length; q++) {
    var x = TET_FLUTE[q];
    flute(ac, out, t0 + (x[0] + shift) * beat, x[2] / 2, x[1] * beat, 0.045 * g);   // quãng 8 dưới
  }
  return (TET_BEATS + 2) * beat;
}

export function tetScoreSeconds() { return (TET_BEATS + 2) * (60 / TET_BPM); }

// Trả { start, stop, setMuted, isOn } — start() phải gọi trong 1 sự kiện bấm.
export function createTetAudio() {
  var ac = null, out = null, timer = 0, muted = false, on = false;

  function loop() {
    if (!ac || !on || muted) return;
    var dur = scheduleTetScore(ac, out, ac.currentTime + 0.08);
    timer = setTimeout(loop, Math.max(500, (dur - 0.4) * 1000));
  }

  return {
    start: function () {
      if (on) return;
      if (!ac) {
        ac = ctxOf(); if (!ac) return;
        out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
      }
      if (ac.state === 'suspended' && ac.resume) ac.resume();
      on = true; muted = false;
      loop();
    },
    stop: function () {
      on = false; clearTimeout(timer); timer = 0;
      if (ac) { try { ac.suspend(); } catch (e) {} }
    },
    isOn: function () { return on && !muted; },
    setMuted: function (m) {
      muted = !!m;
      if (muted) { clearTimeout(timer); timer = 0; }
      else if (on && ac) { if (ac.resume) ac.resume(); loop(); }
    },
  };
}

// Âm thanh chợ Tết: ưu tiên FILE THẬT `assets/audio/tet-theme.m4a` (CC0, xem CREDITS.md),
// hỏng/không tải được thì tự rơi về bản tổng hợp Web Audio ở trên — không bao giờ im lặng.
// Cùng API { start, stop, isOn, setMuted } nên chỗ gọi không cần biết đang phát nguồn nào.
export function createTetMusic(src) {
  var audio = null, synth = null, on = false, muted = false, broken = false;

  function el() {
    if (audio || broken) return audio;
    try {
      audio = new Audio();
      audio.src = src || 'assets/audio/tet-theme.m4a';
      audio.loop = true;
      audio.preload = 'none';
      audio.volume = 0.55;                       // nhạc nền, không lấn tiếng hiệu ứng
      audio.addEventListener('error', function () { broken = true; });   // lần sau khỏi thử lại
    } catch (e) { broken = true; audio = null; }
    return audio;
  }
  // Chuyển sang tổng hợp nếu file lỗi (error bắn ngay sau play()).
  function fallback() {
    if (!synth) synth = createTetAudio();
    synth.start();
  }

  return {
    start: function () {
      if (on) return;
      on = true; muted = false;
      var a = el();
      if (!a) return fallback();
      var p = a.play();
      if (p && p.catch) p.catch(fallback);       // iOS/Safari: file lỗi → vào catch
      a.addEventListener('error', fallback, { once: true });
    },
    stop: function () {
      on = false;
      if (audio) { try { audio.pause(); } catch (e) {} }
      if (synth) synth.stop();
    },
    isOn: function () { return on && !muted; },
    setMuted: function (m) {
      muted = !!m;
      if (audio) audio.muted = muted;
      if (synth) synth.setMuted(muted);
      if (!muted && on) {
        var a = el();
        if (a && a.paused) { var p = a.play(); if (p && p.catch) p.catch(fallback); }
      }
    },
  };
}
