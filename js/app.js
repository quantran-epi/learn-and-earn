import { SUBJECTS, STEPS, REWARDS } from './content.js';
import { getState, loadState, saveState, subscribe, addXp, completeStep, recordResult } from './store.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const screens = ['home', 'lesson', 'practice', 'exam', 'rewards', 'profile'];
let view = { name: 'home', subject: 'math', stepId: null, quiz: null };

function show(name) {
  view.name = name;
  screens.forEach((s) => { $(`#screen-${s}`).hidden = s !== name; });
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === name));
  window.scrollTo({ top: 0, behavior: 'instant' });
  render();
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 2600);
}

function stepList(subject) {
  return STEPS[subject].map((step, i) => ({ ...step, index: i, key: `${subject}:${step.id}` }));
}

function firstUnfinished(subject) {
  const list = stepList(subject);
  return list.find((s) => !getState().progress[s.key]) || list[list.length - 1];
}

function stars(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }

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
  const next = firstUnfinished(subject);
  const doneCount = stepList(subject).filter((x) => s.progress[x.key]).length;

  $('#screen-home').innerHTML = `
    <div class="hero-quest">
      <div class="eyebrow">NHIỆM VỤ HÔM NAY</div>
      <h1>Hôm nay lên ten chưa?</h1>
      <p>Học 1 bài, làm 1 quiz, thi 1 lần. Mỗi ngày một ít là tới đích.</p>
      <div class="hero-progress"><div class="track"><div class="fill" style="width:${Math.min(100, (done / goal) * 100)}%"></div></div><b>${Math.min(done, goal)}/${goal}</b></div>
      <button class="btn btn-light" id="hero-cta" type="button">${done >= goal ? '⚡ Luyện thêm' : `▶ Tiếp: ${esc(next.title)}`}</button>
    </div>
    <div class="section-head"><div><h2>Lộ trình của bạn</h2><p>Đi từ dễ đến khó · ${doneCount}/${STEPS[subject].length} bài xong</p></div></div>
    <div class="subject-tabs" role="tablist" aria-label="Chọn môn">
      ${Object.entries(SUBJECTS).map(([key, val]) => `<button class="subject-tab" role="tab" type="button" data-subject="${key}" aria-selected="${key === subject}"><span class="emoji">${val.emoji}</span>${val.name}</button>`).join('')}
    </div>
    <div class="path" id="path">
      ${stepList(subject).map((step, i) => {
        const p = s.progress[step.key];
        const isCurrent = step.id === next.id;
        const badge = step.level === 'Dễ' ? '' : step.level === 'Khó' ? 'hard' : '';
        return `<button class="step ${p ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}" type="button" data-step="${step.id}" aria-label="Bài ${i + 1}: ${esc(step.title)}">
          <span class="step-dot"><span>${i + 1}</span></span>
          <span class="step-card"><span class="row"><span class="title">${esc(step.title)}</span><span class="badge-level ${badge}">${p ? stars(p.stars) : esc(step.level)}</span></span><span class="desc">${isCurrent ? '▶ Đang học · ' : ''}Đọc → luyện → thi</span></span>
        </button>`;
      }).join('')}
    </div>
    <div class="card" style="margin-top:16px"><small class="muted">Lộ trình bám Chương trình GDPT 2018, đối chiếu 3 bộ sách: Kết nối tri thức · Chân trời sáng tạo · Cánh diều. Nội dung cập nhật 2026.</small></div>`;

  $('#hero-cta').onclick = () => openStep(subject, next.id);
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
  const step = STEPS[view.subject].find((s) => s.id === view.stepId);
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
    <button class="btn btn-block" id="start-quiz" type="button" style="margin-top:14px">Luyện ${step.questions.length} câu →</button>`;
  $('#back-home').onclick = () => show('home');
  $('#start-quiz').onclick = () => startQuiz(step.questions, 'practice', step.id);
}

function startQuiz(questions, mode, stepId = null) {
  view.quiz = { questions, mode, stepId, index: 0, picked: null, correct: 0, answered: false, done: false };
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
    <div class="lesson-header"><button class="icon-btn" id="quiz-exit" type="button" aria-label="Thoát">←</button><div><small class="muted">${q.mode === 'exam' ? 'THI THỬ' : 'LUYỆN TẬP'}</small><h2>${q.mode === 'exam' ? 'Bài thi thử' : esc(STEPS[view.subject].find((s) => s.id === q.stepId)?.title || 'Luyện tập')}</h2></div></div>
    <div class="quiz-bar"><span class="tiny">Câu ${q.index + 1}/${q.questions.length}</span><div class="track"><div class="fill" style="width:${((q.index + (q.answered ? 1 : 0)) / q.questions.length) * 100}%"></div></div><span class="tiny">✓ ${q.correct}</span></div>
    <article class="card">
      <p class="question-card">${esc(item.q)}</p>
      <div class="choices">${item.options.map((o, i) => {
        let cls = '';
        if (q.answered) {
          if (i === item.answer) cls = 'is-correct';
          else if (i === q.picked) cls = 'is-wrong';
        } else if (q.picked === i) cls = 'is-selected';
        return `<button class="choice ${cls}" type="button" data-choice="${i}" ${q.answered ? 'disabled' : ''}><span class="letter">${letters[i]}</span><span>${esc(o)}</span></button>`;
      }).join('')}</div>
      ${q.answered ? `<div class="feedback ${q.picked === item.answer ? 'good' : 'bad'}"><b>${q.picked === item.answer ? 'Đúng rồi! ✨' : 'Chưa đúng — đọc lại nhé'}</b><span>${esc(item.why)}</span></div><button class="btn btn-block" id="next-q" type="button" style="margin-top:12px">${q.index === q.questions.length - 1 ? 'Xem kết quả →' : 'Câu tiếp →'}</button>` : `<button class="btn btn-block" id="check-answer" type="button" style="margin-top:14px" ${q.picked === null ? 'disabled' : ''}>Kiểm tra</button>`}
    </article>`;
  $('#quiz-exit').onclick = () => show(q.mode === 'exam' ? 'exam' : 'home');
  document.querySelectorAll('[data-choice]').forEach((b) => { b.onclick = () => { q.picked = Number(b.dataset.choice); render(); }; });
  if ($('#check-answer')) $('#check-answer').onclick = () => {
    q.answered = true;
    if (q.picked === item.answer) q.correct++;
    render();
  };
  if ($('#next-q')) $('#next-q').onclick = async () => {
    if (q.index === q.questions.length - 1) {
      q.done = true;
      const pct = Math.round((q.correct / q.questions.length) * 100);
      if (q.mode === 'exam') {
        await recordResult({ subject: view.subject, score: pct, correct: q.correct, total: q.questions.length });
        const gained = q.correct * 2;
        await addXp(gained);
        q.gained = gained;
      } else {
        const starsEarned = pct >= 90 ? 3 : pct >= 60 ? 2 : 1;
        q.gained = await completeStep(view.subject, q.stepId, starsEarned);
      }
      toast(`+${q.gained} điểm ✦`);
      syncBot(false, true);
    } else {
      q.index++; q.picked = null; q.answered = false;
    }
    render();
  };
}

function renderResult(target) {
  const q = view.quiz;
  const pct = Math.round((q.correct / q.questions.length) * 100);
  $(target).innerHTML = `
    <div class="card result-hero"><div class="star">${pct >= 80 ? '🏆' : pct >= 50 ? '💪' : '🌱'}</div><div class="big-score">${pct}%</div><p class="muted">${q.correct}/${q.questions.length} câu đúng · +${q.gained || 0} điểm ✦</p></div>
    <div style="display:grid;gap:10px;margin-top:12px">
      <button class="btn btn-block" id="redo" type="button">Làm lại bài này</button>
      <button class="btn btn-ghost btn-block" id="back" type="button">${q.mode === 'exam' ? 'Về thi thử' : 'Về lộ trình'}</button>
    </div>`;
  $('#redo').onclick = () => startQuiz(q.questions, q.mode, q.stepId);
  $('#back').onclick = () => show(q.mode === 'exam' ? 'exam' : 'home');
}

function renderPractice() {
  if (view.quiz?.mode === 'practice') return renderQuiz();
  const list = stepList(view.subject);
  $('#screen-practice').innerHTML = `
    <div class="section-head"><div><h2>Luyện theo chuyên đề</h2><p>Chọn bài để làm lại, điểm vẫn được cộng</p></div></div>
    ${list.map((step) => `<button class="step" type="button" data-practice="${step.id}"><span class="step-dot">${step.emoji}</span><span class="step-card"><span class="row"><span class="title">${esc(step.title)}</span><span class="badge-level">${step.questions.length} câu</span></span><span class="desc">${getState().progress[step.key] ? stars(getState().progress[step.key].stars) + ' · làm lại' : 'Bắt đầu luyện'}</span></span></button>`).join('')}`;
  document.querySelectorAll('[data-practice]').forEach((b) => { b.onclick = () => {
    const step = list.find((s) => s.id === b.dataset.practice);
    startQuiz(step.questions, 'practice', step.id);
  }; });
}

function buildExam(subject) {
  const pool = STEPS[subject].flatMap((step) => step.questions.map((q) => ({ ...q, topic: step.title })));
  const picked = [];
  const used = new Set();
  // Cover every topic first, then fill up to 10 questions with unused ones.
  for (const q of pool) {
    if (!used.has(q.topic) && picked.length < 10) { picked.push(q); used.add(q.topic); }
  }
  for (const q of pool) {
    if (picked.length >= 10) break;
    if (!picked.includes(q)) picked.push(q);
  }
  return picked;
}

function renderExam() {
  if (view.quiz?.mode === 'exam') return renderQuiz();
  const s = getState();
  $('#screen-exam').innerHTML = `
    <div class="section-head"><div><h2>Thi thử vào 10</h2><p>10 câu trắc nghiệm · mỗi câu đúng = 2 điểm ✦. Luyện phản xạ, không phải đề chính thức.</p></div></div>
    <div class="subject-tabs" role="tablist" aria-label="Chọn môn thi">
      ${Object.entries(SUBJECTS).map(([key, val]) => `<button class="subject-tab" type="button" data-exam-subject="${key}" aria-selected="${key === view.subject}"><span class="emoji">${val.emoji}</span>${val.name}</button>`).join('')}
    </div>
    <div class="card"><h3>${SUBJECTS[view.subject].emoji} ${SUBJECTS[view.subject].name} · 10 câu</h3><p class="muted" style="margin:8px 0 14px">Câu hỏi trải đều các chuyên đề lớp 9. Mỗi lần thi là một đề khác nhau.</p><button class="btn btn-block" id="start-exam" type="button">Bắt đầu thi →</button><p class="tiny muted" style="margin-top:12px">Lưu ý 2026: cấu trúc đề do từng Sở GDĐT quy định. Ví dụ Toán Hà Nội 5 câu tự luận / 120 phút; TP.HCM 7 câu; tiếng Anh 40 câu / 60–90 phút. Bài thi ở app là bản luyện tập ngắn, không thay thế đề chính thức.</p></div>
    <div class="section-head" style="margin-top:22px"><div><h3>Lần thi gần đây</h3></div></div>
    <div class="history-list">${s.history.length ? s.history.slice(0, 8).map((h) => `<div class="history-row"><span>${SUBJECTS[h.subject]?.name || h.subject} · ${new Date(h.at).toLocaleDateString('vi-VN')}</span><b>${h.score}%</b></div>`).join('') : '<div class="card muted">Chưa có lần thi nào. Bấm “Bắt đầu thi” để thử sức.</div>'}</div>`;
  document.querySelectorAll('[data-exam-subject]').forEach((b) => { b.onclick = () => { view.subject = b.dataset.examSubject; render(); }; });
  $('#start-exam').onclick = () => startQuiz(buildExam(view.subject), 'exam');
}

function renderRewards() {
  const s = getState();
  const botRewards = (s.bot.rewards || []).filter((r) => r && r.id && !REWARDS.some((x) => x.id === r.id));
  const card = (r) => {
    const owned = s.rewards.includes(r.id);
    const cost = Number(r.cost) || 0;
    return `<div class="reward-card ${owned ? 'is-owned' : ''}"><span class="reward-icon">${esc(r.icon || '🎁')}</span><b>${esc(r.name || 'Quà')}</b><span class="cost">${cost} ✦</span><button class="btn ${owned ? 'btn-ghost' : ''}" type="button" data-reward="${esc(r.id)}" ${owned || cost <= 0 || s.xp < cost ? 'disabled' : ''}>${owned ? '✓ Đã có' : 'Đổi quà'}</button></div>`;
  };
  $('#screen-rewards').innerHTML = `
    <div class="hero-quest" style="padding:18px"><div class="eyebrow">KHO ĐIỂM CỦA BẠN</div><h1>${s.xp} ✦</h1><p>Học và thi để ăn điểm. Đổi lấy huy hiệu, theme, bạn đồng hành...</p></div>
    <div class="section-head"><div><h2>Quà trong app</h2><p>Mở khóa bằng điểm tích lũy</p></div></div>
    <div class="reward-grid">${REWARDS.map(card).join('')}</div>
    ${botRewards.length ? `<div class="section-head" style="margin-top:22px"><div><h3>Quà từ bot</h3><p>Cập nhật qua Telegram</p></div></div><div class="reward-grid">${botRewards.map(card).join('')}</div>` : ''}`;
  document.querySelectorAll('[data-reward]').forEach((b) => { b.onclick = async () => {
    const r = [...REWARDS, ...botRewards].find((x) => x.id === b.dataset.reward);
    if (!r || s.rewards.includes(r.id)) return;
    const cost = Number(r.cost) || 0;
    if (s.xp < cost) return toast('Chưa đủ điểm để đổi quà này');
    await addXp(-cost);
    getState().rewards.push(r.id);
    await saveState();
    render();
    toast(`Đã mở khóa ${r.name}!`);
    syncBot(false, true);
  }; });
}

function renderProfile() {
  const s = getState();
  $('#screen-profile').innerHTML = `
    <div class="section-head"><div><h2>Cá nhân & đồng bộ</h2><p>Dữ liệu lưu trên thiết bị này (IndexedDB)</p></div></div>
    <div class="card">
      <div class="settings-row"><span>🔥 Chuỗi ngày học</span><b>${s.streak} ngày</b></div>
      <div class="settings-row"><span>✦ Điểm hiện có</span><b>${s.xp}</b></div>
      <div class="settings-row"><span>📚 Bài đã xong</span><b>${Object.values(s.progress).length}</b></div>
      <div class="settings-row"><span>🎁 Quà đã đổi</span><b>${s.rewards.length}</b></div>
    </div>
    <div class="card" style="margin-top:12px">
      <h3>Kết nối Telegram bot</h3>
      <p class="muted tiny" style="margin:6px 0 12px">Điền URL Cloudflare Worker (proxy ẩn token). App sẽ gửi backup và lấy cấu hình quà/tỉ lệ đổi điểm định kỳ.</p>
      <label class="tiny muted" for="bot-endpoint">Worker URL</label><input class="field" id="bot-endpoint" type="url" placeholder="https://your-worker.workers.dev" value="${esc(s.bot.endpoint || '')}">
      <label class="tiny muted" for="bot-chat" style="display:block;margin-top:10px">Mã thiết bị (tùy chọn, để đối chiếu backup)</label><input class="field" id="bot-chat" type="text" placeholder="VD: dien-thoai-cua-toi" value="${esc(s.bot.chatId || '')}">
      <div class="settings-row"><span>Bật đồng bộ</span><button class="switch ${s.bot.enabled ? 'on' : ''}" id="bot-toggle" role="switch" aria-checked="${s.bot.enabled}" aria-label="Bật đồng bộ Telegram"></button></div>
      <button class="btn btn-block" id="bot-sync-now" type="button">Đồng bộ ngay</button>
      <p class="tiny muted" style="margin-top:8px">Lần đồng bộ cuối: ${s.bot.lastSync ? new Date(s.bot.lastSync).toLocaleString('vi-VN') : 'chưa có'}</p>
    </div>
    <div class="card" style="margin-top:12px"><small class="muted">Sẵn sàng PWA offline: cài vào màn hình chính để học khi không có mạng. Dữ liệu chỉ rời thiết bị khi bạn bật đồng bộ.</small></div>`;
  $('#bot-endpoint').onchange = (e) => { s.bot.endpoint = e.target.value.trim().replace(/\/$/, ''); saveState(); };
  $('#bot-chat').onchange = (e) => { s.bot.chatId = e.target.value.trim(); saveState(); };
  $('#bot-toggle').onclick = async () => { s.bot.enabled = !s.bot.enabled; await saveState(); render(); toast(s.bot.enabled ? 'Đã bật đồng bộ' : 'Đã tắt đồng bộ'); };
  $('#bot-sync-now').onclick = () => syncBot(true, true);
}

let syncing = false;
async function syncBot(manual = false, backup = false) {
  const s = getState();
  if (!s.bot.enabled || !s.bot.endpoint || syncing) {
    if (manual && !s.bot.endpoint) toast('Nhập Worker URL và bật đồng bộ trước');
    return;
  }
  syncing = true;
  try {
    const res = await fetch(s.bot.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: backup ? 'sync' : 'config',
        deviceId: s.bot.chatId,
        client: backup
          ? { xp: s.xp, streak: s.streak, progress: s.progress, rewards: s.rewards, history: s.history.slice(0, 5) }
          : { xp: s.xp },
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data.rewards)) s.bot.rewards = data.rewards;
    if (typeof data.rate === 'number') s.bot.rate = data.rate;
    s.bot.lastSync = Date.now();
    await saveState();
    if (view.name === 'rewards') render();
    if (manual) toast(backup ? 'Đã gửi backup và lấy cấu hình ✓' : 'Đã lấy cấu hình ✓');
  } catch (err) {
    if (manual) toast(`Lỗi đồng bộ: ${err.message}`);
  } finally {
    syncing = false;
  }
}

function render() {
  renderStats();
  ({ home: renderHome, lesson: renderLesson, practice: renderPractice, exam: renderExam, rewards: renderRewards, profile: renderProfile }[view.name] || renderHome)();
}

document.querySelectorAll('.nav-item').forEach((b) => {
  b.addEventListener('click', () => {
    if (view.quiz && b.dataset.nav !== (view.quiz.mode === 'exam' ? 'exam' : 'practice')) view.quiz = null;
    show(b.dataset.nav);
  });
});

subscribe(() => { if (view.name === 'rewards' || view.name === 'profile') renderStats(); });

loadState().then(() => { render(); syncBot(false, true); });
setInterval(() => syncBot(false, false), 5 * 60 * 1000);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// Self-check: every question has a valid answer index and four options.
(function selfCheck() {
  for (const [subject, steps] of Object.entries(STEPS)) {
    for (const step of steps) {
      for (const q of step.questions) {
        if (q.options.length !== 4 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= 4) {
          console.error('Invalid question', subject, step.id, q.q);
        }
      }
    }
  }
})();
