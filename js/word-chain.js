// Trang chơi Nối từ tiếng Anh. Cùng origin với app nên đọc kết nối đã lưu
// (IndexedDB len10-quest / auth:v1) qua js/event-api.js — không nhét token vào URL.
// Luật + chấm từ ở server; ĐỒNG HỒ do trang này giữ (sếp chốt 2026-12-12).
// Client đếm bằng performance.now() (đơn điệu): đổi giờ máy/múi giờ không ảnh hưởng.
// Gửi từ → pause; kết quả về → resume. Đếm về 0 → client báo thua qua op 'timeout'.
import { eventSession } from './event-api.js';
import { floatGain } from './event-fx.js';

const $ = (id) => document.getElementById(id);
const LEVEL_KEY = 'chain:level';
// Loading cute đã duyệt — xoay 2.5 giây/câu.
const CUTE = ['Đang nhờ AI nghĩ chút xíu…', 'AI đang gọt bút chì…', 'Chờ AI lật sách tra cứu…', 'AI đang vắt óc suy nghĩ…', 'Sắp xong rồi, đợi AI thêm chút nha…'];

const view = { level: localStorage.getItem(LEVEL_KEY) || 'easy', sess: null, run: null, timer: 0, cute: 0, loading: false };
const show = (el) => { for (const id of ['v-start', 'v-play', 'v-end', 'v-block']) $(id).hidden = id !== el; };
const setMsg = (t, kind = '') => { const el = $('v-msg'); el.textContent = t || ''; el.className = 'msg' + (kind ? ' ' + kind : ''); };

// Route riêng POST /chain (không phải root như action của event).
async function call(op, payload = {}) {
  try {
    const res = await fetch(`${view.sess.endpoint}/chain`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: view.sess.token, op, ...payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return { ok: false, code: data.code || '', error: data.error || `HTTP ${res.status}`, data };
    return { ok: true, data };
  } catch {
    return { ok: false, error: 'Không kết nối được server' };
  }
}

// ---------- Loading AI dùng chung (spinner + câu cute) ----------
function startLoading(text) {
  view.loading = true;
  stopTimer();
  $('v-ask').hidden = true;
  $('v-loading').hidden = false;
  if (text) $('v-load-txt').textContent = text;
  else {
    $('v-load-txt').textContent = CUTE[0];
    clearInterval(view.cute);
    view.cute = setInterval(() => {
      const i = CUTE.indexOf($('v-load-txt').textContent);
      $('v-load-txt').textContent = CUTE[(i + 1) % CUTE.length];
    }, 2500);
  }
}
function stopLoading() {
  view.loading = false;
  clearInterval(view.cute); view.cute = 0;
  $('v-loading').hidden = true;
}

// ---------- Countdown: chỉ chạy trong LƯỢT CỦA BẠN ----------
function stopTimer() { clearInterval(view.timer); view.timer = 0; view.timerState = null; }
const RING = 2 * Math.PI * 30;   // chu vi vòng r=30
// Đồng hồ của MỘT lượt user: đếm đúng `turnMs` của mức (30/20/15/15s) bằng
// performance.now(). `leftMs` là số còn lại mang theo khi resume (gõ sai nhập lại thì
// KHÔNG được đếm lại đủ — sếp chốt "resume").
function startTimer(turnMs, leftMs) {
  stopTimer();
  const budget = Number(turnMs) || 30000;
  let leftMs0 = Number.isFinite(leftMs) ? leftMs : budget;
  leftMs0 = Math.max(0, Math.min(budget, leftMs0));
  const t0 = performance.now();
  const ring = $('v-ring');
  view.timerState = { t0, leftMs0, budget };
  const paint = () => {
    const left = Math.max(0, leftMs0 - (performance.now() - t0));
    const frac = Math.max(0, Math.min(1, left / budget));
    if (ring) ring.style.strokeDashoffset = String(RING * (1 - frac));
    $('v-timer').classList.toggle('low', left <= 10000);
    $('v-timer').classList.remove('turn-ai');
    $('v-secs').textContent = String(Math.ceil(left / 1000));
    $('v-turn').textContent = `Lượt của bạn · còn ${Math.ceil(left / 1000)}s`;
    if (left <= 0) { stopTimer(); tellTimeout(); }   // client trigger hết giờ
  };
  paint();
  view.timer = setInterval(paint, 200);
}
// Số ms còn lại của lượt đang đếm (để resume sau khi gõ sai / AI chấm chậm).
function timerLeft() {
  const t = view.timerState;
  if (!t) return 0;
  return Math.max(0, t.leftMs0 - (performance.now() - t.t0));
}

function paintChain(run, freshFrom = -1) {
  const by = run.by || [];
  const box = $('v-chain');
  const prev = box.querySelectorAll('.bubble').length;
  box.innerHTML = run.chain.map((w, i) => {
    const ai = by[i] === 'ai';
    return `<div class="bubble ${ai ? '' : 'me'} ${i >= freshFrom && i >= prev ? 'new' : ''}">
      <span class="who" aria-hidden="true">${ai ? '🤖' : '🙋'}</span><span class="txt">${esc(w)}</span></div>`;
  }).join('');
  if (run.chain.length > prev) box.scrollTop = box.scrollHeight;
  $('v-progress').textContent = `Bạn đã nối: ${run.userWords}/${run.goal}`;
}
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Sai từ / lỗi mạng / AI bận: mở lại ô nhập NGAY trong lượt hiện tại. Ô chỉ biến mất khi
// hết giờ, khi chuyển lượt AI, hoặc khi kết thúc lượt — không ẩn vì một câu từ chối.
// `turnMs` là ngân sách mức; RESUME từ view.pausedLeft (số ms còn lại lúc gửi), không
// đếm lại đủ và không dư giờ.
function resumeAsk(text, bad = true, turnMs = 0) {
  stopLoading();
  $('v-ask').hidden = false;
  $('v-word').disabled = false;
  $('v-send').disabled = false;
  $('v-word').value = '';
  setMsg(text || '', bad ? 'bad' : '');
  startTimer(turnMs || (view.run && view.run.turnMs) || 30000, view.pausedLeft);
  view.pausedLeft = null;
  setTimeout(() => { try { $('v-word').focus(); } catch {} }, 40);
}

function paintPlay(run) {
  view.run = run;
  show('v-play');
  paintChain(run);
  if (run.turns === 'ai') {
    // Lượt AI: đồng hồ dừng, hiện loading tới khi AI nối xong.
    $('v-turn').textContent = 'Lượt của AI';
    $('v-timer').classList.add('turn-ai');
    $('v-timer').classList.remove('low');
    $('v-secs').textContent = '🤖';
    $('v-hint').textContent = `AI phải nối tiếp bằng chữ ${run.letter.toUpperCase()}`;
    startLoading('AI đang tìm từ…');
    runAiTurn();
    return;
  }
  $('v-hint').textContent = `Nối tiếp bằng chữ ${run.letter.toUpperCase()}`;
  $('v-ask').hidden = false;
  $('v-word').value = '';
  $('v-word').disabled = false;
  $('v-send').disabled = false;
  setMsg('');
  startTimer(run.turnMs || 30000);
  setTimeout(() => { try { $('v-word').focus(); } catch {} }, 60);
}

// AI chưa kịp nối ở lần trước (mất mạng / AI lỗi): gọi op 'ai'.
async function runAiTurn() {
  const r = await call('ai');
  if (!r.ok) { resumeAsk(r.error || 'AI đang bận, thử lại sau vài giây. Bạn không mất lượt.', true, r.data?.turnMs); return; }
  stopLoading();
  const d = r.data;
  if (d.won) return finish(d);
  paintPlay(d.run);
}

// ---------- Bắt đầu ----------
function paintLevels(levels) {
  $('v-levels').innerHTML = levels.map((l) => `
    <button type="button" data-lvl="${l.id}" aria-pressed="${l.id === view.level}">
      <span class="grow"><b>${esc(l.name)} · ${l.goal} từ</b><small>${l.points} điểm · ${Math.round((l.turnMs || 30000) / 1000)} giây mỗi từ</small></span>
    </button>`).join('');
  [...$('v-levels').querySelectorAll('[data-lvl]')].forEach((b) => {
    b.onclick = () => {
      view.level = b.dataset.lvl;
      localStorage.setItem(LEVEL_KEY, view.level);
      [...$('v-levels').querySelectorAll('[data-lvl]')].forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.lvl === view.level)));
    };
  });
}

// Số lượt còn lại là số server tính (CHAIN_DAILY_TURNS + bonus - used), không tự trừ ở client.
function paintTurns(n) {
  const num = Number(n);
  const label = Number.isFinite(num) ? (num > 0 ? `Còn ${num} lượt hôm nay` : 'Hết lượt hôm nay') : '';
  if ($('v-turns')) $('v-turns').textContent = label;
  if ($('v-end-turns')) $('v-end-turns').textContent = label;
  if (Number.isFinite(num) && num <= 0) $('v-go').disabled = true;
}

async function startGame(withCard = false) {
  if (withCard !== true) withCard = false;
  $('v-go').disabled = true;
  const r = await call('start', { level: view.level, withCard });
  $('v-go').disabled = false;
  if (!r.ok) {
    if (r.code === 'closed' || (r.error && r.error.startsWith('Game chỉ mở'))) return block(r.error);
    if (r.code === 'turns' || (r.error && r.error.startsWith('Hết lượt'))) return outOfTurns(r.data);
    if (r.code === 'nocards') return outOfTurns(r.data, true);
    // Lỗi mạng / server: KHÔNG hiện màn thua, KHÔNG coi là mất lượt — server tự hoàn lượt
    // nếu lượt chết trước khi user nối được từ nào.
    if (!r.code) return setMsg('Mất kết nối máy chủ — bạn chưa mất lượt, thử lại nhé.', 'bad');
    return setMsg(r.error || 'Chưa bắt đầu được — bạn chưa mất lượt, thử lại nhé.', 'bad');
  }
  paintCards(r.data.cards);
  paintPlay(r.data.run);
  paintTurns(r.data.turnsLeft);
}

// Thẻ bài: server giữ số + trừ khi start. Client chỉ hiện.
function paintCards(n) {
  view.cards = Number(n) || 0;
  for (const id of ['v-cards', 'v-cards-play']) {
    const el = $(id);
    if (el) { el.textContent = `🎴 Thẻ bài: ${view.cards}`; el.hidden = false; }
  }
}

function outOfTurns(d, noCards = false) {
  if (d && d.cards != null) paintCards(d.cards);
  block('Hết lượt hôm nay', view.cards > 0
    ? 'Đổi 1 thẻ để chơi thêm một lượt của game này.'
    : (noCards ? 'Bạn chưa có thẻ. Hoàn thành nhiệm vụ để kiếm thêm.' : 'Mai quay lại nhé — hoặc nhận thẻ từ nhiệm vụ.'));
  const btn = $('v-block-card');
  if (!btn) return;
  btn.hidden = !(view.cards > 0);
  btn.textContent = 'Dùng 1 thẻ để chơi thêm';
  btn.onclick = () => startGame(true);
}

function block(title, sub = '') {
  show('v-block');
  $('v-block-body').innerHTML = `<b>${esc(title)}</b>${sub ? `<br><span class="muted">${esc(sub)}</span>` : ''}`;
}

// ---------- Kết thúc ----------
async function finish(d) {
  stopLoading(); stopTimer();
  show('v-end');
  // Lượt đã bị trừ lúc bắt đầu; đọc lại con số server để hiện đúng ngay trên màn kết thúc.
  if (d.turnsLeft != null) paintTurns(d.turnsLeft);
  const cache = Number(localStorage.getItem('chain:xp') || 0);
  localStorage.setItem('chain:xp', String(Number(d.xp) || cache));
  if (d.won) {
    $('v-end-ico').textContent = d.aiGaveUp ? '🤖' : '🎉';
    $('v-end-title').textContent = d.aiGaveUp ? 'AI chịu thua!' : 'Thắng!';
    $('v-end-body').innerHTML = `Chuỗi ${d.userWords} từ của bạn. <b>+${d.gained} ✦</b>`;
    floatGain(d.gained, 'Nối từ tiếng Anh');
    $('v-again').textContent = 'Chơi lại';
    $('v-again').hidden = false;
    $('v-close').hidden = true;
  } else {
    $('v-end-ico').textContent = '⏰';
    $('v-end-title').textContent = 'Hết lượt';
    const why = d.reason === 'timeout' ? 'Hết giờ — lượt này thua.'
      : d.reason === 'idle' ? 'Lượt bị huỷ vì bỏ dở quá 30 phút.'
        : d.reason === 'giveup' ? 'Bạn đã dừng lượt.' : '';
    $('v-end-body').innerHTML = why + ` Chuỗi dừng ở ${d.userWords || 0}/${d.goal || 0} từ.`
      + (d.refunded ? ' <b>Lượt này được hoàn</b> vì chưa nối được từ nào — bạn thử lại nhé.' : '');
    $('v-again').textContent = 'Chơi lại';
    $('v-again').hidden = false;
    $('v-close').hidden = false;
  }
}

// Đồng hồ chạy hết -> hỏi server trạng thái thật (server quyết thắng/thua).
// Đồng hồ về 0: client tự kết thúc lượt (sếp chốt 2026-12-12 — server không track giờ).
// Server chỉ đóng lượt + trừ lượt, không kiểm hạn.
async function tellTimeout() {
  const r = await call('timeout');
  return refresh(r.ok ? r.data : null);
}

async function refresh(pre = null) {
  const r = pre ? { ok: true, data: pre } : await call('state');
  if (!r.ok) return;
  const d = r.data;
  if (!d.run) {
    stopLoading();
    // Server gửi kèm `last` (số từ của lượt vừa kết thúc) — trước đây client tự điền 0/0.
    const last = d.last || {};
    return finish({ won: false, userWords: last.userWords || (view.run ? view.run.userWords : 0), goal: last.goal || (view.run ? view.run.goal : 0), refunded: !!last.refunded, reason: last.reason || '', turnsLeft: d.turnsLeft });
  }
  paintPlay(d.run);
}

// ---------- Gửi từ ----------
$('v-send').onclick = () => {
  const w = $('v-word').value.trim().toLowerCase();
  if (!/^[a-z]{2,20}$/.test(w)) return setMsg('Chỉ dùng chữ cái tiếng Anh, 2–20 ký tự', 'bad');
  $('v-confirm-body').textContent = `Bạn gửi “${w}”. Sau khi gửi không sửa được.`;
  $('v-confirm').showModal ? $('v-confirm').showModal() : $('v-confirm').setAttribute('open', '');
  pendingWord = w;
};
$('v-word').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('v-send').click(); } };
let pendingWord = '';
const closeConfirm = () => { if ($('v-confirm').close) $('v-confirm').close(); else $('v-confirm').removeAttribute('open'); };
$('v-no').onclick = closeConfirm;
$('v-yes').onclick = async () => {
  const w = pendingWord;
  closeConfirm();
  if (!w) return;
  // PAUSE: giữ số ms còn lại để resume nếu server trả lỗi (gõ sai thì không dư giờ).
  view.pausedLeft = timerLeft();
  stopTimer();
  $('v-word').disabled = true;
  $('v-send').disabled = true;
  startLoading();          // câu cute: đang chờ AI kiểm tra từ
  const r = await call('link', { word: w });
  if (!r.ok) {
    // Server không còn chấm hạn (đồng hồ ở client) — ngoại lệ duy nhất là lượt đã bị
    // đóng vì treo (idle) hoặc không còn lượt.
    if (r.code === 'timeout' || (r.error && r.error.startsWith('Hết giờ'))) return refresh();
    if (r.code === 'ai') return resumeAsk(r.error || 'AI đang bận, thử lại sau vài giây. Bạn không mất lượt.', true, r.data?.turnMs);
    if (r.code === 'norun' || r.code === 'notyourturn') return refresh();
    return resumeAsk(r.error || 'Chưa gửi được, thử lại nhé', true, r.data?.turnMs);
  }
  view.pausedLeft = null;
  stopLoading();
  const d = r.data;
  if (d.won) return finish(d);
  if (d.ai && d.ai.aiGaveUp) return finish({ ...d.ai, turnsLeft: d.turnsLeft });
  paintPlay(d.run);
};

$('v-go').onclick = () => startGame(false);
$('v-again').onclick = () => { show('v-start'); startGame(); };
$('v-close').onclick = () => location.assign('../index.html#minigames');

// ---------- Khởi động ----------
(async () => {
  view.sess = await eventSession();
  if (!view.sess) { block('Chưa đăng ký tài khoản', 'Mở app, đăng ký rồi quay lại nhé.'); return; }
  const r = await call('state');
  if (!r.ok) { block(r.error || 'Không tải được', 'Kiểm tra kết nối rồi thử lại.'); return; }
  const d = r.data;
  paintLevels(d.levels || []);
  if (d.cards != null) paintCards(d.cards);
  if (d.run) return paintPlay(d.run);
  show('v-start');
  paintTurns(d.turnsLeft);
})();
