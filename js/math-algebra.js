// Trang chơi "Đại số tương tác". Đề + đáp án + hạn giờ nằm ở server (scripts/math-algebra.mjs);
// trang này CHỈ vẽ và gửi câu trả lời. Không có gợi ý (sếp chốt).
import { eventSession } from './event-api.js';

const $ = (id) => document.getElementById(id);
const LEVEL_KEY = 'algebra:level';
const view = { level: localStorage.getItem(LEVEL_KEY) || 'easy', sess: null, run: null, round: null, timer: 0, levels: {}, turns: null };
let clockSkew = 0;
const syncClock = (now) => { if (Number.isFinite(now)) clockSkew = now - Date.now(); };
const nowOnServer = () => Date.now() + clockSkew;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const setMsg = (t, kind = '') => { const el = $('v-msg'); el.textContent = t || ''; el.className = 'msg' + (kind ? ' ' + kind : ''); };
const show = (id) => { for (const k of ['v-start', 'v-play', 'v-end', 'v-block']) $(k).hidden = k !== id; };

// ---------- Gọi server ----------
async function call(op, payload = {}) {
  if (!view.sess) return { ok: false, code: 'auth', error: 'Chưa đăng nhập' };
  try {
    const res = await fetch(`${view.sess.endpoint}/algebra`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: view.sess.token, op, ...payload }),
    });
    const data = await res.json().catch(() => ({}));
    syncClock(data && data.now);
    if (!res.ok || !data.ok) return { ok: false, code: data.code || '', error: data.error || `HTTP ${res.status}`, data };
    return { ok: true, data };
  } catch { return { ok: false, error: 'Không kết nối được server' }; }
}

// ---------- Đồ thị ----------
// Mỗi hình có `span` (nửa cạnh khung, đơn vị toạ độ) do SERVER chọn theo đề, để điểm cần
// tìm luôn nằm trong khung. viewBox 320×220, gốc ở (160; 110).
const VIEW_W = 320, VIEW_H = 220, PAD = 10;
const unitOf = (span) => Math.min((VIEW_W - 2 * PAD) / (2 * span), (VIEW_H - 2 * PAD) / (2 * span));
const makeMap = (span) => {
  const u = unitOf(span);
  return { u, px: (x) => 160 + x * u, py: (y) => 110 - y * u };
};
const fmtNum = (n) => String(Math.round(n * 100) / 100).replace('.', ',').replace('-', '−');
const fmtVnd = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';
function gridLines(span) {
  const { u } = makeMap(span);
  const step = Math.max(1, Math.ceil(span / 4));       // nhãn lưới thưa khi span lớn
  let g = '';
  for (let x = 160 - Math.floor(span) * u; x <= 160 + span * u; x += u * step) g += `<line class="grid-line" x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${VIEW_H}"/>`;
  for (let y = 110 - Math.floor(span) * u; y <= 110 + span * u; y += u * step) g += `<line class="grid-line" x1="0" y1="${y.toFixed(1)}" x2="${VIEW_W}" y2="${y.toFixed(1)}"/>`;
  return g;
}
const AXES = '<line class="axis" x1="0" y1="110" x2="320" y2="110"/><line class="axis" x1="160" y1="0" x2="160" y2="220"/>';
function curvePath(f, span) {
  const { px, py } = makeMap(span);
  let d = '';
  for (let X = 0; X <= VIEW_W; X += 3) {
    const x = (X - 160) / unitOf(span);
    const yy = f(x);
    if (!Number.isFinite(yy)) continue;
    const Y = py(yy);
    if (Y < -600 || Y > 800) continue;
    d += (d ? ' L ' : 'M ') + X + ',' + Math.max(-600, Math.min(800, Y)).toFixed(1);
  }
  return d;
}

// ---- Hình cho từng dạng ----
function figureFor(round) {
  const f = round.figure || {};
  const span = f.span || 4;
  const { px, py } = makeMap(span);
  if (round.type === 'parabola') {
    // Đường cong vẽ THEO thanh kéo hiện tại; điểm B cố định. Kéo tới khi đường qua B.
    return `<svg class="fig" viewBox="0 0 ${VIEW_W} ${VIEW_H}" role="img" aria-label="Parabol qua điểm B">
      ${gridLines(span)}${AXES}
      <path class="curve" id="f-curve"></path>
      <circle class="dot" cx="${px(f.x0).toFixed(1)}" cy="${py(f.y0).toFixed(1)}" r="7"/>
      <text class="fig-txt" x="${Math.min(240, px(f.x0) + 12).toFixed(1)}" y="${(py(f.y0) + 26).toFixed(1)}">B(${fmtNum(f.x0)}; ${fmtNum(f.y0)})</text>
    </svg>`;
  }
  if (round.type === 'vertex') {
    // Trục đối xứng mục tiêu (nét đứt) + parabol vẽ theo thanh kéo b.
    return `<svg class="fig" viewBox="0 0 ${VIEW_W} ${VIEW_H}" role="img" aria-label="Parabol và trục đối xứng">
      ${gridLines(span)}${AXES}
      <line class="ref" x1="${px(f.m).toFixed(1)}" y1="0" x2="${px(f.m).toFixed(1)}" y2="${VIEW_H}"/>
      <text class="fig-txt" x="${Math.min(250, Math.max(24, px(f.m) + 6)).toFixed(1)}" y="16">x = ${fmtNum(f.m)}</text>
      <path class="curve" id="f-curve"></path>
    </svg>`;
  }
  if (round.type === 'graph') {
    // Đường cong CỐ ĐỊNH; điểm M trượt theo thanh kéo y.
    return `<svg class="fig" viewBox="0 0 ${VIEW_W} ${VIEW_H}" role="img" aria-label="Đồ thị hàm số">
      ${gridLines(span)}${AXES}
      <path class="curve" d="${curvePath((x) => f.a * x * x + f.c, span)}"/>
      <line class="ref" x1="${px(f.x0).toFixed(1)}" y1="0" x2="${px(f.x0).toFixed(1)}" y2="${VIEW_H}"/>
      <circle class="dot" id="f-dot" cx="${px(f.x0).toFixed(1)}" cy="${py(0).toFixed(1)}" r="7"/>
      <text class="fig-txt" x="24" y="16">x = ${fmtNum(f.x0)}</text>
    </svg>`;
  }
  if (round.type === 'system') {
    return `<svg class="fig" viewBox="0 0 320 120" role="img" aria-label="Hai hoá đơn">
      <rect x="8" y="10" width="170" height="44" rx="10" fill="#F1EEFC"/>
      <text x="20" y="38" font-size="13" font-weight="800" fill="#4A2FA8" id="f-sum1-label"></text>
      <text x="196" y="38" font-size="14" font-weight="900" fill="#241C3D" id="f-sum1"></text>
      <rect x="8" y="62" width="170" height="44" rx="10" fill="#EAF7F1"/>
      <text x="20" y="90" font-size="13" font-weight="800" fill="#16794A" id="f-sum2-label"></text>
      <text x="196" y="90" font-size="14" font-weight="900" fill="#241C3D" id="f-sum2"></text>
    </svg>`;
  }
  return '';
}

// ---- Điều khiển ----
function controlFor(round) {
  const c = round.control;
  if (c.kind === 'choice') {
    return `<div class="choices" id="f-choice">${c.options.map((o) => `
      <button class="choice" type="button" data-k="${esc(o.key)}" aria-pressed="false">
        <span class="k">${esc(o.key)}</span><span>${esc(o.text)}</span>
      </button>`).join('')}</div>`;
  }
  if (c.kind === 'two-sliders') {
    return c.sliders.map((s) => `
      <div class="slider-row">
        <label for="f-${esc(s.id)}">${esc(s.label)}</label>
        <input id="f-${esc(s.id)}" data-sid="${esc(s.id)}" type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.value}">
        <span class="aval" id="f-${esc(s.id)}-v">${fmtVnd(s.value)}</span>
      </div>`).join('');
  }
  return `<div class="slider-row">
      <label for="f-${esc(c.id)}">${esc(c.label)}</label>
      <input id="f-${esc(c.id)}" data-sid="${esc(c.id)}" type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.value}">
      <span class="aval" id="f-${esc(c.id)}-v">${fmtNum(c.value)}</span>
    </div>`;
}

// ---------- Vẽ câu ----------
function paintDots(run) {
  $('v-dots').innerHTML = Array.from({ length: run.rounds }, (_, i) =>
    `<i class="${i < run.idx ? 'ok' : i === run.idx ? 'on' : ''}"></i>`).join('');
}

function paintRound(data) {
  const { run, round } = data;
  view.run = run; view.round = round;
  show('v-play'); setMsg('');
  const TAGS = { parabola: 'Parabol', vertex: 'Đỉnh & trục đối xứng', system: 'Hệ phương trình', roots: 'Nghiệm bậc hai', graph: 'Đọc đồ thị' };
  $('v-tag').textContent = 'Dạng: ' + (TAGS[round.type] || round.type);
  // Đề do server soạn = markdown rất nhẹ: chỉ **đậm**. Escape trước rồi thay.
  $('v-prompt').innerHTML = esc(round.prompt).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  $('v-fig').innerHTML = figureFor(round);
  $('v-control').innerHTML = controlFor(round);
  $('v-progress').textContent = `Câu ${run.idx + 1}/${run.rounds}`;
  $('v-sub').textContent = round.type === 'system' ? 'Kéo hai giá cho khớp cả hai hoá đơn' : round.control.kind === 'choice' ? 'Chọn cặp nghiệm đúng' : 'Kéo cho đúng rồi bấm Kiểm tra';
  paintDots(run);
  // Đo thời gian giải để hiệu chỉnh timer (không gửi lên server, chỉ ghi localStorage
  // cho script đo đọc ra — xem .workspace/algebra-timer-calibration.md).
  view.shownAt = Date.now();
  view.shownType = round.type;
  // Ngân sách câu hiện tại do server gửi (hệ PT +30s). Server cũ không có trường này → 0.
  view.roundBudgetMs = Number(data.budgetMs) || 0;
  wireControls(round);
  startTimer(data.deadlineAt);
}

function wireControls(round) {
  const c = round.control;
  if (c.kind === 'choice') {
    $('f-choice').querySelectorAll('.choice').forEach((b) => {
      b.onclick = () => {
        $('f-choice').querySelectorAll('.choice').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true');
        setMsg('');
      };
    });
    return;
  }
  // Thanh kéo: vẽ lại hình theo giá trị hiện tại.
  $('v-control').querySelectorAll('input[type=range]').forEach((inp) => {
    inp.oninput = () => {
      const sid = inp.dataset.sid;
      const val = Number(inp.value);
      if (round.control.kind === 'two-sliders') {
        $('f-' + sid + '-v').textContent = fmtVnd(val);
        paintSums(round, sid, val);
      } else {
        $('f-' + sid + '-v').textContent = fmtNum(val);
        paintLiveCurve(round, sid, val);
      }
      setMsg('');
    };
    inp.onchange = () => inp.blur && inp.blur();
  });
  // Vẽ trạng thái ban đầu
  if (round.type === 'parabola') paintLiveCurve(round, 'a', Number($('f-a').value));
  if (round.type === 'vertex') paintLiveCurve(round, 'b', Number($('f-b').value));
  if (round.type === 'graph') paintLiveDot(round, Number($('f-y').value));
  if (round.type === 'system') { paintSums(round); }
}

// Parabol: đường cong theo a hiện tại; đổi màu xanh khi đã qua B.
function paintLiveCurve(round, sid, val) {
  const path = $('f-curve');
  if (!path) return;
  const span = (round.figure && round.figure.span) || 4;
  if (sid === 'a') {
    // a = 0 là đường thẳng trùng trục hoành — không phải parabol, ẩn hẳn cho khỏi gây hiểu nhầm.
    if (Math.abs(val) < 1e-9) { path.setAttribute('d', ''); return; }
    path.setAttribute('d', curvePath((x) => val * x * x, span));
    const f = round.figure;
    const hit = Math.abs(val * f.x0 * f.x0 - f.y0) < 0.03;
    path.style.stroke = hit ? 'var(--green)' : 'var(--purple)';
  } else if (sid === 'b') {
    const f = round.figure;
    path.setAttribute('d', curvePath((x) => f.a * x * x + val * x + f.c, span));
    const hit = Math.abs(-val / (2 * f.a) - f.m) < 0.01;
    path.style.stroke = hit ? 'var(--green)' : 'var(--purple)';
  }
}

function paintLiveDot(round, y) {
  const dot = $('f-dot');
  if (!dot) return;
  const span = (round.figure && round.figure.span) || 4;
  const { py } = makeMap(span);
  dot.setAttribute('cy', Math.max(-6, Math.min(226, py(y))).toFixed(1));
}

// Hoá đơn: số tiền tự đổi theo 2 thanh kéo; khớp thì xanh. (Số phải khớp là số ĐỀ cho,
// server giữ đáp án — client chỉ hiển thị phép nhân user tự thấy.)
function paintSums(round, changedId, changedVal) {
  const out = {};
  $('v-control').querySelectorAll('input[type=range]').forEach((i) => { out[i.dataset.sid] = Number(i.value); });
  if (changedId) out[changedId] = changedVal;
  const m = round.prompt.match(/(\d+) bút \+ (\d+) vở = \*\*([\d.]+)đ\*\*\n(\d+) bút \+ (\d+) vở = \*\*([\d.]+)đ\*\*/);
  if (!m) return;
  const [p1, v1, , p2, v2] = [Number(m[1]), Number(m[2]), 0, Number(m[4]), Number(m[5])];
  const t1 = p1 * out.pen + v1 * out.book;
  const t2 = p2 * out.pen + v2 * out.book;
  const g1 = `${p1} bút + ${v1} vở`, g2 = `${p2} bút + ${v2} vở`;
  $('f-sum1-label').textContent = g1; $('f-sum1').textContent = fmtVnd(t1);
  $('f-sum2-label').textContent = g2; $('f-sum2').textContent = fmtVnd(t2);
  // Tô xanh khi khớp đúng số của đề (đọc từ đề, không lộ đáp án giá).
  const s1 = Number(m[3].replace(/\./g, '')), s2 = Number(m[6].replace(/\./g, ''));
  $('f-sum1').style.fill = t1 === s1 ? 'var(--green)' : 'var(--ink)';
  $('f-sum2').style.fill = t2 === s2 ? 'var(--green)' : 'var(--ink)';
}

// ---------- Đồng hồ ----------
const RING = 2 * Math.PI * 30;
function stopTimer() { clearInterval(view.timer); view.timer = 0; }
function startTimer(deadlineAt) {
  stopTimer();
  if (!deadlineAt) return;
  const ring = $('v-ring');
  const paint = () => {
    const left = Math.max(0, deadlineAt - nowOnServer());
    const lvl = (view.run && view.run.level) || view.level;
    const budget = view.roundBudgetMs || Number(view.levels[lvl] && view.levels[lvl].ms) || (view.levelMs && view.levelMs[lvl]) || 75000;
    const frac = Math.max(0, Math.min(1, left / budget));
    ring.style.strokeDashoffset = String(RING * (1 - frac));
    $('v-timer').classList.toggle('low', left <= 5000);
    $('v-secs').textContent = String(Math.ceil(left / 1000));
    if (left <= 0) { stopTimer(); expire(); }
  };
  paint();
  view.timer = setInterval(paint, 200);
}

async function expire() {
  const r = await call('state');
  if (r.ok && r.data.expired) return finish({ lost: true, reason: 'timeout' });
  if (r.ok && r.data.run) return paintRound({ ...r.data });
}

// ---------- Gửi câu trả lời ----------
function payloadNow(round) {
  if (round.control.kind === 'choice') {
    const sel = $('f-choice').querySelector('.choice[aria-pressed="true"]');
    return sel ? { choice: round.control.options.findIndex((o) => o.key === sel.dataset.k) } : null;
  }
  if (round.control.kind === 'two-sliders') {
    const out = {};
    $('v-control').querySelectorAll('input[type=range]').forEach((i) => { out[i.dataset.sid] = Number(i.value); });
    return out;
  }
  const inp = $('v-control').querySelector('input[type=range]');
  return { value: Number(inp.value) };
}

async function check() {
  const round = view.round;
  const payload = payloadNow(round);
  if (payload == null) { setMsg('Chọn một đáp án trước đã.', 'bad'); return; }
  $('v-check').disabled = true;
  const r = await call('answer', { payload });
  $('v-check').disabled = false;
  if (r.ok && r.data.correct) recordSolve(view.shownType, Date.now() - view.shownAt);
  if (!r.ok) {
    if (r.code === 'timeout') return finish({ lost: true, reason: 'timeout' });
    setMsg(r.error || 'Chưa gửi được', 'bad');
    return;
  }
  const d = r.data;
  if (d.won) return finish({ won: true, gained: d.gained });
  if (!d.correct) { setMsg('Chưa đúng — thử lại, đồng hồ vẫn chạy.', 'bad'); return; }
  paintRound({ ...d, run: d.run, round: d.round, deadlineAt: d.deadlineAt });
}

// ---------- Kết thúc ----------
function finish(o) {
  stopTimer();
  show('v-end');
  const won = !!o.won;
  $('v-end-ico').textContent = won ? '🎉' : '⌛';
  $('v-end-title').textContent = won ? 'Hoàn thành cả 5 câu!' : o.reason === 'timeout' ? 'Hết giờ — lượt này thua' : 'Lượt đã kết thúc';
  $('v-end-body').textContent = won ? `Chính xác cả 5 câu. +${o.gained} điểm.` : 'Sai hay quá giờ đều không được điểm — nhưng lượt chơi thì đã dùng.';
  paintTurns(view.turns);
  $('v-end-turns').textContent = view.turnsText || '';
}

function paintTurns(n) {
  const t = Number(n);
  const label = Number.isFinite(t) ? (t > 0 ? `Còn ${t} lượt hôm nay` : 'Hết lượt hôm nay') : '';
  view.turnsText = label;
  if ($('v-turns')) $('v-turns').textContent = label;
  if ($('v-end-turns')) $('v-end-turns').textContent = label;
  if (Number.isFinite(t) && t <= 0) $('v-go').disabled = true;
  view.turns = t;
}

function paintCards(n) {
  const c = Number(n) || 0;
  view.cards = c;
  if ($('v-cards')) { $('v-cards').hidden = c <= 0; $('v-cards').textContent = c > 0 ? `Bạn có ${c} thẻ — hết lượt vẫn chơi thêm được.` : ''; }
}

// ---------- Màn chặn ----------
function block(text, canCard = false) {
  show('v-block');
  $('v-block-body').textContent = text;
  $('v-block-card').hidden = !canCard;
  $('v-block-cards').hidden = !(canCard && (view.cards > 0));
  if (canCard && view.cards > 0) $('v-block-cards').textContent = `Bạn còn ${view.cards} thẻ.`;
}

function outOfTurns(data, noCards = false) {
  const cards = data && Number.isFinite(data.cards) ? data.cards : (view.cards || 0);
  paintCards(cards);
  paintTurns(0);
  block(noCards ? 'Bạn chưa có thẻ. Hoàn thành nhiệm vụ để kiếm thêm.' : 'Hết lượt hôm nay. Mai quay lại nhé.', !noCards && cards > 0);
}

async function start(withCard = false) {
  $('v-go').disabled = true;
  const r = await call('start', { level: view.level, withCard });
  $('v-go').disabled = false;
  if (!r.ok) {
    paintCards(r.data && r.data.cards);
    if (r.code === 'closed') return block(r.error);
    if (r.code === 'turns') return outOfTurns(r.data);
    if (r.code === 'nocards') return outOfTurns(r.data, true);
    setMsg(r.error || 'Chưa bắt đầu được', 'bad');
    return;
  }
  paintCards(r.data.cards);
  paintTurns(r.data.turnsLeft);
  paintRound(r.data);
}

// ---------- Nạp ----------
function paintLevels(levels) {
  view.levels = levels || {};
  view.levelMs = { easy: 75, medium: 45, hard: 30, super: 25 };   // fallback; server ghi đè
  for (const [k, v] of Object.entries(view.levels)) if (v && Number(v.ms) > 0) view.levelMs[k] = Number(v.ms);
  const order = ['easy', 'medium', 'hard', 'super'];
  const list = order.filter((k) => view.levels[k]).map((k) => ({ id: k, ...view.levels[k] }));
  $('v-levels').innerHTML = list.map((l) => `
    <button type="button" data-lvl="${l.id}" aria-pressed="${l.id === view.level}">
      <span class="grow"><b>${esc(l.name)} · ${l.points} điểm</b><small>${esc(l.blurb || '')}</small></span>
    </button>`).join('');
  [...$('v-levels').querySelectorAll('[data-lvl]')].forEach((b) => {
    b.onclick = () => {
      view.level = b.dataset.lvl;
      localStorage.setItem(LEVEL_KEY, view.level);
      [...$('v-levels').querySelectorAll('[data-lvl]')].forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.lvl === view.level)));
    };
  });
}

async function load() {
  const q = new URLSearchParams(location.search);
  // card=1: app đã tiêu thẻ rồi, vào đây chỉ để chơi tiếp.
  view.fromCard = q.get('card') === '1';
  const r = await call('state');
  if (!r.ok) { show('v-start'); setMsg(r.error || 'Không tải được', 'bad'); return; }
  const d = r.data;
  paintLevels(d.levels);
  paintCards(d.cards);
  paintTurns(d.turnsLeft);
  if (!d.open) return block(d.error || `Game chỉ mở ${d.schedule || '—'}`);
  if (d.expired) return finish({ lost: true, reason: 'timeout' });
  if (d.run) return paintRound(d);
  show('v-start');
  if (view.fromCard) return start(false);   // lượt đã mở sẵn bằng thẻ, resume ngay
}

// Ghi thời gian giải từng dạng (từ lúc đề hiện tới lúc bấm đúng) vào localStorage.
function recordSolve(type, ms) {
  if (!type || !Number.isFinite(ms) || ms <= 0) return;
  try {
    const k = 'algebra:solveTimes';
    const all = JSON.parse(localStorage.getItem(k) || '{}');
    (all[type] = all[type] || []).push(Math.round(ms));
    all[type] = all[type].slice(-300);
    localStorage.setItem(k, JSON.stringify(all));
  } catch {}
}

function toast(t) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = t;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

(async () => {
  $('v-go').onclick = () => start(false);
  $('v-check').onclick = check;
  $('v-again').onclick = () => { show('v-start'); load(); };
  $('v-close').onclick = () => location.assign('../index.html#minigames');
  $('v-block-card').onclick = async () => {
    const go = await askCard();
    if (!go) return;
    $('v-block-card').disabled = true;
    await start(true);
    $('v-block-card').disabled = false;
  };
  view.sess = await eventSession();
  if (!view.sess) { show('v-start'); setMsg('Chưa đăng nhập — mở app rồi vào lại.', 'bad'); $('v-go').disabled = true; return; }
  await load();
})();

function askCard() {
  return new Promise((resolve) => {
    const dlg = $('v-confirm');
    $('v-confirm-title').textContent = 'Dùng 1 thẻ?';
    $('v-confirm-body').textContent = `Đổi 1 thẻ lấy 1 lượt Đại số tương tác hôm nay. Bạn còn ${view.cards || 0} thẻ.`;
    dlg.returnValue = '';
    dlg.onclose = () => resolve(dlg.returnValue === 'yes');
    dlg.showModal();
  });
}
$('v-yes').onclick = () => { $('v-confirm').close('yes'); };
$('v-no').onclick = () => { $('v-confirm').close('no'); };
