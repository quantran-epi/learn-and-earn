// Trang chơi chung cho 2 event 4 chặng (Đền Hùng, Chùa Hương): dùng engine đồ hoạ boss
// (js/den-hung-engine.js / js/chua-huong-engine.js), câu hỏi + luật lấy từ js/*-data.js
// (kho STEPS thật, server chấm cùng module), điểm chỉ tin server trả về.
import { eventSession, eventAction, eventState } from './event-api.js';
import { traceStart, traceShown, traceAnswer, traceTimes } from './answer-trace.js';
import { ICON, esc, mountUI, denyHTML } from './event-ui.js';

export async function bootStageEvent(cfg) {
  const {
    type, Engine, sound, STAGES, EVENT_META, setQuiz, stageIcon, giftIcon,
    labelStage, labelMap, itemsName, heartsName, ACCENT, THEME_KIND, DENY,
  } = cfg;
  const $ui = document.getElementById('ui');
  const params = new URLSearchParams(location.search);
  let session = null;
  let prog = { done: {}, try: {}, rewardAt: 0, test: false, muted: false };
  let selectedStage = 1, hud = null, result = null, showRules = false, pulse = 0, backConfirm = false;
  let engine = null, trace = traceStart(), quizCur = [], lastQKey = '', busyEnd = false;
  const unlocked = (s) => prog.test || stageIdxUnlocked(s);

  function stageIdxUnlocked(s) {
    if (s <= 1) return true;
    if (s > STAGES.length) return false;
    for (let i = 1; i < s; i++) if (!prog.done[i]) return false;
    return true;
  }
  const nextStage = () => { for (const s of STAGES) if (!prog.done[s.id]) return s.id; return 4; };
  const applyServer = (srv) => {
    const f = srv && srv[type];
    if (!f) return false;
    prog.done = f.done && typeof f.done === 'object' ? f.done : {};
    prog.try = f.try && typeof f.try === 'object' ? f.try : {};
    prog.rewardAt = +f.rewardAt || 0;
    prog.test = !!(srv.events && srv.events[type] && srv.events[type].data && srv.events[type].data.test);
    return true;
  };
  const fmtTimer = (sec) => { const n = Math.max(0, Math.ceil(sec)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
  const isMainDay = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) === EVENT_META.mainDayDate; } catch { return false; } };
  const mmdd = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);

  function toggleMute() {
    prog.muted = !prog.muted; sound.setMuted(prog.muted);
    try { localStorage.setItem(type + '-muted', prog.muted ? '1' : '0'); } catch { /* private */ }
    render();
  }
  function openRules() { showRules = true; if (hud && hud.mode === 'playing') engine.setPaused(true); render(); }
  function closeRules() { showRules = false; try { localStorage.setItem(type + '-rules-seen', '1'); } catch { /* private */ } if (hud && hud.mode === 'paused') engine.setPaused(false); render(); }
  function startStage(s) {
    const safe = unlocked(s) ? s : nextStage();
    selectedStage = safe; sound.unlock(); result = null; showRules = false; busyEnd = false;
    trace = traceStart(); lastQKey = '';
    quizCur = setQuiz(safe, prog.try[safe] || 0);
    engine.startStage(safe, quizCur);
    render();
  }
  function returnToTitle() { result = null; showRules = false; backConfirm = false; engine.setModeTitle(); render(); }

  async function handleTurnEnd(p) {
    if (busyEnd) return;
    busyEnd = true;
    const sId = selectedStage;
    const st = STAGES.find((x) => x.id === sId) || STAGES[0];
    const answers = p.answers || {};
    let passed = false, gained = 0, bonus = 0, note = '', mult = 1;
    if (Object.keys(answers).length) {
      try {
        const res = await eventAction(session, { type, stageId: sId, answers, times: traceTimes(trace), startedAt: trace.startedAt, source: 'api:' + type + '-game' });
        if (res.ok) {
          passed = res.data.passed === true;
          gained = res.data.gained || 0;
          bonus = res.data.bonus || 0;
          if (passed && gained + bonus > 0) mult = (gained + bonus) > (st.rewardPoints + (bonus > 0 ? EVENT_META.finalBonusPoints : 0)) ? 2 : 1;
          applyServer(res.data.state);
        } else note = `Chưa lưu được điểm: ${res.error}`;
      } catch { note = 'Không kết nối được server'; }
    }
    if (passed) sound.playStageWin(); else sound.playStageLose();
    const allCleared = STAGES.every((x) => prog.done[x.id]);
    result = {
      stageId: sId, passed, allCleared, correctCount: p.correctCount, totalQuestions: p.totalQuestions || st.questionCount,
      bestCombo: p.bestCombo, timeLeft: p.timeLeft, runScore: p.runScore, totalGained: gained + bonus, bonus, mult,
      finishedByTime: p.finishedByTime, finishedByLanterns: !!p.finishedByLanterns, finishedByBlossoms: !!p.finishedByBlossoms,
      nextStageId: nextStage(), note,
    };
    busyEnd = false;
    render();
  }

  function titleHTML() {
    const cleared = STAGES.filter((s) => prog.done[s.id]).length;
    const earned = STAGES.reduce((n, s) => n + (prog.done[s.id] ? s.rewardPoints : 0), 0) + (prog.rewardAt ? EVENT_META.finalBonusPoints : 0);
    const sel = STAGES.find((s) => s.id === selectedStage) || STAGES[0];
    const selOk = unlocked(selectedStage);
    const playable = selOk ? selectedStage : nextStage();
    const mainDay = isMainDay();
    const metaLine = cfg.titleMeta(mainDay);
    const tabs = STAGES.map((s) => {
      const un = unlocked(s.id), done = prog.done[s.id], on = s.id === selectedStage;
      return `<button type="button" class="card-tab${on ? ' on' : ''}" data-act="select" data-s="${s.id}" data-hover="hover" aria-pressed="${on}">
        <span class="t row between" style="width:100%"><span>${labelMap(s)}</span>${done ? `<span style="color:#8ee09e;width:14px">${ICON.check}</span>` : !un ? `<span style="width:14px">${ICON.lock}</span>` : ''}</span>
        <b>${esc(s.shortName)}</b>
        <span class="s"><span style="width:16px;height:16px;display:inline-flex">${giftIcon(s)}</span>${esc(cfg.itemOf(s).name)}</span>
      </button>`;
    }).join('');
    return `<div class="screen">
      <div class="row between" style="align-items:flex-start">
        <div class="row pe" style="min-width:0">
          <a class="ico back" href="../index.html" aria-label="Về trang chủ app" style="text-decoration:none;color:inherit">${ICON.back}</a>
          <div class="hint hud-text-shadow" style="margin:0;text-align:left;font-size:12.5px;opacity:.95">${metaLine}</div>
        </div>
        <div class="row pe">
          <button type="button" class="ico${THEME_KIND === 'huong' ? '' : ''}" data-act="rules" aria-label="Xem thể lệ sự kiện">${ICON.help}</button>
          <button type="button" class="ico" data-act="mute" aria-label="${prog.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}">${ICON.sound(prog.muted)}</button>
        </div>
      </div>
      <div class="pop" style="margin:auto 0;max-width:560px" >
        <div class="pe">
          <div class="row" style="gap:12px;margin-bottom:10px">
            <span style="width:48px;height:48px;display:inline-flex">${stageIcon()}</span>
            <span class="hud-text-shadow" style="font-size:12px;font-weight:600;letter-spacing:.04em">${esc(cfg.placeLine)}</span>
          </div>
          <h1 class="font-display hud-text-shadow" style="margin:0;font-size:clamp(2rem,5.2vw,3.6rem);line-height:1.07;font-weight:700;color:${THEME_KIND === 'huong' ? '#143734' : '#fff6df'}">${esc(EVENT_META.title)}</h1>
          <p class="hud-text-shadow" style="margin:10px 0 0;font-size:15px;line-height:1.5;opacity:.94;max-width:40ch">${esc(cfg.blurb)}</p>
          <div class="row wrap tn hud-text-shadow" style="margin-top:12px;font-size:14px;gap:6px 12px">
            <span>Đã vượt <strong>${cleared}/4</strong> ${labelStage()}</span><span aria-hidden="true">·</span>
            <span>Điểm sự kiện <strong>${earned}</strong></span>
          </div>
          <div class="grid4" role="group" aria-label="${esc(cfg.pickPreviewAria)}" style="margin:18px 0 0;max-width:640px">${tabs}</div>
          <div class="row wrap pe" style="margin-top:16px">
            <button type="button" class="btn primary" data-act="start" data-s="${playable}" style="min-height:48px;font-size:16px;padding:0 24px">${selOk ? `Bắt đầu ${esc(sel.shortName)}` : `Chơi ${labelMap(STAGES[playable - 1])}`}</button>
            ${!selOk ? `<span class="hint hud-text-shadow" style="margin:0;text-align:left">Đang xem trước ${esc(sel.name)} · Vượt ${labelMap(STAGES[selectedStage - 2])} để mở khoá</span>` : ''}
          </div>
        </div>
      </div>
      <div class="hint-row hud-text-shadow">
        <span>Chọn đáp án hoặc nhấn phím 1–4 · P tạm dừng · M bật/tắt tiếng</span>
        <span class="tn">${esc(cfg.stageMetric(sel))} · ${sel.questionCount} câu · Đạt ${sel.passCount}/${sel.questionCount}</span>
      </div>
    </div>`;
  }

  function playHTML() {
    const st = STAGES.find((s) => s.id === hud.stageId) || STAGES[0];
    const urgent = hud.timeLeft <= 12;
    const q = hud.question, fb = hud.feedback;
    const cur = hud.lanterns ?? hud.blossoms ?? 3;
    const maxH = hud.maxLanterns ?? hud.maxBlossoms ?? 3;
    const hIcon = THEME_KIND === 'huong' ? ICON.blossom : ICON.lantern;
    const hearts = Array.from({ length: maxH }, (_, i) => hIcon(i < cur)).join('');
    const focused = hud.focusClimb || hud.focusRowing;
    const qKey = q ? q.id + ':' + hud.questionIndex : '';
    if (qKey && qKey !== lastQKey) { lastQKey = qKey; if (q) traceShown(trace, q.id); }
    const opts = q ? `<div class="opts">${q.options.map((o, i) => {
      let cls = 'opt';
      const sel = fb && fb.selectedIndex === i;
      const isAns = fb && i === fb.correctIndex;
      if (fb) { if (isAns) cls += ' correct'; else if (sel) cls += ' wrong'; else cls += ' dim'; }
      return `<button type="button" class="${cls}" data-act="ans" data-i="${i}" ${fb ? 'disabled' : ''}><span class="k">${i + 1}</span><span class="txt">${esc(o)}</span></button>`;
    }).join('')}</div>` : '';
    const ribbon = focused && fb ? `<div class="focus-ribbon pop" style="margin-top:8px">
      <span class="grow"><strong>Chính xác! +${fb.pointsDelta} điểm</strong>${fb.comboAfter >= 2 ? ` · Chuỗi ×${Math.min(4, fb.comboAfter)}` : ''}</span>
      <button type="button" class="btn mini primary" data-act="next">Câu tiếp →</button>
    </div>` : '';
    const card = q && !focused ? `<div class="q-card pop">
      <div class="q-head tn"><span>${q.topic ? esc(q.topic) + ' · ' : ''}Câu ${hud.questionIndex + 1} / ${hud.totalQuestions}</span>${fb ? `<button type="button" class="btn mini ghost" data-act="next">Câu tiếp →</button>` : ''}</div>
      <p class="q-text">${esc(q.q)}</p>
      ${opts}
      ${fb && !fb.isCorrect ? `<p class="q-why"><strong>Chưa đúng rồi — đã mất 1 ${heartsName}.</strong>${fb.explain ? ' ' + esc(fb.explain) : ''}</p>` : ''}
    </div>` : '';
    return `<div class="play-hud">
      <div style="width:100%;max-width:760px;margin:0 auto;display:flex;flex-direction:column;gap:8px">
        <div class="top-clusters">
          <div class="row" style="min-width:0">
            <button type="button" class="ico back pe" data-act="back" aria-label="Quay lại">${ICON.back}</button>
            <div class="hud-card" style="padding:8px 12px">
              <div class="row tn" style="gap:6px;font-size:11px;font-weight:600;opacity:.9">
                <span style="white-space:nowrap">${labelMap(st)} · ${esc(st.name)}</span><span aria-hidden="true">·</span>
                <span class="tn" style="white-space:nowrap">${Math.min(hud.questionIndex + 1, hud.totalQuestions)}/${hud.totalQuestions}</span>
              </div>
              <div class="hearts${pulse ? ' beat' : ''}" aria-label="Còn ${cur} trên ${maxH} ${heartsName}">${hearts}</div>
              <div class="tn" style="font-size:11px;font-weight:600;opacity:.85;white-space:nowrap">Đạt <strong>${hud.correctCount}</strong>/${st.passCount}</div>
            </div>
          </div>
          <div class="row pe" style="flex:0 0 auto">
            <div class="hud-card row" style="gap:10px;padding:6px 10px;align-items:center">
              <div style="text-align:center"><div style="font-size:10px;font-weight:600;opacity:.7;text-transform:uppercase">Giờ</div><div class="font-display tn" style="font-size:20px;font-weight:700;line-height:1;color:${urgent ? '#ff8a7a' : THEME_KIND === 'huong' ? '#153633' : '#fff6df'}">${fmtTimer(hud.timeLeft)}</div></div>
              <div style="width:1px;height:24px;opacity:.25;background:currentColor"></div>
              <div style="text-align:center"><div style="font-size:10px;font-weight:600;opacity:.7;text-transform:uppercase">${hud.combo >= 2 ? `Chuỗi ×${Math.min(4, hud.combo)}` : 'Điểm'}</div><div class="font-display tn" style="font-size:20px;font-weight:700;line-height:1;color:${THEME_KIND === 'huong' ? '#1c635c' : '#ffe082'}">${hud.runScore}</div></div>
            </div>
            <button type="button" class="ico" data-act="mute" aria-label="${prog.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}">${ICON.sound(prog.muted)}</button>
            <button type="button" class="ico" data-act="rules" aria-label="Luật chơi">${ICON.help}</button>
            <button type="button" class="ico" data-act="pause" aria-label="Tạm dừng trò chơi">${ICON.pause}</button>
          </div>
        </div>
      </div>
      <div>${ribbon}${card}</div>
    </div>`;
  }

  function rulesHTML() {
    const rows = STAGES.map((s) => `<div style="border-radius:10px;padding:8px;text-align:center;background:${THEME_KIND === 'huong' ? '#eef3ec' : '#381d18'}"><div style="width:20px;height:20px;margin:0 auto">${giftIcon(s)}</div><div style="font-size:12px;font-weight:700;margin-top:4px">${esc(s.shortName)}</div><div class="tn" style="font-size:11px;opacity:.8">${s.passCount}/${s.questionCount} · +${s.rewardPoints}đ</div></div>`).join('');
    return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="rules-title">
      <div class="box">
        <div class="row" style="gap:10px"><span style="width:40px;height:40px;display:inline-flex">${stageIcon()}</span><div><h2 id="rules-title" class="font-display" style="margin:0">${esc(cfg.rulesHeading)}</h2><div style="font-size:12px;opacity:.75">${esc(EVENT_META.eventLabel)} · ${mmdd(EVENT_META.startDate)} – ${mmdd(EVENT_META.endDate)}</div></div></div>
        <ul>
          <li>${cfg.rulesMap}</li>
          <li>Mỗi ${labelStage()} có <strong>3 ${heartsName} sinh lực</strong>. ${cfg.rulesWrong} ${cfg.rulesCombo}</li>
          <li>${cfg.rulesReward(EVENT_META.finalBonusPoints, EVENT_META.honorTitle)}</li>
          <li>${cfg.rulesMainDay(mmdd(EVENT_META.mainDayDate))}</li>
        </ul>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${rows}</div>
        <div class="btns"><button type="button" class="btn primary font-display" data-act="rulesOk">Đã hiểu</button></div>
      </div>
    </div>`;
  }
  function backConfirmHTML() {
    return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="back-title">
      <div class="box" style="max-width:340px;text-align:center">
        <h2 id="back-title" class="font-display">Thoát ván đang chơi?</h2>
        <p style="opacity:.85">Ván này chưa được tính điểm nên sẽ không có điểm — tiến trình các chặng đã qua vẫn được giữ.</p>
        <div class="btns">
          <button type="button" class="btn primary" data-act="stay">Ở lại chơi</button>
          <button type="button" class="btn ghost" data-act="confirmBack">Thoát về bản đồ</button>
        </div>
      </div>
    </div>`;
  }
  function pauseHTML() {
    const st = STAGES.find((s) => s.id === selectedStage) || STAGES[0];
    return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <div class="box" style="max-width:340px;text-align:center">
        <span style="width:44px;height:44px;display:inline-flex">${stageIcon()}</span>
        <h2 id="pause-title" class="font-display" style="margin-top:8px">Tạm dừng</h2>
        <p style="opacity:.85">${labelMap(st)} · ${esc(st.name)}</p>
        <div class="btns">
          <button type="button" class="btn primary" data-act="stay">Tiếp tục</button>
          <button type="button" class="btn ghost" data-act="restart">${esc(cfg.restartLabel)}</button>
          <button type="button" class="btn ghost" data-act="title" style="background:transparent;border-color:transparent">${esc(cfg.backMapLabel)}</button>
        </div>
      </div>
    </div>`;
  }
  function resultHTML() {
    const r = result;
    const st = STAGES.find((s) => s.id === r.stageId) || STAGES[0];
    const item = cfg.itemOf(st);
    const dead = r.finishedByLanterns || r.finishedByBlossoms;
    const heading = r.passed ? (r.allCleared && r.stageId === 4 ? cfg.climbWin : `Vượt qua ${st.name}!`) : dead ? cfg.deadHeading : r.finishedByTime ? cfg.timeHeading : 'Chưa đủ số câu đạt';
    const primaryLabel = r.passed ? (r.stageId === 4 ? cfg.againLabel : `${cfg.nextPrefix} ${labelMap(STAGES[r.nextStageId - 1])}`) : cfg.retryLabel;
    const total = r.totalGained;
    return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div class="box" style="text-align:center">
        <span style="width:56px;height:56px;display:inline-flex">${stageIcon()}</span>
        <h2 id="result-title" class="font-display">${esc(heading)}</h2>
        <p style="opacity:.88">${r.passed ? `${esc(cfg.receivePrefix)}: ${esc(item.name)} · ${esc(item.subtitle)}` : `Cần đúng tối thiểu ${st.passCount}/${r.totalQuestions} câu và còn ít nhất 1 ${heartsName}.`}</p>
        ${r.passed && total === 0 ? '<p style="opacity:.75;font-size:12.5px">Chặng này đã qua trước đó — làm lại không cộng thêm điểm.</p>' : ''}
        <div class="stats tn">
          <div><small>Câu đúng</small><b class="font-display">${r.correctCount}/${r.totalQuestions}</b></div>
          <div><small>Chuỗi cao</small><b class="font-display">×${Math.max(1, r.bestCombo)}</b></div>
          <div><small>Còn lại</small><b class="font-display">${fmtTimer(r.timeLeft)}</b></div>
        </div>
        ${r.passed ? `<div style="margin-top:12px;border-radius:12px;padding:10px 12px;text-align:left;background:${THEME_KIND === 'huong' ? '#eef3ec' : '#361c17'}"><div style="font-size:12px;font-weight:700">${esc(st.legendTitle)}</div><p style="margin:4px 0 0;font-size:12px;line-height:1.5;opacity:.9">${esc(st.legendText)}</p></div>` : ''}
        ${total > 0 ? `<div class="tn" style="margin-top:10px;font-weight:700">+${total} điểm sự kiện${r.mult > 1 ? ` (đã nhân ×2 ${cfg.mainDayShort})` : ''}${r.bonus > 0 ? ` · Đã cộng thưởng ${esc(EVENT_META.honorTitle)}` : ''}</div>` : ''}
        ${r.note ? `<p style="color:#ff9aa8;font-size:12.5px">${esc(r.note)}</p>` : ''}
        <div class="btns">
          <button type="button" class="btn primary font-display" data-act="start" data-s="${r.passed ? (r.stageId === 4 ? 1 : r.nextStageId) : r.stageId}">${esc(primaryLabel)}</button>
          <button type="button" class="btn ghost" data-act="title" style="background:transparent;border-color:transparent">${esc(cfg.backMapLabel)}</button>
          <a href="../index.html" style="color:inherit;opacity:.65;font-size:12px;text-decoration:none;padding:4px">← Về app</a>
        </div>
      </div>
    </div>`;
  }

  function render() {
    if (!hud) return;
    let html = hud.mode === 'title' ? titleHTML() : playHTML();
    if (hud.mode === 'paused' && !showRules && !backConfirm) html += pauseHTML();
    if (showRules) html += rulesHTML();
    if (result && hud.mode === 'gameover') html += resultHTML();
    if (backConfirm) html += backConfirmHTML();
    mountUI($ui, html, acts);
  }
  const acts = {
    rules: openRules, mute: toggleMute, rulesOk: closeRules,
    start: (b) => startStage(parseInt(b.dataset.s, 10) || 1),
    select: (b) => { selectedStage = parseInt(b.dataset.s, 10) || 1; sound.playStepClick(); engine.setPreviewStage(selectedStage); render(); },
    hover: (b) => { const s = parseInt(b.dataset.s, 10) || 1; if (selectedStage !== s) { selectedStage = s; engine.setPreviewStage(s); render(); } },
    ans: (b) => { sound.unlock(); const i = parseInt(b.dataset.i, 10); const q = hud && hud.question; if (!q || !hud.feedback) { if (q) traceAnswer(trace, q.id); engine.submitAnswer(i); } },
    next: () => engine.advanceEarly(),
    pause: () => { engine.setPaused(true); render(); },
    resume: () => { engine.setPaused(false); render(); },
    restart: () => startStage(selectedStage),
    title: returnToTitle,
    back: () => { if (hud && (hud.mode === 'playing' || hud.mode === 'paused')) { engine.setPaused(true); backConfirm = true; render(); } else returnToTitle(); },
    confirmBack: () => { backConfirm = false; result = null; showRules = false; engine.setModeTitle(); render(); },
    stay: () => { backConfirm = false; if (hud && hud.mode === 'paused' && !showRules) engine.setPaused(false); render(); },
  };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    sound.unlock();
    const k = e.key.toLowerCase();
    if (k === 'm') { toggleMute(); return; }
    if (hud && hud.mode === 'title' && !showRules && (k === 'enter' || k === ' ')) { e.preventDefault(); startStage(unlocked(selectedStage) ? selectedStage : nextStage()); return; }
    if (hud && hud.mode === 'playing' && !showRules) {
      if (k >= '1' && k <= '4') {
        const idx = Number(k) - 1;
        if (hud.feedback) engine.advanceEarly();
        else if (hud.question && idx < hud.question.options.length) { traceAnswer(trace, hud.question.id); engine.submitAnswer(idx); }
        return;
      }
      if ((k === 'enter' || k === ' ') && hud.feedback) { e.preventDefault(); engine.advanceEarly(); return; }
    }
    if (k === 'escape' || k === 'p') {
      if (showRules) { closeRules(); return; }
      if (backConfirm) { if (k === 'escape') acts.stay(); return; }
      if (hud && hud.mode === 'playing') { engine.setPaused(true); render(); }
      else if (hud && hud.mode === 'paused') { engine.setPaused(false); render(); }
      return;
    }
    if (k === 'r' && hud && (hud.mode === 'playing' || hud.mode === 'paused')) startStage(selectedStage);
  });

  window['__' + type] = {
    start: (s) => startStage(s || selectedStage), quiz: () => quizCur, prog,
    state: () => ({ ...(hud || {}), selectedStage }),
    answer: (i) => { const q = hud && hud.question; if (q) { traceAnswer(trace, q.id); engine.submitAnswer(i); } },
    next: () => engine.advanceEarly(),
  };

  const canvas = document.getElementById('cv');
  const s0 = Math.max(1, Math.min(4, parseInt(params.get('stage') || '1', 10) || 1));
  selectedStage = s0;
  try { prog.muted = localStorage.getItem(type + '-muted') === '1'; } catch { /* private */ }
  sound.setMuted(prog.muted);

  session = await eventSession();
  if (!session) { mountUI($ui, denyHTML(DENY.noSession)); return; }
  try {
    const res = await eventState(session);
    if (!res.ok) { mountUI($ui, denyHTML(DENY.loadFail)); return; }
    const ev = res.data && res.data.state ? res.data.state.events : null;
    if (!ev || !ev[type] || !ev[type].on) { mountUI($ui, denyHTML(DENY.closed)); return; }
    applyServer(res.data.state);
  } catch { mountUI($ui, denyHTML(DENY.netFail)); return; }

  if (!unlocked(selectedStage)) selectedStage = nextStage();

  engine = new Engine(canvas, {
    onHud: (snap) => { hud = snap; render(); },
    onTurnEnd: (p) => handleTurnEnd(p),
    onLanternLost: () => { pulse++; },
    onBlossomLost: () => { pulse++; },
  });
  engine.setPreviewStage(selectedStage);

  if (params.get('autostart') === '1') startStage(selectedStage);
  else render();
}
