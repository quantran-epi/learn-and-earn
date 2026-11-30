import { SUBJECTS, REWARDS, EXTRA_EXAMS } from './content.js';
import { loadContentCache, syncContent, getSteps, getGrades } from './content-source.js';
import { getState, loadState, saveState, subscribe, applyServer } from './store.js';
import { diligenceStage } from './mystery-box.js';

// Gợi ý ngắn cho từng mức hộp, hiển thị dưới tên.
const MYSTERY_HINTS = {
  'mystery-box': 'Món ngon, đồ xinh — mở là có',
  'mystery-box-plus': 'Đồ công nghệ, phụ kiện xịn — có cơ hội hời',
  'mystery-box-luxe': 'Toàn món đắt tiền — học 3 tháng là có vé chạm điện thoại',
};

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const screens = ['home', 'lesson', 'practice', 'exam', 'rewards', 'profile'];
const GRADE_NAMES = { grade9: 'Lớp 9', grade8: 'Lớp 8', grade7: 'Lớp 7', grade6: 'Lớp 6', grade10: 'Lớp 10' };
let aiSeq = 0;
const actionId = () => globalThis.crypto?.randomUUID?.() || `a-${Date.now()}-${Math.random().toString(36).slice(2)}`;
let view = { name: 'home', grade: 'grade9', subject: 'math', stepId: null, quiz: null };
let busy = false;
let stateRevision = 0;
let deferredPrompt = null;
let installedPWA = false;
const INSTALL_DISMISSED_KEY = 'install-banner-dismissed:v1';
const isStandalone = () => window.matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches || navigator.standalone === true;
const installDismissed = () => { try { return localStorage.getItem(INSTALL_DISMISSED_KEY) === '1'; } catch { return false; } };

function hideInstallBanner(remember = false) {
  const el = $('#install-banner');
  if (el) el.hidden = true;
  if (remember) { try { localStorage.setItem(INSTALL_DISMISSED_KEY, '1'); } catch { /* storage blocked */ } }
}

function showInstallBanner() {
  if (installedPWA || isStandalone() || installDismissed()) return;
  const el = $('#install-banner');
  if (!el) return;
  const btn = $('#install-btn');
  if (btn) btn.textContent = deferredPrompt ? 'Cài app' : 'Xem cách cài';
  el.hidden = false;
}

async function initInstallBanner() {
  if (isStandalone()) { installedPWA = true; hideInstallBanner(true); return; }
  if (typeof navigator.getInstalledRelatedApps === 'function') {
    try {
      const apps = await navigator.getInstalledRelatedApps();
      if (apps.length) { installedPWA = true; hideInstallBanner(true); return; }
    } catch { /* API không sẵn trên trình duyệt này */ }
  }
  showInstallBanner();
}

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; showInstallBanner(); });
window.addEventListener('appinstalled', () => { installedPWA = true; deferredPrompt = null; hideInstallBanner(true); });

function show(name) {
  view.name = name;
  if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
  screens.forEach((s) => {
    const el = $(`#screen-${s}`);
    el.hidden = s !== name;
    // Xoá DOM màn hình ẩn: tránh trùng id với quiz/list đang hiển thị.
    if (s !== name) el.innerHTML = '';
  });
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === name));
  window.scrollTo({ top: 0, behavior: 'instant' });
  render();
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 3200);
}

function stepList(subject, grade = view.grade) {
  return getSteps(subject, grade).map((step, i) => ({
    ...step, index: i,
    key: grade === 'grade9' ? `${subject}:${step.id}` : `${grade}:${subject}:${step.id}`,
    serverId: grade === 'grade9' ? step.id : `${grade}-${step.id}`,
  }));
}

function firstUnfinished(subject) {
  const list = stepList(subject);
  return list.find((s) => !getState().progress[s.key]) || list[list.length - 1];
}

function stars(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }

function questionText(item, answered) {
  const lines = [item.q, ...item.options.map((o, i) => `${'ABCD'[i]}. ${o}`)];
  if (answered) lines.push(`Đáp án: ${'ABCD'[item.answer]}. ${item.options[item.answer]}`, `Giải thích: ${item.why}`);
  return lines.join('\n');
}

async function copyQuestion(item, answered) {
  const text = questionText(item, answered);
  try {
    await navigator.clipboard.writeText(text);
    toast('Đã copy câu hỏi ✓');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    toast(ok ? 'Đã copy câu hỏi ✓' : 'Không copy được — chọn thủ công nhé');
  }
}

let connOk = null;
function setConn(ok) {
  if (connOk === ok) return;
  const firstFail = connOk !== false && !ok;
  connOk = ok;
  const badge = $('#conn-badge');
  if (badge) badge.hidden = ok;
  if (firstFail && getState().endpoint && getState().token) toast('⚠ Mất kết nối server — điểm chưa được lưu');
}
const offlineNow = () => navigator.onLine === false || connOk === false;

function renderStats() {
  const s = getState();
  $('#stat-xp').textContent = s.xp;
  $('#stat-streak').textContent = s.streak;
}

function renderHome() {
  const s = getState();
  const subject = view.subject;
  const config = SUBJECTS[subject];
  const done = s.daily.done;
  const goal = s.daily.goal;
  const next = firstUnfinished(subject, view.grade);
  const doneCount = stepList(subject, view.grade).filter((x) => s.progress[x.key]).length;
  $('#screen-home').innerHTML = `
    <div class="hero-quest">
      <div class="eyebrow">NHIỆM VỤ HÔM NAY</div>
      <h1>Hôm nay lên ten chưa?</h1>
      <p>Chỉ cần một bài đọc, một lượt luyện và một lần thi. Ngày nào cũng vậy, không mấy chốc mà giỏi.</p>
      <div class="hero-progress"><div class="track"><div class="fill" style="width:${Math.min(100, (done / goal) * 100)}%"></div></div><b>${Math.min(done, goal)}/${goal}</b></div>
      <button class="btn btn-light" id="hero-cta" type="button">${done >= goal ? '⚡ Học thêm cho đã' : `▶ Vào bài: ${esc(next.title)}`}</button>
    </div>
    <div class="section-head"><div><h2>Đường đi của bạn</h2><p>Từ dễ tới khó, mỗi ngày một bước · ${doneCount}/${stepList(subject, view.grade).length} bài xong</p></div></div>
    <div class="subject-tabs" aria-label="Chọn cấp học">
      ${getGrades().map((g) => `<button class="subject-tab" type="button" data-grade="${g}" aria-pressed="${g === view.grade}">${esc(GRADE_NAMES[g] || g)}</button>`).join('')}
    </div>
    <div class="subject-tabs" aria-label="Chọn môn">
      ${Object.entries(SUBJECTS).map(([key, val]) => `<button class="subject-tab" type="button" data-subject="${key}" aria-pressed="${key === subject}"><span class="emoji">${val.emoji}</span>${val.name}</button>`).join('')}
    </div>
    <div class="path" id="path">
      ${stepList(subject, view.grade).map((step, i) => {
        const p = s.progress[step.key];
        const isCurrent = step.id === next.id;
        const badge = step.level === 'Dễ' ? '' : step.level === 'Khó' ? 'hard' : '';
        return `<button class="step ${p ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}" type="button" data-step="${step.id}" aria-label="Bài ${i + 1}: ${esc(step.title)}">
          <span class="step-dot"><span>${i + 1}</span></span>
          <span class="step-card"><span class="row"><span class="title">${esc(step.title)}</span><span class="badge-level ${badge}">${p ? stars(p.stars) : esc(step.level)}</span></span><span class="desc">${isCurrent ? '▶ Đang học · ' : ''}Đọc → luyện → thi</span></span>
        </button>`;
      }).join('')}
    </div>
    <div class="card" style="margin-top:16px"><small class="muted">Bài học theo đúng chương trình lớp 9, cập nhật năm 2026. Không có mạng vẫn đọc bài bình thường. Mỗi môn được cộng điểm hai lượt mỗi ngày.</small></div>`;
  $('#hero-cta').onclick = () => openStep(subject, next.id);
  document.querySelectorAll('[data-grade]').forEach((b) => { b.onclick = () => { view.grade = b.dataset.grade; view.quiz = null; render(); }; });
  document.querySelectorAll('[data-subject]').forEach((b) => { b.onclick = () => { view.subject = b.dataset.subject; render(); }; });
  document.querySelectorAll('[data-step]').forEach((b) => { b.onclick = () => openStep(subject, b.dataset.step); });
}

function openStep(subject, stepId) {
  view.subject = subject;
  view.stepId = stepId;
  view.quiz = null;
  show('lesson');
}

function renderLesson() {
  const step = stepList(view.subject, view.grade).find((s) => s.id === view.stepId);
  if (!step) return show('home');
  $('#screen-lesson').innerHTML = `
    <div class="lesson-header"><button class="icon-btn" id="back-home" type="button" aria-label="Về lộ trình">←</button><div><small class="muted">${SUBJECTS[view.subject].name} · Bài ${stepList(view.subject).findIndex((s) => s.id === step.id) + 1}</small><h2>${esc(step.title)}</h2></div></div>
    <div class="lesson-flow"><span class="on">1. Đọc</span><span>2. Luyện</span><span>3. Ăn điểm</span></div>
    <article class="card lesson-card">
      <span class="badge-level">${esc(step.level)}</span>
      <h2 style="margin:10px 0">Ý tưởng chính</h2>
      <div class="key-idea"><b>Nhớ thế này:</b> ${esc(step.idea)}</div>
      <div class="formula">${esc(step.formula)}</div>
      <h3 style="margin-top:16px">Cần nắm</h3>
      <ul class="lesson-list">${step.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
    </article>
    <button class="btn btn-block" id="start-quiz" type="button" style="margin-top:14px">Làm thử ${step.questions.length} câu →</button>`;
  $('#back-home').onclick = () => show('home');
  $('#start-quiz').onclick = () => startQuiz(step.questions, 'practice', step.id);
}

function startQuiz(questions, mode, stepId = null, title = '') {
  if (!getState().token) {
    toast('Vào Cá nhân để lấy mã và đăng nhập');
    show('profile');
    return;
  }
  if (offlineNow()) toast('⚠ Mất kết nối server — làm xong sẽ không lưu được điểm');
  view.quiz = { questions, mode, stepId, title, randomExam: mode === 'exam' && title === 'Thi thử ngẫu nhiên', actionId: actionId(), index: 0, picked: null, answers: {}, correct: 0, total: questions.length, answered: false, done: false, gaining: false, saveError: false };
  show(mode === 'exam' ? 'exam' : 'practice');
}

function renderQuiz() {
  const q = view.quiz;
  if (!q) return;
  const target = q.mode === 'exam' ? '#screen-exam' : '#screen-practice';
  if ($(target).hidden) { view.name = q.mode === 'exam' ? 'exam' : 'practice'; show(view.name); return; }
  if (q.done) return renderResult(target);

  const item = q.questions[q.index];
  const letters = ['A', 'B', 'C', 'D'];
  $(target).innerHTML = `
    <div class="lesson-header"><button class="icon-btn" id="quiz-exit" type="button" aria-label="Thoát">←</button><div><small class="muted">${q.mode === 'exam' ? 'THI THỬ' : 'LUYỆN TẬP'}</small><h2>${esc(q.title || (q.mode === 'exam' ? 'Bài thi thử' : stepList(view.subject, view.grade).find((s) => s.id === q.stepId)?.title || 'Luyện tập'))}</h2></div></div>
    <div class="quiz-bar"><span class="tiny">Câu ${q.index + 1}/${q.questions.length}</span><div class="track"><div class="fill" style="width:${((q.index + (q.answered ? 1 : 0)) / q.questions.length) * 100}%"></div></div><span class="tiny">✓ ${q.correct}</span></div>
    ${q.saveError ? '<div class="conn-warn" role="alert">⚠ Chưa lưu được điểm. Kết nối lại rồi bấm “Lưu lại điểm”.</div>' : offlineNow() ? '<div class="conn-warn" role="status">⚠ Mất kết nối server — kết quả sẽ không được lưu.</div>' : ''}
    <article class="card">
      <p class="question-card">${esc(item.q)}</p><div class="question-actions"><button class="copy-btn" id="copy-question" type="button" aria-label="Copy câu hỏi">⧉ Copy câu</button>${q.answered ? '<button class="copy-btn" id="ask-ai" type="button" aria-label="Hỏi AI giải thích câu này">🤖 Hỏi AI</button>' : ''}</div>
      <div class="choices">${item.options.map((o, i) => {
        let cls = '';
        if (q.answered) {
          if (i === item.answer) cls = 'is-correct';
          else if (i === q.picked) cls = 'is-wrong';
        } else if (q.picked === i) cls = 'is-selected';
        return `<button class="choice ${cls}" type="button" data-choice="${i}" ${q.answered ? 'disabled' : ''}><span class="letter">${letters[i]}</span><span>${esc(o)}</span></button>`;
      }).join('')}</div>
      ${q.answered ? `<div class="feedback ${q.picked === item.answer ? 'good' : 'bad'}"><b>${q.picked === item.answer ? 'Đúng rồi! ✨' : 'Chưa đúng — đọc lại nhé'}</b><span>${esc(item.why)}</span></div><button class="btn btn-block" id="next-q" type="button" style="margin-top:12px" ${q.gaining ? 'disabled' : ''}>${q.gaining ? 'Đang lưu điểm...' : q.index === q.questions.length - 1 ? 'Xem kết quả →' : 'Câu tiếp →'}</button>` : `<button class="btn btn-block" id="check-answer" type="button" style="margin-top:14px" ${q.picked === null ? 'disabled' : ''}>Kiểm tra</button>`}
    </article>`;
  $('#quiz-exit').onclick = () => { view.quiz = null; show(q.mode === 'exam' ? 'exam' : 'practice'); };
  $('#copy-question').onclick = () => copyQuestion(item, q.answered);
  if ($('#ask-ai')) $('#ask-ai').onclick = () => askAI(item);
  document.querySelectorAll('[data-choice]').forEach((b) => { b.onclick = () => { q.picked = Number(b.dataset.choice); render(); }; });
  if ($('#check-answer')) $('#check-answer').onclick = () => {
    q.answered = true;
    q.answers[item.id] = q.picked;
    if (q.picked === item.answer) q.correct++;
    render();
  };
  if ($('#next-q')) $('#next-q').onclick = () => {
    if (q.index === q.questions.length - 1) { q.done = true; submitQuiz(q); }
    else { q.index++; q.picked = null; q.answered = false; render(); }
  };
}

async function submitQuiz(q) {
  if (q.gaining) return;
  const action = q.mode === 'exam'
    ? { type: 'exam', subject: view.subject, answers: q.answers }
    : { type: 'complete', subject: view.subject, stepId: q.stepId, answers: q.answers };
  q.gaining = true;
  q.saveError = false;
  render();
  try {
    const res = await api('action', { action, actionId: q.actionId });
    q.gained = res.gained;
    q.correct = res.correct ?? 0;
    q.total = res.total ?? q.questions.length;
    q.limited = !!res.limited;
    applyServer(res);
    stateRevision++;
    await saveState();
    renderStats();
    toast(res.duplicate ? 'Điểm đã được lưu trước đó ✓' : res.limited ? `Môn này đã đủ 2 lượt tính điểm hôm nay. Vẫn lưu tiến trình nhé` : `+${res.gained} điểm ✦`);
  } catch (err) {
    q.saveError = true;
    toast(`Chưa lưu được: ${err.message}. Bấm “Lưu lại điểm” khi có mạng.`);
  } finally { q.gaining = false; render(); }
}

function renderResult(target) {
  const q = view.quiz;
  const pct = Math.round((q.correct / q.total) * 100);
  $(target).innerHTML = `
    <div class="card result-hero"><div class="star">${pct >= 80 ? '🏆' : pct >= 50 ? '💪' : '🌱'}</div><div class="big-score">${pct}%</div><p class="muted">${q.correct}/${q.total} câu đúng · ${q.saveError ? '<b style="color:#B4261F">chưa lưu điểm</b>' : `+${q.gained || 0} điểm ✦`}${q.limited ? ' · hết lượt tính điểm' : ''}</p></div>
    ${q.saveError ? '<div class="conn-warn" role="alert">⚠ Mất kết nối server nên điểm chưa được lưu. Kết nối lại rồi bấm “Lưu lại điểm”.</div>' : ''}
    <div style="display:grid;gap:10px;margin-top:12px">
      ${q.saveError ? '<button class="btn btn-block" id="retry-save" type="button">Lưu lại điểm</button>' : q.randomExam ? '' : '<button class="btn btn-block" id="redo" type="button">Làm lại lần nữa</button>'}
      <button class="btn btn-ghost btn-block" id="back" type="button">${q.mode === 'exam' ? 'Về trang thi thử' : 'Về trang luyện tập'}</button>
    </div>`;
  if ($('#retry-save')) $('#retry-save').onclick = () => submitQuiz(q);
  if ($('#redo') && !q.randomExam) $('#redo').onclick = () => startQuiz(q.questions, q.mode, q.stepId, q.title);
  $('#back').onclick = () => { view.quiz = null; show(q.mode === 'exam' ? 'exam' : 'practice'); };
}

function renderPractice() {
  if (view.quiz?.mode === 'practice') return renderQuiz();
  const list = stepList(view.subject, view.grade);
  $('#screen-practice').innerHTML = `
    <div class="section-head"><div><h2>Luyện theo chuyên đề</h2><p>Chọn bài bạn muốn ôn lại, làm xong là có điểm</p></div></div>
    ${list.map((step) => `<button class="step" type="button" data-practice="${step.id}"><span class="step-dot">${step.emoji}</span><span class="step-card"><span class="row"><span class="title">${esc(step.title)}</span><span class="badge-level">${step.questions.length} câu</span></span><span class="desc">${getState().progress[step.key] ? stars(getState().progress[step.key].stars) + ' · làm lại' : 'Bắt đầu luyện'}</span></span></button>`).join('')}`;
  document.querySelectorAll('[data-practice]').forEach((b) => { b.onclick = () => {
    const step = list.find((s) => s.id === b.dataset.practice);
    startQuiz(step.questions, 'practice', step.serverId);
  }; });
}

function renderExam() {
  if (view.quiz?.mode === 'exam') return renderQuiz();
  const s = getState();
  const extraExams = EXTRA_EXAMS.filter((e) => e.subject === view.subject && Array.isArray(e.questions) && e.questions.length);
  $('#screen-exam').innerHTML = `
    <div class="section-head"><div><h2>Thi thử vào 10</h2><p>Thử sức với đề 10 câu ngẫu nhiên hoặc đề 15 câu có sẵn · mỗi câu đúng được 2 ✦. Làm nhiều cho quen tay, đây là đề luyện chứ không phải đề thi thật đâu nhé.</p></div></div>
    <div class="subject-tabs" aria-label="Chọn môn thi">
      ${Object.entries(SUBJECTS).map(([key, val]) => `<button class="subject-tab" type="button" data-exam-subject="${key}" aria-pressed="${key === view.subject}"><span class="emoji">${val.emoji}</span>${val.name}</button>`).join('')}
    </div>
    <div class="card"><h3>${SUBJECTS[view.subject].emoji} ${SUBJECTS[view.subject].name} · đề 10 câu, mỗi lần một khác</h3><p class="muted" style="margin:8px 0 14px">Câu hỏi rải đều các chuyên đề lớp 9, làm riết là thấy quen.</p><button class="btn btn-block" id="start-exam" type="button">Vào thi thôi →</button><p class="tiny muted" style="margin-top:12px">Ghi chú nhỏ: từ 2026 không còn đề chung cả nước, mỗi Sở ra đề riêng. Toán Hà Nội 5 câu tự luận trong 120 phút, TP.HCM 7 câu tự luận; tiếng Anh Hà Nội 60 phút trắc nghiệm, TP.HCM 40 câu trong 90 phút. App luyện bằng trắc nghiệm ngắn cho nhớ kiến thức nhanh, nên đừng coi đây là đề thi thật nhé.</p></div>
    ${extraExams.length ? `<div class="section-head" style="margin-top:22px"><div><h3>Đề có sẵn</h3><p>Làm đi làm lại thoải mái, mỗi lần một đề</p></div></div><div class="card">${extraExams.map((e) => `<button class="btn btn-ghost btn-block" type="button" data-extra-exam="${esc(e.id)}" style="margin-top:8px">${esc(e.emoji || '📝')} ${esc(e.title)} · ${e.questions.length} câu</button>`).join('')}</div>` : ''}
    <div class="section-head" style="margin-top:22px"><div><h3>Lần thi gần đây</h3></div></div>
    <div class="history-list">${s.history.length ? s.history.slice(0, 8).map((h) => `<div class="history-row"><span>${SUBJECTS[h.subject]?.name || h.subject} · ${new Date(h.at).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</span><b>${h.score}%</b></div>`).join('') : '<div class="card muted">Chưa thi lần nào. Bấm “Vào thi thôi” để thử sức xem sao!</div>'}</div>`;
  document.querySelectorAll('[data-exam-subject]').forEach((b) => { b.onclick = () => { view.subject = b.dataset.examSubject; render(); }; });
  $('#start-exam').onclick = async () => {
    const subject = view.subject;
    const button = $('#start-exam');
    button.disabled = true;
    try { startQuiz(await fetchExam(subject), 'exam', null, 'Thi thử ngẫu nhiên'); }
    catch (err) { toast(err.message); }
    finally { if (button.isConnected) button.disabled = false; }
  };
  document.querySelectorAll('[data-extra-exam]').forEach((b) => { b.onclick = () => {
    const e = extraExams.find((x) => x.id === b.dataset.extraExam);
    if (e) startQuiz(e.questions, 'exam', null, e.title);
  }; });
}

function renderRewards() {
  const s = getState();
  const list = [...s.rewards].sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
  const pendingCount = (s.redemptions || []).filter((r) => !r.fulfilled).reduce((m, r) => { m[r.rewardId] = (m[r.rewardId] || 0) + 1; return m; }, {});
  $('#screen-rewards').innerHTML = `
    <div class="hero-quest" style="padding:18px"><div class="eyebrow">VÍ ĐIỂM CỦA BẠN</div><h1>${s.xp} ✦</h1><p>Học chăm mỗi ngày, điểm cứ thế đầy lên. Đủ là đổi quà ngay!</p></div>
    <div class="section-head"><div><h2>Chọn quà bạn thích</h2><p>Từ ly trà sữa tới chiếc điện thoại — học đều là có hết</p></div></div>
    ${(() => {
      const stage = diligenceStage(getState().activeDays || 0, getState().streak || 0);
      const days = Math.max(getState().activeDays || 0, getState().streak || 0);
      const next = [{ days: 30, label: '1 tháng' }, { days: 60, label: '2 tháng' }, { days: 90, label: '3 tháng' }].find((s) => days < s.days);
      return `<div class="card streak-card" style="margin-bottom:12px"><b>🔥 Bạn đã học ${days} ngày</b><small class="muted">${stage.elite ? 'Đã mở khoá phần thưởng lớn nhất — hộp cao cấp có thể ra điện thoại, máy tính bảng!' : next ? `Học thêm ${next.days - days} ngày nữa đạt mốc ${next.label} — hộp quà sẽ ra đồ xịn dễ hơn.` : ''}</small></div>`;
    })()}
    <div class="card" style="margin-bottom:12px"><small class="muted"><b>Cách kiếm điểm:</b> học xong một bài là có điểm ngay, làm đề thi thử thì mỗi câu đúng cũng có điểm. Mỗi môn được cộng điểm hai lượt mỗi ngày, ngày nào cũng học thì điểm cứ tăng đều.<br><b>Chọn quà:</b> ví có bao nhiêu điểm thì đổi được món tương ứng. Món nhỏ chỉ 50 ✦, học vài buổi là chạm tay. Còn món lớn như điện thoại, máy tính bảng thì để dành chăm chỉ vài tháng là được — phần thưởng xứng đáng cho người kiên trì.</small></div>
    ${s.promo ? `<div class="card promo-banner" style="margin-bottom:12px"><b>🏷️ Đang có ưu đãi: giảm ${s.promo.percent}% cho mọi món quà</b><small class="muted">Nhanh tay kẻo lỡ, ưu đãi kết thúc lúc ${new Date(s.promo.endsAt).toLocaleString('vi-VN')}</small></div>` : ''}
    ${list.length ? `<div class="reward-grid">${list.map((r) => {
      const pending = pendingCount[r.id] || 0;
      const cost = Number(r.cost) || 0;
      const label = r.mystery ? 'Mở hộp' : 'Đổi ngay';
      return `<div class="reward-card ${pending ? 'is-owned' : ''} ${r.mystery ? 'is-mystery' : ''}"><span class="reward-icon">${esc(r.icon || '🎁')}</span><b>${esc(r.name || 'Quà')}</b><span class="cost">${cost} ✦</span>${r.mystery ? `<span class="tiny muted">${esc(MYSTERY_HINTS[r.id] || 'Mở ra là biết — có thể trúng quà xịn!')}</span>` : ''}${r.originalCost ? `<span class="tiny muted"><s>${r.originalCost} ✦</s> · giảm ${s.promo?.percent || ''}%</span>` : ''}${pending ? `<span class="tiny muted">⏳ Đang trên đường tới</span>` : ''}<button class="btn" type="button" data-reward="${esc(r.id)}" ${cost <= 0 || s.xp < cost ? 'disabled' : ''}>${s.xp < cost ? `Còn ${cost - s.xp} ✦ nữa` : label}</button></div>`;
    }).join('')}</div>` : '<div class="card muted">Quà đang được chuẩn bị. Ghé lại xíu nữa nhé!</div>'}`;
  document.querySelectorAll('[data-reward]').forEach((b) => { b.onclick = async () => {
    b.disabled = true;
    const id = b.dataset.reward;
    try {
      const res = await api('action', { action: { type: 'buy', rewardId: id }, actionId: actionId() });
      applyServer(res);
      render();
      const card = document.querySelector(`[data-reward="${id}"]`)?.closest('.reward-card');
      const order = res.state.redemptions?.at(-1);
      if (res.opened) celebrate({ opened: res.opened, boxCost: order?.boxCost, xp: res.state.xp, card });
      else celebrate({ item: order, xp: res.state.xp, card });
    } catch (err) { toast(`Chưa đổi được: ${err.message}`); render(); }
  }; });
}

// ---- Hiệu ứng mở quà ----
// Confetti vẽ bằng canvas-confetti (bản local) lên canvas riêng của modal,
// nên nó nằm đúng trong khung, dưới lớp chữ và bị blur theo backdrop.
const confettiCreate = () => (window.confetti && window.confetti.create ? window.confetti.create : null);
const TIER = {
  normal: { count: 90, scalar: 1, waves: 1, star: false },
  rare: { count: 130, scalar: 1.15, waves: 2, star: false },
  epic: { count: 180, scalar: 1.35, waves: 3, star: true },
  legend: { count: 240, scalar: 1.6, waves: 4, star: true },
};
const CONFETTI_COLORS = ['#FFD166', '#FF9EC4', '#C4B5FD', '#8BE9FD', '#FFF3B0', '#FF8A5C', '#FFFFFF'];

// Buông confetti chậm, rơi lâu (gravity thấp, ticks dài) cho cảm giác sang hơn là nổ một cái rồi tắt.
function fireConfetti(modal, tier) {
  const canvas = modal.querySelector('.rm-canvas');
  if (!canvas || !window.confetti?.create) return null;
  const c = window.confetti.create(canvas, { resize: true, useWorker: false });
  const t = TIER[tier] || TIER.normal;
  const base = {
    colors: CONFETTI_COLORS, disableForReducedMotion: true,
    gravity: 0.42, drift: 0.4, decay: 0.945, ticks: 620,
    scalar: t.scalar, shapes: ['square', 'circle'],
  };
  // Hai cột pháo hai bên bắn chéo vào giữa, bay chậm và lơ lửng.
  c({ ...base, particleCount: t.count, spread: 55, angle: 62, origin: { x: 0.04, y: 1.02 }, startVelocity: 46 });
  c({ ...base, particleCount: t.count, spread: 55, angle: 118, origin: { x: 0.96, y: 1.02 }, startVelocity: 46 });
  // Mưa nhẹ từ trên xuống để hiệu ứng kéo dài, không bị "nổ rồi hết".
  // Mưa từ trên rơi xuống cho tiệc kéo dài, không "nổ rồi tắt".
  setTimeout(() => c({ ...base, particleCount: Math.round(t.count * 0.45), spread: 100, origin: { x: 0.5, y: -0.06 }, startVelocity: 10, gravity: 0.3, drift: 1.1, ticks: 700 }), 320);
  if (t.waves >= 3) setTimeout(() => c({ ...base, particleCount: Math.round(t.count * 0.6), spread: 360, origin: { x: 0.5, y: 0.45 }, startVelocity: 26, gravity: 0.4, ticks: 460 }), 420);
  if (t.waves >= 4) setTimeout(() => c({ ...base, particleCount: Math.round(t.count * 0.45), spread: 360, origin: { x: 0.5, y: 0.35 }, startVelocity: 34, gravity: 0.45, scalar: t.scalar * 1.25, ticks: 520 }), 620);
  if (t.star && window.confetti.shapeFromText) {
    c({ ...base, particleCount: 18, spread: 150, origin: { x: 0.5, y: 0.4 }, startVelocity: 24, gravity: 0.3, scalar: t.scalar * 2.2, ticks: 520, shapes: [window.confetti.shapeFromText({ text: '✨' })] });
  }
  return c;
}

// Tia lửa nhỏ bắn quanh icon (CSS, nhẹ, đúng thời điểm icon nổ).
function spawnSparks(host, count) {
  host.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const dist = 90 + Math.random() * 80;
    const el = document.createElement('i');
    el.style.setProperty('--x', `${Math.cos(a) * dist}px`);
    el.style.setProperty('--y', `${Math.sin(a) * dist}px`);
    el.style.setProperty('--d', `${Math.random() * .12}s`);
    host.appendChild(el);
  }
  setTimeout(() => { host.innerHTML = ''; }, 1300);
}

// dùng chung cho mở hộp và đổi quà thường
function celebrate({ opened, item, boxCost, xp, card }) {
  const modal = $('#reward-modal');
  const icon = opened?.icon || item?.icon || '🎁';
  const name = opened?.name || item?.name || 'Quà';
  const cost = opened?.cost ?? item?.cost ?? 0;
  if (!modal) { toast(`🎉 ${icon} ${name}!`); return; }

  const stage = modal.querySelector('.reward-stage');
  const burst = $('#reward-burst');
  const burstIcon = burst.querySelector('.burst-icon');
  const sparks = modal.querySelector('.rm-sparks');
  // Độ hiếm: mở hộp xét theo tỉ lệ giá trị/giá hộp; đổi quà thường xét theo điểm tuyệt đối.
  const tier = opened && boxCost
    ? (cost / boxCost >= 3 ? 'legend' : cost / boxCost >= 1.6 ? 'epic' : cost / boxCost >= 1 ? 'rare' : 'normal')
    : (cost >= 1000 ? 'legend' : cost >= 400 ? 'epic' : cost >= 150 ? 'rare' : 'normal');

  stage.classList.remove('is-shaking', 'is-revealing');
  modal.dataset.tier = tier;
  $('#reward-modal-eyebrow').textContent = opened
    ? { legend: '✨ SIÊU HIẾM ✨', epic: '🔥 CỰC XỊN', rare: '💫 HỜI QUÁ', normal: 'HỘP QUÀ ĐÃ MỞ' }[tier]
    : 'ĐỔI QUÀ THÀNH CÔNG';
  $('#reward-modal-title').textContent = `${icon} ${name}`;
  $('#reward-modal-sub').textContent = opened
    ? `Trị giá ${cost} ✦ · ví còn ${xp} ✦`
    : `Đơn đã gửi, quà sẽ sớm tới tay bạn · ví còn ${xp} ✦`;
  burstIcon.textContent = icon;
  sparks.innerHTML = '';
  modal.hidden = false;
  void modal.offsetWidth; // ép reflow để animation chạy lại mỗi lần

  let revealTimer = 0;
  let cannon = null;
  const reveal = () => {
    stage.classList.remove('is-shaking');
    stage.classList.add('is-revealing');
    burstIcon.textContent = icon;
    cannon = fireConfetti(modal, tier);
    spawnSparks(sparks, { normal: 10, rare: 16, epic: 24, legend: 34 }[tier]);
    if (navigator.vibrate) navigator.vibrate(tier === 'legend' ? [25, 40, 25, 40, 60] : [18, 40, 18]);
    if (card) card.classList.add('just-bought');
  };

  // Cả hai luồng đều dựng hộp 3D lắc rồi bật nắp; mở hộp bí ẩn lắc lâu hơn cho hồi hộp.
  stage.classList.add('is-shaking');
  revealTimer = setTimeout(reveal, opened ? 900 : 460);

  // Nghiêng sân khấu theo con trỏ/ngón tay — cho cảm giác khối 3D thật.
  const tilt = (e) => {
    const p = e.touches ? e.touches[0] : e;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const ry = Math.max(-1, Math.min(1, (p.clientX - cx) / cx)) * 12;
    const rx = Math.max(-1, Math.min(1, (p.clientY - cy) / cy)) * -8;
    stage.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    stage.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
  };
  const untilt = () => { stage.style.setProperty('--ry', '0deg'); stage.style.setProperty('--rx', '0deg'); };
  window.addEventListener('pointermove', tilt, { passive: true });
  window.addEventListener('pointerleave', untilt, { passive: true });

  const close = () => {
    clearTimeout(revealTimer);
    modal.hidden = true;
    stage.classList.remove('is-shaking', 'is-revealing');
    sparks.innerHTML = '';
    if (cannon && cannon.reset) cannon.reset();
    window.removeEventListener('pointermove', tilt);
    window.removeEventListener('pointerleave', untilt);
    untilt();
    document.removeEventListener('keydown', esc);
  };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  $('#reward-modal-close').onclick = close;
  modal.onclick = (e) => { if (e.target === modal) close(); };
  document.addEventListener('keydown', esc);
}

function renderProfile() {
  const s = getState();
  $('#screen-profile').innerHTML = `
    <div class="section-head"><div><h2>Cá nhân</h2><p>Xem thành tích và giữ điểm an toàn</p></div></div>
    <div class="card">
      <div class="settings-row"><span>Tài khoản</span><b>${s.token ? '✓ Telegram ' + esc(s.userId) : 'Chưa đăng nhập'}</b></div>
      <div class="settings-row"><span>🔥 Chuỗi ngày học</span><b>${s.streak} ngày</b></div>
      <div class="settings-row"><span>🎯 Lượt được cộng điểm hôm nay</span><b>${['math', 'physics', 'english'].map((k) => `${SUBJECTS[k].name} ${Math.min(2, Number(s.daily?.scored?.[k] || 0))}/2`).join(' · ')}</b></div>
      <div class="settings-row"><span>✦ Điểm hiện có</span><b>${s.xp}</b></div>
      <div class="settings-row"><span>📚 Bài đã học xong</span><b>${Object.values(s.progress).length}</b></div>
      <div class="settings-row"><span>🎁 Số lần đổi quà</span><b>${(s.redemptions || []).length}</b></div>
      <div class="settings-row"><span>⏳ Quà đang trên đường tới</span><b>${(s.redemptions || []).filter((r) => !r.fulfilled).length}</b></div>
    </div>
    <div class="card" style="margin-top:12px">
      <h3>Đăng nhập để điểm không bị mất</h3>
      <p class="muted tiny" style="margin:6px 0 12px">Mở Telegram, nhắn <b>/login</b> cho bot để nhận mã, rồi điền mã vào đây là xong. Mỗi mã dùng một lần, sau 10 phút thì hết hiệu lực.</p>
      <label class="tiny muted" for="bot-endpoint">Địa chỉ kết nối</label><input class="field" id="bot-endpoint" type="url" placeholder="https://your-link.example.com" value="${esc(s.endpoint || '')}">
      <label class="tiny muted" for="login-code" style="display:block;margin-top:10px">Mã từ bot</label><input class="field" id="login-code" type="text" inputmode="numeric" maxlength="6" placeholder="6 chữ số">
      <button class="btn btn-block" id="login-btn" type="button" style="margin-top:12px">Đăng nhập</button>
      <button class="btn btn-ghost btn-block" id="sync-now" type="button" style="margin-top:8px">Cập nhật điểm mới nhất</button>
      <p class="tiny muted" style="margin-top:8px">Lần cập nhật gần nhất: ${s.lastSync ? new Date(s.lastSync).toLocaleString('vi-VN') : 'chưa có'}</p>
    </div>
    <div class="card" style="margin-top:12px"><small class="muted">Không có mạng vẫn đọc bài thoải mái. Khi làm bài thì cần mạng để điểm được ghi lại — app sẽ nhắc bạn ngay khi mất kết nối.</small></div>`;
  $('#bot-endpoint').onchange = (e) => { s.endpoint = e.target.value.trim().replace(/\/$/, ''); saveState(); };
  $('#login-btn').onclick = async (e) => {
    const code = $('#login-code').value.trim();
    if (!s.endpoint) return toast('Bạn điền địa chỉ kết nối trước nhé');
    if (!/^\d{6}$/.test(code)) return toast('Mã đăng nhập gồm 6 chữ số, bạn kiểm tra lại nhé');
    e.currentTarget.disabled = true;
    try {
      const res = await api('login', { code }, s.endpoint);
      s.userId = res.userId;
      s.token = res.token;
      await saveState();
      await hydrate();
      toast('Đăng nhập thành công, điểm của bạn đã được giữ an toàn ✓');
      render();
    } catch (err) { toast(`Đăng nhập chưa được: ${err.message}`); }
    finally { if (e.currentTarget.isConnected) e.currentTarget.disabled = false; }
  };
  $('#sync-now').onclick = async () => {
    try { await hydrate(); toast('Đã cập nhật điểm mới nhất ✓'); render(); }
    catch (err) { toast(`Chưa cập nhật được: ${err.message}`); }
  };
}

function sanitizeAiHtml(html) {
  const allowed = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'UL', 'OL', 'LI', 'CODE', 'H3']);
  let raw = String(html || '').replace(/<\s*\/?\s*(script|style|iframe|object|img|a)\b[^>]*>[\s\S]*?(<\s*\/\s*\1\s*>)?/gi, '');
  const tokens = raw.match(/<\/?[^>]+>|[^<]+/g) || [];
  let out = '';
  let hasTag = false;
  for (const token of tokens) {
    if (token.startsWith('<')) {
      const m = token.match(/^<\s*(\/?)\s*([a-zA-Z0-9]+)/);
      if (!m) continue;
      const name = m[2].toUpperCase();
      if (!allowed.has(name)) continue;
      hasTag = true;
      out += name === 'BR' ? '<br>' : `<${m[1]}${name.toLowerCase()}>`;
    } else out += esc(token).replace(/&amp;(gt|lt|amp|quot|#39);/g, '&$1;');
  }
  if (hasTag) return out;
  return String(html || '').replace(/\r/g, '').split('\n').filter((x) => x.trim()).map((x) => `<p>${esc(x)}</p>`).join('') || '<p class="muted">AI không trả về nội dung.</p>';
}

async function askAI(item) {
  const modal = $('#ai-modal');
  const body = $('#ai-body');
  const seq = ++aiSeq;
  const prompt = [
    `Môn ${SUBJECTS[view.subject]?.name || view.subject}, lớp 9 Việt Nam, ôn thi vào lớp 10.`,
    questionText(item, true),
    'Hãy giải thích cặn kẽ nhưng dễ hiểu: nêu kiến thức cần dùng, giải từng bước, nói rõ vì sao đáp án đúng và vì sao mỗi đáp án còn lại sai. Dùng tiếng Việt tự nhiên, câu đơn, từ ngữ lớp 9, không vượt chương trình.',
    'Trả lời bằng HTML ngắn gọn, chỉ dùng <p>, <strong>, <ul>, <li>, <code>. Không dùng thuộc tính, class, id, script, style, ảnh hoặc link. Tối đa 400 từ.',
  ].join('\n');
  modal.hidden = false;
  body.innerHTML = '<p class="muted">Đang gửi câu hỏi tới AI...</p>';
  $('#ai-close').onclick = () => { aiSeq++; modal.hidden = true; };
  try {
    const res = await fetch(`${getState().endpoint || ''}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, token: getState().token }),
    }).then((r) => r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` })));
    if (seq !== aiSeq) return;
    if (!res.ok) throw new Error(res.error || 'AI chưa trả lời được');
    body.innerHTML = `<div class="ai-answer">${sanitizeAiHtml(res.answer || '')}</div>`;
  } catch (err) {
    if (seq === aiSeq) body.innerHTML = `<p>${esc(err.message)}</p><p class="muted">Kiểm tra địa chỉ kết nối trong phần Cá nhân.</p>`;
  }
}

async function fetchExam(subject) {
  const endpoint = getState().endpoint;
  if (!endpoint) throw new Error('Chưa có địa chỉ kết nối');
  let raw;
  try {
    raw = await fetch(`${endpoint}/exam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: getState().token, subject }),
    });
  } catch {
    setConn(false);
    throw new Error('Không kết nối được server');
  }
  setConn(true);
  const res = await raw.json().catch(() => ({ ok: false, error: `HTTP ${raw.status}` }));
  if (!res.ok || !Array.isArray(res.questions) || !res.questions.length) throw new Error(res.error || 'Không tạo được đề');
  return res.questions;
}

async function api(type, payload = {}, endpoint = getState().endpoint) {
  if (!endpoint) throw new Error('Chưa có địa chỉ kết nối');
  let res;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, token: getState().token, ...payload }),
    });
  } catch {
    setConn(false);
    throw new Error('Không kết nối được. Kiểm tra lại mạng nhé');
  }
  setConn(true);
  const data = await res.json().catch(() => ({}));
  if (res.status >= 500) setConn(false); // tunnel sống nhưng server local tắt → Cloudflare trả 5xx
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function hydrate() {
  if (busy) return;
  busy = true;
  const rev = stateRevision;
  try {
    if (getState().endpoint && await syncContent(getState().endpoint)) {
      renderStats();
      if (['home', 'lesson', 'practice', 'exam'].includes(view.name)) render();
    }
    if (!getState().endpoint || !getState().token) return;
    const ping = await api('ping');
    if (ping.configV && ping.configV !== getState().configV) {
      applyServer(ping);
      await saveState();
    }
    const data = await api('state');
    if (rev !== stateRevision) return;
    applyServer(data);
    getState().lastSync = Date.now();
    await saveState();
    renderStats();
    if (view.name === 'rewards' || view.name === 'profile' || view.name === 'home') render();
  } finally { busy = false; }
}

function render() {
  renderStats();
  ({ home: renderHome, lesson: renderLesson, practice: renderPractice, exam: renderExam, rewards: renderRewards, profile: renderProfile }[view.name] || renderHome)();
}

document.querySelectorAll('.nav-item').forEach((b) => {
  b.addEventListener('click', () => {
    view.quiz = null;
    show(b.dataset.nav);
  });
});
window.addEventListener('hashchange', () => {
  const name = location.hash.slice(1);
  if (screens.includes(name) && name !== view.name) { view.quiz = null; show(name); }
});

subscribe(() => { if (view.name === 'rewards' || view.name === 'profile') renderStats(); });

if ($('#install-btn')) $('#install-btn').onclick = async () => {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
    deferredPrompt = null;
    if (choice.outcome === 'accepted') hideInstallBanner(true);
  } else toast('Mở menu trình duyệt → Thêm vào màn hình chính hoặc Cài ứng dụng');
};
if ($('#install-close')) $('#install-close').onclick = () => hideInstallBanner(true);
initInstallBanner();

const initialScreen = location.hash.slice(1);
if (screens.includes(initialScreen)) view.name = initialScreen;
loadState().then(async () => { await loadContentCache(); show(view.name); hydrate().catch(() => {}); });
setInterval(() => hydrate().catch(() => {}), 5 * 60 * 1000);
window.addEventListener('online', () => { setConn(true); hydrate().catch(() => {}); });
window.addEventListener('offline', () => setConn(false));

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// Self-check: every question has a valid answer index and four options.
(function selfCheck() {
  for (const [subject, steps] of Object.entries({ math: getSteps('math'), physics: getSteps('physics'), english: getSteps('english') })) {
    for (const step of steps) {
      for (const q of step.questions) {
        if (q.options.length !== 4 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= 4) {
          console.error('Invalid question', subject, step.id, q.q);
        }
      }
    }
  }
})();
