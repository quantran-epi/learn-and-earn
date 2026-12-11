// Âm thanh Tết cổ truyền — TỔNG HỢP bằng Web Audio, không tải file nào:
// không bản quyền, không thêm KB vào bundle, chạy được offline và WebView Chrome cũ.
// Ba lớp: trống hội (thump), pháo (nhiễu burst), chuông chùa/mõ (chuông chuông đồng).
// Trống + pháo theo nhịp, chuông điểm mỗi 8 nhịp, giai điệu ngũ cung thưa ở trên.
// Trình duyệt chặn AudioContext trước thao tác user → phải gọi start() từ 1 cú bấm.
// Không dùng ?. ?? Array.at Object.fromEntries (WebView cũ).

var NOTE = { do: 261.63, re: 293.66, mi: 329.63, sol: 392.0, la: 440.0, do2: 523.25, re2: 587.33 };
// Ngũ cung Việt (hò xự xang xê cống) — 5 nốt, không nửa cung, nghe ra "hơi cổ truyền".
var PENTA = [NOTE.do, NOTE.re, NOTE.mi, NOTE.sol, NOTE.la, NOTE.do2, NOTE.re2];

function ctxOf() {
  var AC = window.AudioContext || window.webkitAudioContext;
  return AC ? new AC() : null;
}

// Trống hội: sóng sin tụt tần nhanh (60→45 Hz) + nhiễu rất ngắn ở đầu = tiếng "thịch".
function drum(ac, at, gain) {
  var o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(140, at);
  o.frequency.exponentialRampToValueAtTime(52, at + 0.09);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
  o.connect(g); g.connect(ac.destination);
  o.start(at); o.stop(at + 0.36);
}

// Pháo: nhiễu trắng lọc bandpass + tắt cực nhanh = tiếng "đốp".
function firecracker(ac, at, gain) {
  var len = Math.floor(ac.sampleRate * 0.09);
  var buf = ac.createBuffer(1, len, ac.sampleRate);
  var d = buf.getChannelData(0);
  for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
  var src = ac.createBufferSource(); src.buffer = buf;
  var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.8;
  var g = ac.createGain(); g.gain.value = gain;
  src.connect(bp); bp.connect(g); g.connect(ac.destination);
  src.start(at);
}

// Chuông đồng: 2 sóng sin lệch tần (tỉ lệ không nguyên) → tiếng ngân kim loại.
function bell(ac, at, freq, gain) {
  [1, 2.76].forEach(function (mul, k) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = freq * mul;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain / (k + 1), at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 2.4 / (k + 1));
    o.connect(g); g.connect(ac.destination);
    o.start(at); o.stop(at + 2.6);
  });
}

// Đàn tranh giả: tam giác + tắt dần ngắn, có rung nhẹ.
function pluck(ac, at, freq, gain) {
  var o = ac.createOscillator(), g = ac.createGain();
  o.type = 'triangle'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
  o.connect(g); g.connect(ac.destination);
  o.start(at); o.stop(at + 1.0);
}

// Trả { start, stop, setMuted, isOn } — start() phải gọi trong 1 sự kiện bấm.
export function createTetAudio() {
  var ac = null, timer = 0, step = 0, muted = false, on = false;
  var BPM = 92, beat = 60 / BPM;

  function schedule() {
    if (!ac || !on) return;
    var t = ac.currentTime + 0.05;
    // Nhịp trống: mạnh ở phách 1 và 3, nhẹ ở 2 và 4.
    for (var b = 0; b < 4; b++) drum(ac, t + b * beat, b % 2 === 0 ? 0.11 : 0.055);
    // Pháo: rải ngẫu nhiên trong 4 nhịp, thưa (không ồn).
    for (var k = 0; k < 3; k++) {
      var r = Math.random();
      if (r < 0.55) firecracker(ac, t + Math.random() * beat * 4, 0.035 + Math.random() * 0.03);
    }
    // Chuông mỗi 8 nhịp (2 vòng).
    if (step % 2 === 0) bell(ac, t, NOTE.sol / 2, 0.05);
    // Giai điệu ngũ cung: 2–3 nốt mỗi vòng, chọn ngẫu nhiên trong thang.
    var notes = 2 + (Math.random() < 0.4 ? 1 : 0);
    for (var n = 0; n < notes; n++) {
      pluck(ac, t + Math.random() * beat * 3.6, PENTA[Math.floor(Math.random() * PENTA.length)], 0.028);
    }
    step++;
    // Nhịp tiếp: hẹn trước khi vòng này hết để không bị hụt.
    timer = setTimeout(schedule, beat * 4 * 1000 - 200);
  }

  return {
    start: function () {
      if (on) return;
      if (!ac) { ac = ctxOf(); if (!ac) return; }
      if (ac.state === 'suspended' && ac.resume) ac.resume();
      on = true;
      if (muted) { ac.suspend && ac.suspend(); return; }
      schedule();
    },
    stop: function () {
      on = false;
      clearTimeout(timer); timer = 0;
      if (ac) { try { ac.suspend(); } catch (e) {} }
    },
    isOn: function () { return on; },
    setMuted: function (m) {
      muted = !!m;
      if (!ac) return;
      if (muted) { clearTimeout(timer); timer = 0; try { ac.suspend(); } catch (e) {} }
      else if (on) { try { ac.resume(); } catch (e2) {} schedule(); }
    },
  };
}
