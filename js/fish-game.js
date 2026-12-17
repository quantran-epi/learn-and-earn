// ---- Cá Lớn Nuốt Cá Bé — logic trang chơi (nhúng trong docs/fish-event.html) ----
import { FISH_ZONES, fishZone, FISH_PASS, fishQuiz } from './fish-data.js';
import { eventSession, eventAction, eventState } from './event-api.js';
import { traceStart, traceShown, traceAnswer, traceTimes } from './answer-trace.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RULES_KEY = 'fish-rules-seen:v1';
const GAME_SECONDS = 75;
const HEARTS = 3;

let session = null;
let prog = { done: {}, try: {}, rewardAt: 0, test: false };
let zone = 1;

/* ---------- tiến trình (localStorage chỉ là bản tạm; server là nguồn thật) ---------- */
// Gate giống trang Ngôi Đền (docs/sponza-secret.html `denyGate`): không có session hoặc
// admin chưa push event cho user này thì KHÔNG chơi được — gõ thẳng URL cũng chặn.
function denyGate(msg) {
  running = false; paused = true;
  $('rules').classList.remove('open');
  $('result').classList.remove('open');
  $('qcount').textContent = '';
  $('qtext').textContent = msg;
  $('qwhy').innerHTML = '<a href="../index.html" style="color:var(--sea)">← Về app</a>';
  $('help').style.display = 'none';
  $('cv').style.display = 'none';
  const h = $('hold'); h.style.display = 'none';
}
const applyServer = (srv) => {
  const f = srv && srv.fish;
  if (!f) return false;
  prog.done = f.done && typeof f.done === 'object' ? f.done : {};
  prog.try = f.try && typeof f.try === 'object' ? f.try : {};
  prog.rewardAt = +f.rewardAt || 0;
  prog.test = !!(srv.events && srv.events.fish && srv.events.fish.data && srv.events.fish.data.test);
  return true;
};
const nextZone = () => { for (const z of FISH_ZONES) if (!prog.done[z.n]) return z.n; return 0; };
const unlocked = (z) => {
  if (prog.done[z] || prog.test) return true;
  for (let i = 1; i < z; i++) if (!prog.done[i]) return false;
  return true;
};

/* ---------- trạng thái lượt ---------- */
let quiz = [];        // câu của lượt (cùng bộ server chấm)
let qi = 0;           // chỉ số câu hiện tại
let hearts = HEARTS;
let timeLeft = GAME_SECONDS;
let running = false;  // vòng chơi có đang chạy (bắt đầu tính giờ)
let paused = false;   // modal luật đang mở
let lastTs = 0;
let questionLock = false;   // đã trả lời câu hiện tại, đang chuyển câu
let answers = {};           // {câuId: đáp án} — gửi server chấm
let trace = traceStart();
let correctCount = 0;
let turnEnded = false;   // chặn endTurn chạy 2 lần (hết giờ + hết tim cùng frame)
let combo = 0;           // chuỗi ăn liên tiếp
let comboT = 0;          // thời điểm ăn gần nhất (ms) — quá 2s là đứt combo
let bestCombo = 0;
let shake = 0;           // 0..1, giảm dần; mỗi frame dịch canvas
let bossKilled = false;  // cá trùm của câu hiện tại đã bị ăn (chỉ khi đủ combo)

/* ---------- âm thanh (WebAudio oscillator, 0 file; Chrome cũ dùng webkitAudioContext) ---------- */
let actx = null;
function audio() {
  if (actx) return actx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { actx = new AC(); } catch { actx = null; }
  return actx;
}
// Một nốt ngắn: type sóng, tần số, thời lượng. Người gọi quyết định giai điệu.
function beep(freq, dur, type, gain) {
  const a = audio();
  if (!a) return;
  if (a.state === 'suspended') { try { a.resume(); } catch { } }
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.value = 0.0001;
  o.connect(g); g.connect(a.destination);
  const t = a.currentTime;
  g.gain.exponentialRampToValueAtTime(gain == null ? 0.14 : gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.02);
}
const sfxEat = () => { beep(660, 0.09, 'triangle', 0.12); setTimeout(() => beep(990, 0.1, 'triangle', 0.1), 55); };
const sfxBad = () => { beep(180, 0.22, 'sawtooth', 0.13); setTimeout(() => beep(120, 0.25, 'sawtooth', 0.11), 90); };
const sfxBoss = () => { beep(300, 0.12, 'square', 0.12); setTimeout(() => beep(420, 0.12, 'square', 0.1), 80); setTimeout(() => beep(620, 0.18, 'square', 0.1), 160); };
const sfxWin = () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.16, 'triangle', 0.11), i * 110)); };

/* ---------- canvas ---------- */
const cv = $('cv');
const ctx = cv.getContext('2d');
let W = 0, H = 0;
function resize() {
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  W = cv.clientWidth || 320; H = cv.clientHeight || 400;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (player) keepInside(player);
  for (const f of fishes) keepInside(f);
}
window.addEventListener('resize', resize);

let fishes = [];
let player = null;
let target = null;

function keepInside(f) {
  if (f.x < f.r) { f.x = f.r; f.vx = Math.abs(f.vx); }
  if (f.x > W - f.r) { f.x = W - f.r; f.vx = -Math.abs(f.vx); }
  if (f.y < f.r) { f.y = f.r; f.vy = Math.abs(f.vy); }
  if (f.y > H - f.r) { f.y = H - f.r; f.vy = -Math.abs(f.vy); }
}

function spawnTurn(q) {
  const z = fishZone(zone);
  fishes = [];
  const opts = q.options.slice(0, 4);
  const n = opts.length;
  opts.forEach((o, i) => {
    const len = String(o).length;
    const r = Math.max(34, Math.min(62, 28 + len * 3.0));
    const x = W * (n === 1 ? 0.5 : (i + 1) / (n + 1));
    const y = H * (i % 2 ? 0.34 : 0.60);
    fishes.push({
      kind: 'opt', idx: i, text: String(o), r,
      x, y,
      vx: (Math.random() < .5 ? -1 : 1) * (16 + Math.random() * 12) * z.speed,
      vy: (Math.random() < .5 ? -1 : 1) * (10 + Math.random() * 10) * z.speed,
      phase: Math.random() * 6.283,
    });
  });
  for (let s = 0; s < z.sharks; s++) {
    fishes.push({
      kind: 'shark', r: 30 + Math.random() * 12,
      x: W * (0.2 + Math.random() * 0.6), y: H * (0.14 + Math.random() * 0.72),
      vx: (Math.random() < .5 ? -1 : 1) * (20 + Math.random() * 16) * z.speed,
      vy: (Math.random() < .5 ? -1 : 1) * (14 + Math.random() * 12) * z.speed,
      phase: Math.random() * 6.283,
    });
  }
  player = { kind: 'you', r: 16 + Math.min(10, correctCount * 1.2), x: W / 2, y: H * 0.82, vx: 0, vy: 0, phase: 0 };
  target = null;
}

function drawFish(f, t) {
  const wob = Math.sin(t * 0.0025 + f.phase) * 0.12;
  ctx.save();
  ctx.translate(f.x, f.y);
  const flip = f.vx < 0 ? -1 : 1;
  ctx.scale(flip, 1);
  ctx.rotate(wob * 0.3);
  let fill = '#3fb6e0', edge = '#7fe0ff';
  if (f.kind === 'shark') { fill = '#7b46c4'; edge = '#c9a2ff'; }
  if (f.kind === 'you') { fill = '#ffd166'; edge = '#fff3c4'; }
  // đuôi
  ctx.beginPath();
  ctx.moveTo(-f.r * 0.85, 0);
  ctx.lineTo(-f.r * 1.5, -f.r * 0.55);
  ctx.lineTo(-f.r * 1.5, f.r * 0.55);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  // thân
  ctx.beginPath();
  ctx.ellipse(0, 0, f.r * 1.15, f.r * 0.78, 0, 0, 6.283);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = edge; ctx.stroke();
  // mắt
  ctx.beginPath(); ctx.arc(f.r * 0.55, -f.r * 0.18, Math.max(2, f.r * 0.09), 0, 6.283);
  ctx.fillStyle = '#04121d'; ctx.fill();
  // chữ đáp án — không lật ngược
  if (f.text) {
    ctx.save();
    ctx.scale(flip, 1);
    const fs = f.r > 46 ? 15 : 13;
    ctx.font = `800 ${fs}px -apple-system,Segoe UI,Roboto,Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const words = f.text.split(' ');
    if (f.text.length > 8 && words.length > 1) {
      const lines = []; let line = '';
      for (const w of words) {
        if (line && (line + ' ' + w).length > 9) { lines.push(line); line = w; }
        else line = line ? line + ' ' + w : w;
      }
      if (line) lines.push(line);
      const show = lines.slice(0, 2);
      show.forEach((ln, i) => {
        const y = (i - (show.length - 1) / 2) * (fs + 2);
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.strokeText(ln, 0, y);
        ctx.fillStyle = '#06131c'; ctx.fillText(ln, 0, y);
      });
    } else {
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = '#06131c'; ctx.fillText(f.text, 0, 0);
    }
    ctx.restore();
  }
  if (f.kind === 'shark') {
    ctx.font = '900 12px -apple-system,Segoe UI,Roboto,Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText('🦈', 0, -f.r * 0.6);
  }
  ctx.restore();
}

function draw(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a3550'); g.addColorStop(0.55, '#062338'); g.addColorStop(1, '#03141f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(120,200,230,.10)';
  for (let i = 0; i < 10; i++) {
    const bx = (i * 97 + (t * 0.02) % 400) % W;
    const by = H - ((t * 0.03 + i * 71) % (H + 80));
    ctx.beginPath(); ctx.arc(bx, by, 2.5 + (i % 3), 0, 6.283); ctx.fill();
  }
  for (const f of fishes) if (!f.dead) drawFish(f, t);
  if (player && !questionLock) drawFish(player, t);
}

/* ---------- vòng lặp ---------- */
function step(dt, t) {
  if (!running || paused) return;
  timeLeft = Math.max(0, timeLeft - dt);
  $('timer').textContent = Math.ceil(timeLeft);
  if (timeLeft <= 0) { endTurn(false); return; }

  if (target && player) {
    const dx = target.x - player.x, dy = target.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const sp = 300;
    if (d < 8) target = null;          // tới đích thì dừng (tap 1 lần vẫn bơi được)
    else { player.x += (dx / d) * sp * dt; player.y += (dy / d) * sp * dt; }
    keepInside(player);
  }

  for (const f of fishes) {
    if (f.dead) continue;
    f.x += f.vx * dt; f.y += f.vy * dt;
    f.vy += Math.sin(t * 0.001 + f.phase) * 6 * dt;
    keepInside(f);
  }

  if (player && !questionLock) {
    for (const f of fishes) {
      if (f.dead) continue;
      const rad = (player.r + f.r) * 0.82;   // chạm rộng hơn hình vẽ
      const dx = f.x - player.x, dy = f.y - player.y;
      if (dx * dx + dy * dy > rad * rad) continue;
      if (f.kind === 'shark') {
        if (f.r > player.r) { f.dead = true; loseHeart('Cá mập cắn!'); }
        continue;
      }
      const q = quiz[qi];
      questionLock = true;
      traceAnswer(trace, q.id);
      target = null;
      if (f.idx === q.answer) {
        f.dead = true;
        correctCount++;
        answers[q.id] = f.idx;
        $('qwhy').innerHTML = `<b>Đúng.</b> ${esc(q.why || '')}`;
        flash('+1', '#5fe08d');
        setTimeout(() => { if (running) nextQuestion(); }, 350);
      } else {
        f.dead = true;
        answers[q.id] = f.idx;
        loseHeart('Sai rồi!');
        $('qwhy').innerHTML = `<b>Chưa đúng.</b> Đáp án: <b>${esc(q.options[q.answer])}</b>`;
        if (hearts > 0) setTimeout(() => { if (running) nextQuestion(); }, 1100);
      }
      return;
    }
  }
}

let flashTimer = 0;
function flash(text, color) {
  const el = $('toast');
  el.textContent = text; el.style.color = color;
  el.classList.add('show');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => el.classList.remove('show'), 520);
}

function loseHeart(msg) {
  hearts = Math.max(0, hearts - 1);
  renderHearts();
  if (hearts <= 0) { endTurn(false); return; }
}

function loop(ts) {
  if (!lastTs) lastTs = ts;
  let dt = (ts - lastTs) / 1000;
  lastTs = ts;
  if (dt > 0.05) dt = 0.05;
  step(dt, ts);
  draw(ts);
  requestAnimationFrame(loop);
}

/* ---------- luồng câu ---------- */
function renderHearts() {
  $('hearts').innerHTML = Array.from({ length: HEARTS }, (_, i) => `<i class="${i < hearts ? 'on' : ''}">❤</i>`).join('');
}

function drawQuestion() {
  if (quiz[qi]) traceShown(trace, quiz[qi].id);
  const q = quiz[qi];
  $('qcount').textContent = `Câu ${Math.min(qi + 1, quiz.length)} / ${quiz.length}`;
  $('qtext').textContent = q.q;
  $('qwhy').innerHTML = '';
  questionLock = false;
  spawnTurn(q);
  running = true;
}

function nextQuestion() {
  qi++;
  if (qi >= quiz.length) { endTurn(true); return; }
  drawQuestion();
}

function hold(text) {
  const h = $('hold');
  h.querySelector('b').textContent = text;
  h.style.display = text ? 'flex' : 'none';
}

function startTurn() {
  const z = fishZone(zone);
  quiz = fishQuiz(zone, prog.try[zone] || 0);
  if (!quiz.length) { $('qtext').textContent = 'Không tải được bộ câu — thử lại sau.'; return; }
  qi = 0; hearts = HEARTS; timeLeft = GAME_SECONDS; correctCount = 0; answers = {}; questionLock = false; turnEnded = false; trace = traceStart();
  fishes = []; player = null; target = null;   // xoá cá của lượt trước, tránh lẫn khi đếm ngược
  $('zoneName').innerHTML = `${esc(z.name)}<small>Đã xong ${Object.keys(prog.done).length}/4 vùng</small>`;
  $('timer').textContent = Math.ceil(timeLeft);
  renderHearts();
  $('result').classList.remove('open');
  resize();
  running = false;
  hold('3');
  setTimeout(() => hold('2'), 350);
  setTimeout(() => hold('1'), 700);
  setTimeout(() => { hold(''); drawQuestion(); }, 1100);
}

async function endTurn(finished) {
  if (turnEnded) return;
  turnEnded = true;
  running = false;
  questionLock = true;
  hold('');
  const total = Object.keys(answers).length;
  let passed = finished && total === quiz.length && correctCount >= FISH_PASS;
  let gained = 0, note = '';
  // Server trả lỗi → KHÔNG tin kết quả client: không đánh dấu vùng xong, không hiện điểm.
  // (Lỗi cũ: vẫn set prog.done và hiện điểm dù server từ chối — người chơi tưởng đã qua.)
  const practice = !session;        // luyện không đăng ký: tiến trình chỉ trên máy này
  let serverOk = practice;
  if (session && Object.keys(answers).length) {
    const res = await eventAction(session, { type: 'fish', zone, answers, times: traceTimes(trace), startedAt: trace.startedAt, source: 'api:fish-game' });
    if (res.ok) {
      serverOk = true;
      passed = res.data.passed === true;
      gained = res.data.gained || 0;
      applyServer(res.data.state);
    } else {
      passed = false;
      gained = 0;
      note = `Chưa lưu được điểm: ${res.error}`;
    }
  } else if (!session) {
    note = 'Chưa đăng ký tài khoản trong app — điểm vùng này không được lưu.';
  }
  if (serverOk && passed) { prog.done[zone] = { right: correctCount, total: quiz.length, at: Date.now() }; }
  // Server đã tăng try và trả về trong state (applyServer) — KHÔNG cộng thêm lần nữa.
  // (Bản cũ cộng thêm 1 → client lệch dần, tới lần trượt thứ 3 server báo
  //  "Bộ câu trả lời không khớp lượt chơi này" và người chơi kẹt vĩnh viễn.)
  else if (practice && !passed) { prog.try[zone] = (prog.try[zone] || 0) + 1; }

  const z = fishZone(zone);
  const allDone = FISH_ZONES.every((x) => prog.done[x.n]);
  $('rTitle').textContent = passed ? `Qua ${z.name}` : 'Chưa đạt';
  $('rPts').textContent = passed ? `+${gained || z.pts}` : `${correctCount}/${quiz.length} câu`;
  $('rNote').textContent = (passed
    ? (allDone ? 'Bạn đã qua cả bốn vùng biển. Cá lớn nhất biển.' : 'Vùng tiếp theo đã mở.')
    : `Chưa đạt ${FISH_PASS}/10 — làm lại nhé.`) + (note ? ' ' + note : '');
  const nz = nextZone();
  $('rGo').textContent = passed ? (allDone ? 'Chơi lại' : 'Vùng tiếp') : 'Làm lại';
  $('rGo').dataset.next = String(passed ? (nz || zone) : zone);
  $('result').classList.add('open');
}

/* ---------- chạm / kéo ---------- */
cv.addEventListener('pointerdown', (e) => {
  if (!running || paused || questionLock) return;
  const r = cv.getBoundingClientRect();
  target = { x: e.clientX - r.left, y: e.clientY - r.top };
});
cv.addEventListener('pointermove', (e) => {
  if (!running || paused || questionLock || !target) return;
  if (e.pointerType === 'mouse' && !e.buttons) return;
  const r = cv.getBoundingClientRect();
  target = { x: e.clientX - r.left, y: e.clientY - r.top };
});
// KHÔNG xoá target ở pointerup: chạm 1 lần (không kéo) vẫn phải bơi tới điểm chạm.
// Target tự xoá khi cá tới đích (step) hoặc khi chạm điểm mới.
cv.addEventListener('pointercancel', () => { target = null; });

/* ---------- nút ---------- */
function openRules() { paused = true; $('rules').classList.add('open'); }
$('help').addEventListener('click', openRules);
$('rulesOk').addEventListener('click', () => {
  try { localStorage.setItem(RULES_KEY, '1'); } catch { /* private */ }
  $('rules').classList.remove('open');
  paused = false;
});
$('rGo').addEventListener('click', () => {
  const nz = parseInt($('rGo').dataset.next, 10) || zone;
  zone = Math.max(1, Math.min(4, nz));
  $('result').classList.remove('open');
  if (!unlocked(zone)) zone = nextZone() || 1;
  startTurn();
});
$('rHome').addEventListener('click', () => { location.href = '../index.html'; });

/* ---------- khởi động ---------- */
const params = new URLSearchParams(location.search);
zone = Math.max(1, Math.min(4, parseInt(params.get('z') || '1', 10) || 1));

(async () => {
  session = await eventSession();
  if (session) {
    try {
      const res = await eventState(session);
      if (res.ok) {
        const ev = res.data && res.data.state ? res.data.state.events : null;
        // Gate: admin phải push event cho đúng user này (sếp chốt luật chung).
        if (!ev || !ev.fish || !ev.fish.on) { denyGate('Sự kiện chưa mở cho tài khoản này.'); return; }
        applyServer(res.data.state);
      } else {
        denyGate('Không tải được sự kiện — thử lại sau.');
        return;
      }
    } catch { denyGate('Không kết nối được server — thử lại sau.'); return; }
  } else {
    // Chưa đăng ký = không biết được admin đã push hay chưa → chặn, như trang Ngôi Đền.
    // (Bản cũ cho chơi tự do và đọc tiến trình từ localStorage → sửa localStorage là mở hết vùng.)
    denyGate('Sự kiện này cần mở từ app. Hãy đăng ký tài khoản trong app rồi quay lại.');
    return;
  }
  if (!unlocked(zone)) zone = nextZone() || 1;
  if (!nextZone()) zone = 4;

  // ponytail: hook chụp ảnh/test — bỏ khi sếp test bằng tài khoản thật.
  window.__fish = {
    start: (z) => { if (z) zone = z; startTurn(); },
    quiz: () => quiz, answers, prog,
    // Bơi tới con cá đáp án đúng / sai để test va chạm.
    eat: (correct = true) => {
      const q = quiz[qi];
      const want = correct ? q.answer : (q.answer + 1) % q.options.length;
      const f = fishes.find((x) => x.kind === 'opt' && x.idx === want);
      if (f && player) { player.x = f.x; player.y = f.y; }
    },
    state: () => ({ zone, qi, hearts, timeLeft, correct: correctCount, running, paused }),
    finish: () => endTurn(true),
  };

  let seenRules = false;
  try { seenRules = localStorage.getItem(RULES_KEY) === '1'; } catch { /* private */ }
  resize();
  requestAnimationFrame(loop);
  if (seenRules) startTurn();
  else {
    // lần đầu: hiện luật; nút Đã hiểu → bắt đầu
    openRules();
    $('rulesOk').addEventListener('click', () => startTurn(), { once: true });
  }
})();
