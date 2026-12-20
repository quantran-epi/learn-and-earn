// ---- Cá Lớn Nuốt Cá Bé — logic trang chơi (đồ hoạ/engine boss ở js/fish-engine.js) ----
// Câu hỏi vẫn là js/fish-data.js (cùng bộ server chấm); điểm chỉ tin server.
import { FISH_ZONES, fishZone, FISH_PASS, FISH_PIECE, FISH_FINAL, FISH_QUESTIONS, fishQuiz } from './fish-data.js';
import { FishGameEngine, BIOMES, HEARTS, GAME_SECONDS, TOTAL_POSSIBLE_POINTS, isZoneUnlocked, nextZoneToPlay, totalPointsEarned, sound } from './fish-engine.js';
import { eventSession, eventAction, eventState } from './event-api.js';
import { traceStart, traceShown, traceAnswer, traceTimes } from './answer-trace.js';
import { ICON, esc, mountUI, denyHTML } from './event-ui.js';

const $ui = document.getElementById('ui');
const RULES_KEY = 'fish-rules-seen:v2';

let session = null;
let prog = { done: {}, try: {}, rewardAt: 0, test: false, muted: false };
let zone = 1, selectedZone = 1;
let hud = null, result = null, showRules = false, heartPulse = 0, backConfirm = false;
let engine = null;
let trace = traceStart();
let quizCur = [];
let qiShown = -1;
let busyEnd = false;
let turnSeq = 0;
const answeredClient = {};

const unlocked = (z) => prog.test || isZoneUnlocked(z, prog.done);
const applyServer = (srv) => {
  const f = srv && srv.fish;
  if (!f) return false;
  prog.done = f.done && typeof f.done === 'object' ? f.done : {};
  prog.try = f.try && typeof f.try === 'object' ? f.try : {};
  prog.rewardAt = +f.rewardAt || 0;
  prog.test = !!(srv.events && srv.events.fish && srv.events.fish.data && srv.events.fish.data.test);
  return true;
};

function toggleMute() {
  prog.muted = !prog.muted;
  sound.setMuted(prog.muted);
  try { localStorage.setItem('fish-muted', prog.muted ? '1' : '0'); } catch { /* private */ }
  render();
}
function openRules() {
  showRules = true;
  if (hud && hud.mode === 'playing') engine.setPaused(true);
  render();
}
function closeRules() {
  showRules = false;
  try { localStorage.setItem(RULES_KEY, '1'); } catch { /* private */ }
  if (hud && hud.mode === 'paused') engine.setPaused(false);
  render();
}
function startZone(z) {
  const safe = unlocked(z) ? z : (nextZoneToPlay(prog.done) || 1);
  selectedZone = safe; zone = safe;
  sound.unlock();
  result = null; showRules = false; busyEnd = false;
  answeredClient && Object.keys(answeredClient).forEach((k) => delete answeredClient[k]);
  trace = traceStart();
  qiShown = -1;
  quizCur = fishQuiz(safe, prog.try[safe] || 0);
  engine.startTurn(safe, quizCur);
  render();
}
function returnToTitle() {
  result = null; showRules = false; backConfirm = false;
  engine.setModeTitle();
  render();
}

async function handleTurnEnd(payload) {
  if (busyEnd) return;
  busyEnd = true;
  const zId = selectedZone;
  const cfg = fishZone(zId);
  const answers = payload.answers || {};
  let passed = false, gained = 0, bonus = 0, note = '';
  if (Object.keys(answers).length) {
    try {
      const res = await eventAction(session, { type: 'fish', zone: zId, answers, times: traceTimes(trace), startedAt: trace.startedAt, source: 'api:fish-game' });
      if (res.ok) {
        passed = res.data.passed === true;
        gained = res.data.gained || 0;
        bonus = res.data.bonus || 0;
        applyServer(res.data.state);
      } else {
        note = `Chưa lưu được điểm: ${res.error}`;
      }
    } catch { note = 'Không kết nối được server'; }
  }
  const allCleared = FISH_ZONES.every((x) => prog.done[x.n]);
  const nextZ = nextZoneToPlay(prog.done) || zId;
  if (passed) sound.playWin();
  result = {
    zone: zId, name: cfg.name, passed, allCleared,
    correctCount: payload.correctCount, totalQuestions: payload.totalQuestions || FISH_QUESTIONS,
    bestCombo: payload.bestCombo, gainedPoints: gained + bonus, bonus, timeLeft: payload.timeLeft,
    nextZone: nextZ, note,
  };
  busyEnd = false;
  render();
}

function titleHTML() {
  const earned = Math.min(TOTAL_POSSIBLE_POINTS, totalPointsEarned(prog.done));
  const doneCount = FISH_ZONES.filter((z) => prog.done[z.n]).length;
  const activeCfg = fishZone(selectedZone) || FISH_ZONES[0];
  const biome = BIOMES[activeCfg.biome];
  const selUnlocked = unlocked(selectedZone);
  const playable = selUnlocked ? selectedZone : (nextZoneToPlay(prog.done) || 1);
  const tabs = FISH_ZONES.map((z) => {
    const b = BIOMES[z.biome];
    const un = unlocked(z.n), done = prog.done[z.n], active = selectedZone === z.n;
    return `<button type="button" class="card-tab${active ? ' on' : ''}" data-act="select" data-z="${z.n}" data-hover="hover" aria-pressed="${active}" style="${active ? `border-color:${b.accent};background:${b.surfacePanel}` : ''}">
      <span class="t row between" style="width:100%;color:${active ? b.accent : 'inherit'}"><span>Vùng ${z.n}</span>${done ? `<span style="color:#8ee09e;width:14px">${ICON.check}</span>` : !un ? `<span style="width:14px">${ICON.lock}</span>` : z.sharks > 0 ? `<span>🦈 ${z.sharks}</span>` : ''}</span>
      <b>${esc(z.name)}</b>
      <span class="s">${done ? `${done.right}/10 câu · Xong` : `+${z.pts} điểm · ${Number(z.speed)}x`}</span>
    </button>`;
  }).join('');
  return `<div class="screen">
    <div class="row between" style="align-items:flex-start">
      <div class="row pe" style="min-width:0">
        <a class="ico back" href="../index.html" aria-label="Về trang chủ app" style="text-decoration:none;color:#eaf7ff;background:${biome.surfacePanel};border-color:${biome.surfaceBorder}">${ICON.back}</a>
        <div class="tn hint" style="margin:0;text-align:left;font-weight:600">${doneCount}/4 vùng · ${earned}/${TOTAL_POSSIBLE_POINTS} điểm</div>
      </div>
      <div class="row pe">
        <button type="button" class="btn mini ghost" data-act="rules" style="background:${biome.surfacePanel};border-color:${biome.surfaceBorder};color:#eaf7ff">Luật chơi</button>
        <button type="button" class="ico" data-act="mute" aria-label="${prog.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}" style="background:${biome.surfacePanel};border-color:${biome.surfaceBorder};color:#eaf7ff">${ICON.sound(prog.muted)}</button>
      </div>
    </div>
    <div style="margin:auto 0;max-width:560px;text-align:center;padding:8px 0" class="pe">
      <div style="font-size:52px;line-height:1;margin-bottom:6px" aria-hidden="true">🐟</div>
      <h1 class="font-display" style="margin:0;font-size:clamp(2.1rem,6vw,3.6rem);line-height:1.06;font-weight:800;color:#fff">Cá Lớn Nuốt Cá Bé</h1>
      <p style="margin:10px 0 0;font-size:15px;font-weight:500;opacity:.94">Đuổi bắt cá đáp án tiếng Anh qua bốn tầng biển.</p>
      <div style="margin-top:20px">
        <button type="button" class="btn primary font-display" data-act="start" data-z="${playable}" style="background:${biome.accent};color:#062033;border:2px solid rgba(255,252,235,.78);min-height:48px;font-size:16px">Bơi vào ${esc(activeCfg.name)}</button>
      </div>
    </div>
    <div class="pe">
      <div class="grid4">${tabs}</div>
      <p class="hint">Chạm hoặc kéo trên biển để bơi · P tạm dừng · M bật/tắt tiếng</p>
    </div>
  </div>`;
}

let lastQKey = '';
function playHTML() {
  const cfg = fishZone(hud.zone) || FISH_ZONES[0];
  const biome = BIOMES[cfg.biome];
  const sec = Math.ceil(hud.timeLeft);
  const q = hud.question;
  const low = sec <= 15;
  const hearts = Array.from({ length: HEARTS }, (_, i) => ICON.heart(i < hud.hearts)).join('');
  const fb = hud.feedback;
  const qKey = q ? q.id + ':' + hud.questionIndex : '';
  if (qKey && qKey !== lastQKey) { lastQKey = qKey; if (q) traceShown(trace, q.id); }
  const plaque = q && hud.mode !== 'countdown' ? `<div class="q-card${showRules ? ' away' : ''}" style="${fb ? `border-color:${fb.ok ? 'rgba(110,231,183,.72)' : 'rgba(255,130,148,.72)'}` : ''}">
      <div class="q-head tn"><span>Câu ${Math.min(hud.questionIndex + 1, hud.totalQuestions)} / ${hud.totalQuestions}</span>${fb ? `<span style="color:${fb.ok ? '#6ee7b7' : '#ffa3b1'}">${fb.ok ? 'Chính xác' : `Đáp án đúng: ${esc(fb.correctOption || '')}`}</span>` : ''}</div>
      <p class="q-text">${esc(q.q)}</p>
      ${fb && fb.text ? `<p class="q-why">${esc(fb.text)}</p>` : ''}
    </div>` : '';
  return `<div class="play-hud">
    <div style="display:flex;flex-direction:column;gap:8px;width:100%">
      <div class="top-clusters">
        <div class="row" style="min-width:0">
          <button type="button" class="ico back pe" data-act="back" aria-label="Quay lại" style="background:${biome.surfacePanel};border-color:${biome.surfaceBorder};color:#eaf7ff">${ICON.back}</button>
          <div class="hud-card" style="padding:6px 10px;background:${biome.surfacePanel};border-color:${biome.surfaceBorder};color:#eaf7ff">
            <div class="font-display" style="font-weight:700;font-size:14px;line-height:1.2">${esc(cfg.name)}</div>
            <div class="hearts${heartPulse ? ' beat' : ''}" aria-label="Mạng còn lại: ${hud.hearts}/${HEARTS}">${hearts}</div>
            <div class="tn" style="font-size:11px;font-weight:600;opacity:.85;white-space:nowrap">${hud.correctCount}/${hud.totalQuestions || 10} đúng${hud.combo >= 2 ? ` · x${hud.combo}` : ''}</div>
          </div>
        </div>
        <div class="row pe" style="flex:0 0 auto">
          <div class="hud-card row" style="gap:10px;padding:6px 10px;align-items:center;background:${biome.surfacePanel};border-color:${biome.surfaceBorder};color:#eaf7ff">
            <div style="text-align:center"><div style="font-size:10px;font-weight:600;opacity:.7;text-transform:uppercase">Giờ</div><div class="font-display tn" style="font-size:20px;font-weight:700;line-height:1;color:${low ? '#ff8fa3' : biome.accent}" aria-label="Thời gian còn lại: ${sec} giây">${sec}s</div></div>
          </div>
          <button type="button" class="ico" data-act="mute" aria-label="${prog.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}" style="background:${biome.surfacePanel};border-color:${biome.surfaceBorder};color:#eaf7ff">${ICON.sound(prog.muted)}</button>
          <button type="button" class="ico" data-act="rules" aria-label="Luật chơi" style="background:${biome.surfacePanel};border-color:${biome.surfaceBorder};color:#eaf7ff">${ICON.help}</button>
          <button type="button" class="ico" data-act="pause" aria-label="Tạm dừng" style="background:${biome.surfacePanel};border-color:${biome.surfaceBorder};color:#eaf7ff">${ICON.pause}</button>
        </div>
      </div>
      ${plaque}
    </div>
    ${hud.mode === 'countdown' && hud.countdownText ? `<div class="countdown font-display" key="${hud.countdownText}" style="color:${hud.countdownText === 'BƠI!' ? biome.accent : '#fff'}">${esc(hud.countdownText)}</div>` : ''}
    <div></div>
  </div>`;
}

function rulesHTML() {
  const cfg = fishZone(selectedZone) || FISH_ZONES[0];
  const biome = BIOMES[cfg.biome];
  return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="rules-title">
    <div class="box" style="background:${biome.surfacePanel};border-color:${biome.surfaceBorder}">
      <h2 id="rules-title" class="font-display">Luật chơi</h2>
      <p>Mỗi vùng biển có 10 câu tiếng Anh. Câu hỏi nằm ở trên, đáp án bơi cùng những chú cá bên dưới.</p>
      <ul>
        <li>Bơi vào cá mang <strong>đáp án đúng</strong> để nuốt và lớn thêm.</li>
        <li>Ăn nhầm cá <strong>đáp án sai</strong> sẽ mất 1 tim.</li>
        <li><strong>Cá mập tím</strong> chạm vào là mất 1 tim. Cá mập to hơn bạn thì nó ăn bạn.</li>
      </ul>
      <p class="tn" style="opacity:.8;font-size:12.5px">${HEARTS} tim · ${GAME_SECONDS} giây · Đúng ${FISH_PASS}/10 câu là qua vùng, mở vùng kế. Qua lần đầu +${FISH_PIECE} điểm/vùng, đủ 4 vùng +${FISH_FINAL} điểm.</p>
      <p style="opacity:.78;font-size:12.5px">Chạm hoặc kéo trên biển để bơi · phím mũi tên/WASD cũng bơi được.</p>
      <div class="btns"><button type="button" class="btn primary font-display" data-act="rulesOk" style="background:${biome.accent};color:#062033">Đã hiểu</button></div>
    </div>
  </div>`;
}
function backConfirmHTML() {
  return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="back-title">
    <div class="box" style="max-width:340px;text-align:center">
      <h2 id="back-title" class="font-display">Thoát ván đang chơi?</h2>
      <p style="opacity:.85">Ván này chưa được tính điểm nên sẽ không có điểm — tiến trình các vùng đã qua vẫn được giữ.</p>
      <div class="btns">
        <button type="button" class="btn primary" data-act="stay" style="background:${BIOMES[(fishZone(selectedZone) || FISH_ZONES[0]).biome].accent};color:#062033">Ở lại chơi</button>
        <button type="button" class="btn ghost" data-act="confirmBack">Thoát về bản đồ</button>
      </div>
    </div>
  </div>`;
}
function pauseHTML() {
  const cfg = fishZone(selectedZone) || FISH_ZONES[0];
  const biome = BIOMES[cfg.biome];
  return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="pause-title">
    <div class="box" style="max-width:340px;text-align:center;background:${biome.surfacePanel};border-color:${biome.surfaceBorder}">
      <div style="width:44px;margin:0 auto">${ICON.crestHung('')}</div>
      <h2 id="pause-title" class="font-display" style="margin-top:8px">Tạm dừng</h2>
      <p style="opacity:.85">Vùng ${cfg.n} · ${esc(cfg.name)}</p>
      <div class="btns">
        <button type="button" class="btn primary" data-act="stay" style="background:${biome.accent};color:#062033">Tiếp tục</button>
        <button type="button" class="btn ghost" data-act="restart">Chơi lại vùng này</button>
        <button type="button" class="btn ghost" data-act="title" style="background:transparent;border-color:transparent">Về bản đồ 4 vùng</button>
      </div>
    </div>
  </div>`;
}
function resultHTML() {
  const r = result;
  const cfg = fishZone(r.zone) || FISH_ZONES[0];
  const biome = BIOMES[cfg.biome];
  const head = r.passed ? (r.allCleared ? 'Chinh phục cả bốn vùng biển' : `Qua ${cfg.name}`) : 'Chưa đạt yêu cầu';
  return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="result-title">
    <div class="box" style="text-align:center;background:${biome.surfacePanel};border-color:${r.passed ? biome.accent : 'rgba(255,130,148,.55)'}">
      <h2 id="result-title" class="font-display">${esc(head)}</h2>
      <div class="big font-display tn" style="color:${r.passed ? biome.accent : '#ff9aa8'}">${r.passed ? (r.gainedPoints > 0 ? `+${r.gainedPoints} điểm` : `${r.correctCount}/${r.totalQuestions} đúng`) : `${r.correctCount}/${r.totalQuestions} câu`}</div>
      <p style="opacity:.88">${r.passed ? (r.allCleared ? 'Bạn đã trở thành cá hoàng kim lớn nhất đại dương.' : 'Vùng biển tiếp theo đã sẵn sàng mở ra.') : `Cần đúng tối thiểu ${FISH_PASS}/${r.totalQuestions} câu. Lượt làm lại sẽ đổi sang bộ câu mới.`}</p>
      ${r.passed && r.gainedPoints === 0 ? '<p style="opacity:.75;font-size:12.5px">Vùng này đã qua trước đó — làm lại không cộng thêm điểm.</p>' : ''}
      ${r.note ? `<p style="color:#ffb3bd;font-size:12.5px">${esc(r.note)}</p>` : ''}
      <div class="stats tn">
        <div><small>Đúng</small><b class="font-display">${r.correctCount}/${r.totalQuestions}</b></div>
        <div><small>Combo</small><b class="font-display">x${Math.max(1, r.bestCombo)}</b></div>
        <div><small>Còn lại</small><b class="font-display">${r.timeLeft}s</b></div>
      </div>
      <div class="btns">
        <div class="row">
          <button type="button" class="btn ghost" data-act="title">Chọn vùng</button>
          <button type="button" class="btn primary font-display" data-act="start" data-z="${r.passed ? (r.allCleared ? 1 : r.nextZone) : r.zone}" style="background:${biome.accent};color:#062033">${r.passed ? (r.allCleared ? 'Chơi lại' : 'Vùng tiếp') : 'Làm lại'}</button>
        </div>
        <a href="../index.html" style="color:inherit;opacity:.7;font-size:12px;text-decoration:none;padding:6px">← Về app</a>
      </div>
    </div>
  </div>`;
}

function render() {
  if (!hud) return;
  let html = '';
  if (hud.mode === 'title') html = titleHTML();
  else html = playHTML();
  if (hud.mode === 'paused' && !showRules && !backConfirm) html += pauseHTML();
  if (showRules) html += rulesHTML();
  if (result && hud.mode === 'gameover') html += resultHTML();
  if (backConfirm) html += backConfirmHTML();
  mountUI($ui, html, acts);
}

const acts = {
  rules: openRules, mute: toggleMute,
  rulesOk: closeRules,
  start: (b) => startZone(parseInt(b.dataset.z, 10) || 1),
  select: (b) => { const z = parseInt(b.dataset.z, 10) || 1; selectedZone = z; engine.setPreviewZone(z); render(); },
  hover: (b) => { const z = parseInt(b.dataset.z, 10) || 1; if (selectedZone !== z) { selectedZone = z; engine.setPreviewZone(z); render(); } },
  pause: () => { engine?.setPaused(true); },
  resume: () => { engine?.setPaused(false); backConfirm = false; render(); },
  restart: () => startZone(selectedZone),
  title: returnToTitle,
  back: () => { if (hud && (hud.mode === 'playing' || hud.mode === 'paused')) { engine.setPaused(true); backConfirm = true; render(); } else returnToTitle(); },
  confirmBack: () => { backConfirm = false; result = null; showRules = false; engine.setModeTitle(); render(); },
  stay: () => { backConfirm = false; if (hud && hud.mode === 'paused' && !showRules) engine.setPaused(false); render(); },
};

// Phím tắt: Enter/Space bắt đầu (title), P/Esc tạm dừng, M tiếng, R chơi lại vùng.
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (hud && hud.mode === 'title' && !showRules && (k === 'enter' || k === ' ')) {
    e.preventDefault();
    const safe = unlocked(selectedZone) ? selectedZone : (nextZoneToPlay(prog.done) || 1);
    startZone(safe); return;
  }
  if (k === 'escape' || k === 'p') {
    if (showRules) { closeRules(); return; }
    if (backConfirm) { if (k === 'escape') acts.stay(); return; }
    if (hud && hud.mode === 'playing') { engine.setPaused(true); render(); }
    else if (hud && hud.mode === 'paused') { engine.setPaused(false); render(); }
    return;
  }
  if (k === 'r' && hud && (hud.mode === 'playing' || hud.mode === 'paused')) startZone(selectedZone);
});

// Hook test/chụp ảnh.
window.__fish = {
  start: (z) => startZone(z || selectedZone),
  quiz: () => quizCur, prog,
  state: () => ({ ...(hud || {}), selectedZone, zone }),
  finish: () => engine && engine.forceEnd && engine.forceEnd(),
  engine: () => engine,
};

(async () => {
  const canvas = document.getElementById('cv');
  const params = new URLSearchParams(location.search);
  const z0 = Math.max(1, Math.min(4, parseInt(params.get('z') || '1', 10) || 1));
  selectedZone = z0; zone = z0;
  try { prog.muted = localStorage.getItem('fish-muted') === '1'; } catch { /* private */ }
  sound.setMuted(prog.muted);

  session = await eventSession();
  if (!session) { mountUI($ui, denyHTML('Sự kiện này cần mở từ app. Hãy đăng ký tài khoản trong app rồi quay lại.')); return; }
  try {
    const res = await eventState(session);
    if (!res.ok) { mountUI($ui, denyHTML('Không tải được sự kiện — thử lại sau.')); return; }
    const ev = res.data && res.data.state ? res.data.state.events : null;
    if (!ev || !ev.fish || !ev.fish.on) { mountUI($ui, denyHTML('Sự kiện chưa mở cho tài khoản này.')); return; }
    applyServer(res.data.state);
  } catch { mountUI($ui, denyHTML('Không kết nối được server — thử lại sau.')); return; }

  const nz = nextZoneToPlay(prog.done) || 4;
  if (!unlocked(selectedZone)) selectedZone = nz;
  if (!nextZoneToPlay(prog.done)) selectedZone = 4;

  engine = new FishGameEngine(canvas, {
    onHud: (snap) => { hud = snap; render(); },
    onTurnEnd: (payload) => handleTurnEnd(payload),
    onHeartLost: () => { heartPulse++; },
  });
  engine.setModeTitle();
  engine.setPreviewZone(selectedZone);

  if (params.get('autostart') === '1') {
    startZone(z0);
  } else {
    render();
  }
})();
