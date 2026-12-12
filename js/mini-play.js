// Trang chơi dùng chung cho 3 minigame (wordfill, listen, scramble). Cùng origin với app nên
// đọc phiên đã lưu qua js/event-api.js. Luật/hạn giờ/đáp án ở server — trang này chỉ vẽ.
import { eventSession } from './event-api.js';
import { floatGain } from './event-fx.js';

const $ = (id) => document.getElementById(id);
const GAME = new URLSearchParams(location.search).get('g') || 'wordfill';
const LEVEL_KEY = `mini:level:${GAME}`;
const TITLES = { wordfill: 'Đoán chữ còn thiếu', listen: 'Nghe & chọn từ', scramble: 'Xếp chữ' };
const PROMPTS = { wordfill: 'Đoán các chữ cái còn thiếu', listen: 'Nghe rồi chọn đúng một từ', scramble: 'Xếp thành từ đúng' };
const LEVEL_LABEL = { easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' };

const view = { level: localStorage.getItem(LEVEL_KEY) || 'easy', sess: null, run: null, round: null, timer: 0, deadline: 0, typed: [], picked: -1, xp: 0 };
let clockSkew = 0;
const syncClock = (ms) => { if (Number.isFinite(ms)) clockSkew = ms - performance.now(); };
const serverNow = () => performance.now() + clockSkew;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const show = (el) => { for (const id of ['v-start', 'v-play', 'v-end', 'v-block']) $(id).hidden = id !== el; window.scrollTo(0, 0); };
function setMsg(t, bad = true) { const el = $('v-msg'); el.textContent = t || ''; el.className = 'msg' + (bad && t ? ' bad' : ''); }

$('v-title').textContent = TITLES[GAME] || 'Minigame';

async function call(op, payload = {}) {
  try {
    const res = await fetch(`${view.sess.endpoint}/mini`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: view.sess.token, game: GAME, op, ...payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (data && Number.isFinite(data.now)) syncClock(data.now);
    // Mọi response có xp (state/answer/hint) đều cập nhật — hộp mua gợi ý hiện "Bạn còn N điểm".
    if (data && Number.isFinite(Number(data.xp))) view.xp = Number(data.xp);
    if (!res.ok || !data.ok) return { ok: false, code: data.code || '', error: data.error || `HTTP ${res.status}`, data };
    return { ok: true, data };
  } catch { return { ok: false, code: '', error: 'Không kết nối được server' }; }
}

// ---------- Đồng hồ ----------
const RING = 2 * Math.PI * 30;
function stopTimer() { clearInterval(view.timer); view.timer = 0; }
function startTimer() {
  stopTimer();
  const paint = () => {
    const left = Math.max(0, view.deadline - serverNow());
    const total = Math.max(1, view.ms || 60_000);
    $('v-ring').style.strokeDashoffset = String(RING * (1 - Math.min(1, left / total)));
    $('v-ring-wrap').classList.toggle('low', left <= 10_000);
    $('v-secs').textContent = String(Math.ceil(left / 1000));
    if (left <= 0) { stopTimer(); setMsg('Hết giờ — lượt này thua'); finish({ won: false, expired: true }); }
  };
  paint();
  view.timer = setInterval(paint, 200);
}

// Thẻ bài (server giữ): hiện trên đầu trang, không tự tính/trừ ở client.
function paintCards(n) {
  view.cards = Number(n) || 0;
  for (const id of ['v-cards', 'v-cards-play']) {
    const el = $(id);
    if (el) { el.textContent = `🎴 Thẻ bài: ${view.cards}`; el.hidden = false; }
  }
}

function paintTurns(n) {
  const label = Number.isFinite(Number(n)) ? (n > 0 ? `Còn ${n} lượt hôm nay` : 'Hết lượt hôm nay') : '';
  $('v-turns').textContent = label;
  $('v-end-turns').textContent = label;
}

function paintProgress(idx, rounds) {
  $('v-progress').innerHTML = Array.from({ length: rounds }, (_, i) => {
    const cls = i < idx ? 'on' : i === idx ? 'now' : '';
    return `<span class="dot ${cls}"></span>`;
  }).join('');
}

// ---------- Màn đầu ----------
function paintLevels(levels) {
  $('v-levels').innerHTML = Object.entries(levels).map(([id, l]) => `
    <button type="button" data-lvl="${id}" aria-pressed="${id === view.level}">
      <span class="grow"><b>${esc(LEVEL_LABEL[id] || l.name)}</b><small>${esc(l.blurb)} · ${l.points} điểm mỗi lần thắng</small></span>
    </button>`).join('');
  [...$('v-levels').querySelectorAll('[data-lvl]')].forEach((b) => {
    b.onclick = () => {
      view.level = b.dataset.lvl;
      localStorage.setItem(LEVEL_KEY, view.level);
      [...$('v-levels').querySelectorAll('[data-lvl]')].forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.lvl === view.level)));
    };
  });
}

// ---------- Vẽ một lượt ----------
function resetTyped(round) {
  view.typed = (round.mask || round.letters || []).map((ch, i) => (GAME === 'wordfill' && ch ? ch : ''));
  if (GAME === 'wordfill') view.typed = round.mask.map((ch) => ch || '');
  else view.typed = round.letters.map(() => '');
}

function paintWordfill(round) {
  resetTyped(round);
  const paint = () => {
    $('v-wf-slots').innerHTML = round.mask.map((ch, i) => {
      if (ch) return `<span class="slot open">${esc(ch)}</span>`;
      const v = view.typed[i] || '';
      return `<button class="slot ${v ? 'filled' : ''}" type="button" data-slot="${i}" aria-label="Ô ${i + 1}">${esc(v)}</button>`;
    }).join('');
    $('v-wf-keys').innerHTML = lettersOf(round).map((c) => `<button class="key" type="button" data-key="${c}">${c}</button>`).join('')
      + '<button class="key wide" type="button" data-key="del">Xoá</button>';
    $('v-wf-slots').querySelectorAll('[data-slot]').forEach((b) => { b.onclick = () => { view.slot = Number(b.dataset.slot); paint(); }; });
    $('v-wf-keys').querySelectorAll('[data-key]').forEach((b) => { b.onclick = () => tapKey(b.dataset.key, round); });
  };
  view.slot = round.mask.findIndex((ch) => !ch);
  view.paintWf = paint;
  paint();
}

// Server gửi sẵn tập chữ cho bàn phím (đủ chữ của đáp án + nhiễu, đã xáo).
function lettersOf(round) { return round.keys || [...new Set((round.mask || []).filter(Boolean))]; }

function tapKey(k, round) {
  if (k === 'del') { if (view.slot != null) view.typed[view.slot] = ''; }
  else { if (view.slot == null) return; view.typed[view.slot] = k; const nxt = view.typed.findIndex((v, i) => !v && !round.mask[i]); view.slot = nxt >= 0 ? nxt : null; }
  view.paintWf();
}

function paintScramble(round) {
  resetTyped(round);
  const mask = round.mask || [];
  const paint = () => {
    // Ô đã mở bằng gợi ý (server giữ) khóa lại, không cho xếp đè.
    $('v-sc-slots').innerHTML = view.typed.map((v, i) => (mask[i]
      ? `<span class="slot open">${esc(mask[i])}</span>`
      : `<button class="slot ${v ? 'filled' : ''}" type="button" data-sc="${i}">${esc(v)}</button>`)).join('');
    $('v-sc-pool').innerHTML = (round.pool || round.letters).map((c, i) => {
      const used = view.picked.includes(i);
      return `<button class="lt ${used ? 'used' : ''}" type="button" data-lt="${i}">${esc(c)}</button>`;
    }).join('');
    $('v-sc-slots').querySelectorAll('[data-sc]').forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.sc);
        if (!view.typed[i]) return;
        view.typed[i] = '';
        view.picked = view.picked.filter((p) => p !== view.scPickOf[i]);
        view.scPickOf[i] = undefined;
        paint();
      };
    });
    $('v-sc-pool').querySelectorAll('[data-lt]').forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.lt);
        if (view.picked.includes(i)) return;
        const slot = view.typed.findIndex((v, k) => !v && !mask[k]);
        if (slot < 0) return;
        view.typed[slot] = (round.pool || round.letters)[i];
        view.picked = [...view.picked, i];
        view.scPickOf[slot] = i;
        paint();
      };
    });
    // Mỗi CÂU 1 gợi ý, mở đúng 1 chữ; sang câu mới có lại (cờ nằm trên round ở server).
    // Từ ≤4 chữ: gợi ý 1 chữ là cho không đáp án -> không cho (server cũng chặn 'nohint').
    const short = (Number(round.len) || 0) <= 4;
    // Free hết mới cho mua bằng điểm (3 điểm/gợi ý, server trừ).
    $('v-sc-hint').hidden = short;
    $('v-sc-hint').textContent = round.hintsLeft > 0 ? 'Gợi ý'
      : round.bought ? 'Đã mua gợi ý câu này' : 'Đổi 5 điểm lấy gợi ý';
    $('v-sc-hint').disabled = !!round.bought;
    $('v-sc-hint').dataset.paid = round.hintsLeft > 0 ? '' : '1';
  };
  view.picked = [];
  view.scPickOf = [];
  view.paintSc = paint;
  paint();
}

const canSpeak = () => 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

function paintListen(round) {
  const word = round.word || round.speak || '';
  $('v-speak').onclick = () => speak(word);
  // Máy không đọc được tiếng Anh: nói rõ + cho gợi ý thay thế, không để user bí.
  const note = $('v-listen-note');
  note.hidden = canSpeak();
  note.textContent = canSpeak() ? '' : `Máy này không đọc được tiếng Anh. Gợi ý: từ dài ${word.length} chữ, bắt đầu bằng “${word[0] ? word[0].toUpperCase() : ''}”.`;
  $('v-opts').innerHTML = round.options.map((w, i) => `<button class="opt" type="button" data-opt="${i}"><span class="k">${i + 1}</span> ${esc(w)}</button>`).join('');
  $('v-opts').querySelectorAll('[data-opt]').forEach((b) => { b.onclick = () => answer(Number(b.dataset.opt)); });
  speak(word);
}

function speak(word) {
  if (!word || !canSpeak()) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.lang = 'en-US'; u.rate = 0.9;
    speechSynthesis.speak(u);
  } catch { /* máy chặn audio: nút nghe lại vẫn còn */ }
}

function paintRound(round, meta) {
  view.round = round;
  view.deadline = view.deadline;   // giữ hạn server đã trả
  $('v-step').textContent = `Từ ${(meta.idx || 0) + 1}/${meta.rounds || 0}`.replace('Từ', GAME === 'listen' ? 'Câu' : 'Từ');
  $('v-prompt').textContent = PROMPTS[GAME];
  $('v-vi').innerHTML = `<b>Nghĩa:</b> ${esc(round.vi || '')}`;
  $('v-meaning').hidden = !round.vi;
  $('v-hint-line').textContent = GAME === 'wordfill' ? 'Bấm ô trống rồi gõ chữ.' : GAME === 'scramble' ? 'Chạm các chữ bên dưới để xếp.' : 'Nghe rồi chọn đúng một từ.';
  $('v-wordfill').hidden = GAME !== 'wordfill';
  $('v-listen').hidden = GAME !== 'listen';
  $('v-scramble').hidden = GAME !== 'scramble';
  $('v-msg').textContent = '';
  paintProgress(meta.idx || 0, meta.rounds || 0);
  if (GAME === 'wordfill') paintWordfill(round);
  if (GAME === 'listen') paintListen(round);
  if (GAME === 'scramble') paintScramble(round);
}

// ---------- Trả lời ----------
async function answer(value) {
  if (view.busy) return;
  view.busy = true;
  const r = await call('answer', { value });
  view.busy = false;
  if (!r.ok) {
    if (r.code === 'timeout') return finish({ won: false, expired: true, turnsLeft: r.data && r.data.turnsLeft });
    setMsg(r.error || 'Chưa gửi được');
    return;
  }
  const d = r.data;
  if (d.won) return finish(d);
  if (d.correct === false) {
    // Sai trong hạn: ở lại từ đó. Game nghe phải NGHE LẠI (server không trả đáp án).
    setMsg('Chưa đúng — sửa lại nhé, đồng hồ vẫn chạy');
    if (GAME === 'listen') { view.round = { ...view.round, word: d.word || view.round.word }; paintListen(view.round); }
    return;
  }
  // Đúng: sang từ tiếp. Server trả round mới (đã che đáp án) + msLeft.
  view.deadline = serverNow() + (d.deadlineAt ? Math.max(0, d.deadlineAt - (d.now || Date.now())) : d.msLeft);
  view.ms = d.deadlineAt ? Math.max(1000, d.deadlineAt - (d.now || Date.now())) : view.ms;
  paintRound(d.round, { idx: d.run.idx, rounds: d.run.rounds });
  paintTurns(d.turnsLeft);
  setMsg('');
}

$('v-wf-check').onclick = () => {
  // KHÔNG dùng word.includes('') — chuỗi nào cũng chứa '', sẽ chặn mọi lần gửi.
  if (view.typed.some((v) => !v)) return setMsg('Còn ô trống — điền hết đã nhé');
  answer(view.typed.join(''));
};
$('v-sc-check').onclick = () => {
  // Ô gợi ý đã mở sẵn phải ghép vào đáp án gửi lên (server so cả từ).
  const mask = (view.round && view.round.mask) || [];
  const word = view.typed.map((v, i) => v || mask[i] || '').join('');
  if (word.length !== view.typed.length || view.typed.some((v, i) => !v && !mask[i])) return setMsg('Còn ô trống — xếp hết đã nhé');
  answer(word);
};
// Hộp xác nhận mua gợi ý — cùng class .confirm-modal với app.js để dùng chung CSS.
function askPaidHint(xp) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'confirm-modal';
    dlg.innerHTML = '<div class="confirm-ico">🎴</div><h3 class="confirm-title">Đổi 5 điểm lấy 1 gợi ý?</h3>'
      + `<p class="confirm-body">Mở thêm 1 chữ của từ này. Bạn còn ${xp} điểm.</p>`
      + '<div class="confirm-actions"><button class="btn btn-ghost" type="button" data-act="cancel">Để sau</button>'
      + '<button class="btn" type="button" data-act="ok">Đổi điểm</button></div>';
    const done = (v) => { resolve(v); dlg.close(); dlg.remove(); };
    dlg.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok') done(true); else if (act === 'cancel' || e.target === dlg) done(false);
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
    document.body.appendChild(dlg);
    dlg.showModal();
    dlg.querySelector('[data-act="ok"]')?.focus();
  });
}

$('v-sc-hint').onclick = async function () {
  this.disabled = true;
  const paid = this.dataset.paid === '1';
  if (paid && !(await askPaidHint(Number(view.xp) || 0))) { this.disabled = false; return; }
  const r = await call('hint', paid ? { paid: true } : {});
  if (!r.ok) { this.disabled = false; return setMsg(r.error || 'Chưa mở được gợi ý'); }
  if (paid) setMsg(`Đã đổi 1 gợi ý · còn ${r.data && r.data.xp != null ? r.data.xp : '?'} điểm`, false);
  paintRound(r.data.round, { idx: r.data.run.idx, rounds: r.data.run.rounds });
};

// ---------- Bắt đầu / kết thúc ----------
async function start(level, withCard = false) {
  $('v-go').disabled = true;
  const r = await call('start', { level, withCard });
  $('v-go').disabled = false;
  if (!r.ok) {
    if (r.code === 'closed' || (r.error && r.error.startsWith('Game chỉ mở'))) return block(r.error);
    if (r.code === 'turns' || (r.error && r.error.startsWith('Hết lượt'))) return outOfTurns(r.data);
    if (r.code === 'nocards') return outOfTurns(r.data, true);
    return setMsg(r.error || 'Chưa bắt đầu được');
  }
  const d = r.data;
  if (!d.resumed) view.attempt = (view.attempt || 0) + 1;   // chống double-click khi tiêu thẻ
  paintCards(d.cards);
  view.ms = d.msLeft;
  view.deadline = serverNow() + d.msLeft;
  show('v-play');
  paintRound(d.round, { idx: d.run.idx, rounds: d.run.rounds });
  paintTurns(d.turnsLeft);
  startTimer();
}

function finish(d) {
  stopTimer();
  show('v-end');
  paintTurns(d.turnsLeft);
  if (d.won) {
    $('v-end-ico').textContent = '🎉';
    $('v-end-title').textContent = GAME === 'listen' ? 'Nghe chuẩn quá!' : GAME === 'scramble' ? 'Xếp giỏi quá!' : 'Đoán giỏi quá!';
    $('v-end-body').innerHTML = `Đúng hết ${d.rounds || 0} ${GAME === 'listen' ? 'câu' : 'từ'} · <b>+${d.gained} ✦</b>`;
    floatGain(d.gained, view.gameName || '');
    $('v-again').hidden = false;
    $('v-close').hidden = true;
  } else {
    $('v-end-ico').textContent = '⏰';
    $('v-end-title').textContent = 'Hết giờ';
    $('v-end-body').textContent = d.expired ? 'Đồng hồ chạy hết khi bạn chưa xong.' : 'Chưa xong lượt này.';
    $('v-again').hidden = false;
    $('v-close').hidden = false;
  }
}

function block(title, sub = '') {
  show('v-block');
  $('v-block-body').innerHTML = `<b>${esc(title)}</b>${sub ? `<br><span class="muted">${esc(sub)}</span>` : ''}`;
  $('v-block-card').hidden = true;
}

// Hết lượt: đổi 1 thẻ lấy đúng 1 lượt của game này (server kiểm + trừ). 0 thẻ thì nói rõ.
function outOfTurns(d, noCards = false) {
  if (d && d.cards != null) paintCards(d.cards);
  block('Hết lượt hôm nay', view.cards > 0
    ? 'Đổi 1 thẻ để chơi thêm một lượt của game này.'
    : (noCards ? 'Bạn chưa có thẻ. Hoàn thành nhiệm vụ để kiếm thêm.' : 'Mai quay lại nhé — hoặc nhận thẻ từ nhiệm vụ.'));
  const btn = $('v-block-card');
  btn.hidden = !(view.cards > 0);
  btn.textContent = `Dùng 1 thẻ để chơi thêm`;
  btn.onclick = () => start(view.level, true);
}

$('v-go').onclick = () => start(view.level);
$('v-again').onclick = () => { show('v-start'); start(view.level); };
$('v-close').onclick = () => location.assign('../index.html#minigames');

// ---------- Khởi động ----------
(async () => {
  view.sess = await eventSession();
  if (!view.sess) { block('Chưa đăng ký tài khoản', 'Mở app, đăng ký rồi quay lại nhé.'); return; }
  const r = await call('state');
  if (!r.ok) { block(r.error || 'Không tải được', 'Kiểm tra kết nối rồi thử lại.'); return; }
  const d = r.data;
  view.gameName = TITLES[GAME];
  paintLevels(d.levels || {});
  if (d.cards != null) paintCards(d.cards);
  $('v-intro').textContent = d.intro || '';
  if (d.run) {
    view.ms = d.msLeft; view.deadline = serverNow() + d.msLeft;
    show('v-play');
    paintRound(d.round, { idx: d.run.idx, rounds: d.run.rounds });
    paintTurns(d.turnsLeft);
    startTimer();
    return;
  }
  if (d.expired) { finish({ won: false, expired: true, turnsLeft: d.turnsLeft }); return; }
  show('v-start');
  paintTurns(d.turnsLeft);
})();
