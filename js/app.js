import { SUBJECTS, REWARDS } from './content.js';
import { loadContentCache, syncContent, getSteps, getGrades } from './content-source.js';
import { getState, loadState, saveState, subscribe, applyServer } from './store.js';
import { levelFor, nextLevel, isRewardUnlocked, rewardGate, daysFor, LEVELS, maskedRewardIds, streakRequirement, rewardMinStreak, STREAK_GATE_MIN_COST } from './levels.js';
import { chaptersOf, chapterKey, missionsFor, missionProgress, rankOfLevel, collectionOf, CARD_RANKS, CARD_RANK_ORDER, SET_THEMES, LIFE_BOX, periodMissions, weekKey, monthKey, dropsStreakCard } from './progress.js';
import { startTour, tourSeen } from './tour.js';
import { eventCountdown } from './event-countdown.js';
import { quotaLeftDaily as quotaLeft, quotaTotalLeft, lessonQuotaLeft } from './quota.js';
import { traceStart, traceShown, tracePick, traceAnswer, traceTimes, traceReset } from './answer-trace.js';
import { xmasOn, cacheXmasFlag } from './xmas.js';
import { activeSeason, cacheThemeFlags, newYearCountdown, newYearYear, PREVIEW_USER, THEME_KEYS, cachePreview, previewOf } from './seasons.js';
import { ULTRA_PIECES, ultraPiecesOf, ultraMosaic } from './ultra.js';


// Gợi ý ngắn cho từng mức hộp, hiển thị dưới tên.
const MYSTERY_HINTS = {
  'mystery-box': 'Món ngon, đồ xinh — mở là có',
  'mystery-box-plus': 'Đồ công nghệ, phụ kiện xịn — có cơ hội hời',
  'mystery-box-luxe': 'Toàn món đắt tiền — học 3 tháng là có vé chạm món trong mơ',
};

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const screens = ['home', 'lesson', 'practice', 'exam', 'missions', 'rewards', 'promos', 'gifts', 'collection', 'profile', 'map', 'minigames'];
const GRADE_NAMES = { grade9: 'Lớp 9', grade8: 'Lớp 8', grade7: 'Lớp 7', grade6: 'Lớp 6', grade10: 'Lớp 10' };
let aiSeq = 0;
const actionId = () => globalThis.crypto?.randomUUID?.() || `a-${Date.now()}-${Math.random().toString(36).slice(2)}`;
let view = { name: 'home', grade: 'grade9', subject: 'math', examSubject: 'math', stepId: null, quiz: null };
let busy = false;
let stateRevision = 0;
let buying = false;
let selling = false;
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
// iOS Safari bỏ qua user-scalable=no: chặn pinch-zoom và double-tap zoom, vẫn cho cuộn.
['gesturestart', 'gesturechange', 'gestureend'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
let lastTap = 0;
document.addEventListener('touchend', (e) => { const now = Date.now(); if (now - lastTap < 300) e.preventDefault(); lastTap = now; }, { passive: false });
window.addEventListener('appinstalled', () => { installedPWA = true; deferredPrompt = null; hideInstallBanner(true); });

// Event do server bật theo TỪNG LOẠI cho từng user. Không bật -> không màn, không nút.
// Loại mới chỉ cần thêm vào EVENT_NEWS (popup) + màn hình riêng; loại lạ không hiện gì.
// `type` BẮT BUỘC: trước đây có default 'treasure_land' nên chỗ nào gọi eventOpen() trống
// sẽ kiểm nhầm trạng thái event vùng đất cho cả event mới (bug 2026-12-10).
// Khung ngày của loại event do admin đặt ({ [type]: {startAt,endAt} }, ngày VN, endAt tính cả ngày).
// Không có khung = luôn mở (dữ liệu cũ). Giá trị lạ bị bỏ qua, không làm vỡ UI.
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
function eventWindowPhase(type) {
  const w = getState().eventWindows?.[type];
  const startAt = typeof w?.startAt === 'string' && DAY_RE.test(w.startAt) ? w.startAt : '';
  const endAt = typeof w?.endAt === 'string' && DAY_RE.test(w.endAt) ? w.endAt : '';
  if (!startAt && !endAt) return 'open';
  const today = todayKey();
  if (startAt && today < startAt) return 'upcoming';
  if (endAt && today > endAt) return 'expired';
  return 'active';
}
const eventOpen = (type) => {
  const phase = eventWindowPhase(type);
  return !!getState().events?.[type]?.on && (phase === 'open' || phase === 'active');
};
const EVENT_TREASURE = 'treasure_land';
// Vùng nào thuộc loại "vùng đất" đang được bật cho user này.
// data.all = user test: mọi vùng coi như mở, kể cả vùng thêm sau này.
const eventRegionOpen = (id) => {
  const d = getState().events?.treasure_land?.data;
  return !!d && (d.all === true || !!d.regions?.[id]);
};

function show(name) {
  if (name === 'map' && !eventOpen(EVENT_TREASURE)) name = 'home';
  view.name = name;
  // Vào màn Quà mà dữ liệu cũ hơn 5s thì nạp lại ngay, đừng để giá cũ tới 15s.
  if ((name === 'rewards' || name === 'promos') && Date.now() - shopFetchedAt > 5000) refreshShop().catch(() => {});
  if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
  screens.forEach((s) => {
    const el = $(`#screen-${s}`);
    el.hidden = s !== name;
    // Xoá DOM màn hình ẩn: tránh trùng id với quiz/list đang hiển thị.
    // Màn 'map' giữ nguyên: dựng WebGL rất đắt, xoá là dựng lại từ đầu. Chỉ tắt vòng vẽ.
    if (s !== name && s !== 'map') el.innerHTML = '';
  });
  if (name !== 'map' && window.__vung1Handle) window.__vung1Handle.stop();
  if (name !== 'home' && typeof evCountTimer !== 'undefined' && evCountTimer) { clearInterval(evCountTimer); evCountTimer = 0; }
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === name));
  // Rời màn Bản đồ khi đang ở trong một vùng thì trả chrome về (nếu không sẽ kẹt full-screen).
  if (name !== 'map') document.body.classList.remove('is-map');
  window.scrollTo({ top: 0, behavior: 'instant' });
  render();
}

// Splash che lúc tải dữ liệu server; ẩn sau lần hydrate đầu (hoặc tối đa 6s để không treo).
let splashHidden = false;
function hideSplash() {
  if (splashHidden) return;
  splashHidden = true;
  const el = $('#splash');
  if (!el) return;
  el.classList.add('is-hiding');
  setTimeout(() => el.remove(), 400);
}
function splashText(text) {
  const el = $('#splash-text');
  if (el) el.textContent = text;
}

// Toast: 1 dòng chính (#toast) + chồng phụ (#toast-queue) để nhiều thông báo liền nhau
// (điểm + streak + thẻ) cùng hiện, không cái sau đè mất cái trước.
const TOAST_STACK_MAX = 3;
const toastStack = [];
let toastTick = null;
function renderToast() {
  const main = $('#toast');
  const stack = $('#toast-queue');
  if (!main) return;
  const now = Date.now();
  while (toastStack.length && toastStack[0].until <= now) toastStack.shift();
  if (!toastStack.length) { main.hidden = true; if (stack) stack.hidden = true; clearInterval(toastTick); toastTick = null; return; }
  main.textContent = toastStack[toastStack.length - 1].text;
  main.hidden = false;
  if (stack) {
    const older = toastStack.slice(0, -1).slice(-TOAST_STACK_MAX);
    stack.innerHTML = older.map((t) => `<span>${esc(t.text)}</span>`).join('');
    stack.hidden = !older.length;
  }
}
function toast(msg) {
  const text = String(msg ?? '');
  if (!text) return;
  const now = Date.now();
  const last = toastStack.find((t) => t.text === text && t.until > now);
  if (last) last.until = now + 3200;
  else toastStack.push({ text, until: now + 3200 });
  while (toastStack.length > TOAST_STACK_MAX + 1) toastStack.shift();
  renderToast();
  if (!toastTick) toastTick = setInterval(renderToast, 250);
}

// Modal xác nhận nhỏ, dùng cho các thao tác tiêu điểm / bán quà để tránh ấn nhầm.
// Trả Promise<boolean>. Dùng <dialog> gốc để có sẵn khoá focus + Esc.
function confirmDialog({ icon = '🎁', title = 'Xác nhận?', body = '', confirm = 'Đồng ý', cancel = 'Huỷ', tone = '' } = {}) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = `confirm-modal ${tone}`;
    dlg.innerHTML = `
      <div class="confirm-ico">${icon}</div>
      <h3 class="confirm-title">${title}</h3>
      <p class="confirm-body">${body}</p>
      <div class="confirm-actions">
        <button class="btn btn-ghost" type="button" data-act="cancel">${cancel}</button>
        <button class="btn" type="button" data-act="ok">${confirm}</button>
      </div>`;
    const done = (v) => { resolve(v); dlg.close(); dlg.remove(); };
    dlg.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok') done(true);
      else if (act === 'cancel') done(false);
      else if (e.target === dlg) done(false); // bấm nền
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
    document.body.appendChild(dlg);
    dlg.showModal();
    dlg.querySelector('[data-act="ok"]')?.focus();
  });
}

// ---- Lời nhắn vui khi điểm danh / được tặng điểm ----
const GIFT_LINES = [
  (n) => `🎁 Bạn được tặng ${n} ✦ vì đã chăm chỉ! Cố lên nhé!`,
  (n) => `🎀 Quà nhỏ tiếp thêm động lực: ${n} ✦ cho bạn đó!`,
  (n) => `💛 Có người nghĩ tới bạn: +${n} ✦. Học giỏi nha!`,
  (n) => `🌟 ${n} ✦ bay tới ví của bạn — phần thưởng cho sự cố gắng!`,
  (n) => `🍀 +${n} ✦ làm quà. Hôm nay cũng là một ngày tuyệt vời để học!`,
];

// DANH SÁCH ĐẦY ĐỦ (kể cả step đã gỡ khỏi chương trình). Phải dùng mảng này khi chia
// chương: server chia chương trên STEPS đầy đủ, lọc trước khi chia là lệch boss chương.
function stepListAll(subject, grade = view.grade) {
  return getSteps(subject, grade).map((step, i) => ({
    ...step, index: i,
    key: grade === 'grade9' ? `${subject}:${step.id}` : `${grade}:${subject}:${step.id}`,
    serverId: grade === 'grade9' ? step.id : `${grade}-${step.id}`,
  }));
}

// Danh sách để HIỂN THỊ / phát đề: bỏ step ngoài chương trình lớp 9 (cờ `hidden`).
function stepList(subject, grade = view.grade) {
  return stepListAll(subject, grade).filter((step) => !step.hidden);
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

// Nút "⧉ Copy câu" chỉ hiện sau khi đã trả lời (cùng hàng với "🤖 Hỏi AI"); guard chung
// chặn copy tài liệu nhưng nút này chép chủ động qua clipboard API / ô nhập tạm.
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

// Quà đang bán (mirror từ server) — dùng để hiện tên/icon quà thật của địa danh.
const catalogReward = (id) => (id ? (getState().rewards || []).find((r) => r && r.id === id) || null : null);

function renderStats() {
  const s = getState();
  $('#stat-xp').textContent = s.xp;
  const si = s.streakInfo;
  $('#stat-streak').textContent = s.streak;
  // Screen reader đọc đủ nghĩa thay vì "ngọn lửa 12".
  $('#streak-pill')?.setAttribute('aria-label', `Chuỗi ngày học ${s.streak}.${si ? ` Hôm nay cần ${si.req} đề đúng ≥90%, đã làm ${si.valid}/${si.req}.` : ''} Bấm để xem giải thích`);
  $('#xp-pill')?.setAttribute('aria-label', `Điểm tích lũy ${s.xp}. Bấm để xem cách kiếm điểm`);
  const sub = SUBJECTS[view.subject] || SUBJECTS.math;
  const emoji = $('#stat-subject-emoji');
  const name = $('#stat-subject');
  if (emoji) emoji.textContent = sub.emoji;
  if (name) name.textContent = sub.name;
  $('#subject-pill')?.setAttribute('aria-label', `Môn đang học: ${sub.name}. Bấm để đổi môn`);
  document.querySelectorAll('[data-pick-subject]').forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.pickSubject === view.subject ? 'true' : 'false');
  });
}

// Đổi môn ở MỘT chỗ cho cả app. Mọi màn đang mở được vẽ lại ngay, và môn của màn
// Thử thách cũng đi theo — trước đây nó giữ môn riêng nên user tưởng nút đổi môn hỏng.
function pickSubject(key) {
  if (!SUBJECTS[key]) return;
  view.subject = key;
  view.examSubject = key;
  view.quiz = null;
  closeSubjectMenu();
  renderStats();
  render();
}

function subjectMenuOpen() { return $('#subject-menu') && !$('#subject-menu').hidden; }
function closeSubjectMenu() {
  const menu = $('#subject-menu');
  const pill = $('#subject-pill');
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  pill?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('subject-menu-open');
}
function toggleSubjectMenu() {
  const menu = $('#subject-menu');
  if (!menu) return;
  if (!menu.hidden) { closeSubjectMenu(); return; }
  menu.hidden = false;
  $('#subject-pill')?.setAttribute('aria-expanded', 'true');
  document.body.classList.add('subject-menu-open');
  renderStats();
  menu.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
}

// Modal giải thích dùng chung cho hai pill trên topbar (🔥 chuỗi ngày, ✦ điểm).
// body là HTML đã dựng sẵn; hàm này lo phần mở/đóng, focus và a11y.
function helpDialog({ id, title, body, opener }) {
  const dlg = document.createElement('dialog');
  dlg.className = 'confirm-modal streak-help';
  dlg.setAttribute('role', 'dialog');
  dlg.setAttribute('aria-modal', 'true');
  dlg.setAttribute('aria-labelledby', id);
  dlg.innerHTML = `
    <div class="streak-help-head">
      <h3 class="confirm-title" id="${id}" tabindex="-1">${title}</h3>
      <button class="icon-btn streak-help-x" type="button" data-act="close" aria-label="Đóng">✕</button>
    </div>
    ${body}
    <div class="confirm-actions">
      <button class="btn" type="button" data-act="close">Đã hiểu</button>
    </div>`;
  // Trả focus về đúng cái đã mở nó. Lấy theo pill, không theo activeElement: click
  // (cả chạm và script) không phải lúc nào cũng focus phần tử.
  const back = opener || document.activeElement;
  const done = () => { dlg.close(); dlg.remove(); back?.focus?.({ preventScroll: true }); };
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="close"]') || e.target === dlg) done(); // nút + bấm nền
  });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(); }); // Esc
  document.body.appendChild(dlg);
  dlg.showModal();
  // Focus vào tiêu đề để trình đọc màn hình đọc đầu đề trước, rồi mới tới nội dung.
  dlg.querySelector(`#${id}`)?.focus();
}

// Bấm pill 🔥 -> giải thích chuỗi ngày vs tổng ngày. Nội dung cố ý ngắn, tiếng Việt đời thường.
function streakHelpDialog() {
  const s = getState();
  const lv = levelFor(s.activeDays || 0, s.streak || 0);
  const si = s.streakInfo || { req: streakRequirement(lv), valid: 0, met: false };
  const rows = LEVELS.map((l) => `<tr class="${l.lv <= lv.lv ? 'is-reached' : ''}"><td>${l.emoji} Cấp ${l.lv}</td><td>${l.days > 0 ? `${l.days} ngày` : 'từ đầu'}</td><td>${streakRequirement(l)} đề/ngày</td><td>quà tới ${l.maxCost}✦</td></tr>`).join('');
  helpDialog({
    id: 'streak-help-title',
    title: '🔥 Lửa và 📅 tổng ngày',
    opener: $('#streak-pill'),
    body: `
    <p class="confirm-body"><b>🔥 Lửa</b> là số ngày bạn học liền nhau. Mỗi ngày cần đủ số <b>đề hợp lệ</b> theo cấp (bài học, đề thử thách hoặc boss đúng từ <b>90%</b> trở lên) thì hôm đó mới được tính. Nghỉ một hôm hoặc chưa đủ đề là mất chuỗi (trừ khi bạn có thẻ giữ streak), hôm sau bắt đầu lại từ 1.</p>
    <p class="confirm-body">Hôm nay (Cấp ${lv.lv} ${lv.emoji}): cần <b>${si.req} đề hợp lệ</b> — bạn đã làm <b>${si.valid}/${si.req}</b>${si.met ? ' ✓ giữ được lửa hôm nay' : ''}.</p>
    <p class="confirm-body"><b>📅 Tổng ngày</b> là tất cả những ngày bạn đã học. Con số này chỉ tăng, không bao giờ bị trừ.</p>
    <p class="confirm-body">Mốc ngày tính theo con số cao hơn — chuỗi dài hay tổng ngày nhiều đều được tính. Chỉ cần một trong hai đủ mốc là lên cấp.</p>
    <table class="streak-help-table">
      <thead><tr><th scope="col">Cấp</th><th scope="col">Cần</th><th scope="col">Lửa/ngày</th><th scope="col">Quà tới</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="confirm-body">🎟️ <b>Thẻ giữ streak</b>: một số nhiệm vụ ngày có thể rơi 1 thẻ. Nếu một hôm bạn không học, hệ thống tự dùng 1 thẻ để giữ streak thêm 1 ngày — mỗi thẻ giữ đúng 1 ngày.</p>
    <p class="confirm-body streak-help-note">Nghỉ học chỉ mất lửa, không mất cấp hay quà đã mở.</p>`,
  });
}

// Popup đầu ngày: nhắc ngắn gọn điều kiện streak theo cấp hiện tại, 1 lần/ngày/user.
let streakPopupBusy = false;
async function checkStreakPopup(tries = 0) {
  if (streakPopupBusy) return;
  const s = getState();
  const si = s.streakInfo;
  if (!si || !s.token) return;
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  if (si.popupDay === today) return;
  // 2 tab cùng lúc: tab mở sau thấy localStorage đã đánh dấu hôm nay thì không bật lại popup.
  const lockKey = `streakPopupShown:${s.userId || ''}:${today}`;
  try { if (localStorage.getItem(lockKey) === '1') return; } catch {}
  if ((document.querySelector('dialog[open]') || document.querySelector('.reward-modal.is-open')) && tries < 40) {
    setTimeout(() => checkStreakPopup(tries + 1).catch(() => {}), 1500);
    return;
  }
  streakPopupBusy = true;
  try {
    try { localStorage.setItem(lockKey, '1'); } catch {}
    const metLine = si.met
      ? `Hôm nay bạn đã đủ ${si.valid}/${si.req} đề hợp lệ — lửa được giữ! 🔥`
      : `Hôm nay cần <b>${si.req} đề hợp lệ</b> (đúng từ 90%) để giữ lửa — đã làm <b>${si.valid}/${si.req}</b>.`;
    await confirmDialog({
      icon: '🔥',
      title: `Cấp ${si.lv} ${si.levelEmoji} · giữ lửa hôm nay`,
      body: `Cấp ${si.lv} ${esc(si.levelName)}: ${metLine}`,
      confirm: 'Đã hiểu',
      cancel: 'Đóng',
      tone: 'streak-popup',
    });
    await api('action', { action: { type: 'ackStreakPopup', day: today }, actionId: actionId() }).catch(() => {});
    if (getState().streakInfo) getState().streakInfo.popupDay = today;
    await saveState();
  } catch { /* lỗi mạng: lần hydrate sau thử lại */ }
  finally { streakPopupBusy = false; }
}

// Bấm pill ✦ -> giải thích điểm kiếm từ đâu.
function pointsHelpDialog() {
  helpDialog({
    id: 'points-help-title',
    title: '✦ Điểm và cách kiếm',
    opener: $('#xp-pill'),
    body: `
    <p class="confirm-body"><b>✦ Điểm</b> là ví của bạn. Đủ điểm là đổi được quà thật ở mục 🎁 Đổi quà.</p>
    <table class="streak-help-table">
      <thead><tr><th scope="col">Việc làm</th><th scope="col">Được</th></tr></thead>
      <tbody>
        <tr><td>Mở app mỗi ngày</td><td>+5✦</td></tr>
        <tr><td>Học xong một bài</td><td>5–25✦</td></tr>
        <tr><td>Đề ngẫu nhiên, mỗi câu đúng</td><td>2✦</td></tr>
        <tr><td>Thắng boss chương, lần đầu mỗi chương</td><td>+40✦</td></tr>
        <tr><td>Nhiệm vụ ngày</td><td>15–40✦</td></tr>
        <tr><td>Nhiệm vụ tuần</td><td>110–140✦</td></tr>
        <tr><td>Nhiệm vụ tháng</td><td>400–450✦</td></tr>
      </tbody>
    </table>
    <p class="confirm-body">Làm đề mà đúng liền một mạch thì được thưởng thêm — càng liền càng cao, tối đa ×1.25.</p>
    <p class="confirm-body">Mỗi đề luyện được cộng điểm <b>5 lượt mỗi tháng</b>, đầu tháng tự thêm lượt cho mọi đề; mỗi môn tối đa <b>3 lượt luyện mỗi ngày</b> và tất cả các môn tối đa <b>9 lượt mỗi ngày</b>. Làm thêm vẫn lưu tiến trình, chỉ là không cộng điểm nữa.</p>
    <p class="confirm-body">Đề thử thách được cộng điểm <b>2 đề mỗi môn mỗi ngày</b>, tất cả các môn tối đa <b>6 đề mỗi ngày</b>. Làm quá vẫn lưu kết quả, chỉ không cộng điểm.</p>
    <p class="confirm-body streak-help-note">Điểm đã kiếm thì không mất, chỉ trừ khi bạn đổi quà.</p>`,
  });
}

$('#streak-pill')?.addEventListener('click', streakHelpDialog);
$('#xp-pill')?.addEventListener('click', pointsHelpDialog);

const RANK_META = CARD_RANKS;
// Mô tả ngắn: bài rank này rơi thẻ của bộ nào.
const dropHint = (rank) => { const t = SET_THEMES.filter((x) => x.rank === rank); return t.map((x) => `${x.icon} ${x.title}`).join(' / '); };
// Bài đã đạt 100% lần nào chưa (server lưu progress.perfect) — mỗi bài chỉ rơi thẻ 1 lần.
const hasCard = (p) => !!p?.perfect;
const orderInList = (subject, id) => { const i = getSteps(subject, view.grade).findIndex((x) => x.id === id); return i < 0 ? '' : `#${i + 1}`; };

function todayKey() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

const BAND_META = { easy: { label: 'Dễ', icon: '🌱', cls: 'band-easy' }, mid: { label: 'Vừa', icon: '⭐', cls: 'band-mid' }, hard: { label: 'Khó', icon: '🔥', cls: 'band-hard' } };

function currentMissions(s) {
  // Server chọn nhiệm vụ theo ngày + user. Chỉ dùng s.missions nếu đúng NGÀY hôm nay;
  // tab mở qua nửa đêm thì tự tính lại bộ nhiệm vụ mới thay vì hiện danh sách hôm qua.
  const today = todayKey();
  const todayCounters = s.daily?.date === today ? (s.daily?.counters || {}) : {};
  if (Array.isArray(s.missions) && s.missions.length && s.daily?.date === today) return s.missions;
  const base = missionsFor(s.daily?.date === today ? s.daily.date : today, s.userId || 'khach');
  return base.map((m) => ({ ...m, progress: missionProgress(m, todayCounters), claimed: s.daily?.date === today ? (s.daily?.claimed || []).includes(m.id) : false }));
}

// Nhiệm vụ kỳ (tuần/tháng): lấy từ server, hoặc tự tính nếu chưa có.
function currentPeriodMissions(s) {
  if (Array.isArray(s.periodMissions) && s.periodMissions.length) return s.periodMissions;
  // Chưa có state server: tính theo kỳ đang lưu trong state (tuần/tháng VN), khớp bộ nhiệm vụ đúng kỳ.
  let now = Date.now();
  const wk = s.periods?.weekKey, mk = s.periods?.monthKey;
  if (wk && wk !== weekKey(now)) now = Date.parse(wk + 'T12:00:00+07:00');
  else if (mk && mk !== monthKey(now)) now = Date.parse(mk + '-15T12:00:00+07:00');
  return periodMissions(s.userId || 'khach', now).map((m) => {
    const counters = m.period === 'week' ? s.periods?.week : s.periods?.month || {};
    return { ...m, progress: missionProgress(m, counters), claimed: false };
  });
}

function missionRow(m, s, { button = true } = {}) {
  const prog = m.progress ?? (m.period === 'week' ? missionProgress(m, s.periods?.week)
    : m.period === 'month' ? missionProgress(m, s.periods?.month) : missionProgress(m, s.daily?.counters));
  const done = prog >= m.target;
  const claimedList = m.period === 'week' ? s.periods?.claimedWeek : m.period === 'month' ? s.periods?.claimedMonth : s.daily?.claimed;
  const isClaimed = m.claimed ?? (claimedList || []).includes(m.id);
  const band = m.period === 'week' ? { label: 'Tuần', icon: '📅', cls: 'band-week' }
    : m.period === 'month' ? { label: 'Tháng', icon: '🗓️', cls: 'band-month' }
      : BAND_META[m.band] || BAND_META.easy;
  return `<li class="mission ${isClaimed ? 'is-claimed' : done ? 'is-done' : ''}">
    <span class="mission-emoji">${m.icon || band.icon}</span>
    <span class="mission-main">
      <span class="mission-top"><b>${esc(m.text)}</b><span class="mission-band ${band.cls}">${band.label}</span></span>
      <span class="mission-bar"><span class="fill" style="width:${Math.min(100, (prog / m.target) * 100)}%"></span></span>
      <small class="muted">${prog}/${m.target} · thưởng +${m.reward} ✦${m.period == null && dropsStreakCard(m) ? ' · 🎟️ có thể rơi 1 thẻ giữ streak' : ''}</small>
    </span>
    ${isClaimed ? '<span class="mission-tag">✅ Đã nhận</span>'
      : done ? (button ? `<button class="btn mission-claim" type="button" data-claim="${esc(m.id)}" data-period="${m.period || 'day'}">Nhận +${m.reward}✦</button>` : '<span class="mission-tag is-ready">Sẵn thưởng ✦</span>')
        : `<span class="mission-tag">${prog}/${m.target}</span>`}
  </li>`;
}

// Nhiệm vụ thưởng THẺ BÀI (2 nhiệm vụ đề, trần 2 thẻ/ngày). Server kiểm tiến độ + nhận.
function missionCardRow(m) {
  const done = m.progress >= m.target;
  return `<li class="mission ${m.claimed ? 'is-claimed' : done ? 'is-done' : ''}">
    <span class="mission-emoji">${m.icon || '🎴'}</span>
    <span class="mission-main">
      <span class="mission-top"><b>${esc(m.name)}</b><span class="mission-band band-week">Thẻ</span></span>
      <span class="mission-bar"><span class="fill" style="width:${Math.min(100, (m.progress / m.target) * 100)}%"></span></span>
      <small class="muted">${m.progress}/${m.target} · thưởng 1 thẻ</small>
    </span>
    ${m.claimed ? '<span class="mission-tag">✅ Đã nhận</span>'
      : done ? `<button class="btn mission-claim" type="button" data-cardclaim="${esc(m.id)}">Nhận 1 thẻ</button>`
        : `<span class="mission-tag">${m.progress}/${m.target}</span>`}
  </li>`;
}
function wireCardClaim() {
  document.querySelectorAll('[data-cardclaim]').forEach((b) => { b.onclick = async () => {
    if (b.disabled) return;
    b.disabled = true;
    try {
      const res = await api('action', { action: { type: 'claimCardMission', missionId: b.dataset.cardclaim }, actionId: actionId() });
      applyServer(res); stateRevision++; await saveState(); renderStats(); render();
      toast(`🎴 Nhận 1 thẻ · còn ${res.cards || 0} thẻ`);
    } catch (err) { toast(`Chưa nhận được: ${err.message}`); render(); }
  }; });
}

function wireMissionClaim() {
  document.querySelectorAll('[data-claim]').forEach((b) => { b.onclick = async () => {
    if (b.disabled) return;
    b.disabled = true;
    try {
      const res = await api('action', { action: { type: 'claimMission', missionId: b.dataset.claim, period: b.dataset.period || 'day' }, actionId: actionId() });
      applyServer(res); stateRevision++; await saveState(); renderStats(); render();
      // Quà tối thượng: nhiệm vụ tháng vừa mở mảnh ghép mới -> modal mở mảnh.
      if (res.ultraPiece) {
        ultraPieceDialog(res.ultraPiece).then((go) => { if (go) show('rewards'); });
      } else if (res.streakCardDrop) celebrate({
        opened: { icon: '🎟️', name: 'Thẻ giữ streak' }, xp: res.state?.xp, forceTier: 'rare',
        eyebrow: 'PHẦN THƯỞNG THÊM!', sub: `Nhận nhiệm vụ +${res.gained} ✦ · 🎟️ 1 thẻ giữ streak đã vào ví!`,
      });
      else toast(`🎁 Nhận nhiệm vụ +${res.gained} ✦!`);
    } catch (err) { toast(`Chưa nhận được: ${err.message}`); render(); }
  }; });
}

function renderMissions() {
  const s = getState();
  const missions = currentMissions(s);
  const periods = currentPeriodMissions(s);
  const isClaimed = (m) => {
    const list = m.period === 'week' ? s.periods?.claimedWeek : m.period === 'month' ? s.periods?.claimedMonth : s.daily?.claimed;
    return m.claimed ?? (list || []).includes(m.id);
  };
  const progressOf = (m) => m.progress ?? (m.period === 'week' ? missionProgress(m, s.periods?.week)
    : m.period === 'month' ? missionProgress(m, s.periods?.month) : missionProgress(m, s.daily?.counters));
  const all = [...missions, ...periods];
  const claimed = all.filter(isClaimed).length;
  const claimable = all.filter((m) => progressOf(m) >= m.target && !isClaimed(m)).length;
  const totalReward = all.reduce((n, m) => n + m.reward, 0);
  $('#screen-missions').innerHTML = `
    <div class="hero-quest" style="padding:18px"><div class="eyebrow">NHIỆM VỤ</div>
      <h1>🎖️ ${claimed}/${all.length} đã nhận</h1>
      <p>Có nhiệm vụ <b>ngày</b>, <b>tuần</b> và <b>tháng</b>. Làm xong là nhận điểm ngay — nhận hết kỳ này được tới <b>+${totalReward} ✦</b>.</p>
      ${claimable ? `<div class="missions-callout">${claimable} nhiệm vụ đã xong — nhận thưởng ngay bên dưới! 👇</div>` : ''}
    </div>
    <div class="card missions-card">
      <div class="missions-group-title">🎴 Thẻ bài <small class="muted">· đang có ${Number(s.cards) || 0} · tối đa 2 thẻ/ngày</small></div>
      <ul class="missions-list">${(s.cardMissions || []).map((m) => missionCardRow(m)).join('')}</ul>
    </div>
    <div class="card missions-card">
      <div class="missions-group-title">☀️ Hôm nay <small class="muted">· đổi mới mỗi ngày</small></div>
      <ul class="missions-list">${missions.map((m) => missionRow(m, s)).join('')}</ul>
    </div>
    <div class="card missions-card">
      <div class="missions-group-title">📅 Tuần này <small class="muted">· đổi mới mỗi thứ Hai</small></div>
      <ul class="missions-list">${periods.filter((m) => m.period === 'week').map((m) => missionRow(m, s)).join('')}</ul>
    </div>
    <div class="card missions-card">
      <div class="missions-group-title">🗓️ Tháng này <small class="muted">· đổi mới ngày đầu tháng</small></div>
      <ul class="missions-list">${periods.filter((m) => m.period === 'month').map((m) => missionRow(m, s)).join('')}</ul>
    </div>
    <div class="card" style="margin-top:12px"><small class="muted"><b>Cách chơi:</b> mỗi ngày 3 nhiệm vụ (1 dễ, 1 vừa, 1 khó), mỗi tuần và mỗi tháng thêm 1 nhiệm vụ lớn thưởng cao. Cứ học bình thường — đọc bài, luyện, thử thách, hạ boss, mở thẻ — là tự nhiên hoàn thành. Mốc ngày reset hằng ngày, mốc tuần reset thứ Hai, mốc tháng reset đầu tháng.</small></div>`;
  wireMissionClaim();
  wireCardClaim();
}

function homeMissionsCard(s) {
  const missions = currentMissions(s);
  const claimed = missions.filter((m) => m.claimed ?? (s.daily?.claimed || []).includes(m.id)).length;
  const claimable = missions.filter((m) => { const p = m.progress ?? missionProgress(m, s.daily?.counters); return p >= m.target && !(m.claimed ?? (s.daily?.claimed || []).includes(m.id)); }).length;
  return `<button class="card missions-card missions-teaser" type="button" id="open-missions">
    <div class="missions-head"><span class="missions-title">🎖️ Nhiệm vụ hôm nay</span>
      <span class="missions-badge ${claimable ? 'is-hot' : ''}">${claimable ? `${claimable} sẵn thưởng` : `${claimed}/${missions.length}`}</span></div>
    <ul class="missions-list">${missions.slice(0, 3).map((m) => missionRow(m, s, { button: false })).join('')}</ul>
    <span class="teaser-more">Xem tất cả nhiệm vụ ›</span>
  </button>`;
}

function activityList(subject, grade) {
  // Thẻ gắn với từng bài học. Nhóm theo chương cho dễ hiểu.
  return chaptersOf(stepListAll(subject, grade))
    .map((ch) => ({ idx: ch.idx, steps: ch.steps.filter((st) => !st.hidden) }))
    .filter((ch) => ch.steps.length);
}

// Rank của bài (Dễ/Trung bình/Khó) quyết định thẻ rơi ra thuộc bộ nào.
const rankAt = (subject, lessonId, grade = view.grade) => {
  const st = getSteps(subject, grade).find((x) => x.id === lessonId);
  return st ? rankOfLevel(st.level) : null;
};
// Bộ đang rơi thẻ của rank này (để ghi trên màn bài học "mở thẻ bộ X").
const themesInRank = (rank) => SET_THEMES.filter((t) => t.rank === rank);

function collectionSummary(s = getState()) {
  const copies = s.cardCopies || {};
  const spent = s.spentCards || {};
  const sets = collectionOf(copies, spent);
  const total = Object.values(copies).reduce((n, v) => n + (Number(v) || 0), 0) - Object.values(spent).reduce((n, v) => n + (Number(v) || 0), 0);
  const ready = sets.filter((x) => x.ready).length;
  return { sets, total, ready, allReady: sets.every((x) => x.ready), lifeBox: s.lifeBox || LIFE_BOX };
}

function renderCollection() {
  const s = getState();
  const { sets, total, ready, allReady, lifeBox } = collectionSummary(s);
  const rankMeta = CARD_RANKS;
  const spent = s.spentCards || {};

  const setBlock = (coll) => {
    const { theme, slots, have, ready, size, icon, title, id, reward, rank } = coll;
    const rm = rankMeta[rank];
    const claimBtn = `<button class="btn set-claim ${ready ? 'is-ready' : ''}" type="button" data-claim-set="${esc(id)}" ${ready ? '' : 'disabled'}>
      ${ready ? `🎁 Nhận thưởng +${reward}✦` : `🔒 Còn thiếu ${size - have} thẻ · thưởng +${reward}✦`}
    </button>`;
    return `<div class="set-card ${ready ? 'is-complete' : ''}">
      <div class="set-head">
        <span class="set-title">${icon} ${esc(title)}</span>
        <span class="rank-chip rank-${rank}">${rm.icon} ${rm.label}</span>
      </div>
      <div class="set-sub"><span class="set-count">${have}/${size} thẻ</span><span class="set-reward-inline">thưởng +${reward}✦</span></div>
      <div class="set-grid">${slots.map((slot) => {
        const n = slot.available;
        const label = n ? `còn ${n} bản` : 'chưa có';
        return `<button class="collect-card ${n ? 'is-owned' : 'is-empty'}" type="button" data-card="${esc(slot.key)}" aria-label="${esc(slot.card.name)}: ${label}">
          <span class="collect-medal">${slot.card.emoji}</span>
          <span class="collect-title">${esc(slot.card.name)}</span>
          <span class="collect-req">${label}</span>
        </button>`;
      }).join('')}</div>
      <div class="set-reward-row">${claimBtn}</div>
    </div>`;
  };

  const rankGuide = CARD_RANK_ORDER.map((rank) => {
    const rm = rankMeta[rank];
    const themes = themesInRank(rank).map((t) => `${t.icon} ${t.title}`).join(' · ');
    return `<div class="rarity-row"><span class="rarity-medal rank-${rank}">${rm.icon}</span><span class="rarity-name">Bài ${rm.label}</span><span class="rarity-need">mở thẻ <b>${esc(themes)}</b></span></div>`;
  }).join('');

  $('#screen-collection').innerHTML = `
    <div class="hero-quest" style="padding:18px"><div class="eyebrow">BỘ SƯU TẬP THẺ</div>
      <h1>🎴 ${total} thẻ</h1>
      <p>Làm đúng <b>100%</b> một bài là mở ngẫu nhiên 1 thẻ. Bài càng khó, bộ thẻ càng xịn, đủ bộ thưởng càng cao.</p>
      <p class="tiny" style="margin-top:6px">${ready}/${sets.length} bộ đã đủ</p>
    </div>
    <div class="card rarity-guide">
      <div class="rarity-guide-title">Đủ bộ để làm gì?</div>
      <div class="rarity-rows">
        <div class="rarity-row"><span class="rarity-medal gold">🎴</span><span class="rarity-name">Đủ 1 bộ</span><span class="rarity-need">có <b>đủ ${sets[0]?.size || 12} thẻ</b> trong bộ → đổi điểm thưởng 1 lần</span></div>
        <div class="rarity-row"><span class="rarity-medal silver">♻️</span><span class="rarity-name">Thẻ trùng</span><span class="rarity-need">đổi bộ tiêu 1 thẻ mỗi loại; thẻ trùng giữ cho lần sau</span></div>
        <div class="rarity-row"><span class="rarity-medal rank-hard">🔄</span><span class="rarity-name">Đủ ${sets.length} bộ</span><span class="rarity-need">mở <b>Hộp đổi đời</b> — một món quà thật, một lần</span></div>
      </div>
      <div class="rarity-guide-title" style="margin-top:14px">Rank quyết định rơi thẻ gì</div>
      <div class="rarity-rows">${rankGuide}</div>
      <small class="muted" style="display:block;margin-top:10px">Mỗi bài chỉ rơi thẻ một lần, ở lần đầu đạt 100%.</small>
    </div>
    <div class="collection-chapters">${sets.map(setBlock).join('')}</div>
    <div class="life-box ${allReady ? 'is-ready' : ''} ${s.lifeBoxClaimed ? 'is-claimed' : ''}">
      <div class="life-box-glow" aria-hidden="true"></div>
      <div class="life-box-ico" aria-hidden="true">🎁</div>
      <div class="life-box-body">
        <span class="life-box-eyebrow">PHẦN THƯỞNG TỐI CAO</span>
        <h2>${lifeBox.icon} ${esc(lifeBox.name)}</h2>
        <p>${s.lifeBoxClaimed ? 'Bạn đã mở hộp đổi đời — quà đang trên đường tới giỏ quà.' : allReady ? 'Đủ cả 6 bộ rồi! Bấm mở để nhận một món quà thật.' : `Sưu tầm đủ cả ${sets.length} bộ thẻ để mở một món quà thật.`}</p>
        <div class="life-box-progress"><div class="track"><div class="fill" style="width:${Math.round((sets.filter((x) => x.ready).length / sets.length) * 100)}%"></div></div><b>${sets.filter((x) => x.ready).length}/${sets.length} bộ</b></div>
      </div>
      <button class="btn life-box-btn ${allReady ? 'is-ready' : ''}" type="button" id="life-box" ${s.lifeBoxClaimed || !allReady ? 'disabled' : ''}>
        ${s.lifeBoxClaimed ? '✅ Đã mở' : allReady ? '🎉 Mở hộp đổi đời' : '🔒 Chưa đủ 6 bộ'}
      </button>
    </div>
    <div class="card subject-echo"><span class="se-emoji" aria-hidden="true">${SUBJECTS[view.subject].emoji}</span><span class="se-copy"><b>Thẻ của môn ${esc(SUBJECTS[view.subject].name)}</b><small>Đổi môn ở nút trên cùng bên phải</small></span><button class="btn btn-ghost" id="col-change-subject" type="button">Đổi</button></div>
    <div class="card lesson-card-list">${getSteps(view.subject, view.grade).map((st) => {
      const rank = rankOfLevel(st.level);
      const rm = rankMeta[rank];
      const themed = themesInRank(rank).map((t) => `${t.icon} ${t.title}`).join(' / ');
      return `<button class="step" type="button" data-collect-step="${esc(st.id)}"><span class="step-dot">${rm.icon}</span><span class="step-card"><span class="row"><span class="title">${esc(st.title)}</span><span class="badge-level">${orderInList(view.subject, st.id)}</span></span><span class="desc">bài ${rm.label} · rơi thẻ ${themed}</span></span></button>`;
    }).join('')}</div>`;
  if ($('#col-change-subject')) $('#col-change-subject').onclick = (e) => { e.stopPropagation(); toggleSubjectMenu(); };
  document.querySelectorAll('[data-collect-step]').forEach((b) => { b.onclick = () => openStep(view.subject, b.dataset.collectStep); });
  document.querySelectorAll('[data-card]').forEach((b) => { b.onclick = () => {
    const [themeId, slot] = b.dataset.card.split(':');
    const coll = sets.find((x) => x.id === themeId);
    const entry = coll?.slots[Number(slot)];
    const card = entry?.card;
    if (!card) return;
    // Dùng số bản CÒN LẠI (đã trừ bản tiêu khi đổi bộ), không dùng tổng đã từng mở.
    const n = entry.available;
    toast(n ? `${card.emoji} ${card.name} · còn ${n} bản` : `${card.emoji} ${card.name} · chưa có, mở thẻ ở bài ${rankMeta[coll.rank].label}`);
  }; });
  document.querySelectorAll('[data-claim-set]').forEach((b) => { b.onclick = async () => {
    if (b.disabled) return;
    const coll = sets.find((x) => x.id === b.dataset.claimSet);
    if (!coll) return;
    b.disabled = true;
    const ok = await confirmDialog({
      icon: coll.icon, title: `Đổi thưởng bộ ${esc(coll.title)}?`,
      body: `Đủ <b>${coll.size} thẻ</b> rồi! Đổi sẽ tiêu 1 thẻ mỗi loại và nhận <b>+${coll.reward} ✦</b>. Thẻ trùng còn lại giữ cho lần sau.`,
      confirm: `Nhận +${coll.reward}✦`, tone: 'muted',
    });
    if (!ok) { b.disabled = false; return; }
    const flow = celebrate({ pending: true });
    try {
      const res = await api('action', { action: { type: 'claimSet', setId: b.dataset.claimSet }, actionId: actionId() });
      applyServer(res); stateRevision++; await saveState(); renderStats(); render();
      flow.resolve({ opened: { icon: coll.icon, name: `Thưởng bộ ${coll.title}` }, boxCost: res.gained, xp: res.state?.xp, pointReward: res.gained });
    } catch (err) { flow.close(); toast(`Chưa đổi được: ${err.message}`); render(); }
  }; });
  const life = $('#life-box');
  if (life && !s.lifeBoxClaimed) life.onclick = async () => {
    if (life.disabled) return;
    life.disabled = true;
    const flow = celebrate({ pending: true, forceTier: 'legend' });
    try {
      const res = await api('action', { action: { type: 'claimLifeBox' }, actionId: actionId() });
      applyServer(res); stateRevision++; await saveState(); renderStats(); render();
      const order = res.state.redemptions?.at(-1);
      flow.resolve({ opened: res.lifeBox?.item, item: order, boxCost: LIFE_BOX.cost, xp: res.state?.xp });
    } catch (err) { flow.close(); toast(`Chưa mở được: ${err.message}`); render(); }
  };
}

function collectionProgress() {
  const { total, ready } = collectionSummary();
  return `${total} thẻ${ready ? ` · ${ready} bộ đủ` : ''}`;
}

function homeCollectionCard(s) {
  const { sets, total, ready } = collectionSummary(s);
  return `<button class="card collection-card collection-teaser" type="button" id="open-collection">
    <div class="collection-head"><span class="missions-title">🎴 Bộ sưu tập thẻ</span><span class="collection-count">${total} thẻ ›</span></div>
    <div class="collection-row">${sets.map((x) => `<span class="set-chip ${x.ready ? 'is-complete' : ''}">${x.icon} ${x.have}/${x.size}</span>`).join('')}</div>
    <span class="teaser-more">${ready ? `Đủ ${ready} bộ — đổi thưởng ngay ›` : 'Đúng 100% một bài là mở 1 thẻ — sưu tầm đủ bộ đổi thưởng ›'}</span>
  </button>`;
}

function renderHome() {
  const s = getState();
  const subject = view.subject;
  const done = s.daily.done;
  const goal = s.daily.goal;
  const next = firstUnfinished(subject, view.grade);
  const list = stepList(subject, view.grade);
  const doneCount = list.filter((x) => s.progress[x.key]).length;
  // Chia chương trên danh sách ĐẦY ĐỦ để số chương khớp server, rồi bỏ step ẩn khi vẽ.
  const numOf = new Map(list.map((st, i) => [st.id, i + 1]));
  const chapters = chaptersOf(stepListAll(subject, view.grade))
    .map((ch) => ({ ...ch, steps: ch.steps.filter((st) => !st.hidden) }))
    .filter((ch) => ch.steps.length);
  $('#screen-home').innerHTML = `
    <div class="hero-quest">
      <div class="eyebrow">${heroCopy().eyebrow}</div>
      <h1>${heroCopy().title}</h1>
      ${seasonOn() === 'newyear' ? `<div class="ny-count" id="ny-count">⏳ ${newYearCountdown(Date.now())}</div>` : ''}
      <p>Chỉ cần một bài đọc, một lượt luyện và một lượt thử thách. Ngày nào cũng vậy, không mấy chốc mà giỏi.</p>
      <div class="hero-progress"><div class="track"><div class="fill" style="width:${Math.min(100, (done / goal) * 100)}%"></div></div><b>${Math.min(done, goal)}/${goal}</b></div>
      <button class="btn btn-light" id="hero-cta" type="button">${done >= goal ? '⚡ Học thêm cho đã' : `▶ Vào bài: ${esc(next.title)}`}</button>
    </div>
    ${promoHomeCard()}
    ${eventHomeCard()}
    ${homeMissionsCard(s)}
    ${homeCollectionCard(s)}
    <div class="section-head"><div><h2>Đường đi của bạn</h2><p>Môn ${esc(SUBJECTS[subject].name)} · từ dễ tới khó, mỗi ngày một bước · ${doneCount}/${list.length} bài xong</p></div></div>
    ${getGrades().length > 1 ? `<div class="subject-tabs" aria-label="Chọn cấp học">
      ${getGrades().map((g) => `<button class="subject-tab" type="button" data-grade="${g}" aria-pressed="${g === view.grade}">${esc(GRADE_NAMES[g] || g)}</button>`).join('')}
    </div>` : ''}
    <div class="path" id="path">
      ${chapters.map((ch) => {
        const shown = ch.steps;   // đã lọc step ẩn ở trên
        const ck = chapterKey(subject, ch.idx);
        const cleared = !!s.chapters?.[ck]?.cleared;
        // Khớp server: cần ít nhất 1 sao mỗi bài, không phải chỉ "đã mở".
        const doneInCh = ch.steps.every((st) => {
          const key = view.grade === 'grade9' ? `${subject}:${st.id}` : `${view.grade}:${subject}:${st.id}`;
          return (s.progress[key]?.stars || 0) > 0;
        });
        return `<div class="chapter-head"><span class="chapter-badge ${cleared ? 'is-clear' : ''}">${cleared ? '👑' : `CH.${ch.idx + 1}`}</span><span class="tiny muted">Chương ${ch.idx + 1} · ${shown.length} bài</span></div>
        ${shown.map((step) => {
          const key = view.grade === 'grade9' ? `${subject}:${step.id}` : `${view.grade}:${subject}:${step.id}`;
          const p = s.progress[key];
          // Số thứ tự tính trên DANH SÁCH HIỂN THỊ, theo ID: `chapters` được tạo từ một lần
          // map khác nên so indexOf theo tham chiếu object luôn ra -1 (lỗi "Bài 0").
          const num = numOf.get(step.id) || 0;
          const isCurrent = step.id === next.id;
          const badge = step.level === 'Dễ' ? '' : step.level === 'Khó' ? 'hard' : '';
          const rank = rankOfLevel(step.level);
          const rm = RANK_META[rank];
          const collected = hasCard(p);
          const hint = collected ? `đã nhặt thẻ ${rm.icon} — học lại vẫn có điểm` : `đúng 100% mở 1 thẻ ${rm.icon} bộ ${dropHint(rank)}`;
          return `<button class="step ${p ? 'is-done' : ''} ${collected ? 'is-collected' : ''} ${isCurrent ? 'is-current' : ''}" type="button" data-step="${step.id}" aria-label="Bài ${num}: ${esc(step.title)}${collected ? ' — đã nhặt thẻ' : ''}">
            <span class="step-dot"><span>${num}</span></span>
            <span class="step-card"><span class="row"><span class="title">${esc(step.title)}${collected ? '<span class="card-badge" title="Đã nhặt thẻ">🎴</span>' : ''}</span><span class="badge-level ${badge}">${p ? stars(p.stars) : esc(step.level)}</span></span><span class="desc">${isCurrent ? '▶ Đang học · ' : ''}${hint}</span></span>
          </button>`;
        }).join('')}
        <button class="boss ${cleared ? 'is-clear' : ''}" type="button" data-boss="${ch.idx}" ${doneInCh ? '' : 'disabled'} aria-label="Boss chương ${ch.idx + 1}">
          <span class="boss-face">${cleared ? '👑' : '🐲'}</span>
          <span class="boss-main"><b>${cleared ? 'Đã hạ boss' : 'Boss chương ' + (ch.idx + 1)}</b><small class="muted">${doneInCh ? (cleared ? 'Ôn lại để lấy sao' : 'Học hết chương rồi — thử sức!') : 'Học hết các bài trong chương để mở'}</small></span>
          <span class="boss-xp">${cleared ? '✓' : '+40✦'}</span>
        </button>`;
      }).join('')}
    </div>
    <div class="card" style="margin-top:16px"><small class="muted">Bài học theo đúng chương trình lớp 9, cập nhật năm 2026. Không có mạng vẫn đọc bài bình thường. Mỗi đề luyện được cộng điểm 5 lượt mỗi tháng (mỗi môn tối đa 3 lượt mỗi ngày, tất cả các môn tối đa 9 lượt mỗi ngày); đề thử thách 2 đề mỗi môn mỗi ngày, tất cả các môn tối đa 6 đề mỗi ngày.</small></div>`;
  $('#hero-cta').onclick = () => openStep(subject, next.id);
  if ($('#event-open')) $('#event-open').onclick = () => show('map');
  document.querySelectorAll('#screen-home [data-event]').forEach((b) => {
    b.onclick = () => location.assign(EVENT_NEWS[b.dataset.event].page);
  });
  if ($('#open-missions')) $('#open-missions').onclick = () => show('missions');
  if ($('#open-collection')) $('#open-collection').onclick = () => show('collection');
  document.querySelectorAll('[data-grade]').forEach((b) => { b.onclick = () => { view.grade = b.dataset.grade; view.quiz = null; render(); }; });
  document.querySelectorAll('[data-step]').forEach((b) => { b.onclick = () => openStep(subject, b.dataset.step); });
  document.querySelectorAll('[data-boss]').forEach((b) => { b.onclick = () => {
    const ch = chapters[Number(b.dataset.boss)];
    if (!ch) return;
    // Chỉ lấy câu trong chương trình lớp 9 — step đã gỡ khỏi lộ trình không vào boss.
    const pool = ch.steps.filter((st) => !st.hidden).flatMap((st) => st.questions).sort(() => Math.random() - 0.5);
    const questions = pool.slice(0, Math.min(8, pool.length));
    startQuiz(questions, 'boss', null, `Boss chương ${Number(b.dataset.boss) + 1}`, Number(b.dataset.boss));
  }; });
  bindPromoLinks();
  startEventCounts();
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
  const rank = rankOfLevel(step.level);
  const rm = RANK_META[rank];
  const p = getState().progress[step.key];
  const openedHere = hasCard(p);
  $('#screen-lesson').innerHTML = `
    <div class="lesson-header"><button class="icon-btn" id="back-home" type="button" aria-label="Về lộ trình">←</button><div><small class="muted">${SUBJECTS[view.subject].name} · Bài ${stepList(view.subject).findIndex((s) => s.id === step.id) + 1}</small><h2>${esc(step.title)}</h2></div></div>
    <div class="lesson-flow"><span class="on">1. Đọc</span><span>2. Luyện</span><span>3. Ăn điểm</span></div>
    <div class="card card-award"><span class="award-emoji">${rm.icon}</span><div><b>Bài ${rm.label.toLowerCase()} — đúng 100% mở 1 thẻ</b><small class="muted">Rơi thẻ bộ ${dropHint(rank)} · ${openedHere ? 'bài này bạn đã nhặt thẻ rồi ✓' : 'mở ngẫu nhiên một thẻ'}</small></div></div>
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

function startQuiz(questions, mode, stepId = null, title = '', chapterIdx = null) {
  if (!getState().token) {
    toast('Đăng ký một tên là làm bài được ngay — lưu tiến trình và nhận quà');
    show('profile');
    setTimeout(() => $('#reg-name')?.focus(), 120);
    return;
  }
  // Hết quota tính điểm hôm nay → báo trước, KHÔNG chặn cứng. Server vẫn là nơi quyết
  // (lượt vượt quota vẫn lưu tiến trình nhưng 0 điểm); modal này chỉ để user khỏi bất ngờ.
  const quotaMode = mode === 'exam' ? 'exam' : mode === 'boss' ? 'boss' : 'lesson';
  const st = getState();
  const monthLeft = quotaMode === 'lesson' ? lessonQuotaLeft(st.lessonQuota, `${view.subject}:${stepId}`, monthKey()) : null;
  const subjectLeft = quotaLeft(st.daily, quotaMode, view.subject);
  const totalLeft = quotaTotalLeft(st.daily, quotaMode);
  const outOfQuota = quotaMode === 'lesson' ? monthLeft <= 0 || subjectLeft <= 0 || totalLeft <= 0 : subjectLeft <= 0 || totalLeft <= 0;
  if (outOfQuota) {
    const key = quotaMode === 'lesson'
      ? (monthLeft <= 0 ? 'lessonQuota' : subjectLeft <= 0 ? 'lessonDaily' : 'lessonTotal')
      : quotaMode === 'exam' ? (subjectLeft <= 0 ? 'exam' : 'examTotal') : quotaMode;
    quotaModal(key, view.subject).then((go) => { if (go) launchQuiz(questions, mode, stepId, title, chapterIdx); });
    return;
  }
  launchQuiz(questions, mode, stepId, title, chapterIdx);
}

// Nội dung 4 biến thể quota. Chữ do sếp duyệt 2026-12-18 (Telegram 951667308/309/316/317).
function quotaModal(key, subject) {
  const sname = SUBJECTS[subject]?.name || 'này';
  const cfg = {
    lessonQuota: {
      title: 'Hết lượt tính điểm của bài này',
      body: `Tháng này bạn đã dùng hết 5 lượt tính điểm của bài này. Vẫn làm được để ôn tập — điểm và nhiệm vụ sẽ không cộng, sang tháng mới (ngày 1) lại có 5 lượt.`,
      cancel: 'Thôi, để sau',
    },
    lessonDaily: {
      title: 'Hết lượt tính điểm hôm nay của môn này',
      body: `Hôm nay bạn đã được tính điểm 3 lượt luyện môn ${sname}. Vẫn làm được để ôn tập — điểm và nhiệm vụ sẽ không cộng, mai lại có 3 lượt mới.`,
      cancel: 'Thôi, để mai',
    },
    exam: {
      title: 'Hết lượt tính điểm hôm nay',
      body: `Hôm nay bạn đã làm hết 2 đề ${sname} được tính điểm. Vẫn làm được để ôn luyện — điểm sẽ không cộng, mai lại có lượt mới.`,
      cancel: 'Thôi, để mai',
    },
    lessonTotal: {
      title: 'Hết lượt tính điểm hôm nay',
      body: 'Hôm nay bạn đã được tính điểm 9 lượt luyện trên tất cả các môn. Vẫn làm được để ôn tập — điểm và nhiệm vụ sẽ không cộng, mai lại có lượt mới.',
      cancel: 'Thôi, để mai',
    },
    examTotal: {
      title: 'Hết lượt tính điểm hôm nay',
      body: 'Hôm nay bạn đã làm hết 6 đề tính điểm trên tất cả các môn. Vẫn làm được để ôn luyện — điểm sẽ không cộng, mai lại có lượt mới.',
      cancel: 'Thôi, để mai',
    },
    boss: {
      title: 'Hết lượt tính điểm boss hôm nay',
      body: 'Hôm nay bạn đã được tính điểm 1 lượt boss. Vẫn chơi được để luyện — điểm sẽ không cộng, mai lại có lượt mới.',
      cancel: 'Thôi, để mai',
    },
  }[key];
  return confirmDialog({ icon: '⏳', title: cfg.title, body: cfg.body, confirm: 'Vẫn ôn tập', cancel: cfg.cancel });
}

// Ghi sự kiện UI/phiên (visibility, focus/blur, pagehide, quiz-exit, resubmit) lên server.
// Chỉ ghi thêm: bọc try/catch, không toast, không chờ, không ảnh hưởng luồng chơi.
function quizSnap() {
  const q = view.quiz;
  if (!q) return null;
  return {
    mode: q.mode, stepId: q.stepId, index: q.index, total: q.total,
    answered: q.answered ? 1 : 0, picked: q.picked == null ? null : q.picked, correct: q.correct,
    elapsedMs: q.trace && Number.isFinite(q.trace.startedAt) ? Math.max(0, Date.now() - q.trace.startedAt) : null,
    resubmits: q.resubmits || 0,
  };
}
function logUiEvent(event) {
  try {
    const s = getState();
    if (!s.endpoint || !s.token) return;
    const body = JSON.stringify({ type: 'ui-events', token: s.token, events: [{ event, quiz: quizSnap() }] });
    fetch(s.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch { /* log lỗi không được làm hỏng app */ }
}
function launchQuiz(questions, mode, stepId, title, chapterIdx) {
  if (offlineNow()) toast('⚠ Mất kết nối server — làm xong sẽ không lưu được điểm');
  view.quiz = { questions, mode, stepId, title, chapterIdx, randomExam: mode === 'exam' && title === 'Thử thách ngẫu nhiên', actionId: actionId(), index: 0, picked: null, answers: {}, correct: 0, combo: 0, total: questions.length, answered: false, done: false, gaining: false, saveError: false, resubmits: 0, trace: traceStart() };
  show(mode === 'exam' ? 'exam' : 'practice');
}

function renderQuiz() {
  const q = view.quiz;
  if (!q) return;
  const target = q.mode === 'exam' ? '#screen-exam' : '#screen-practice';
  if ($(target).hidden) { view.name = q.mode === 'exam' ? 'exam' : 'practice'; show(view.name); return; }
  if (q.done) return renderResult(target);

  const item = q.questions[q.index];
  if (!q.answered && q.trace) traceShown(q.trace, item.id);
  const letters = ['A', 'B', 'C', 'D'];
  const modeLabel = q.mode === 'exam' ? 'THI THỬ' : q.mode === 'boss' ? 'BOSS CHƯƠNG' : 'LUYỆN TẬP';
  const bossHp = q.mode === 'boss' ? Math.max(0, 100 - Math.round((q.correct / q.questions.length) * 100)) : 0;
  $(target).innerHTML = `
    <div class="lesson-header"><button class="icon-btn" id="quiz-exit" type="button" aria-label="Thoát">←</button><div><small class="muted">${modeLabel}</small><h2>${esc(q.title || (q.mode === 'exam' ? 'Thử thách' : stepList(view.subject, view.grade).find((s) => s.id === q.stepId)?.title || 'Luyện tập'))}</h2></div></div>
    ${q.mode === 'boss' ? `<div class="boss-hp"><span class="boss-hp-face">🐲</span><div class="track"><div class="fill" style="width:${bossHp}%"></div></div><span class="tiny">HP ${bossHp}%</span></div>` : ''}
    <div class="quiz-bar"><span class="tiny">Câu ${q.index + 1}/${q.questions.length}</span><div class="track"><div class="fill" style="width:${((q.index + (q.answered ? 1 : 0)) / q.questions.length) * 100}%"></div></div>${q.combo >= 2 ? `<span class="combo-badge" title="Chuỗi đúng liên tiếp">🔥 ${q.combo} liền</span>` : `<span class="tiny">✓ ${q.correct}</span>`}</div>
    ${q.saveError ? '<div class="conn-warn" role="alert">⚠ Chưa lưu được điểm. Kết nối lại rồi bấm “Lưu lại điểm”.</div>' : offlineNow() ? '<div class="conn-warn" role="status">⚠ Mất kết nối server — kết quả sẽ không được lưu.</div>' : ''}
    <article class="card">
      <p class="question-card">${esc(item.q)}</p>${q.answered ? '<div class="question-actions"><button class="copy-btn" id="copy-question" type="button" aria-label="Copy câu hỏi">⧉ Copy câu</button><button class="copy-btn" id="ask-ai" type="button" aria-label="Hỏi AI giải thích câu này">🤖 Hỏi AI</button></div>' : ''}
      <div class="choices">${item.options.map((o, i) => {
        let cls = '';
        if (q.answered) {
          if (i === item.answer) cls = 'is-correct';
          else if (i === q.picked) cls = 'is-wrong';
        } else if (q.picked === i) cls = 'is-selected';
        return `<button class="choice ${cls}" type="button" data-choice="${i}" ${q.answered ? 'disabled' : ''}><span class="letter">${letters[i]}</span><span>${esc(o)}</span></button>`;
      }).join('')}</div>
      ${q.answered ? `<div class="feedback ${q.picked === item.answer ? 'good' : 'bad'}"><b>${q.picked === item.answer ? 'Đúng rồi! ✨' : 'Chưa đúng — đọc lại nhé'}</b><span>${esc(item.why)}</span></div><button class="btn btn-block" id="next-q" type="button" style="margin-top:12px" ${q.gaining ? 'disabled' : ''}>${q.gaining ? 'Đang lưu điểm...' : q.index === q.questions.length - 1 ? (q.mode === 'boss' ? 'Tính kết quả boss →' : 'Xem kết quả →') : 'Câu tiếp →'}</button>` : `<button class="btn btn-block" id="check-answer" type="button" style="margin-top:14px" ${q.picked === null ? 'disabled' : ''}>Kiểm tra</button>`}
    </article>`;
  const exitTo = q.mode === 'exam' ? 'exam' : q.mode === 'boss' ? 'home' : 'practice';
  $('#quiz-exit').onclick = () => { logUiEvent('quiz-exit'); view.quiz = null; show(exitTo); };
  if ($('#copy-question')) $('#copy-question').onclick = () => copyQuestion(item, q.answered);
  if ($('#ask-ai')) $('#ask-ai').onclick = () => askAI(item);
  document.querySelectorAll('[data-choice]').forEach((b) => { b.onclick = () => { q.picked = Number(b.dataset.choice); if (q.trace) tracePick(q.trace, item.id, q.picked); render(); }; });
  if ($('#check-answer')) $('#check-answer').onclick = () => {
    q.answered = true;
    if (q.trace) traceAnswer(q.trace, item.id);
    q.answers[item.id] = q.picked;
    if (q.picked === item.answer) { q.correct++; q.combo++; } else q.combo = 0;
    render();
  };
  if ($('#next-q')) $('#next-q').onclick = () => {
    if (q.index === q.questions.length - 1) { q.done = true; submitQuiz(q); }
    else { q.index++; q.picked = null; q.answered = false; render(); }
  };
}

// Câu khích lệ khi làm xong bài. Xoay vòng cả bộ rồi mới lặp lại (xáo trộn túi),
// nên câu vừa hiện không bao giờ hiện lại ngay lần sau.
const CHEER_GAINED = [
  'Điểm vào ví rồi — chăm thế này sớm mở được quà to!',
  'Làm đúng là thấy điểm lên, sướng thật!',
  'Bài này bạn xử lý gọn ghẽ!',
  'Cứ đà này thì quà xịn không xa đâu!',
  'Học một bài, lời một ít điểm — quá hời!',
  'Tay nghề đang lên thấy rõ!',
  'Điểm cộng rồi, nghỉ xíu rồi chiến bài tiếp nhé!',
  'Làm bài đúng kiểu nhà vô địch!',
  'Càng học càng lời — cứ thế phát huy!',
  'Một bài nữa vào bộ sưu tập nỗ lực!',
];
const CHEER_PLAIN = [
  'Làm xong là giỏi rồi — điểm sẽ tới ở lượt sau!',
  'Học đều mới lên tay, cố thêm chút nữa nhé!',
  'Sai vài câu là chuyện thường, quan trọng là đã làm!',
  'Hôm nay chưa lời, mai chắc chắn khác!',
  'Đọc lại phần giải thích, lần sau chắc ăn hơn!',
  'Kiên trì là chìa khoá — bạn đang đi đúng đường!',
  'Mỗi lần làm là một lần nhớ lâu hơn!',
  'Chậm mà chắc, cứ học đều là được!',
  'Cố lên, điểm đang đợi bạn ở bài tới!',
  'Không sao đâu, làm lại là khác ngay!',
];
function makeRotator(lines) {
  let bag = [];
  let last = '';
  return () => {
    if (!bag.length) {
      bag = [...lines];
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[0] === last && bag.length > 1) [bag[0], bag[1]] = [bag[1], bag[0]];
    }
    last = bag.shift();
    return last;
  };
}
const nextCheerGained = makeRotator(CHEER_GAINED);
const nextCheerPlain = makeRotator(CHEER_PLAIN);

// Hiệu ứng kết quả bài: 2 mức. Có điểm -> chúc mừng rõ; không -> khích lệ nhẹ.
function resultConfetti(kind) {
  if (!window.confetti?.create || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let canvas = $('#fx-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'fx-canvas'; canvas.className = 'fx-canvas'; canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
  }
  const c = window.confetti.create(canvas, { resize: true, useWorker: false });
  const base = { colors: CONFETTI_COLORS, disableForReducedMotion: true, decay: 0.945, ticks: 600 };
  if (kind === 'big') {
    c({ ...base, particleCount: 130, spread: 68, angle: 60, origin: { x: 0.04, y: 1 }, startVelocity: 44, gravity: 0.42 });
    c({ ...base, particleCount: 130, spread: 68, angle: 120, origin: { x: 0.96, y: 1 }, startVelocity: 44, gravity: 0.42 });
    setTimeout(() => c({ ...base, particleCount: 55, spread: 100, origin: { x: 0.5, y: -0.05 }, startVelocity: 12, gravity: 0.3, drift: 1.1, ticks: 700 }), 260);
  } else {
    // Nhẹ: một chùm nhỏ từ đáy, rơi chậm, không pháo hai bên.
    c({ ...base, particleCount: 24, spread: 55, origin: { x: 0.5, y: 0.96 }, startVelocity: 24, gravity: 0.34, scalar: 0.85, ticks: 420 });
  }
}

async function submitQuiz(q) {
  if (q.gaining) return;
  const action = q.mode === 'boss'
    ? { type: 'boss', subject: view.subject, chapterIdx: q.chapterIdx, answers: q.answers }
    : q.mode === 'exam'
      ? { type: 'exam', subject: view.subject, answers: q.answers }
      : { type: 'complete', subject: view.subject, stepId: q.stepId, answers: q.answers };
  action.times = traceTimes(q.trace);
  if (q.trace) action.startedAt = q.trace.startedAt;
  action.source = 'api:app';
  q.gaining = true;
  q.saveError = false;
  render();
  try {
    const res = await api('action', { action, actionId: q.actionId });
    q.gained = res.gained;
    q.correct = res.correct ?? 0;
    q.total = res.total ?? q.questions.length;
    q.limited = !!res.limited;
    q.limitReason = res.limitReason || '';
    q.combo = res.combo || 1;
    q.maxStreak = res.maxStreak || 0;
    q.boss = res.boss || null;
    q.card = res.card || null;
    if (res.card) celebrate({ opened: { icon: res.card.emoji, name: `Thẻ ${res.card.name}!` }, cardDrop: res.card, boxCost: 0, xp: res.state?.xp });
    applyServer(res);
    stateRevision++;
    await saveState();
    renderStats();
    const comboMsg = (res.combo || 1) > 1 ? ` · combo x${res.combo}` : '';
    const gained = Number(res.gained) || 0;
    q.cheer = gained > 0 ? nextCheerGained() : nextCheerPlain();
    q.cheerKind = gained > 0 ? 'big' : 'soft';
    const limitText = {
      lessonQuota: 'Bài này đã đủ 5 lượt tính điểm tháng này. Vẫn lưu tiến trình nhé',
      lessonDaily: 'Môn này đã đủ 3 lượt luyện tính điểm hôm nay. Vẫn lưu tiến trình nhé',
      lessonTotal: 'Hôm nay đã đủ 9 lượt luyện tính điểm trên tất cả các môn. Vẫn lưu tiến trình nhé',
      examSlots: 'Môn này đã đủ 2 đề tính điểm hôm nay. Vẫn lưu tiến trình nhé',
      examTotal: 'Hôm nay đã đủ 6 đề tính điểm trên tất cả các môn. Vẫn lưu tiến trình nhé',
      bossSlots: 'Hôm nay đã tính điểm 1 lượt boss rồi. Vẫn lưu tiến trình nhé',
    }[res.limitReason] || 'Đã hết lượt tính điểm. Vẫn lưu tiến trình nhé';
    toast(res.duplicate ? 'Điểm đã được lưu trước đó ✓' : res.limited ? limitText : `+${res.gained} điểm ✦${comboMsg}`);
    if (res.streakGain) {
      const sg = res.streakGain;
      if (sg.awarded) toast(`🔥 Giữ được chuỗi ngày học! Đủ ${sg.req}/${sg.req} đề hợp lệ hôm nay ✓`);
      else if (!sg.duplicate && sg.valid <= sg.req) toast(`✅ Đề hợp lệ cho streak: ${sg.valid}/${sg.req}${sg.valid < sg.req ? ` — cần thêm ${sg.req - sg.valid} đề đúng ≥90% nữa` : ''}`);
    }
  } catch (err) {
    q.saveError = true;
    toast(`Chưa lưu được: ${err.message}. Bấm “Lưu lại điểm” khi có mạng.`);
  } finally { q.gaining = false; render(); }
}

function renderResult(target) {
  const q = view.quiz;
  // Đang chờ server chấm điểm: hiện trạng thái chờ thay vì một kết quả 0 điểm sai.
  if (q.gaining) {
    $(target).innerHTML = `
      <div class="card result-hero is-scoring">
        <div class="star scoring-star" aria-hidden="true">✦</div>
        <div class="big-score">Đang tính…</div>
        <p class="muted"><span class="spinner" aria-hidden="true"></span> Server đang chấm điểm bài của bạn</p>
      </div>`;
    return;
  }
  const pct = Math.round((q.correct / q.total) * 100);
  // saveError: chưa có phản hồi server -> không biết boss nào thắng, đừng phán bừa.
  const bossWin = q.saveError ? null : q.mode === 'boss' ? q.boss?.cleared : false;
  const hero = q.mode === 'boss' ? (bossWin === null ? '⏳' : bossWin ? '🏆' : '😤') : pct >= 80 ? '🏆' : pct >= 50 ? '💪' : '🌱';
  const drawn = q.card || null;
  const rankMeta = drawn ? RANK_META[drawn.rank] : null;
  $(target).innerHTML = `
    <div class="card result-hero ${q.mode === 'boss' ? 'is-boss' : ''}"><div class="star">${hero}</div><div class="big-score">${pct}%</div><p class="muted">${q.correct}/${q.total} câu đúng · ${q.saveError ? '<b style="color:#B4261F">chưa lưu điểm</b>' : `+${q.gained || 0} điểm ✦`}${q.limited ? ` · ${{
        lessonQuota: 'hết 5 lượt tính điểm tháng này',
        lessonDaily: 'hết 3 lượt luyện tính điểm hôm nay',
        lessonTotal: 'hết 9 lượt luyện tính điểm hôm nay (mọi môn)',
        examSlots: 'hết 2 đề tính điểm môn này',
        examTotal: 'hết 6 đề tính điểm hôm nay (mọi môn)',
        bossSlots: 'hết lượt tính điểm boss hôm nay',
      }[q.limitReason] || 'hết lượt tính điểm'}` : ''}</p>
      ${q.maxStreak >= 3 ? `<p class="combo-line">🔥 Chuỗi đúng dài nhất: ${q.maxStreak} câu${q.combo > 1 ? ` · thưởng combo x${q.combo}` : ''}</p>` : ''}
      ${q.cheer ? `<p class="result-cheer ${q.cheerKind === 'big' ? 'is-big' : 'is-soft'}">${esc(q.cheer)}</p>` : ''}
      ${q.mode === 'boss' ? `<p class="boss-verdict">${bossWin === null ? 'Chưa xác nhận được — lưu lại điểm để biết kết quả.' : bossWin ? (q.boss?.firstClear ? `🐲 Hạ gục boss chương! Thưởng +${q.boss.bonus} ✦` : '🐲 Hạ gục boss lần nữa! Lần này chỉ để luyện tay — thưởng chỉ có ở lần đầu.') : 'Boss vẫn còn đó — cần đúng từ 80% để hạ gục. Học thêm rồi quay lại nhé!'}</p>` : ''}
      ${drawn ? `<p class="card-drop">${drawn.emoji} Mở thẻ "${esc(drawn.name)}" · bộ ${drawn.themeIcon} ${esc(drawn.themeTitle)}${drawn.isNew ? ' · thẻ mới!' : ' · thẻ trùng'}</p>` : ''}
      ${q.mode === 'practice' && !drawn && q.stepId && hasCard(getState().progress[`${view.subject}:${q.stepId}`]) ? '<p class="tiny muted">🎴 Bài này đã nhặt thẻ rồi — học lại vẫn cộng điểm luyện.</p>' : ''}
    </div>
    ${q.saveError ? '<div class="conn-warn" role="alert">⚠ Mất kết nối server nên điểm chưa được lưu. Kết nối lại rồi bấm “Lưu lại điểm”.</div>' : ''}
    <div style="display:grid;gap:10px;margin-top:12px">
      ${q.saveError ? '<button class="btn btn-block" id="retry-save" type="button">Lưu lại điểm</button>' : q.randomExam ? '' : '<button class="btn btn-block" id="redo" type="button">Làm lại lần nữa</button>'}
      <button class="btn btn-ghost btn-block" id="back" type="button">${q.mode === 'exam' ? 'Về trang thử thách' : q.mode === 'boss' ? 'Về lộ trình' : 'Về trang luyện tập'}</button>
    </div>`;
  if ($('#retry-save')) $('#retry-save').onclick = () => { q.resubmits = (q.resubmits || 0) + 1; logUiEvent('quiz-resubmit'); submitQuiz(q); };
  if ($('#redo') && !q.randomExam) $('#redo').onclick = () => startQuiz(q.questions, q.mode, q.stepId, q.title, q.chapterIdx);
  $('#back').onclick = () => { view.quiz = null; show(q.mode === 'exam' ? 'exam' : q.mode === 'boss' ? 'home' : 'practice'); };
  // Hiệu ứng chúc mừng chỉ chạy một lần cho mỗi lượt chấm (render lại do scroll/resize không bắn lại).
  if (q.cheerKind && !q.fxDone && !q.saveError) {
    q.fxDone = true;
    resultConfetti(q.cheerKind);
    if (q.cheerKind === 'big' && navigator.vibrate) navigator.vibrate([16, 40, 16]);
  }
}

function renderPractice() {
  if (view.quiz && view.quiz.mode !== 'exam') return renderQuiz();
  const list = stepList(view.subject, view.grade);
  $('#screen-practice').innerHTML = `
    <div class="section-head"><div><h2>Luyện theo chuyên đề</h2><p>Chọn bài bạn muốn ôn lại, làm xong là có điểm</p></div></div>
    ${list.map((step) => {
      const p = getState().progress[step.key];
      const rank = rankOfLevel(step.level);
      const rm = RANK_META[rank];
      const collected = hasCard(p);
      const cardHint = collected ? `Đã nhặt thẻ ${rm.icon}` : `Đúng 100% mở thẻ ${rm.icon}`;
      return `<button class="step ${collected ? 'is-collected' : ''}" type="button" data-practice="${step.id}"><span class="step-dot">${esc(step.emoji)}</span><span class="step-card"><span class="row"><span class="title">${esc(step.title)}${collected ? '<span class="card-badge" title="Đã nhặt thẻ">🎴</span>' : ''}</span><span class="badge-level">${step.questions.length} câu</span></span><span class="desc">${p ? stars(p.stars) + ' · ' : ''}${cardHint} · bộ ${dropHint(rank)}</span></span></button>`;
    }).join('')}`;
  document.querySelectorAll('[data-practice]').forEach((b) => { b.onclick = () => {
    const step = list.find((s) => s.id === b.dataset.practice);
    startQuiz(step.questions, 'practice', step.serverId);
  }; });
}

function renderExam() {
  if (view.quiz?.mode === 'exam') return renderQuiz();
  const s = getState();
  // Màn thử thách có môn RIÊNG, không ăn theo môn đang chọn ở Lộ trình.
  const examSubject = SUBJECTS[view.examSubject] ? view.examSubject : 'math';
  // Quota tính điểm: hiện ngay cạnh nút để user biết trước, không bấm xong mới biết.
  const exLeft = quotaLeft(s.daily, 'exam', examSubject);
  const exTotalLeft = quotaTotalLeft(s.daily, 'exam');
  const exQuotaLine = exLeft <= 0
    ? `Hết lượt tính điểm môn ${esc(SUBJECTS[examSubject].name)} hôm nay — vẫn làm được, không cộng điểm`
    : exTotalLeft <= 0
      ? `Hết 6 đề tính điểm hôm nay trên tất cả các môn — vẫn làm được, không cộng điểm`
      : `Còn ${exLeft}/2 lượt tính điểm môn ${esc(SUBJECTS[examSubject].name)} hôm nay · cả ngày còn ${exTotalLeft}/6 đề`;
  $('#screen-exam').innerHTML = `
    <div class="section-head"><div><h2>Thử thách</h2><p>Thử sức với đề 10 câu ngẫu nhiên · mỗi câu đúng được 2 ✦. Làm nhiều cho quen tay, đây là đề luyện chứ không phải thi thật đâu nhé.</p></div></div>
    <div class="card subject-echo"><span class="se-emoji" aria-hidden="true">${SUBJECTS[examSubject].emoji}</span><span class="se-copy"><b>Đang thử thách môn ${esc(SUBJECTS[examSubject].name)}</b><small>Đổi môn ở nút trên cùng bên phải</small></span><button class="btn btn-ghost" id="exam-change-subject" type="button">Đổi</button></div>
    <div class="card"><h3>${SUBJECTS[examSubject].emoji} ${SUBJECTS[examSubject].name} · đề 10 câu, mỗi lần một khác</h3><p class="muted" style="margin:8px 0 14px">Câu hỏi rải đều các chuyên đề lớp 9, làm riết là thấy quen.</p><button class="btn btn-block" id="start-exam" type="button">Bắt đầu →</button><p class="tiny muted" style="margin-top:12px" id="exam-quota">${exQuotaLine}</p><p class="tiny muted" style="margin-top:6px">Đề luyện trắc nghiệm ngắn để nhớ kiến thức nhanh và kiếm điểm — không phải đề kiểm tra thật.</p></div>
    <div class="section-head" style="margin-top:22px"><div><h3>Lần chơi gần đây</h3></div></div>
    <div class="history-list">${s.history.length ? s.history.slice(0, 8).map((h) => `<div class="history-row"><span>${SUBJECTS[h.subject]?.name || h.subject} · ${new Date(h.at).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</span><b>${h.score}%</b></div>`).join('') : '<div class="card muted">Chưa thi lần nào. Bấm “Bắt đầu” để thử sức xem sao!</div>'}</div>`;
  document.querySelectorAll('[data-exam-subject]').forEach((b) => { b.onclick = () => { view.examSubject = b.dataset.examSubject; view.quiz = null; render(); }; });
  if ($('#exam-change-subject')) $('#exam-change-subject').onclick = (e) => { e.stopPropagation(); toggleSubjectMenu(); };
  $('#start-exam').onclick = async () => {
    view.subject = examSubject; // bài thi chấm theo môn đang chọn ở đây
    const subject = examSubject;
    const button = $('#start-exam');
    button.disabled = true;
    try { startQuiz(await fetchExam(subject), 'exam', null, 'Thử thách ngẫu nhiên'); }
    catch (err) { toast(err.message); }
    finally { if (button.isConnected) button.disabled = false; }
  };
}

function myGifts(s) {
  const all = s.redemptions || [];
  const pending = all.filter((r) => !r.fulfilled && !r.sold).length;
  const done = all.filter((r) => r.fulfilled).length;
  return `<button class="card gifts-link" type="button" id="open-gifts">
    <span class="gifts-link-ico">🛍️</span>
    <span class="gifts-link-main"><b>Giỏ quà của tôi</b><small class="muted">${pending} đang tới · ${done} đã nhận</small></span>
    <span class="gifts-link-arrow" aria-hidden="true">›</span>
  </button>`;
}

// Gắn nút "bán lại" cho mọi [data-sell] trên màn hiện tại (dùng chung cho giỏ quà + đổi quà).
function wireSellButtons(state) {
  document.querySelectorAll('[data-sell]').forEach((b) => { b.onclick = async () => {
    if (selling) return;
    const rid = b.dataset.sell;
    const order = [...(getState().redemptions || []), ...(state.redemptions || [])].find((r) => r.rid === rid);
    if (!order) return;
    selling = true;
    const refund = Math.max(1, Math.round((Number(order.cost) || 0) * 0.6));
    let ok = false;
    try {
      ok = await confirmDialog({
        icon: '🔄',
        title: `Bán lại ${esc(order.icon || '🎁')} ${esc(order.name || 'quà')}?`,
        body: `Bạn nhận lại <b>${refund} ✦</b> (60% giá ${Number(order.cost) || 0} ✦). Huỷ đơn này để đổi món khác?`,
        confirm: `Bán lại +${refund}✦`,
        tone: 'muted',
      });
    } catch { ok = false; }
    if (!ok) { selling = false; return; }
    b.disabled = true;
    try {
      const res = await api('action', { action: { type: 'sell', rid }, actionId: actionId() });
      applyServer(res); stateRevision++; await saveState(); renderStats(); render();
      toast(`🔄 Đã bán lại, nhận +${res.gained} ✦`);
    } catch (err) { toast(`Chưa bán được: ${err.message}`); render(); }
    finally { selling = false; }
  }; });
}

function renderGifts() {
  const s = getState();
  const all = [...(s.redemptions || [])].sort((a, b) => b.at - a.at);
  const pending = all.filter((r) => !r.fulfilled && !r.sold);
  const done = all.filter((r) => r.fulfilled);
  const sold = all.filter((r) => r.sold && !r.fulfilled);
  // Sếp chốt 2026-12-16: quà miễn phí (cost 0, từ event) bán lại 30% giá niêm yết danh mục; đơn thường 60%.
  // Sếp chốt 951667237: quà mở từ hộp bí ẩn (boxCost) cũng 30% giá niêm yết món.
  const refundFor = (r) => {
    if (r.boxCost || !(Number(r.cost) > 0)) {
      const cat = catalogReward(r.rewardId);
      const base = Number(cat?.cost) || Number(r.cost) || 0;
      return base > 0 ? Math.max(1, Math.round(base * 0.3)) : 0;
    }
    return Math.max(1, Math.round(Number(r.cost) * 0.6));
  };
  const card = (r) => {
    const canSell = !r.fulfilled && !r.sold;
    const tag = r.fulfilled ? '<span class="gift-tag is-done">✅ Đã nhận</span>'
      : r.sold ? '<span class="gift-tag is-sold">🔄 Đã bán</span>'
        : '<span class="gift-tag is-pending">🚚 Đang tới</span>';
    return `<div class="gift-card ${r.sold ? 'is-sold' : ''}">
      <span class="gift-icon">${esc(r.icon || '🎁')}</span>
      <div class="gift-info"><b>${esc(r.name || 'Quà')}</b><small class="muted">${new Date(r.at).toLocaleDateString('vi-VN')} · ${Number(r.cost) || 0} ✦${r.refund ? ` · hoàn ${r.refund} ✦` : ''}</small>${tag}</div>
      ${canSell ? `<button class="gift-sell" type="button" data-sell="${esc(r.rid)}" aria-label="Bán lại lấy ${refundFor(r)} điểm">🔄 Bán +${refundFor(r)}✦</button>` : ''}
    </div>`;
  };
  const section = (title, list, empty) => `<div class="section-head"><div><h2>${title}</h2></div></div>${list.length ? `<div class="gift-grid">${list.map(card).join('')}</div>` : `<div class="card muted">${empty}</div>`}`;
  $('#screen-gifts').innerHTML = `
    <div class="hero-quest" style="padding:16px"><div class="eyebrow">GIỎ QUÀ CỦA BẠN</div><h1>🛍️ ${all.length} đơn</h1><p>Quà đổi bằng điểm. Đổi nhầm thì bán lại lấy 60% điểm ngay trong đây.</p>
      <button class="btn btn-light" id="gifts-to-shop" type="button" style="margin-top:12px">🎁 Đi đổi quà</button></div>
    <button class="card collection-card collection-teaser" type="button" id="gifts-to-collection">
      <div class="collection-head"><span class="missions-title">🎴 Bộ sưu tập thẻ</span><span class="collection-count">${collectionProgress()} ›</span></div>
      <span class="teaser-more">Xem thẻ đã mở, tiến độ từng bộ và đổi thưởng đủ bộ ›</span>
    </button>
    ${section('🚚 Đang trên đường tới', pending, 'Không có quà nào đang tới. Đổi món mới đi nào!')}
    ${done.length ? section('✅ Đã nhận', done, '') : ''}
    ${sold.length ? section('🔄 Đã bán lại', sold, '') : ''}`;
  $('#gifts-to-shop').onclick = () => show('rewards');
  const colBtn = $('#gifts-to-collection');
  if (colBtn) colBtn.onclick = () => show('collection');
  wireSellButtons(s);
}

// Thông báo "danh mục quà vừa cập nhật" — chỉ popup, số điểm không đổi.
// Trả Promise<boolean>: user có muốn xem danh sách quà không.
function shopNewsDialog() {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'confirm-modal';
    dlg.innerHTML = `
      <div class="confirm-ico">🎁</div>
      <h3 class="confirm-title">Quà mới vừa cập bến!</h3>
      <p class="confirm-body">Danh mục quà vừa được làm mới. Ghé xem có gì hay nhé!</p>
      <div class="confirm-actions">
        <button class="btn btn-ghost" type="button" data-act="cancel">Để sau</button>
        <button class="btn" type="button" data-act="ok">Xem quà ngay</button>
      </div>`;
    const done = (v) => { resolve(v); dlg.close(); dlg.remove(); };
    dlg.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok') done(true);
      else if (act === 'cancel' || e.target === dlg) done(false);
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
    document.body.appendChild(dlg);
    dlg.showModal();
    dlg.querySelector('[data-act="ok"]')?.focus();
  });
}

// Quà tối thượng: modal mở mảnh ghép khi vừa nhận nhiệm vụ tháng (mảnh mới pop + glow).
function ultraPieceDialog(n) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'ug-modal';
    const s = getState();
    const done = n >= ULTRA_PIECES;
    const revealed = s.rewards.find((r) => r && r.ultra && r.masked !== true);
    const title = done ? (revealed ? `Quà tối thượng: ${esc(revealed.name)}` : 'Quà tối thượng đã lộ diện') : 'Quà tối thượng bí ẩn';
    dlg.innerHTML = `
      <div class="ug-eyebrow">✦ MẢNH GHÉP ${n}/5 ✦</div>
      ${ultraMosaic(n, { compact: true, fresh: n, sfx: `modal${n}`, pieces: s.ultraArt })}
      <div class="ug-title${done ? '' : ' is-secret'}">${title}</div>
      <div class="ug-sub">${done ? 'Đủ 5/5 mảnh! Quà tối thượng đã lộ diện.' : `Đã mở mảnh ${n}/5. Còn ${ULTRA_PIECES - n} mảnh nữa để lộ diện quà tối thượng.`}</div>
      <button class="ug-btn" type="button" data-act="ok">${done ? 'Xem quà tối thượng' : `Xem mảnh ${n}/5`}</button>`;
    const finish = (goRewards) => { resolve(goRewards); dlg.close(); dlg.remove(); };
    dlg.addEventListener('click', (e) => {
      if (e.target.closest('[data-act]')) finish(true);
      else if (e.target === dlg) finish(false);
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); finish(false); });
    document.body.appendChild(dlg);
    dlg.showModal();
    dlg.querySelector('[data-act="ok"]')?.focus();
  });
}

// Mời đăng ký sau 20 giây dùng app (chỉ user chưa có tài khoản và chưa tắt lần nào).
// Trả Promise<'register'|'later'|'dismiss'>.
function registerDialog() {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'confirm-modal';
    dlg.innerHTML = `
      <div class="confirm-ico">✨</div>
      <h3 class="confirm-title">Giữ lại thành quả của bạn</h3>
      <p class="confirm-body">Bạn đang học ở chế độ khách — đóng app là mất hết. Đặt một tên riêng là xong, không cần mã, không cần chờ duyệt:</p>
      <div class="register-perks">
        <div class="settings-row"><span>💾 Điểm và bài đã học được <b>lưu lại</b></span></div>
        <div class="settings-row"><span>📱 Đổi máy, mở lại vẫn còn nguyên tiến trình</span></div>
        <div class="settings-row"><span>🎁 Mở khoá <b>đổi quà thật</b> bằng điểm kiếm được</span></div>
        <div class="settings-row"><span>🔥 Giữ chuỗi ngày học và các cấp chăm chỉ</span></div>
      </div>
      <div class="confirm-actions">
        <button class="btn btn-ghost" type="button" data-act="later">Để sau</button>
        <button class="btn" type="button" data-act="ok">Lưu ngay</button>
      </div>`;
    const done = (v) => { resolve(v); dlg.close(); dlg.remove(); };
    dlg.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok') done('register');
      else if (act === 'later') done('later');
      else if (e.target === dlg) done('dismiss'); // bấm nền / Esc = để sau
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); done('dismiss'); });
    document.body.appendChild(dlg);
    dlg.showModal();
    dlg.querySelector('[data-act="ok"]')?.focus();
  });
}

// Bật sau 20 giây. Tắt ("Để sau") thì lần mở app sau vẫn hỏi lại, nhưng không hiện lại
// trong cùng phiên.
function scheduleRegisterPrompt() {
  const s = getState();
  if (s.token || s.regPrompted || !s.endpoint) return;
  setTimeout(async () => {
    if (getState().token || getState().regPrompted) return;
    if (document.querySelector('dialog[open]')) return; // đang có modal khác thì bỏ qua lượt này
    // Tour lần đầu đang chạy thì nhường lượt: hai lớp phủ chồng nhau là rối.
    if (document.documentElement.classList.contains('tour-open')) { scheduleRegisterPrompt(); return; }
    const pick = await registerDialog();
    if (pick === 'register') {
      getState().regPrompted = true;
      saveState();
      show('profile');
      setTimeout(() => $('#reg-name')?.focus(), 120);
    }
  }, 20 * 1000);
}

// Server đổi danh mục quà -> bật popup MỘT lần cho mỗi user: server chỉ trả `shopNew`
// khi user chưa xem bản `shopV` đó, và lưu đã-xem theo tài khoản (không phải theo máy).
async function checkShopNews() {
  const s = getState();
  const news = s.shopNew;
  // Chỉ báo khi server trả shopNew (push quà mới từ backlog) và bản này chưa báo.
  if (!news || !news.version || s.shopNewV === s.shopSeenV) return;
  // Đánh dấu ngay để lần hydrate sau không bật lại khi mạng đứt.
  s.shopSeenV = news.version;
  s.shopNew = null;
  saveState();
  api('action', { action: { type: 'ackShop', version: news.version }, actionId: actionId() }).catch(() => {});
  const go = await shopNewsDialog();
  if (go) show('rewards');
}

// Đếm ngược tới hết khuyến mãi: ≥ 1 ngày "2d 05:30", ≥ 1 giờ "4:25:10", dưới giờ "25:10".
function promoCountdown(endsAt, now = Date.now()) {
  const left = Math.max(0, endsAt - now);
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p2 = (n) => String(n).padStart(2, '0');
  if (d > 0) return `${d}d ${p2(h)}:${p2(m)}`;
  if (h > 0) return `${h}:${p2(m)}:${p2(sec)}`;
  return `${p2(m)}:${p2(sec)}`;
}

// ===== Chương trình khuyến mãi (nhiều chương trình song song) =====
// Danh sách đang chạy, lọc hạn ngay tại máy để countdown tự tắt đúng giây.
function runningPromos() {
  const s = getState();
  const now = Date.now();
  const list = Array.isArray(s.promotions) ? s.promotions : [];
  return list.filter((p) => p && p.percent > 0 && p.endsAt > now).sort((a, b) => b.endsAt - a.endsAt);
}

// Cuộn mượt: Chrome 51 không có scrollIntoView({behavior:'smooth'}). Tự nội suy bằng
// requestAnimationFrame; máy tắt hiệu ứng chuyển động thì nhảy thẳng.
function smoothScrollTo(top) {
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || typeof requestAnimationFrame !== 'function') { window.scrollTo(0, top); return; }
  const startY = window.pageYOffset || document.documentElement.scrollTop || 0;
  const dist = top - startY;
  const dur = Math.min(700, Math.max(260, Math.abs(dist) * 0.5));
  const t0 = Date.now();
  const ease = (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t);
  const step = () => {
    const t = Math.min(1, (Date.now() - t0) / dur);
    window.scrollTo(0, Math.round(startY + dist * ease(t)));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Nhấp nháy 1 món 3 lần (zoom in/out). Dùng class + transition, không Web Animations API.
function pulseReward(id) {
  const el = document.querySelector(`.reward-card[data-reward-id="${String(id).replace(/"/g, '')}"], .ug-card[data-reward-id="${String(id).replace(/"/g, '')}"]`);
  if (!el) return;
  const top = el.getBoundingClientRect().top + (window.pageYOffset || 0) - 90;
  smoothScrollTo(Math.max(0, top));
  setTimeout(() => {
    el.classList.add('is-pulsing');
    let n = 0;
    const tick = setInterval(() => {
      n++;
      el.classList.toggle('is-pulse-on');
      if (n >= 6) { clearInterval(tick); el.classList.remove('is-pulsing', 'is-pulse-on'); }
    }, 320);
  }, 620);
}

// Mở màn Quà rồi chỉ tới món của chương trình. Nhiều món thì chỉ tới món đầu.
async function openPromotion(promo) {
  show('rewards');
  // Vào màn Quà ngay (không bắt user chờ), nhưng nạp giá mới song song rồi vẽ lại + cuộn.
  await refreshShop();
  const ids = (promo && promo.ids) || [];
  if (!ids.length) return;
  setTimeout(() => pulseReward(ids[0]), 60);
}

// Nút nổi: 1 chương trình -> % + đếm ngược; nhiều -> số lượng.
let promoTick = 0;
function paintPromoFab() {
  const running = runningPromos();
  let el = $('#promo-fab');
  if (!running.length) {
    if (el) el.remove();
    clearInterval(promoTick); promoTick = 0;
    return;
  }
  if (!el) {
    el = document.createElement('button');
    el.id = 'promo-fab'; el.className = 'promo-fab'; el.type = 'button';
    el.addEventListener('click', () => openPromosScreen());
    document.body.appendChild(el);
  }
  if (running.length === 1) {
    const p = running[0];
    const left = promoCountdown(p.endsAt);
    el.innerHTML = `<span class="promo-fab-icon" aria-hidden="true">🏷️</span><span class="promo-fab-body"><b>−${p.percent}%</b><small>${left}</small></span>`;
    el.setAttribute('aria-label', `Khuyến mãi giảm ${p.percent}%, còn ${left}`);
  } else {
    el.innerHTML = `<span class="promo-fab-icon" aria-hidden="true">🏷️</span><span class="promo-fab-body"><b>${running.length} ưu đãi</b><small>xem ngay</small></span>`;
    el.setAttribute('aria-label', `Đang có ${running.length} chương trình khuyến mãi`);
  }
  if (!promoTick) promoTick = setInterval(paintPromoFab, 1000);
}

// ---------- Minigame: màn danh sách + nút nổi mở màn ----------
// Lịch mở do server quyết (POST /minigames), client chỉ hiển thị. Ngoài lịch vẫn liệt kê,
// nút disable + lý do; server cũng chặn ở /chain nên không thể lách bằng cách gọi thẳng.
let miniData = null;
let miniCards = 0;
let miniLoadedAt = 0;
async function loadMinigames() {
  const endpoint = getState().endpoint;
  if (!endpoint) return null;
  try {
    const res = await fetch(`${endpoint}/minigames`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: getState().token }),
    });
    const data = await res.json();
    if (data && data.ok) { miniData = data.games; miniCards = Number(data.cards) || 0; miniLoadedAt = Date.now(); }
  } catch { /* mất mạng: giữ dữ liệu cũ, màn vẫn vẽ được */ }
  return miniData;
}

// POST tới /mini hoặc /chain: dùng chung cho nút "Dùng 1 thẻ" trong màn danh sách.
async function miniPost(path, payload) {
  const endpoint = getState().endpoint;
  try {
    const res = await fetch(`${endpoint}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, token: getState().token }),
    });
    return await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  } catch { return { ok: false, error: 'Không kết nối được server' }; }
}

// Số lượt còn lại do server tính (đã gồm lượt admin tặng). Lượt đã trừ lúc bắt đầu chơi,
// thắng hay thua đều trừ — nên chỉ cần đọc lại /minigames, không tự trừ ở client.
function turnsLabel(n) {
  return n > 0 ? `Còn ${n} lượt hôm nay` : 'Hết lượt hôm nay';
}

// Trang chơi của từng game. Game mới thêm dòng ở đây — không rải if khắp nơi.
function miniUrl(id, card) {
  const page = id === 'chain' ? './docs/word-chain.html' : id === 'algebra' ? './docs/math-algebra.html' : `./docs/mini-play.html?g=${encodeURIComponent(id)}`;
  return card ? page + (page.includes('?') ? '&' : '?') + 'card=1' : page;
}

function renderMinigames() {
  const el = $('#screen-minigames');
  const games = miniData;
  const openCount = (games || []).filter((g) => g.open).length;
  const played = (games || []).filter((g) => g.turnsLeft === 0).length;
  const head = games
    ? `${games.length} game · ${openCount} mở hôm nay${played ? ` · ${played} hết lượt` : ''}`
    : 'Đang tải…';
  el.innerHTML = `
    <div class="mini-head">
      <h2>Minigame</h2>
      <p class="muted">Mỗi game mở theo lịch riêng. Chọn một game để chơi.</p>
      <span class="mini-count">${esc(head)}</span>
      <span class="mini-cards">🎴 Thẻ bài: ${miniCards}</span>
    </div>
    ${!games ? '<div class="mini-skel" aria-hidden="true"></div>' : games.map((g) => {
      const ready = g.open && (g.turnsLeft === null || g.turnsLeft > 0);
      // Game đóng thì không hiện lượt (chưa chơi được), chỉ nói khi nào mở — tránh 3 dòng "Đóng".
      const closedWhy = g.nextOpen === 'không có lịch' ? 'Chưa đặt lịch mở' : `Mở ${g.nextOpen}`;
      return `<article class="mini-kcard ${g.open ? 'is-open' : 'is-closed'}">
        <div class="mini-kcard-top">
          <span class="mini-ico" aria-hidden="true">${esc(g.icon)}</span>
          <div class="mini-kcard-main">
            <div class="mini-kcard-name">
              <b>${esc(g.name)}</b>
              <span class="mini-badge ${g.open ? 'is-open' : 'is-closed'}">${g.open ? 'Mở hôm nay' : 'Đóng hôm nay'}</span>
            </div>
            <p class="mini-desc">${esc(g.desc)}</p>
            <div class="mini-meta">
              <span class="mini-tag">📅 ${g.schedule ? `Mở ${esc(g.schedule)}` : 'Chưa đặt lịch'}</span>
              <span class="mini-tag">🎯 ${g.daily} lượt mỗi ngày</span>
              ${g.open && g.turnsLeft != null ? `<span class="mini-tag ${g.turnsLeft > 0 ? 'is-left' : 'is-none'}">🎫 ${esc(turnsLabel(g.turnsLeft))}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="mini-kcard-foot">
          ${ready
            ? `<button class="mini-go" type="button" data-mini="${esc(g.id)}">Chơi →</button>`
            : `<button class="mini-go" type="button" disabled>${esc(g.open ? 'Hết lượt' : 'Chưa mở')}</button>
               <span class="mini-why">${esc(g.open ? 'Hết lượt hôm nay' : closedWhy)}</span>
               ${g.open && g.turnsLeft === 0 && miniCards > 0 ? `<button class="mini-go mini-cardbtn" type="button" data-minicard="${esc(g.id)}">Dùng 1 thẻ để chơi thêm</button>` : ''}`}
        </div>
      </article>`;
    }).join('')}
    ${games && games.length < 2 ? `<div class="mini-soon"><b>Sắp có game mới</b><span>Đang chuẩn bị thêm trò chơi — quay lại nhé.</span></div>` : ''}`;
  el.querySelectorAll('[data-mini]').forEach((b) => {
    const id = b.getAttribute('data-mini');
    b.onclick = () => location.assign(miniUrl(id));
  });
  // Hết lượt: đổi 1 thẻ lấy 1 lượt của đúng game đó (server kiểm lịch + trừ thẻ).
  el.querySelectorAll('[data-minicard]').forEach((b) => {
    b.onclick = async () => {
      const id = b.getAttribute('data-minicard');
      const g = (miniData || []).find((x) => x.id === id) || { name: 'game' };
      const go = await confirmDialog({
        icon: '🎴', title: 'Dùng 1 thẻ?',
        body: `Đổi 1 thẻ lấy 1 lượt ${g.name} hôm nay. Bạn còn ${miniCards} thẻ.`,
        confirm: 'Dùng thẻ', cancel: 'Để sau',
      });
      if (!go) return;
      b.disabled = true;
      try {
        const res = await miniPost(id === 'chain' ? '/chain' : '/mini', id === 'chain'
          ? { token: getState().token, op: 'start', level: 'easy', withCard: true }
          : { token: getState().token, game: id, op: 'start', level: 'easy', withCard: true });
        if (!res.ok) throw new Error(res.error || 'Chưa dùng được thẻ');
        // Server nhận rồi: sang trang chơi, lượt đã mở sẵn (vào trang sẽ resume, không trừ thêm).
        miniLoadedAt = 0;
        location.assign(miniUrl(id, true));
      } catch (err) {
        b.disabled = false;
        toast(err.message);
        loadMinigames().then(() => { if (view.name === 'minigames') renderMinigames(); });
      }
    };
  });
  // Vào lại màn này thì đọc lại số lượt (vừa chơi xong / admin vừa tặng); dữ liệu cũ vẽ ngay
  // trước để màn không nhấp nháy trống.
  if (!games || Date.now() - miniLoadedAt > 3000) {
    loadMinigames().then(() => { if (view.name === 'minigames') renderMinigames(); });
  }
}

// Nút nổi Minigame: CHỈ icon game (sếp chốt 2026-12-12). Bấm → màn danh sách minigame;
// lịch mở nằm trong danh sách, không nằm trên nút.
function paintMiniFab() {
  let el = $('#mini-fab');
  if (el) return;
  el = document.createElement('button');
  el.id = 'mini-fab'; el.className = 'mini-fab'; el.type = 'button';
  el.setAttribute('aria-label', 'Minigame');
  el.innerHTML = '<span class="mini-fab-ico" aria-hidden="true">🎮</span>';
  el.onclick = () => show('minigames');
  document.body.appendChild(el);
}

function promoDialog(promo) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'confirm-modal promo-modal';
    const pick = promo.scope === 'pick' || (promo.ids && promo.ids.length);
    dlg.innerHTML = `
      <div class="confirm-ico">🏷️</div>
      <h3 class="confirm-title">Đang có ưu đãi −${esc(promo.percent)}%!</h3>
      <p class="confirm-body">${pick ? `${(promo.ids || []).length} món quà đang` : 'Toàn bộ quà trong cửa hàng đang'} giảm ${esc(promo.percent)}%. Còn <b id="promo-dlg-left"></b> — tranh thủ đổi món bạn thích nhé!</p>
      <div class="confirm-actions">
        <button class="btn btn-ghost" type="button" data-act="cancel">Để sau</button>
        <button class="btn" type="button" data-act="ok">Xem quà ngay</button>
      </div>`;
    const left = dlg.querySelector('#promo-dlg-left');
    left.textContent = promoCountdown(promo.endsAt);
    const tick = setInterval(() => { left.textContent = promoCountdown(promo.endsAt); }, 1000);
    const done = (v) => { clearInterval(tick); resolve(v); dlg.close(); dlg.remove(); };
    dlg.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok') done(true);
      else if (act === 'cancel' || e.target === dlg) done(false);
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
    document.body.appendChild(dlg);
    dlg.showModal();
  });
}

// Event vừa được admin bật: báo 1 lần/user, đúng kiểu popup chương trình.
// Server giữ eventSeen (khoá "<loại>"); loại mới = thêm một dòng trong EVENT_NEWS.
const EVENT_NEWS = {
  treasure_land: {
    icon: '🏞️',
    title: 'Sự kiện mới: Vùng đất báu vật!',
    body: 'Sáu địa danh kỳ lạ đang mở. Giải đố để mở bí mật thật, nhặt báu vật và ghép tranh. Phần thưởng cuối vùng là bí mật — mở được mới biết.',
    screen: 'map',
  },
  winter12: {
    icon: '🎄',
    title: 'Sự kiện mới: 12 Đêm Giáng Sinh',
    body: 'Mười hai đêm, mỗi đêm một bộ câu hỏi, cùng đi vòng quanh thế giới. Xong đêm này mới mở đêm sau.',
    page: './docs/winter-12-nights.html',
  },
  sponza: {
    icon: '🏛️',
    title: 'Sự kiện mới: Ngôi Đền Không Tên',
    body: 'Một ngôi đền hoang, bốn vật phát sáng. Lại gần, giải đúng bài của mỗi vật để mở một mảnh — đủ bốn mảnh thì mở được bí mật cuối.',
    page: './docs/sponza-secret.html',
  },
  tet: {
    icon: '🧧',
    title: 'Sự kiện mới: Phiên chợ Tết',
    body: 'Chợ quê đêm 30 Tết: giải đố các gánh hàng để kiếm vàng, rồi chọn một mâm cỗ. Đủ mâm thưởng 150 điểm.',
    page: './docs/tet-market-ui.html',
  },
  fish: {
    icon: '🐟',
    title: 'Sự kiện mới: Cá Lớn Nuốt Cá Bé',
    body: 'Bốn vùng biển, mỗi vùng mười câu. Nuốt cá mang đáp án đúng để lớn lên — cá mập thì đừng chạm. Qua vùng này mới mở vùng sau.',
    page: './docs/fish-event.html',
  },
  den_hung: {
    icon: '🏮',
    title: 'Sự kiện mới: Hành Trình Lên Đền Thượng',
    body: 'Giỗ Tổ Hùng Vương: vượt 4 chặng đền lên đỉnh Nghĩa Lĩnh, trả lời câu hỏi để nhận lễ vật dâng tổ. Đủ 4 đền thưởng thêm 100 điểm.',
    page: './docs/den-hung-event.html',
  },
  chua_huong: {
    icon: '🛶',
    title: 'Sự kiện mới: Chèo Đò Suối Yến — Trẩy Hội Chùa Hương',
    body: 'Du xuân tháng Giêng: chèo đò qua 4 bến Suối Yến, trả lời câu hỏi đầu xuân để gom kỷ vật. Qua bến trước mới mở bến sau.',
    page: './docs/chua-huong-event.html',
  },
};
async function checkEventNews() {
  const s = getState();
  const seen = Array.isArray(s.eventSeen) ? s.eventSeen : [];
  // Lặp: admin có thể push nhiều event cùng lúc, mỗi event phải được báo một lần.
  for (;;) {
    const type = Object.keys(EVENT_NEWS).find((t) => eventOpen(t) && !seen.includes(t));
    if (!type) return;
    const news = EVENT_NEWS[type];
    seen.push(type);
    s.eventSeen = [...seen].slice(-30);
    saveState();
    api('action', { action: { type: 'ackEvent', eventId: type }, actionId: actionId() }).catch(() => {});
    const go = await confirmDialog({
      icon: news.icon,
      title: news.title,
      body: news.body,
      confirm: 'Khám phá ngay',
      cancel: 'Để sau',
      tone: 'event-modal',
    });
    if (!go) continue;
    if (news.page) location.assign(news.page);
    else show(news.screen);
    return;
  }
}

// Lời mời chơi minigame do admin push — server trả riêng cho CHÍNH user này trong
// /minigames (invite != null). User khác không có khoá nên không thấy gì (fail-closed).
// Đóng modal là đánh dấu đã xem; push sau đó lại tạo invite mới nên hiện lại được.
let miniInviteBusy = false;
async function checkMiniInvite(tries = 0) {
  if (miniInviteBusy) return;
  if (!getState().endpoint) return;
  // Không chồng modal: còn hộp thoại khác đang mở (hướng dẫn, quà, sự kiện) thì đợi.
  if (document.querySelector('dialog[open]') && tries < 20) { setTimeout(() => checkMiniInvite(tries + 1).catch(() => {}), 1500); return; }
  miniInviteBusy = true;
  try {
    const games = await loadMinigames();
    const game = (games || []).find((g) => g && g.invite);
    if (!game) return;
    const turns = game.turnsLeft == null ? '' : game.turnsLeft > 0 ? ` Còn ${game.turnsLeft} lượt hôm nay.` : ' Hết lượt hôm nay.';
    const sched = game.schedule ? ` Lịch mở: ${game.schedule}.` : '';
    const closedLine = game.open ? '' : ' Hôm nay game đóng — bấm “Chơi ngay” để xem lịch mở.';
    const go = await confirmDialog({
      icon: game.icon || '🎮',
      title: `Mời bạn chơi ${game.name}`,
      body: `${game.desc}${turns}${sched}${closedLine}`,
      confirm: 'Chơi ngay',
      cancel: 'Để sau',
      tone: 'event-modal',
    });
    // Ack SAU khi user đã thấy: app bị kill giữa chừng thì lần mở sau vẫn còn lời mời.
    api('action', { action: { type: 'ackMiniInvite', gameId: game.id }, actionId: actionId() }).catch(() => {});
    if (!go) return;
    if (game.open) location.assign(miniUrl(game.id));
    else { view.name = 'minigames'; show('minigames'); }
  } finally { miniInviteBusy = false; }
}

// Admin vừa tặng thẻ: báo ngay trong app (không phải Telegram). Server gộp nhiều lần
// tặng thành 1 số; user đọc xong mới ack nên refresh giữa chừng vẫn còn thông báo.
let cardNoticeBusy = false;
async function checkCardNotice(tries = 0) {
  if (cardNoticeBusy) return;
  const notice = getState().cardNotice;
  if (!notice || !(Number(notice.n) > 0)) return;
  if (document.querySelector('dialog[open]') && tries < 20) { setTimeout(() => checkCardNotice(tries + 1).catch(() => {}), 1500); return; }
  cardNoticeBusy = true;
  try {
    const n = Math.max(1, Math.round(Number(notice.n) || 1));
    const cards = Number(getState().cards) || 0;
    const go = await confirmDialog({
      icon: '🎴',
      title: n > 1 ? `Bạn được tặng ${n} thẻ bài!` : 'Bạn được tặng 1 thẻ bài!',
      body: `Admin vừa tặng bạn ${n} thẻ. Bạn đang có ${cards} thẻ.`,
      confirm: 'Xem thẻ',
      cancel: 'Đã hiểu',
    });
    // Ack SAU khi đã hiện: app bị kill giữa chừng thì lần mở sau vẫn còn thông báo.
    api('action', { action: { type: 'ackCardNotice' }, actionId: actionId() }).catch(() => {});
    getState().cardNotice = null;
    if (go) { view.name = 'minigames'; show('minigames'); }
  } finally { cardNoticeBusy = false; }
}

// Thông báo hệ thống realtime (hàng đợi per-user). Hiện popup 1 lần, ack SAU khi hiện
// để lỡ tắt app giữa chừng thì lần mở sau vẫn còn. Online: ping 15s mang về ngay.
let noticeBusy = false;
async function checkSystemNotice(tries = 0) {
  if (noticeBusy) return;
  const list = Array.isArray(getState().notices) ? getState().notices : [];
  const n = list.find((x) => x && !x.seen && x.text);
  if (!n) return;
  // Đợi mọi dialog/modal khác (quà, điểm danh, khúc mắc...) đóng rồi mới hiện để không chồng.
  if ((document.querySelector('dialog[open]') || document.querySelector('.reward-modal.is-open')) && tries < 40) { setTimeout(() => checkSystemNotice(tries + 1).catch(() => {}), 1500); return; }
  noticeBusy = true;
  try {
    await confirmDialog({
      icon: '📢',
      title: 'Thông báo từ hệ thống',
      body: esc(n.text),
      confirm: 'Đã hiểu',
      cancel: 'Đóng',
      tone: 'muted',
    });
    // Ack rồi mới xoá khỏi RAM; ack lỗi mạng thì giữ lại cho lần sau.
    await api('action', { action: { type: 'ackNotice', noticeId: n.id }, actionId: actionId() }).catch(() => {});
    getState().notices = (getState().notices || []).filter((x) => x && x.id !== n.id);
    await saveState();
  } finally { noticeBusy = false; }
  if ((getState().notices || []).some((x) => x && !x.seen && x.text)) setTimeout(() => checkSystemNotice().catch(() => {}), 500);
}

// Chương trình mới: mỗi chương trình 1 lần/user (server giữ promoSeenIds).
async function checkPromoNews() {
  const s = getState();
  const promo = s.promoNew;
  if (!promo || !promo.id) return;
  const seen = Array.isArray(s.promoSeenIds) ? s.promoSeenIds : [];
  if (seen.includes(promo.id)) return;
  s.promoSeenIds = [...seen, promo.id].slice(-50);
  s.promoNew = null;
  saveState();
  api('action', { action: { type: 'ackPromo', promoId: promo.id }, actionId: actionId() }).catch(() => {});
  const go = await promoDialog(promo);
  if (go) openPromotion(promo);
}

// Sắp hết hạn: báo khi còn 30% thời lượng (1 giờ -> còn 18 phút). Mỗi chương trình 1 lần/user.
const promoExpiryTimer = { id: 0 };
function checkPromoExpiry() {
  const s = getState();
  const seen = Array.isArray(s.promoExpirySeen) ? s.promoExpirySeen : [];
  const now = Date.now();
  const due = runningPromos().find((p) => {
    if (seen.includes(p.id)) return false;
    const span = p.endsAt - (p.startsAt || 0);
    if (!(span > 0)) return false;
    const mark = p.endsAt - 0.3 * span;
    return now >= mark;
  });
  if (!due) return;
  s.promoExpirySeen = [...seen, due.id].slice(-50);
  saveState();
  api('action', { action: { type: 'ackPromoExpiring', promoId: due.id }, actionId: actionId() }).catch(() => {});
  promoExpiryDialog(due);
}

function promoExpiryDialog(promo) {
  const dlg = document.createElement('dialog');
  dlg.className = 'confirm-modal promo-modal';
  dlg.innerHTML = `
    <div class="confirm-ico">⏳</div>
    <h3 class="confirm-title">Ưu đãi sắp hết!</h3>
    <p class="confirm-body">Chương trình giảm ${esc(promo.percent)}% chỉ còn <b id="exp-left"></b>. Đừng bỏ lỡ nhé!</p>
    <div class="confirm-actions">
      <button class="btn btn-ghost" type="button" data-act="close">Đã hiểu</button>
      <button class="btn" type="button" data-act="ok">Xem quà</button>
    </div>`;
  const left = dlg.querySelector('#exp-left');
  left.textContent = promoCountdown(promo.endsAt);
  const tick = setInterval(() => { left.textContent = promoCountdown(promo.endsAt); }, 1000);
  const done = (go) => { clearInterval(tick); dlg.close(); dlg.remove(); if (go) openPromotion(promo); };
  dlg.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'ok') done(true);
    else if (act === 'close' || e.target === dlg) done(false);
  });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
  document.body.appendChild(dlg);
  dlg.showModal();
}

// Trang chi tiết các chương trình đang chạy (từ section ở màn Quà).
function renderPromos() {
  const list = runningPromos();
  const s = getState();
  const rows = list.map((p) => {
    const pick = p.scope === 'pick' && p.ids && p.ids.length;
    const names = pick ? p.ids.slice(0, 4).map((id) => {
      const r = (s.rewards || []).find((x) => x.id === id);
      return r ? r.name : id;
    }).join(', ') + (p.ids.length > 4 ? '…' : '') : 'Toàn bộ quà';
    return `<div class="promo-row" data-promo="${esc(p.id)}">
      <div class="promo-row-pct">−${p.percent}%</div>
      <div class="promo-row-main"><b>${esc(names)}</b><small class="muted">Bắt đầu ${new Date(p.startsAt || 0).toLocaleString('vi-VN')}</small></div>
      <div class="promo-row-left" data-ends="${p.endsAt}">${promoCountdown(p.endsAt)}</div>
    </div>`;
  }).join('') || '<p class="muted">Hiện không có chương trình nào.</p>';
  $('#screen-promos').innerHTML = `
    <div class="section-head"><div><h2>Ưu đãi đang chạy</h2><p>Cập nhật ngay khi có chương trình mới.</p></div></div>
    <div class="promo-rows" id="promo-rows">${rows}</div>`;
  list.forEach((p) => {
    const row = document.querySelector(`.promo-row[data-promo="${p.id}"]`);
    if (row) row.addEventListener('click', () => openPromotion(p));
  });
  // Countdown realtime, chỉ cập nhật chữ.
  if (promoExpiryTimer.id) clearInterval(promoExpiryTimer.id);
  promoExpiryTimer.id = setInterval(() => {
    if (view.name !== 'promos') { clearInterval(promoExpiryTimer.id); promoExpiryTimer.id = 0; return; }
    const now = Date.now();
    document.querySelectorAll('#promo-rows .promo-row-left').forEach((el) => {
      const ends = Number(el.getAttribute('data-ends')) || 0;
      el.textContent = promoCountdown(ends);
      if (ends <= now) renderPromos();
    });
  }, 1000);
}

function openPromosScreen() {
  refreshShop().catch(() => {});
  if (!screens.includes('promos')) return;
  show('promos');
}


// Section quảng bá chương trình: homepage (to, mời bấm) và màn Quà (gọn, mở trang chi tiết).
// Chỉ hiện khi server đã bật sự kiện cho user này. Tắt là mất sạch, không để lại dấu.
function eventHomeCard() {
  const win = { eventWindows: getState().eventWindows };
  const cd = (type) => {
    const text = eventCountdown(win, type);
    return text ? `<span class="promo-hero-left" data-ev-count="${type}">${esc(text)}</span>` : '';
  };
  // Event có trang chơi riêng: mỗi cái một thẻ, ẩn hoàn toàn khi admin chưa bật.
  const pages = [
    { type: 'winter12', id: 'event-open-winter', icon: '🎄', title: '12 Đêm Giáng Sinh đang mở', sub: 'Mỗi đêm một bộ câu · vòng quanh thế giới' },
    { type: 'sponza', id: 'event-open-sponza', icon: '🏛️', title: 'Ngôi Đền Không Tên đang mở', sub: 'Bốn vật phát sáng · mỗi vật một bài đố' },
    { type: 'tet', id: 'event-open-tet', icon: '🧧', title: 'Phiên chợ Tết đang mở', sub: 'Giải đố gánh hàng · chọn mâm cỗ' },
    { type: 'fish', id: 'event-open-fish', icon: '🐟', title: 'Cá Lớn Nuốt Cá Bé đang mở', sub: 'Bốn vùng biển · nuốt đáp án đúng' },
    { type: 'chua_huong', id: 'event-open-chua-huong', icon: '🛶', title: 'Chèo Đò Suối Yến đang mở', sub: 'Bốn bến Suối Yến · trẩy hội Chùa Hương' },
    { type: 'den_hung', id: 'event-open-den-hung', icon: '🏮', title: 'Hành Trình Lên Đền Thượng đang mở', sub: 'Bốn chặng đền · Giỗ Tổ Hùng Vương' },
  ].filter((p) => eventOpen(p.type));
  const pageCards = pages.map((p) => {
    const c = cd(p.type);
    return `<button class="promo-hero" type="button" id="${p.id}" data-event="${p.type}">
    <span class="promo-hero-icon" aria-hidden="true">${p.icon}</span>
    <span class="promo-hero-body"><b>${esc(p.title)}</b><small>${esc(p.sub)}${c ? ' · ' + c : ''}</small></span>
    <span class="promo-hero-cta">Vào →</span>
  </button>`;
  }).join('');
  if (!eventOpen(EVENT_TREASURE)) return pageCards;
  const tc = cd(EVENT_TREASURE);
  return pageCards + `<button class="promo-hero" type="button" id="event-open">
    <span class="promo-hero-icon" aria-hidden="true">🏞️</span>
    <span class="promo-hero-body">
      <b>Vùng đất báu vật đang mở</b>
      <small>Sự kiện có thời hạn · mỗi địa danh giấu một bí mật thật${tc ? ' · ' + tc : ''}</small>
    </span>
    <span class="promo-hero-cta">Khám phá →</span>
  </button>`;
}

// Đếm ngược thẻ sự kiện ở trang chủ: chỉ đổi chữ, 30s/lần, tự tắt khi rời màn.
let evCountTimer = 0;
function tickEventCounts() {
  const nodes = document.querySelectorAll('#screen-home [data-ev-count]');
  if (view.name !== 'home' || !nodes.length) { clearInterval(evCountTimer); evCountTimer = 0; return; }
  const win = { eventWindows: getState().eventWindows };
  nodes.forEach((el) => { const text = eventCountdown(win, el.getAttribute('data-ev-count')); if (text) el.textContent = text; });
}
function startEventCounts() {
  if (!document.querySelector('#screen-home [data-ev-count]')) return;
  clearInterval(evCountTimer);
  evCountTimer = setInterval(tickEventCounts, 30000);
}

function promoHomeCard() {
  const list = runningPromos();
  if (!list.length) return '';
  const first = list[0];
  const more = list.length > 1 ? ` và ${list.length - 1} chương trình khác` : '';
  return `<button class="promo-hero" type="button" id="promo-home-open">
    <span class="promo-hero-icon" aria-hidden="true">🏷️</span>
    <span class="promo-hero-body">
      <b>${list.length === 1 ? `Giảm ${first.percent}%${first.scope === 'pick' ? ' món chọn lọc' : ' toàn bộ quà'}` : `${list.length} chương trình ưu đãi`}</b>
      <small>Còn <span class="promo-hero-left" data-ends="${first.endsAt}">${promoCountdown(first.endsAt)}</span>${more}</small>
    </span>
    <span class="promo-hero-cta">Xem →</span>
  </button>`;
}

function promoStrip() {
  const list = runningPromos();
  if (!list.length) return '';
  return `<button class="promo-strip" type="button" id="promo-strip-open">
    <span>🏷️</span>
    <span class="promo-strip-main"><b>${list.length} chương trình khuyến mãi</b><small>Xem chi tiết và đếm ngược</small></span>
    <span class="promo-strip-cta">›</span>
  </button>`;
}

function bindPromoLinks() {
  const a = $('#promo-home-open');
  if (a) a.addEventListener('click', () => { refreshShop().catch(() => {}); show('promos'); });
  const b = $('#promo-strip-open');
  if (b) b.addEventListener('click', () => { refreshShop().catch(() => {}); show('promos'); });
}


// ---- Quà tối thượng: thẻ riêng hoàn toàn (style .ug-card) + 5 mảnh ghép mở theo nhiệm vụ tháng.
// Ẩn tên/hình tới khi đủ 5 mảnh; tên thật lấy từ danh mục server chỉ trả khi đã đủ 5 mảnh.
function ultraCardHtml(s, r, opts) {
  const { level, liveStreak, pending } = opts || {};
  const pieces = ultraPiecesOf(s);
  const complete = pieces >= ULTRA_PIECES;
  const id = r && r.id ? r.id : '';
  const cost = Number(r?.cost) || 0;
  const gate = rewardGate(r || {});
  const minStreak = gate.minStreak || rewardMinStreak(r || {}) || 0;
  const unlocked = isRewardUnlocked(r || {}, level, s.activeDays || 0, liveStreak);
  const owned = !!id && ((s.owned || []).includes(id) || (s.redemptions || []).some((x) => x.rewardId === id));
  // Chỉ lộ tên/icon/giá/tier khi server đã trả entry thật (đủ 5 mảnh hoặc đã sở hữu) — trước đó chỉ placeholder chung.
  const revealed = complete || owned || !r?.masked;
  const name = revealed ? esc(r?.name || 'Quà bí mật') : 'Quà bí mật';
  const icon = revealed ? esc(r?.icon || '❓') : '❓';
  const prize = `${icon} ${name}`;
  const dots = Array.from({ length: ULTRA_PIECES }, (_, i) => `<span class="ug-dot${i + 1 <= pieces ? ' is-on' : ''}${i + 1 === pieces + 1 ? ' is-next' : ''}"></span>`).join('');
  const needXp = Math.max(0, cost - (Number(s.xp) || 0));
  let sub, hint = '';
  if (revealed && complete) {
    sub = `Đủ 5/5 mảnh! Quà tối thượng đã lộ diện.`;
    hint = owned ? '<span class="ug-hint">🎉 Bạn đã đổi quà tối thượng này!</span>'
      : pending ? '<span class="ug-hint">⏳ Đang trên đường tới bạn</span>'
        : (!unlocked ? `<span class="ug-hint">🔒 Cấp ${gate.level.lv} ${gate.level.emoji} · ${gate.minDays} ngày học chăm · streak ${minStreak} ngày</span>`
          : `<span class="ug-hint">${s.xp < cost ? `Còn ${cost - s.xp} ✦ nữa` : 'Đủ điều kiện đổi — chúc mừng bạn!'}</span>`);
  } else {
    // Chưa đủ 5/5: chỉ placeholder chung. Nếu server đã trả entry thật (đủ 5 mảnh nhưng chưa có
    // field ultra — trường hợp khác) thì vẫn hiện tên thật từ server, không tự bịa.
    sub = !revealed
      ? (pieces === 0
        ? 'Chưa có mảnh nào — mỗi nhiệm vụ tháng mở thêm 1 mảnh ghép.'
        : `Đã mở ${pieces}/5 mảnh · mỗi nhiệm vụ tháng mở thêm 1 mảnh. Còn ${ULTRA_PIECES - pieces} mảnh nữa để lộ diện quà tối thượng.`)
      : 'Đủ 5/5 mảnh! Quà tối thượng đã lộ diện.';
    hint = revealed ? '' : `<span class="ug-hint">Hoàn thành <b>nhiệm vụ tháng</b> để mở mảnh kế tiếp.${pieces === 4 ? ' Sắp lộ diện rồi!' : ''}</span>`;
  }
  const locked = complete && !unlocked
    ? `<button class="ug-btn is-locked" type="button" data-locked="${esc(id)}" aria-disabled="true">🔒 Bí ẩn · mở sau ${gate.minDays || 120} ngày học chăm</button>`
    : '';
  const btn = !revealed || owned ? ''
    : complete
      ? (!unlocked ? locked
        : r.soldOut
          ? '<button class="ug-btn" type="button" disabled>✅ Đã hết lượt đổi</button>'
          : `<button class="ug-btn" type="button" data-reward="${esc(id)}" ${s.xp < cost ? 'disabled' : ''}>${s.xp < cost ? `Còn ${needXp} ✦ nữa` : (r.mystery ? 'Mở hộp' : 'Đổi ngay')}</button>`)
      : `<button class="ug-btn is-locked" type="button" data-locked="${esc(id)}" aria-disabled="true">🔒 Bí ẩn · hoàn thành nhiệm vụ tháng để mở mảnh</button>`;
  const loaded = revealed && complete;
  const title = loaded ? `✨ Quà tối thượng đã lộ diện! ✨` : 'Quà tối thượng bí ẩn';
  return `<div class="ug-card${loaded ? ' is-complete' : ''}${pending ? ' is-owned' : ''}" data-reward-id="${esc(id || 'ultimate')}" data-ultra="1" data-pieces="${pieces}">
    <div class="ug-eyebrow">✦ QUÀ TỐI THƯỢNG ✦</div>
    <div class="ug-title${loaded ? '' : ' is-secret'}">${title}</div>
    ${ultraMosaic(pieces, { sfx: 'card', fresh: 0, pieces: s.ultraArt })}
    <span class="ug-dots" aria-hidden="true">${dots}</span>
    <div class="ug-foot">
      <div class="ug-cost">${loaded ? `${prize} · ${cost} ✦` : 'Phần thưởng bí ẩn'}</div>
      <div class="ug-sub">${sub}</div>
      ${hint}
      ${btn}
    </div>
  </div>`;
}

function renderRewards() {
  const s = getState();
  // Danh sách thật (kể cả món bị ẩn) — để tra giá/cấp khi user bấm thẻ ❓.
  const all = s.rewards || [];
  // Quà bí mật LUÔN ẩn danh (không có công tắc admin); món tierOnly tự lộ khi user đủ điều kiện.
  const masked = maskedRewardIds(all, s.userId);
  const sorted = [...s.rewards].sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
  const ultraR = sorted.find((r) => r && r.ultra);
  const list = sorted.filter((r) => !r || !r.ultra);
  const pendingCount = (s.redemptions || []).filter((r) => !r.fulfilled && !r.sold).reduce((m, r) => { m[r.rewardId] = (m[r.rewardId] || 0) + 1; return m; }, {});
  const days = daysFor(s.activeDays || 0, s.streak || 0);
  const level = levelFor(s.activeDays || 0, s.streak || 0);
  const liveStreak = Number(s.streak) || 0;
  const next = nextLevel(level);
  const si = s.streakInfo || { req: streakRequirement(level), valid: 0, met: false };
  $('#screen-rewards').innerHTML = `
    <div class="hero-quest" style="padding:18px"><div class="eyebrow">VÍ ĐIỂM CỦA BẠN</div><h1>${s.xp} ✦</h1><p>Học chăm mỗi ngày, điểm cứ thế đầy lên. Đủ là đổi quà ngay!</p></div>
    ${myGifts(s)}
    <div class="section-head"><div><h2>Chọn quà bạn thích</h2><p>Từ ly trà sữa tới món xịn cuối hành trình — học đều là có hết</p></div></div>
    ${(() => {
      const pct = next ? Math.min(100, Math.round(((days - level.days) / (next.days - level.days)) * 100)) : 100;
      return `<div class="card level-card" style="margin-bottom:12px">
        <div class="level-head"><span class="level-badge">${level.emoji}</span><div><b>Cấp ${level.lv} · ${esc(level.name)}</b><small class="muted">🔥 Đã học ${days} ngày</small></div></div>
        <div class="track level-track"><div class="fill" style="width:${pct}%"></div></div>
        <small class="muted">${next ? `Còn ${next.days - days} ngày nữa lên Cấp ${next.lv} ${next.emoji} ${esc(next.name)} — mở khoá quà tới ${next.maxCost} ✦` : 'Đã đạt cấp cao nhất — mọi món quà đều mở khoá!'}</small>
        <small class="muted streak-today">🔥 Hôm nay: ${si.valid}/${si.req} đề hợp lệ (đúng ≥90%) ${si.met ? '✓ giữ được lửa' : `— cần ${Math.max(0, si.req - si.valid)} đề nữa để giữ lửa`}</small>
        <div class="level-tiers">${LEVELS.map((l) => `<span class="level-pip ${l.lv <= level.lv ? 'is-on' : ''}" title="Cấp ${l.lv} ${esc(l.name)} · từ ${l.days} ngày">${l.emoji}</span>`).join('')}</div>
        <details class="tier-info" open>
          <summary class="tiny"><b>Xem các cấp &amp; quà được mở</b></summary>
          <div class="tier-table">${LEVELS.map((l) => {
            const state = l.lv === level.lv ? 'is-now' : l.lv < level.lv ? '' : 'is-future';
            return `<div class="tier-row ${state}"><span class="tier-emoji">${l.emoji}</span><span><span class="tier-name">Cấp ${l.lv} · ${esc(l.name)}</span><br><span class="tiny muted">từ ${l.days} ngày · ${streakRequirement(l)} đề hợp lệ/ngày</span></span><span class="tier-cap">tới ${l.maxCost} ✦</span></div>`;
          }).join('')}
          ${masked.size ? `<div class="tier-row is-secret-row"><span class="tier-emoji">🔒</span><span><span class="tier-name">Quà bí mật</span><br><span class="tiny muted">Có những món cày đủ ngày mới mở, không bao giờ rơi từ hộp — danh sách thật chỉ hiện khi bạn mở khoá</span></span><span class="tier-cap">siêu khó</span></div>` : ''}
          </div>
        </details>
      </div>`;
    })()}
    <div class="card" style="margin-bottom:12px"><small class="muted"><b>Cách kiếm điểm:</b> học xong một bài là có điểm ngay, làm đề thử thách thì mỗi câu đúng cũng có điểm. Mỗi đề luyện được cộng điểm 5 lượt mỗi tháng (mỗi môn tối đa 3 lượt mỗi ngày, tất cả các môn tối đa 9 lượt mỗi ngày), đề thử thách 2 đề mỗi môn mỗi ngày (tất cả các môn tối đa 6 đề mỗi ngày), ngày nào cũng học thì điểm cứ tăng đều.<br><b>Chọn quà:</b> ví có bao nhiêu điểm thì đổi được món tương ứng. Món nhỏ chỉ 50 ✦, học vài buổi là chạm tay. Quà càng xịn càng cần chăm chỉ — quà đắt sẽ mở khoá dần khi bạn lên cấp. Phần thưởng xứng đáng cho người kiên trì.</small></div>
    ${promoStrip()}
    ${(ultraR || list.length) ? `<div class="reward-grid">${ultraR ? ultraCardHtml(s, ultraR, { level, days, liveStreak, pending: pendingCount[ultraR.id] || 0 }) : ''}${list.map((r) => {
      const pending = pendingCount[r.id] || 0;
      const cost = Number(r.cost) || 0;
      const gate = rewardGate(r);
      const minStreak = gate.minStreak || rewardMinStreak(r) || 0;
      const unlocked = isRewardUnlocked(r, level, s.activeDays || 0, liveStreak);
      const needLv = level.lv < gate.level.lv;
      const needDays = gate.minDays > days;
      const needStreak = minStreak > liveStreak;
      const secret = !!r.tierOnly && !r.mystery;
      // Ẩn danh: 3 món đắt nhất + 3–4 món ngẫu nhiên khác cấp. Quà tierOnly lộ khi đủ ngày;
      // món ẩn thường lộ sau khi user đã đổi (lúc đó xem lại đơn là thấy).
      const owned = (s.owned || []).includes(r.id) || (s.redemptions || []).some((x) => x.rewardId === r.id);
      // Server đã xoá tên/icon món ẩn (r.masked); `masked` là bản tính tại chỗ phòng khi
      // danh mục cũ còn trong cache. Món tierOnly lộ khi đủ ngày.
      const hidden = !r.mystery && !owned && (secret ? !unlocked : (!!r.masked || masked.has(r.id)));
      const lvLeft = Math.max(0, gate.level.days - days);
      const label = r.mystery ? 'Mở hộp' : 'Đổi ngay';
      const hot = !r.mystery && cost >= 3000;
      // Hộp bí ẩn luôn to + có vệt sáng, kể cả khi chưa đủ cấp mở: nó là điểm nhấn
      // của cả trang. Trước đây `unlocked &&` làm hộp tụt về cỡ quà thường khi khoá.
      const special = !!r.mystery || (unlocked && hot);
      const soldOut = !!r.soldOut;
      // Nút "còn thiếu" ưu tiên phần còn thiếu rõ nhất: cấp → ngày → streak.
      const missing = needLv ? `Còn ${lvLeft} ngày` : needDays ? `Còn ${gate.minDays - days} ngày` : needStreak ? `Thiếu ${minStreak - liveStreak} ngày 🔥` : 'Chưa mở khoá';
      const btn = !unlocked
        ? `<button class="btn" type="button" data-locked="${esc(r.id)}" aria-disabled="true" style="opacity:.5">🔒 ${secret ? `Bí mật · ${gate.minDays} ngày` : missing}</button>`
        : soldOut
          ? `<button class="btn" type="button" disabled>✅ Đã hết lượt đổi</button>`
          : `<button class="btn" type="button" data-reward="${esc(r.id)}" ${cost <= 0 || s.xp < cost ? 'disabled' : ''}>${s.xp < cost ? `Còn ${cost - s.xp} ✦ nữa` : label}</button>`;
      const ribbon = !unlocked
        ? `<span class="reward-ribbon is-lock">${secret ? 'BÍ MẬT' : `CẤP ${gate.level.lv}`}</span>`
        : r.mystery ? '<span class="reward-ribbon">BÍ ẨN</span>' : hot ? '<span class="reward-ribbon is-hot">XỊN</span>' : '';
      // Quà bí mật: vẫn hiện thẻ, VẪN hiện giá điểm và tier cần — chỉ giấu món là gì.
      const icon = hidden ? '❓' : esc(r.icon || '🎁');
      const name = hidden ? 'Quà bí mật' : esc(r.name || 'Quà');
      // Khoá quà: hiện rõ còn thiếu cấp / ngày / streak nào.
      const gateParts = [];
      if (needLv) gateParts.push(`Cấp ${gate.level.lv} ${gate.level.emoji} (còn ${lvLeft} ngày)`);
      if (needDays) gateParts.push(`từ ${gate.minDays} ngày (bạn có ${days})`);
      if (needStreak) gateParts.push(`streak ${minStreak} ngày (bạn có ${liveStreak})`);
      const gateHint = gateParts.length
        ? `<span class="tiny muted reward-gate-miss">🔒 Còn thiếu: ${gateParts.join(' · ')}</span>`
        : '';
      const hint = hidden
        ? (gateHint || `<span class="tiny muted">🔒 Mở ở Cấp ${gate.level.lv} ${gate.level.emoji} · từ ${gate.minDays || gate.level.days} ngày học chăm${minStreak > 0 ? ` · streak ${minStreak} ngày` : ''}</span>`)
        : r.mystery ? `<span class="tiny muted">${esc(MYSTERY_HINTS[r.id] || 'Mở ra là biết — có thể trúng quà xịn!')}</span>`
        : gateHint ? gateHint
        : r.limit != null ? `<span class="tiny muted">${r.soldOut ? `✅ Đã đổi đủ ${r.bought}/${r.limit} lượt` : `Còn lại: ${r.limit - r.bought}/${r.limit}`}</span>` : '';
      return `<div class="reward-card ${pending ? 'is-owned' : ''} ${!unlocked ? 'is-locked' : ''} ${r.mystery ? 'is-mystery' : ''} ${hot ? 'is-hot' : ''} ${special ? 'is-special' : ''} ${hidden ? 'is-secret' : ''} ${soldOut ? 'is-soldout' : ''}"${r.mystery ? ` data-box="${esc(r.id)}"` : ''} data-reward-id="${esc(r.id)}">${ribbon}<span class="reward-icon">${icon}</span><b>${name}</b><span class="cost">${cost} ✦</span>${hint}${r.originalCost ? `<span class="tiny muted"><s>${r.originalCost} ✦</s></span>` : ''}${pending ? `<span class="tiny muted">⏳ Đang trên đường tới</span>` : ''}${btn}</div>`;
    }).join('')}</div>` : '<div class="card muted">Quà đang được chuẩn bị. Ghé lại xíu nữa nhé!</div>'}`;
  if ($('#open-gifts')) $('#open-gifts').onclick = () => show('gifts');
  bindPromoLinks();
  document.querySelectorAll('[data-locked]').forEach((b) => { b.onclick = () => {
    const r = s.rewards.find((x) => x.id === b.dataset.locked);
    if (r?.ultra || b.dataset.locked === 'ultimate') {
      const gate = rewardGate(r || {});
      const pcs = ultraPiecesOf(s);
      toast(pcs < ULTRA_PIECES ? `🔒 Quà tối thượng còn ${ULTRA_PIECES - pcs} mảnh ghép — hoàn thành nhiệm vụ tháng để mở thêm mảnh nhé!` : `🔒 Quà tối thượng mở sau ${gate.minDays} ngày học chăm (bạn có ${days}) và streak ${gate.minStreak || 90} ngày. Cố lên!`);
      return;
    }
    const gate = rewardGate(r || {});
    const ms = gate.minStreak || 0;
    if (ms > 0 && ms > liveStreak && level.lv >= gate.level.lv && gate.minDays <= days) toast(`🔒 Món này cần chuỗi streak tối thiểu ${ms} ngày — bạn đang có ${liveStreak} ngày liên tiếp. Cần thêm ${ms - liveStreak} ngày nữa!`);
    else if (r?.tierOnly) toast(`🔒 Quà bí mật — chỉ mở sau ${gate.minDays} ngày học chăm (bạn có ${days})${ms > 0 ? ` và streak ${ms} ngày` : ''}. Chăm đều rồi sẽ biết là gì!`);
    else toast(`🔒 Món này mở ở Cấp ${gate.level.lv} ${gate.level.emoji} — cần ${gate.level.days} ngày học${ms > 0 ? ` và streak ${ms} ngày` : ''}. Cố lên!`);
  }; });
  wireSellButtons(s);
  document.querySelectorAll('[data-reward]').forEach((b) => { b.onclick = async () => {
    // Khoá ngay trước khi mở modal xác nhận, nếu không user mở 2 modal chồng nhau.
    if (buying) return;
    buying = true;
    const id = b.dataset.reward;
    const r = s.rewards.find((x) => x.id === id);
    const cost = Number(r?.cost) || 0;
    const hidden = !r?.ultra && !r?.mystery && (!!r?.masked || masked.has(id));   // món ẩn: không lộ tên trong xác nhận
    let ok = false;
    try {
      ok = await confirmDialog({
        icon: r?.mystery ? '🎁' : hidden ? '❓' : esc(r?.icon || '🎁'),
        title: r?.mystery ? `Mở ${esc(r.name)}?` : hidden ? 'Đổi món bí ẩn?' : `Đổi ${esc(r.name || 'quà')}?`,
        body: r?.mystery
          ? `Trừ <b>${cost} ✦</b> và mở hộp ngay — bên trong là một món bất ngờ. Quà mở ra bán lại được 30% giá món.`
          : hidden
            ? `Trừ <b>${cost} ✦</b> khỏi ví (còn ${s.xp - cost} ✦). Món này chưa lộ diện — đổi xong mới biết là gì. Đổi nhầm có thể bán lại lấy 60%.`
            : `Trừ <b>${cost} ✦</b> khỏi ví (còn ${s.xp - cost} ✦). Quà sẽ vào giỏ và được giao tới bạn. Đổi nhầm có thể bán lại lấy 60%.`,
        confirm: r?.mystery ? `Mở hộp · ${cost}✦` : `Đổi ngay · ${cost}✦`,
      });
    } catch { ok = false; }
    if (!ok) { buying = false; return; }
    const label = b.textContent;
    b.disabled = true;
    b.classList.add('is-loading');
    b.innerHTML = '<span class="spinner" aria-hidden="true"></span> Đang xử lý...';
    b.setAttribute('aria-busy', 'true');
    // Mở sân khấu ngay: hộp đã rung trong lúc chờ server.
    const flow = celebrate({ pending: true, mystery: !!r?.mystery });
    try {
      const res = await api('action', { action: { type: 'buy', rewardId: id }, actionId: actionId() });
      applyServer(res);
      render();
      const card = document.querySelector(`[data-reward="${id}"]`)?.closest('.reward-card, .ug-card');
      const order = res.state.redemptions?.at(-1);
      flow?.resolve({ opened: res.opened, item: order, boxCost: order?.boxCost, xp: res.state.xp, card });
      // Người dùng đóng modal trong lúc chờ: vẫn báo kết quả, tránh tưởng đơn không ghi nhận.
      if (flow?.isClosed()) toast(res.opened ? `🎉 Mở được ${res.opened.icon} ${res.opened.name}!` : '🎁 Đơn đã ghi nhận, quà sẽ sớm tới!');
    } catch (err) {
      flow?.close();
      toast(`Chưa đổi được: ${err.message}`);
      render();
    } finally {
      buying = false;
      if (b.isConnected) { b.disabled = false; b.classList.remove('is-loading'); b.textContent = label; b.removeAttribute('aria-busy'); }
    }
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
function fireConfetti(modal, tier, timers = []) {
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
  // Mưa từ trên rơi xuống cho tiệc kéo dài, không "nổ rồi tắt".
  timers.push(setTimeout(() => c({ ...base, particleCount: Math.round(t.count * 0.45), spread: 100, origin: { x: 0.5, y: -0.06 }, startVelocity: 10, gravity: 0.3, drift: 1.1, ticks: 700 }), 320));
  if (t.waves >= 3) timers.push(setTimeout(() => c({ ...base, particleCount: Math.round(t.count * 0.6), spread: 360, origin: { x: 0.5, y: 0.45 }, startVelocity: 26, gravity: 0.4, ticks: 460 }), 420));
  if (t.waves >= 4) timers.push(setTimeout(() => c({ ...base, particleCount: Math.round(t.count * 0.45), spread: 360, origin: { x: 0.5, y: 0.35 }, startVelocity: 34, gravity: 0.45, scalar: t.scalar * 1.25, ticks: 520 }), 620));
  if (t.star && window.confetti.shapeFromText) {
    c({ ...base, particleCount: 18, spread: 150, origin: { x: 0.5, y: 0.4 }, startVelocity: 24, gravity: 0.3, scalar: t.scalar * 2.2, ticks: 520, shapes: [window.confetti.shapeFromText({ text: '✨' })] });
  }
  return c;
}

// Tia lửa nhỏ bắn quanh icon (CSS, nhẹ, đúng thời điểm icon nổ).
function spawnSparks(host, count, timers) {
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
  const t = setTimeout(() => { host.innerHTML = ''; }, 1300);
  if (timers) timers.push(t);
}

// dùng chung cho mở hộp và đổi quà thường
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const OPEN_LINES = {
  normal: ['Hộp mở ra rồi nè!', 'Quà về tay bạn!', 'Bóc hộp thành công!', 'Mở là có quà liền!', 'Hộp này không làm bạn thất vọng!'],
  rare: ['💫 Hời quá trời!', '💫 Lời to rồi nha!', '💫 Hộp này đáng đồng tiền!', '💫 Trúng món xịn rồi!'],
  epic: ['🔥 Cực xịn luôn!', '🔥 Hộp này đỉnh thật!', '🔥 Trời ơi, món này quá đã!', '🔥 Một món cực kỳ đáng giá!'],
  legend: ['✨ SIÊU HIẾM XUẤT HIỆN!', '✨ Trúng độc luôn bạn ơi!', '✨ Khoảnh khắc huyền thoại!', '✨ Hộp này quá đỉnh, chúc mừng!'],
};
const OPEN_SUBS = [
  (cost, xp) => `Trị giá ${cost} ✦ · ví còn ${xp} ✦`,
  (cost, xp) => `Món này ${cost} ✦ cơ đấy · còn ${xp} ✦ trong ví`,
  (cost, xp) => `Trị giá những ${cost} ✦ · ví còn ${xp} ✦`,
  (cost, xp) => `${cost} ✦ về tay · ví còn ${xp} ✦`,
];
const DAILY_CELEBRATE = [
  'ĐIỂM DANH HÔM NAY!',
  'NGÀY MỚI, ĐIỂM MỚI!',
  'BẠN ĐÃ GHÉ THĂM!',
  'CHÀO BẠN QUAY LẠI!',
  'MỘT NGÀY NỮA CỐ LÊN!',
];
const BUY_EYEBROWS = ['ĐỔI QUÀ THÀNH CÔNG', 'ĐƠN ĐÃ ĐƯỢC GHI NHẬN', 'QUÀ ĐANG TRÊN ĐƯỜNG TỚI', 'CHỐT ĐƠN XONG!'];
const BUY_SUBS = [
  (xp) => `Đơn đã gửi, quà sẽ sớm tới tay bạn · ví còn ${xp} ✦`,
  (xp) => `Admin sẽ chuẩn bị quà cho bạn · ví còn ${xp} ✦`,
  (xp) => `Đang xếp đơn, chờ quà nha · ví còn ${xp} ✦`,
  (xp) => `Quà sắp được gửi tới bạn · ví còn ${xp} ✦`,
  (xp) => `Đơn vào hàng chờ rồi đó · ví còn ${xp} ✦`,
];
let lastLine = '';
function varied(lines) {
  // tránh lặp y nguyên câu vừa hiện
  let next = pick(lines);
  for (let i = 0; next === lastLine && lines.length > 1 && i < 6; i++) next = pick(lines);
  lastLine = next;
  return next;
}

let closeCelebration = null;
// Mở modal ngay khi bấm (trạng thái chờ), dữ liệu server về thì resolve để bật quà.
// Nhờ vậy hộp quay/rung tức thì, không treo 1-2 giây chờ mạng.
// cardDrop: thẻ vừa rơi từ bài học — dùng lại hiệu ứng mở hộp nhưng không hiện giá điểm.
function celebrate({ opened, item, boxCost, xp, card, cardDrop, pending, mystery, daily, gift, forceTier, pointReward, eyebrow, sub } = {}) {
  const modal = $('#reward-modal');
  if (!modal) {
    if (!pending) toast(`🎉 ${opened?.icon || item?.icon || '🎁'} ${opened?.name || item?.name || 'Quà'}!`);
    return { resolve() {}, close() {}, isClosed: () => true };
  }
  if (closeCelebration) closeCelebration(); // chặn mở chồng, dọn listener/timer lượt trước

  const stage = modal.querySelector('.reward-stage');
  const burst = $('#reward-burst');
  const burstIcon = burst.querySelector('.burst-icon');
  const sparks = modal.querySelector('.rm-sparks');
  const titleEl = $('#reward-modal-title');
  const subEl = $('#reward-modal-sub');
  const browEl = $('#reward-modal-eyebrow');
  const closeBtn = $('#reward-modal-close');

  let resolved = false;
  let closed = false;
  let sealed = false;      // hộp bí ẩn: chờ user bấm mới bật nắp
  let revealTimer = 0;
  let cannon = null;
  const burstTimers = [];
  let tier = 'normal';
  const welcome = !!(daily || gift);   // điểm danh / quà admin: mở ngay khi vào app
  let rewardIcon = welcome ? '🎁' : (opened?.icon || item?.icon || '🎁');
  let rewardName = welcome ? 'Quà điểm danh' : (opened?.name || item?.name || 'Quà');
  let wasOpened = !!(opened || welcome);
  let walletXp = xp ?? 0;
  let pointRewardVal = pointReward;
  let cardDropVal = cardDrop;

  // Rung nhẹ đúng 1 giây rồi mới bung. Server trả về sớm thì vẫn đợi cho đủ nhịp.
  const SHAKE_MS = welcome ? 460 : 1000;
  const shakeStart = performance.now();

  const reveal = () => {
    paint();                       // nội dung chốt ngay lúc bung, không lộ trước
    stage.classList.remove('is-shaking');
    stage.classList.add('is-revealing');
    burstIcon.textContent = rewardIcon;
    cannon = fireConfetti(modal, tier, burstTimers);
    spawnSparks(sparks, { normal: 10, rare: 16, epic: 24, legend: 34 }[tier], burstTimers);
    if (navigator.vibrate) navigator.vibrate(tier === 'legend' ? [25, 40, 25, 40, 60] : [18, 40, 18]);
    if (card) card.classList.add('just-bought');
  };

  const paint = () => {
    stage.classList.remove('is-shaking', 'is-revealing');
    modal.dataset.tier = tier;
    const total = (gift?.amount || 0) + (daily || 0);
    browEl.textContent = eyebrow || pointRewardVal ? (eyebrow || 'THƯỞNG BỘ SƯU TẦM')
      : gift ? (gift.note ? 'QUÀ TỪ ADMIN' : 'BẠN CÓ QUÀ MỚI!')
        : daily ? varied(DAILY_CELEBRATE)
          : wasOpened ? varied(OPEN_LINES[tier]) : varied(BUY_EYEBROWS);
    titleEl.textContent = welcome ? `🎁 +${total} ✦` : `${rewardIcon} ${rewardName}`;
    if (welcome) {
      const lines = [];
      const cheers = getState().cheers;
      if (gift) lines.push(gift.note ? `“${gift.note}”` : (cheers.length ? varied(cheers) : varied(GIFT_LINES)(gift.amount)));
      if (daily) lines.push(cheers.length && !gift ? varied(cheers) : `+${daily} ✦ điểm danh hôm nay`);
      lines.push(`ví còn ${walletXp} ✦`);
      subEl.textContent = lines.join(' · ');
    } else {
      subEl.textContent = sub || (pointRewardVal
        ? `+${pointRewardVal} ✦ đã cộng vào ví · ví còn ${walletXp} ✦`
        : cardDropVal
          ? (cardDropVal.isNew ? 'Thẻ MỚI trong bộ sưu tập của bạn!' : 'Thẻ trùng — vẫn đổi bộ được')
          : wasOpened ? pick(OPEN_SUBS)(rewardCost, walletXp) : pick(BUY_SUBS)(walletXp));
    }
    burstIcon.textContent = rewardIcon;
    sparks.innerHTML = '';
  };

  let rewardCost = opened?.cost ?? item?.cost ?? 0;

  // --- trạng thái ban đầu ---
  stage.classList.remove('is-shaking', 'is-revealing');
  modal.dataset.tier = 'normal';
  if (pending) {
    if (forceTier) { modal.dataset.tier = forceTier; }
    browEl.textContent = mystery ? 'ĐANG MỞ HỘP...' : 'ĐANG MỞ QUÀ...';
    titleEl.textContent = mystery ? '🎁 Hộp quà bí ẩn' : '🎁 Đang đổi quà';
    subEl.innerHTML = '<span class="spinner spinner-light" aria-hidden="true"></span> Đang mở, chờ xíu nhé!';
    burstIcon.textContent = '🎁';
    closeBtn.textContent = 'Đóng';
  } else {
    tier = welcome ? ((gift?.amount || 0) >= 500 ? 'epic' : 'rare')
      : opened && boxCost
        ? (rewardCost / boxCost >= 3 ? 'legend' : rewardCost / boxCost >= 1.6 ? 'epic' : rewardCost / boxCost >= 1 ? 'rare' : 'normal')
        : (rewardCost >= 1000 ? 'legend' : rewardCost >= 400 ? 'epic' : rewardCost >= 150 ? 'rare' : 'normal');
    if (forceTier) tier = forceTier;
    paint();
    closeBtn.textContent = 'Tuyệt vời!';
  }
  sparks.innerHTML = '';
  const prevFocus = document.activeElement;
  const shell = $('.app-shell');
  modal.hidden = false;
  modal.classList.remove('is-open');
  modal.classList.add('is-open');
  if (shell) shell.inert = true;
  document.body.style.overflow = 'hidden';
  closeBtn.focus({ preventScroll: true });
  void modal.offsetWidth; // ép reflow để animation chạy lại mỗi lần

  // Cả hai luồng đều dựng hộp 3D lắc rồi bật nắp; mở hộp bí ẩn lắc lâu hơn cho hồi hộp.
  stage.classList.add('is-shaking');
  if (!pending) revealTimer = setTimeout(reveal, SHAKE_MS);

  // Dữ liệu về: điền nội dung, chạy hiệu ứng ngay (hộp đã lắc sẵn từ lúc bấm).
  const resolve = (data = {}) => {
    if (resolved || closed) return;
    resolved = true;
    wasOpened = !!data.opened;
    rewardIcon = data.opened?.icon || data.item?.icon || '🎁';
    rewardName = data.opened?.name || data.item?.name || 'Quà';
    rewardCost = data.opened?.cost ?? data.item?.cost ?? 0;
    if (typeof data.xp === 'number') walletXp = data.xp;
    if (data.pointReward) pointRewardVal = data.pointReward;
    if (data.cardDrop) cardDropVal = data.cardDrop;
    tier = wasOpened && data.boxCost
      ? (rewardCost / data.boxCost >= 3 ? 'legend' : rewardCost / data.boxCost >= 1.6 ? 'epic' : rewardCost / data.boxCost >= 1 ? 'rare' : 'normal')
      : (rewardCost >= 1000 ? 'legend' : rewardCost >= 400 ? 'epic' : rewardCost >= 150 ? 'rare' : 'normal');
    if (data.card) card = data.card;
    if (forceTier) tier = forceTier;
    clearTimeout(revealTimer);
    if (mystery && wasOpened) {
      // Hộp bí ẩn: không tự bật nắp — giữ kín, đổi nút thành "Mở hộp" cho user tự bấm.
      sealed = true;
      stage.classList.remove('is-revealing');
      stage.classList.remove('is-shaking');
      stage.classList.add('is-sealed');
      modal.dataset.tier = 'normal';
      browEl.textContent = 'HỘP ĐÃ SẴN SÀNG';
      titleEl.textContent = '🎁 Hộp quà bí ẩn';
      subEl.textContent = 'Bấm nút bên dưới để mở xem bên trong có gì!';
      burstIcon.textContent = '🎁';
      closeBtn.textContent = '✨ Mở hộp!';
      return;
    }
    closeBtn.textContent = 'Tuyệt vời!';
    const wait = Math.max(0, SHAKE_MS - (performance.now() - shakeStart)) + 80;
    revealTimer = setTimeout(reveal, wait);
  };

  // Bấm nút khi hộp còn niêm phong: bật nắp, chạy hiệu ứng như bình thường.
  const unseal = () => {
    sealed = false;
    stage.classList.remove('is-sealed');
    paint();
    closeBtn.textContent = 'Tuyệt vời!';
    reveal();
  };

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

  const onKey = (e) => {
    // Hộp đang niêm phong: Escape chỉ đóng, không tự mở (user vẫn bấm được nút Mở hộp).
    if (e.key === 'Escape') { close(); return; }
    if (e.key !== 'Tab') return;
    // Giữ focus trong hộp thoại.
    const f = modal.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])');
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  const close = () => {
    closed = true;
    clearTimeout(revealTimer);
    burstTimers.forEach(clearTimeout);
    modal.hidden = true;
    modal.classList.remove('is-open');
    if (shell) shell.inert = false;
    document.body.style.overflow = '';
    stage.classList.remove('is-shaking', 'is-revealing');
    sparks.innerHTML = '';
    if (cannon && cannon.reset) cannon.reset();
    window.removeEventListener('pointermove', tilt);
    window.removeEventListener('pointerleave', untilt);
    untilt();
    document.removeEventListener('keydown', onKey);
    if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
    closeCelebration = null;
  };
  closeCelebration = close;
  closeBtn.onclick = () => { if (sealed) unseal(); else close(); };
  modal.onclick = (e) => { if (e.target === modal && !sealed) close(); };
  document.addEventListener('keydown', onKey);
  return { resolve, close, isClosed: () => closed };
}

function renderProfile() {
  const s = getState();
  const lv = levelFor(s.activeDays || 0, s.streak || 0);
  $('#screen-profile').innerHTML = `
    <div class="section-head"><div><h2>Cá nhân</h2><p>Xem thành tích và giữ điểm an toàn</p></div></div>
    <div class="card level-card">
      <div class="level-head"><span class="level-badge">${lv.emoji}</span><div><b>Cấp ${lv.lv} · ${esc(lv.name)}</b><small class="muted">🔓 Mở khoá quà tới ${lv.maxCost} ✦</small></div></div>
      <div class="level-tiers">${LEVELS.map((l) => `<span class="level-pip ${l.lv <= lv.lv ? 'is-on' : ''}" title="Cấp ${l.lv} ${esc(l.name)} · từ ${l.days} ngày">${l.emoji}</span>`).join('')}</div>
    </div>
    <div class="card">
      <div class="settings-row"><span>Tài khoản</span><b>${s.token ? '✓ ' + esc(s.username || s.userId.replace(/^u:/, '')) : 'Chưa đăng ký'}</b></div>
      <div class="settings-row"><span>🔥 Chuỗi ngày học</span><b>${s.streak} ngày</b></div>
      <div class="settings-row"><span>🎯 Đề hợp lệ hôm nay (đúng ≥90%)</span><b>${(s.streakInfo?.valid ?? 0)}/${(s.streakInfo?.req ?? streakRequirement(lv))}</b></div>
      <div class="settings-row"><span>🎟️ Thẻ giữ streak</span><b>${Number(s.streakCards) || 0} thẻ</b></div>
      <div class="settings-row"><span>📅 Tổng ngày có học</span><b>${s.activeDays || 0} ngày</b></div>
      <div class="settings-row"><span>📚 Lượt luyện tính điểm hôm nay</span><b>${Object.keys(SUBJECTS).map((k) => `${SUBJECTS[k].name} ${quotaLeft(s.daily, 'lesson', k)}/3`).join(' · ')} · Tổng ${quotaTotalLeft(s.daily, 'lesson')}/9</b></div>
      <div class="settings-row"><span>🎯 Lượt đề thi tính điểm hôm nay</span><b>${Object.keys(SUBJECTS).map((k) => `${SUBJECTS[k].name} ${quotaLeft(s.daily, 'exam', k)}/2`).join(' · ')} · Tổng ${quotaTotalLeft(s.daily, 'exam')}/6</b></div>
      <div class="settings-row"><span>✦ Điểm hiện có</span><b>${s.xp}</b></div>
      <div class="settings-row"><span>📚 Bài đã học xong</span><b>${Object.values(s.progress).length}</b></div>
      <div class="settings-row"><span>🎁 Số lần đổi quà</span><b>${(s.redemptions || []).length}</b></div>
      <div class="settings-row"><span>⏳ Quà đang trên đường tới</span><b>${(s.redemptions || []).filter((r) => !r.fulfilled && !r.sold).length}</b></div>
      <div class="settings-row"><span>🏆 Boss đã hạ</span><b>${Object.values(s.chapters || {}).filter((c) => c?.cleared).length}</b></div>
    </div>
    <div class="card" style="margin-top:12px">
      <h3>${s.token ? 'Tài khoản của bạn' : 'Đăng ký để lưu tiến trình học và nhận quà'}</h3>
      <p class="muted tiny" style="margin:6px 0 12px">${s.token
        ? `Bạn đang học với tên <b>${esc(s.username || s.userId.replace(/^u:/, ''))}</b>. Mở app trên máy khác thì đăng ký lại đúng tên này là thấy tiến trình cũ.`
        : 'Chỉ cần đặt một tên riêng. Đăng ký xong là điểm và tiến trình được lưu, đổi được quà thật.'}</p>
      <label class="tiny muted" for="bot-endpoint">Địa chỉ kết nối (đã cấu hình sẵn)</label><input class="field" id="bot-endpoint" type="url" value="${esc(s.endpoint || '')}">
      ${s.token ? '' : `<label class="tiny muted" for="reg-name" style="display:block;margin-top:10px">Tên đăng ký</label><input class="field" id="reg-name" type="text" maxlength="20" autocomplete="username" placeholder="vd: minh_anh9a" aria-describedby="reg-hint">
      <p class="tiny muted" id="reg-hint" style="margin-top:6px">3–20 ký tự: chữ thường, số hoặc dấu _. Tên đã có thì dùng lại được.</p>
      <button class="btn btn-block" id="reg-btn" type="button" style="margin-top:12px">Đăng ký</button>`}
      <button class="btn btn-ghost btn-block" id="sync-now" type="button" style="margin-top:8px">Cập nhật điểm mới nhất</button>
      <p class="tiny muted" style="margin-top:8px">Lần cập nhật gần nhất: ${s.lastSync ? new Date(s.lastSync).toLocaleString('vi-VN') : 'chưa có'}</p>
    </div>
    <div class="card" style="margin-top:12px"><small class="muted">Không có mạng vẫn đọc bài thoải mái. Khi làm bài thì cần mạng để điểm được ghi lại — app sẽ nhắc bạn ngay khi mất kết nối.</small></div>`;
  $('#bot-endpoint').onchange = (e) => { s.endpoint = e.target.value.trim().replace(/\/$/, ''); saveState(); };
  if ($('#reg-btn')) $('#reg-btn').onclick = async (e) => {
    const name = $('#reg-name').value.trim();
    if (!s.endpoint) return toast('Bạn điền địa chỉ kết nối trước nhé');
    if (!/^[a-z0-9_]{3,20}$/i.test(name)) return toast('Tên gồm 3–20 chữ, số hoặc dấu _ nhé');
    e.currentTarget.disabled = true;
    try {
      const res = await api('register', { username: name }, s.endpoint);
      s.userId = res.userId;
      s.username = res.username;
      s.token = res.token;
      s.regPrompted = true;
      await saveState();
      await hydrate();
      toast(res.isNew ? 'Đăng ký xong! Điểm và tiến trình giờ được lưu ✓' : `Tên "${res.username}" đã có người dùng — bạn đang vào tài khoản đó. Nếu không phải bạn, vào Cá nhân đổi tên khác.`);
      render();
    } catch (err) { toast(`Chưa đăng ký được: ${err.message}`); }
    finally { if (e.currentTarget.isConnected) e.currentTarget.disabled = false; }
  };
  $('#sync-now').onclick = async () => {
    try { await hydrate(); toast('Đã cập nhật điểm mới nhất ✓'); render(); }
    catch (err) { toast(`Chưa cập nhật được: ${err.message}`); }
  };
  paintPreview();
  wirePreview();
}

// ===== Bật thử nghiệm theme (CHỈ user quantrandev) =====
// Nút + selector chỉ được CHÈN vào DOM khi đúng userId === u:quantrandev (và đã đăng nhập);
// user khác không có phần tử nào. Tác dụng thật vẫn do server kiểm session (403 cho user khác).
const PREVIEW_NAMES = { xmas: 'Giáng Sinh', newyear: 'Tết Dương lịch', tet: 'Tết Nguyên đán', birthday: 'Happy Birthday' };
const previewEligible = () => { const s = getState(); return s.userId === PREVIEW_USER && !!s.token; };
function previewCardHtml() {
  const cur = previewOn() || '';
  const opts = [['', 'Tắt thử nghiệm'], ...THEME_KEYS.map((k) => [k, PREVIEW_NAMES[k]])]
    .map(([v, label]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${label}</option>`).join('');
  return `<div class="card" id="pv-card" style="margin-top:12px">
      <h3>🧪 Bật thử nghiệm theme</h3>
      <p class="muted tiny" style="margin:6px 0 10px">Chỉ tài khoản <b>quantrandev</b> có nút này. Chọn theme để xem thử ngay cả ngoài cửa sổ ngày; không ảnh hưởng điểm hay tiến trình.</p>
      <label class="tiny muted" for="pv-select">Theme thử nghiệm</label>
      <select class="field" id="pv-select">${opts}</select>
      <p class="tiny muted" id="pv-cur" style="margin-top:8px">${cur ? 'Đang xem thử: <b>' + PREVIEW_NAMES[cur] + '</b>' : 'Đang tắt thử nghiệm — dùng theme theo mùa.'}</p>
    </div>`;
}
function paintPreview() {
  const host = $('#screen-profile');
  if (!host) return;
  const exist = $('#pv-card');
  if (!previewEligible()) { if (exist) exist.remove(); return; }
  if (!exist) {
    // Chèn ngay dưới tiêu đề màn (trên cùng) để nút nổi #mini-fab bên phải không che khi cuộn.
    const head = [...host.children].filter((el) => el.classList && el.classList.contains('section-head'))[0];
    if (head) head.insertAdjacentHTML('afterend', previewCardHtml()); else host.insertAdjacentHTML('afterbegin', previewCardHtml());
  }
}
function wirePreview() {
  const sel = $('#pv-select');
  if (!sel) return;
  sel.onchange = async () => {
    const key = sel.value || null;
    sel.disabled = true;
    try {
      const res = await api('action', { action: { type: 'theme-preview', key }, actionId: actionId() });
      applyServer(res);
      await saveState();
      applySeason();
      toast(key ? `Đang xem thử theme ${PREVIEW_NAMES[key]} 🧪` : 'Đã tắt thử nghiệm theme');
      render();
    } catch (err) { toast(`Chưa đổi được: ${err.message}`); render(); }
  };
}

// ---- Bản đồ vùng đất (event) ----
// Hiện ĐỦ 6 vùng. Vùng chưa mở thì disable, vẫn thấy tên; riêng 2 vùng cuối còn ẩn cả
// tên + hình cho tới khi mở khoá. Mở khoá: admin bật (state.event) VÀ đã xong vùng trước.
const REGIONS = [
  { id: 'v1', emoji: '🏞️', name: 'Đất Việt Huyền Ký', desc: 'Sáu địa danh kỳ lạ của Việt Nam: hang động lớn nhất hành tinh, bãi đá cổ chưa ai giải mã, thành đá xây trong ba tháng…', done: '6 địa danh · 6 bức tranh' },
  { id: 'v2', emoji: '🪨', name: 'Đá Nghìn Năm', desc: 'Năm địa danh trên cao nguyên đá Hà Giang: cao nguyên karst trăm triệu năm, con đèo đục bằng tay, cột cờ cực Bắc, dinh thự đá xanh và bãi đá mặt trăng.', done: '5 địa danh · 5 bức tranh' },
  { id: 'v3', emoji: '⚙️', name: 'Đất Thép', desc: 'Năm địa danh của lịch sử kháng chiến: địa đạo ba tầng dưới đất Củ Chi, thành cổ bị san phẳng, ngã ba đường nơi mười cô gái nằm lại, cầu thép trăm tuổi và hang núi đầu nguồn.', done: '5 địa danh · 5 bức tranh' },
  { id: 'v4', emoji: '🌊', name: 'Mắt Biển', desc: 'Năm địa danh của biển đảo Việt Nam: cụm đảo granit được UNESCO công nhận, quần đảo rùa biển thiêng liêng, đảo tỏi trên miệng núi lửa ngủ, đảo ngọc lớn nhất vùng biển này và vịnh san hô đẹp nhất thế giới.', done: '5 địa danh · 5 bức tranh' },
  { id: 'v5', emoji: '🏯', name: 'Non Nước', desc: 'Năm địa danh di sản của dải đất miền Trung – Bắc: kinh thành Ngọ Môn trăm cột, phố cổ nghìn di tích bên sông, tháp Chăm gạch không vữa, ngôi chùa lớn nhất Việt Nam và tháp Bà trên đồi Cù Lao.', done: '5 địa danh · 5 bức tranh' },
  { id: 'v6', emoji: '🌍', name: 'Thế Giới', desc: 'Năm kỳ quan của năm châu lục: tường thành dài nhất hành tinh, đấu trường La Mã cổ, thành phố đá trên mây, kim tự tháp cổ nhất còn đứng và tháp sắt từng bị đòi dỡ.', done: '5 địa danh · 5 bức tranh' },
];
// id các địa danh của từng vùng — data.js nạp muộn (3D) nên có bảng dự phòng ở đây.
const REGION_LANDMARKS = {
  v1: ['sondoong', 'sapa', 'thanhho', 'ghenh', 'babie', 'bautrang'],
  v2: ['v2dongvan', 'v2mapileng', 'v2lungcu', 'v2vuong', 'v2saphin'],
  v3: ['v3cuchi', 'v3quangtri', 'v3dongloc', 'v3longbien', 'v3pacbo'],
  v4: ['v4culaocham', 'v4condao', 'v4lyson', 'v4phuquoc', 'v4nhathang'],
  v5: ['v5hue', 'v5hoian', 'v5myson', 'v5baidinh', 'v5ponagar'],
  v6: ['v6wall', 'v6colosseum', 'v6machu', 'v6giza', 'v6eiffel'],
};
const landmarksOf = (id) => (window.VUNG_REGIONS?.[id]?.landmarks || REGION_LANDMARKS[id] || []).map((x) => x.id || x);
// Vùng đã hoàn thành chưa (mọi địa danh đã nhận cả câu chuyện lẫn bức tranh).
function regionDone(id) {
  const rs = getState().regions || {};
  const ids = landmarksOf(id);
  return ids.length > 0 && ids.every((k) => rs[k] && rs[k].painting);
}
// User test do SERVER đánh dấu (`events.treasure_land.data.all`), không hardcode tên ở client:
// cờ này nghĩa là mọi event + mọi vùng đều mở, không phải xong vùng trước.
const regionTester = () => getState().events?.treasure_land?.data?.all === true;
// Vùng chơi được: server đã bật cho user này VÀ vùng đã có dữ liệu địa danh.
// User thường giữ luật cũ: phải xong vùng trước mới tới vùng sau.
function regionUnlocked(id, idx) {
  if (!eventRegionOpen(id) || !landmarksOf(id).length) return false;
  if (regionTester()) return true;
  return idx === 0 || regionDone(REGIONS[idx - 1].id);
}

function renderMap() {
  const world = $('#map-world');
  if (!world) return;
  const open = getState().events?.treasure_land?.data?.regions || {};
  if (!Object.keys(open).length) { world.innerHTML = ''; return; }   // event tắt: không để lại dấu gì
  const host = $('#vung1-root');
  // Đang xem bên trong một vùng thì không vẽ lại map tổng.
  if (host && !host.hidden) { if (window.__vung1Handle) window.__vung1Handle.start(); return; }
  world.innerHTML = `
    <div class="section-head"><div><h2>Vùng đất báu vật</h2><p>Mỗi vùng là một bản đồ riêng, mỗi địa danh giấu một bí mật thật</p></div></div>
    <div class="region-grid">${REGIONS.map((r, idx) => {
      const ready = landmarksOf(r.id).length > 0;          // vùng đã có dữ liệu địa danh
      // 2 vùng cuối: ẩn cả tên lẫn hình, chỉ để khung khoá (chưa muốn lộ event sắp tới).
      if (!ready && idx >= REGIONS.length - 2) return `<div class="region-card is-locked" aria-label="Vùng chưa mở khoá"><span class="rc-emoji" aria-hidden="true">🔒</span><b>Chưa mở khoá</b><small>Hoàn thành vùng trước để mở</small></div>`;
      if (regionUnlocked(r.id, idx)) {
        return `<button class="region-card is-open" type="button" data-region="${r.id}"><span class="rc-emoji" aria-hidden="true">${r.emoji}</span><b>${esc(r.name)}</b><small>${esc(r.desc || '')}</small><span class="rc-meta">${esc(r.done || '')}</span></button>`;
      }
      // Còn lại: thấy tên + emoji nhưng không bấm được (chưa có dữ liệu, hoặc chưa mở khoá).
      return `<button class="region-card is-locked is-off" type="button" disabled aria-disabled="true"><span class="rc-emoji" aria-hidden="true">${r.emoji}</span><b>${esc(r.name)}</b><small>${ready ? 'Hoàn thành vùng trước để mở' : 'Vùng này đang được dựng'}</small></button>`;
    }).join('')}</div>`;
  world.querySelectorAll('[data-region]').forEach((b) => { b.onclick = () => openVung1(b.dataset.region); });
}
const hasModules = 'noModule' in document.createElement('script');
// Markup gốc của khung vùng (canvas + các sheet) nằm trong index.html. Bản đồ 3D gắn renderer
// trực tiếp lên canvas đó nên đổi vùng phải trả lại khung gốc; chụp 1 lần ở đây.
const VUNG1_MARKUP = (() => { const h = $('#vung1-root'); return h ? h.innerHTML : ''; })();

// Gỡ bản đồ đang chạy: dispose WebGL (nếu là bản 3D) rồi trả khung gốc.
function unmountVung1() {
  const host = $('#vung1-root');
  if (window.__vung1Handle) {
    try { window.__vung1Handle.dispose ? window.__vung1Handle.dispose() : window.__vung1Handle.stop(); } catch { /* bản cache cũ không có dispose */ }
    window.__vung1Handle = null;
  }
  if (window.__vung1LiteHandle) { try { window.__vung1LiteHandle.stop(); } catch {} window.__vung1LiteHandle = null; }
  window.__vung1Ready = false;
  if (host) { host.innerHTML = VUNG1_MARKUP; delete host.dataset.lite; }
  liteLoading = false;
}

function openVung1(region = 'v1') {
  const host = $('#vung1-root');
  if (!host) return;
  if (!eventOpen(EVENT_TREASURE) || !eventRegionOpen(region)) { show('home'); return; }   // server chưa bật (hoặc vừa tắt)
  const s = getState();
  // Đổi vùng: dựng lại bản đồ với dữ liệu vùng mới (mỗi vùng một bộ địa danh/hình riêng).
  if (host.dataset.region && host.dataset.region !== region) unmountVung1();
  host.dataset.region = region;
  window.__vung1Hooks = {
    region,
    uid: s.userId || 'anon',
    regions: s.regions || {},
    tries: s.regionTry || {},
    back: leaveVung1,
    // Hiệu ứng điểm/quà của event: dùng lại modal celebrate có sẵn (không tự vẽ hiệu ứng).
    // Nhận 1 mốc hoặc cả lượt qua beats — cả lượt chỉ mở MỘT modal, cộng dồn điểm để
    // không chồng 2 modal. Mảnh ghép chỉ báo toast (không phải điểm). 2.6s sau tự đóng.
    reward: ({ kind, amount, gift, piece, beats } = {}) => {
      const list = Array.isArray(beats) ? beats : [{ kind, amount, gift, piece }];
      const drop = list.find((b) => b.piece);
      if (drop) toast(`🧩 Mảnh ghép vùng: ${drop.piece.have}/${drop.piece.total}`);
      const g = list.find((b) => b.gift)?.gift || null;
      const pts = list.filter((b) => Number(b.amount) > 0);
      const sum = pts.reduce((n, b) => n + (Number(b.amount) || 0), 0);
      const tier = pts.some((b) => b.kind === 'all') ? 'all' : pts.some((b) => b.kind === 'special') ? 'special' : '';
      if (!g && !sum) return;
      const flow = celebrate({
        pending: true,
        forceTier: tier === 'all' ? 'legend' : tier === 'special' ? 'epic' : undefined,
        eyebrow: g ? 'QUÀ ĐẶC BIỆT' : tier === 'all' ? 'TRỌN 6 VÙNG!' : tier === 'special' ? 'CÂU CHUYỆN ĐẶC BIỆT' : 'PHẦN THƯỞNG VÙNG ĐẤT',
      });
      setTimeout(() => flow.resolve({
        opened: g ? { icon: g.icon, name: g.name, cost: 0 } : { icon: '✦', name: 'Điểm thưởng' },
        item: g ? { icon: g.icon, name: g.name, cost: 0 } : undefined,
        boxCost: 0,
        xp: getState().xp,
        pointReward: sum || undefined,
      }), 240);
      setTimeout(() => flow.close(), 2600);
    },
    // Hỏi AI: dùng đúng luồng của bộ đề thi, chỉ đổi môn theo địa danh.
    askAI: (item) => askAI(item, item.subject),
    // Server là nguồn thật: app gửi đáp án đã chọn, server tự rút lại bộ câu của lượt này
    // rồi chấm (ngưỡng 70%). Client không gửi điểm và không quyết đúng/sai.
    award: async (kind, landmarkId, answers, traceMeta) => {
      const action = { type: 'region', kind, landmarkId };
      if (answers) action.answers = answers;
      if (traceMeta) { action.times = traceMeta.times || {}; if (traceMeta.startedAt) action.startedAt = traceMeta.startedAt; action.source = traceMeta.source || 'api:vung'; }
      const res = await api('action', { action, actionId: actionId() });
      const piece = res.piece || null;   // mảnh ghép vừa rơi (null nếu không phải lượt mở truyện)
      applyServer(res);
      stateRevision++;
      await saveState();
      renderStats();
      if (window.__vung1Hooks) { window.__vung1Hooks.regions = getState().regions || {}; window.__vung1Hooks.tries = getState().regionTry || {}; }
      // Hiệu ứng: gom các mốc của lượt này rồi chạy reward MỘT lần (modal không chồng nhau).
      // Bản đồ chỉ gọi reward(); app giữ hiệu ứng để mọi mốc dùng đúng một kiểu.
      const reward = window.__vung1Hooks?.reward;
      if (reward) {
        const beats = [];
        // Mở tranh xong là quà; lỗi thì khoe icon quà khai sẵn ở vung-data (chỉ để hiển thị).
        const showcase = Object.values(window.VUNG_REGIONS || {}).flatMap((r) => r.landmarks || []).find((l) => l.id === landmarkId);
        const gift = res.gift || (kind === 'painting' ? catalogReward(showcase?.gift) : null);
        if (gift) beats.push({ kind: 'gift', gift });
        if (piece) beats.push({ kind: 'piece', piece });
        // +200/+1000: hiện tổng điểm của lượt (gồm cả +30 vừa mở truyện) cho khớp ví.
        if (res.bonus > 0) beats.push({ kind: res.piece?.allOpened ? 'all' : 'special', amount: Number(res.gained) || 0 });
        else if (Number(res.gained) > 0) beats.push({ kind, amount: Number(res.gained) || 0, landmarkId });
        reward({ kind: 'turn', beats });
      }
      return { gained: Number(res.gained) || 0, correct: Number(res.correct) || 0, total: Number(res.total) || 0, passed: !!res.passed, tries: Number(getState().regionTry?.[landmarkId]) || 0, gift: res.gift || null, bonus: Number(res.bonus) || 0, piece: res.piece || null };
    },
  };
  $('#map-world').hidden = true;
  host.hidden = false;
  document.body.classList.add('is-map');
  if (s.userId && s.token) hydrate().catch(() => {});   // đồng bộ tiến trình vùng đã có trên server
  // three.js + vung1.js chỉ tải khi thật sự mở vùng, giữ app nhẹ.
  if (window.__vung1Handle) { window.__vung1Handle.start(); return; }
  if (window.__vung1LiteHandle) { window.__vung1LiteHandle.start(); return; }
  if (!hasModules) { openVung1Lite(); return; }         // WebView cũ: không có thẻ module
  // Module đã nạp ở lần mở trước → mount trực tiếp. Chèn lại thẻ <script type="module">
  // KHÔNG chạy lại (mỗi URL module chỉ thực thi 1 lần/document) — chính là bug đổi vùng.
  if (window.__vung1Mount) { window.__vung1Mount(host, window.__vung1Hooks); return; }
  window.__vung1Ready = false;
  const tag = document.createElement('script');
  tag.type = 'module';
  tag.src = './js/vung1-boot.js';
  tag.onerror = openVung1Lite;
  document.head.appendChild(tag);
  // Mạng chặn CDN / three.js không tải được: 8s thì chuyển bản nhẹ, không treo màn hình đen.
  setTimeout(() => { if (!window.__vung1Ready) openVung1Lite(); }, 8000);
}

// Bản 2D dùng chung js/vung-data.js với bản 3D, đố và câu chuyện y như nhau.
let liteLoading = false;
function openVung1Lite() {
  const host = $('#vung1-root');
  if (!host || window.__vung1Handle) return;
  if (host.dataset.lite || liteLoading) return;
  const loading = $('#v1-loading');
  if (loading) loading.style.display = 'none';
  const boot = () => {
    liteLoading = false;
    // Bản 2D dựng DOM riêng trong host. Trả khung gốc trước (canvas + sheet của bản 3D) để
    // khung không bị chồng, và đánh dấu dataset.lite để lần mở sau biết đường gỡ.
    if (!window.mountVung1Lite) { toast('Bản đồ chưa tải được trên máy này'); leaveVung1(); return; }
    host.innerHTML = VUNG1_MARKUP;
    host.dataset.lite = '1';
    window.__vung1LiteHandle = window.mountVung1Lite(host, window.__vung1Hooks);
  };
  liteLoading = true;
  const s1 = document.createElement('script');
  s1.src = './js/vung1-pool.js';
  s1.onload = () => {
    const s2 = document.createElement('script');
    s2.src = './js/vung-data.js';
    s2.onload = () => {
      const s3 = document.createElement('script');
      s3.src = './js/vung1-lite.js';
      s3.onload = boot;
      s3.onerror = boot;
      document.head.appendChild(s3);
    };
    s2.onerror = boot;
    document.head.appendChild(s2);
  };
  s1.onerror = boot;
  document.head.appendChild(s1);
}

function leaveVung1() {
  if (window.__vung1Handle) window.__vung1Handle.stop();
  if (window.__vung1LiteHandle) window.__vung1LiteHandle.stop();
  document.body.classList.remove('is-map');
  const host = $('#vung1-root'), world = $('#map-world');
  if (host) host.hidden = true;   // giữ dataset.region + handle: vào lại cùng vùng chỉ start() lại, không dựng lại WebGL
  if (world) { world.hidden = false; renderMap(); }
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

// Loading khi gọi AI: spinner ba chấm nhịp thở + câu cute xoay 2.5 giây.
// Dùng chung cho giải thích bài luyện/thử thách (modal) và mọi chỗ chờ AI khác.
const AI_CUTE = ['Đang nhờ AI nghĩ chút xíu…', 'AI đang gọt bút chì…', 'Chờ AI lật sách tra cứu…', 'AI đang vắt óc suy nghĩ…', 'Sắp xong rồi, đợi AI thêm chút nha…'];
let aiCuteTimer = 0;
function stopAiLoading() { clearInterval(aiCuteTimer); aiCuteTimer = 0; }
function startAiLoading(host) {
  stopAiLoading();
  host.innerHTML = `<div class="ai-load"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="txt"><span class="ai-load-txt">${AI_CUTE[0]}</span><span class="sub">Thường mất vài giây thôi.</span></span></div>`;
  const label = host.querySelector('.ai-load-txt');
  let i = 0;
  aiCuteTimer = setInterval(() => { i = (i + 1) % AI_CUTE.length; if (label) label.textContent = AI_CUTE[i]; }, 2500);
}

// subjectOf: event vùng đất dùng môn của địa danh, không phải môn đang chọn ở topbar.
async function askAI(item, subjectOf) {
  const modal = $('#ai-modal');
  const body = $('#ai-body');
  const seq = ++aiSeq;
  const subject = subjectOf || view.subject;
  const prompt = [
    `Môn ${SUBJECTS[subject]?.name || subject}, chương trình lớp 9.`,
    questionText(item, true),
    'Hãy giải thích cặn kẽ nhưng dễ hiểu: nêu kiến thức cần dùng, giải từng bước, nói rõ vì sao đáp án đúng và vì sao mỗi đáp án còn lại sai. Dùng tiếng Việt tự nhiên, câu đơn, từ ngữ lớp 9, không vượt chương trình.',
    'Trả lời bằng HTML ngắn gọn, chỉ dùng <p>, <strong>, <ul>, <li>, <code>. Không dùng thuộc tính, class, id, script, style, ảnh hoặc link. Tối đa 400 từ.',
  ].join('\n');
  modal.hidden = false;
  startAiLoading(body);
  $('#ai-close').onclick = () => { aiSeq++; stopAiLoading(); modal.hidden = true; };
  try {
    const res = await fetch(`${getState().endpoint || ''}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, token: getState().token, qid: item && item.id ? item.id : '' }),
    }).then((r) => r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` })));
    if (seq !== aiSeq) return;
    stopAiLoading();
    if (!res.ok) throw new Error(res.error || 'AI chưa trả lời được');
    body.innerHTML = `<div class="ai-answer">${sanitizeAiHtml(res.answer || '')}</div>`;
  } catch (err) {
    stopAiLoading();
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
  const res = await raw.json().catch(() => ({ ok: false, error: `HTTP ${raw.status}` }));
  if (raw.status >= 500) setConn(false);
  else setConn(true);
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
    // Quà admin + điểm danh: một hiệu ứng mở quà duy nhất, hiện trước guard để không bị
    // nuốt khi user nộp bài giữa lúc hydrate (server đã đánh dấu ngày).
    const gifts = data.gifts || [];
    if (data.dailyVisit || gifts.length) {
      const gift = gifts.length
        ? { amount: gifts.reduce((n, g) => n + (Number(g.amount) || 0), 0), note: gifts.find((g) => g.note)?.note || '' }
        : null;
      celebrate({ daily: data.dailyVisit || 0, gift, xp: data.state?.xp ?? getState().xp });
      gifts.forEach((g) => api('action', { action: { type: 'ackGift', giftId: g.id }, actionId: actionId() }).catch(() => {}));
    }
    if (rev !== stateRevision) return;
    applyServer(data);
    // Admin tắt sự kiện giữa chừng: đẩy user đang xem bản đồ về trang chủ ngay.
    if (view.name === 'map' && !eventOpen(EVENT_TREASURE)) { leaveVung1(); show('home'); return; }
    getState().lastSync = Date.now();
    getState().shopHash = `${getState().shopV}|${getState().shopNewV}|${getState().shopSeenV}`;
    await saveState();
    renderStats();
    if (['rewards', 'gifts', 'profile', 'home', 'missions', 'collection', 'exam'].includes(view.name)) render();
    // Chờ modal quà điểm danh đóng rồi mới bật popup "quà mới" để không chồng 2 modal.
    const showNews = () => checkShopNews().catch(() => {});
    // Nút nổi khuyến mãi vẽ ngay; popup khuyến mãi xếp sau popup quà mới để không chồng.
    paintPromoFab();
    const showPromo = () => checkPromoNews().catch(() => {});
    const showEvent = () => checkEventNews().catch(() => {});
    const showInvite = () => checkMiniInvite().catch(() => {});
    const showCards = () => checkCardNotice().catch(() => {});
    const showNotice = () => checkSystemNotice().catch(() => {});
    const showStreak = () => checkStreakPopup().catch(() => {});
    if (data.dailyVisit || (data.gifts || []).length) setTimeout(() => { showNews(); setTimeout(() => { showPromo(); showEvent(); showInvite(); showCards(); showNotice(); showStreak(); }, 600); }, 1200);
    else { showNews(); setTimeout(() => { showPromo(); showEvent(); showInvite(); showCards(); showNotice(); showStreak(); }, 600); }
  } finally { busy = false; }
}

// Theme mùa: cửa sổ ngày VN + cờ server (xmas dùng xmasTheme; 3 theme mới dùng themeOn).
// Chỉ 1 theme tại một thời điểm (server ép cờ loại trừ nhau). Nếu cache cũ lẫn nhiều cờ true thì
// ưu tiên Tết Nguyên đán > Tết Dương lịch > Noel > Sinh nhật — applySeason() chỉ gắn 1 data-season.
// Bật thử nghiệm: CHỈ user quantrandev và chỉ khi server đã trả themePreview cho đúng user này
// (server kiểm session; client còn kiểm lại userId để không lỡ cache của máy khác).
function previewOn() {
  const s = getState();
  if (s.userId !== PREVIEW_USER) return null;
  return previewOf({ themePreview: s.themePreview }, s.userId);
}
function seasonOn() {
  const th = getState().themeOn || {};
  return activeSeason(Date.now(), {
    xmas: getState().xmasTheme,
    newyear: th.newyear === true,
    tet: th.tet === true,
    birthday: th.birthday === true,
  }, xmasOn, previewOn());
}
function heroCopy() {
  const season = seasonOn();
  if (season === 'xmas') return { eyebrow: '🎄 GIÁNG SINH 2026', title: 'Chúc Giáng Sinh ấm áp!' };
  if (season === 'newyear') return { eyebrow: `🎆 NĂM MỚI ${newYearYear()}`, title: 'Happy New Year!' };
  if (season === 'tet') return { eyebrow: '🧧 XUÂN ĐINH MÙI 2027', title: 'Chúc Mừng Năm Mới!' };
  if (season === 'birthday') return { eyebrow: '🎂 HAPPY BIRTHDAY', title: 'Chúc mừng sinh nhật!' };
  return { eyebrow: 'NHIỆM VỤ HÔM NAY', title: 'Hôm nay học gì nào?' };
}
const SEASON_THEME_COLOR = { xmas: '#0B1F3C', newyear: '#140B2E', tet: '#7A1612', birthday: '#F7E8EE' };
function applySeason() {
  const season = seasonOn();
  const root = document.documentElement;
  if (season) { if (root.dataset.season !== season) root.dataset.season = season; }
  else if ('season' in root.dataset) delete root.dataset.season;
  paintHeroArt();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', SEASON_THEME_COLOR[season] || '#F7F6FB');
}
// Bức SVG Giáng Sinh ở đáy mọi .hero-quest (trời sao, trăng, cây thông tuyết, ông già Noel +
// tuần lộc, quả cầu/chuông đèn nhấp nháy). Chèn 1 lần cho mọi .hero-quest; CSS chỉ hiện khi
// html[data-season="xmas"], ẩn sẵn & pointer-events none nên không đụng theme thường.
const XMAS_HERO_ART = `<div class="xmas-hero-art" aria-hidden="true">
  <svg viewBox="0 0 900 170" preserveAspectRatio="xMidYMax slice" focusable="false">
    <defs>
      <linearGradient id="xh-hill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#F2F7FF"/>
        <stop offset="100%" stop-color="#BFD6F0"/>
      </linearGradient>
      <linearGradient id="xh-tree" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2C9A6A"/>
        <stop offset="100%" stop-color="#0E4631"/>
      </linearGradient>
      <radialGradient id="xh-moon" cx="42%" cy="38%" r="64%">
        <stop offset="0%" stop-color="#FFFBE6"/>
        <stop offset="70%" stop-color="#FFE39A"/>
        <stop offset="100%" stop-color="#FFCF6E"/>
      </radialGradient>
    </defs>
    <!-- sao trời lấp lánh -->
    <g fill="#FFFFFF" opacity=".9">
      <circle class="xh-st xh-st1" cx="30" cy="34" r="1.5"/><circle class="xh-st xh-st2" cx="96" cy="62" r="1.1"/><circle class="xh-st xh-st3" cx="160" cy="30" r="1.4"/>
      <circle class="xh-st xh-st4" cx="226" cy="54" r="1.1"/><circle class="xh-st xh-st1" cx="286" cy="34" r="1.4"/><circle class="xh-st xh-st2" cx="348" cy="60" r="1.1"/>
      <circle class="xh-st xh-st3" cx="474" cy="32" r="1.5"/><circle class="xh-st xh-st4" cx="540" cy="56" r="1.1"/><circle class="xh-st xh-st1" cx="606" cy="34" r="1.4"/>
      <circle class="xh-st xh-st2" cx="668" cy="62" r="1.1"/><circle class="xh-st xh-st3" cx="736" cy="30" r="1.4"/><circle class="xh-st xh-st4" cx="800" cy="54" r="1.2"/>
      <circle class="xh-st xh-st1" cx="862" cy="38" r="1.5"/><circle class="xh-st xh-st2" cx="120" cy="82" r="1"/><circle class="xh-st xh-st3" cx="700" cy="80" r="1"/>
    </g>
    <!-- vài ngôi sao 4 cánh nhấp nháy quanh cảnh chính -->
    <g transform="translate(306 26)"><g class="xh-glint xh-gl1"><path d="M0 -6 L1.5 -1.5 L6 0 L1.5 1.5 L0 6 L-1.5 1.5 L-6 0 L-1.5 -1.5 Z" fill="#FFF7DC"/></g></g>
    <g transform="translate(512 22)"><g class="xh-glint xh-gl2"><path d="M0 -4.5 L1.2 -1.2 L4.5 0 L1.2 1.2 L0 4.5 L-1.2 1.2 L-4.5 0 L-1.2 -1.2 Z" fill="#FFF7DC"/></g></g>
    <g transform="translate(656 70)"><g class="xh-glint xh-gl3"><path d="M0 -5 L1.3 -1.3 L5 0 L1.3 1.3 L0 5 L-1.3 1.3 L-5 0 L-1.3 -1.3 Z" fill="#FFE9A8"/></g></g>
    <!-- đồi tuyết full bề ngang -->
    <path d="M0 150 Q110 128 230 146 Q350 162 460 148 Q580 134 700 148 Q810 160 900 144 L900 170 L0 170 Z" fill="url(#xh-hill)"/>
    <!-- ===== cảnh chính (giữa khung: hiện đủ trên điện thoại) ===== -->
    <g transform="translate(241 33) scale(.85)">
      <!-- trăng: quầng toả nhẹ + mặt trăng phập phồng sáng -->
      <g transform="translate(122 72)">
        <circle class="xh-moonglow" cx="0" cy="0" r="42" fill="#FFD98A" opacity=".18"/>
        <g class="xh-moon-pulse"><circle cx="0" cy="0" r="20" fill="url(#xh-moon)"/></g>
      </g>
      <!-- chuỗi đèn nhấp nháy theo nhịp treo cong -->
      <path d="M20 46 Q140 82 250 58 Q360 36 470 66" fill="none" stroke="#FFD45E" stroke-opacity=".35" stroke-width="1.2"/>
      <g class="xh-bulb xh-b1" fill="#FFD45E"><circle cx="62" cy="55" r="7" opacity=".45"/><circle cx="62" cy="55" r="3.2"/></g>
      <g class="xh-bulb xh-b2" fill="#FF6B5E"><circle cx="134" cy="64" r="7" opacity=".45"/><circle cx="134" cy="64" r="3"/></g>
      <g class="xh-bulb xh-b3" fill="#7FE3B0"><circle cx="206" cy="63" r="7" opacity=".45"/><circle cx="206" cy="63" r="3.2"/></g>
      <g class="xh-bulb xh-b4" fill="#7FC8FF"><circle cx="288" cy="52" r="7" opacity=".45"/><circle cx="288" cy="52" r="3"/></g>
      <g class="xh-bulb xh-b5" fill="#FFD45E"><circle cx="364" cy="49" r="7" opacity=".45"/><circle cx="364" cy="49" r="3.2"/></g>
      <!-- quả cầu treo đung đưa quanh điểm buộc -->
      <g transform="translate(440 34)">
        <g class="xh-swing">
          <line x1="0" y1="0" x2="0" y2="18" stroke="#FFD45E" stroke-width="1" opacity=".7"/>
          <rect x="-3" y="15" width="6" height="3.4" rx="1.2" fill="#FFD45E"/>
          <circle cx="0" cy="26" r="8" fill="#E2503F"/>
          <path d="M-5 24 Q-3 22 -1 24" stroke="#FFB4A6" stroke-width="1.4" fill="none" stroke-linecap="round"/>
        </g>
      </g>
      <!-- cây thông trái -->
      <g transform="translate(52 156)">
        <rect x="-4" y="-14" width="8" height="16" rx="2.5" fill="#6B4A2E"/>
        <polygon points="0,-96 -24,-58 24,-58" fill="url(#xh-tree)"/>
        <polygon points="0,-72 -32,-30 32,-30" fill="#1B7048"/>
        <polygon points="0,-46 -40,-2 40,-2" fill="#166140"/>
        <path d="M0,-96 L-10,-76 Q-4,-80 0,-73 Q4,-80 10,-76 Z" fill="#FFFFFF" opacity=".95"/>
        <path d="M0,-72 L-13,-52 Q-5,-56 0,-49 Q5,-56 13,-52 Z" fill="#FFFFFF" opacity=".9"/>
        <polygon points="0,-112 3,-105 10,-104 5,-99 6,-92 0,-96 -6,-92 -5,-99 -10,-104 -3,-105" fill="#FFD45E"/>
      </g>
      <g transform="translate(96 160) scale(.66)">
        <rect x="-4" y="-12" width="8" height="14" rx="2.5" fill="#6B4A2E"/>
        <polygon points="0,-92 -24,-56 24,-56" fill="url(#xh-tree)"/>
        <polygon points="0,-68 -32,-28 32,-28" fill="#1B7048"/>
        <polygon points="0,-42 -38,-2 38,-2" fill="#166140"/>
        <path d="M0,-92 L-10,-72 Q-4,-76 0,-69 Q4,-76 10,-72 Z" fill="#FFFFFF" opacity=".92"/>
      </g>
      <!-- túp lều ánh sáng ấm: khói bay lên (3 bụi khói lệch nhịp) + cửa sổ ấm thở nhẹ -->
      <g transform="translate(250 142)">
        <g fill="#F4F8FF" opacity=".75">
          <circle class="xh-smoke xh-sm1" cx="14" cy="-46" r="4"/>
          <circle class="xh-smoke xh-sm2" cx="17" cy="-52" r="5"/>
          <circle class="xh-smoke xh-sm3" cx="13" cy="-49" r="3.4"/>
        </g>
        <rect x="-22" y="-18" width="44" height="24" rx="4" fill="#5B3A2A"/>
        <polygon points="-28,-16 0,-36 28,-16" fill="#F7F1E6"/>
        <polygon points="0,-36 28,-16 10,-16" fill="#DCE7F5"/>
        <circle class="xh-winglow" cx="0" cy="-4" r="15" fill="#FFD45E" opacity=".22"/>
        <rect class="xh-window" x="-8" y="-10" width="16" height="12" rx="2" fill="#FFD45E"/>
      </g>
      <!-- cây thông phải -->
      <g transform="translate(432 158)">
        <rect x="-4" y="-14" width="8" height="16" rx="2.5" fill="#6B4A2E"/>
        <polygon points="0,-94 -24,-56 24,-56" fill="url(#xh-tree)"/>
        <polygon points="0,-70 -32,-28 32,-28" fill="#1B7048"/>
        <polygon points="0,-44 -40,-2 40,-2" fill="#166140"/>
        <path d="M0,-94 L-10,-74 Q-4,-78 0,-71 Q4,-78 10,-74 Z" fill="#FFFFFF" opacity=".95"/>
        <path d="M0,-70 L-13,-50 Q-5,-54 0,-47 Q5,-54 13,-50 Z" fill="#FFFFFF" opacity=".9"/>
      </g>
      <g transform="translate(390 162) scale(.62)">
        <rect x="-4" y="-12" width="8" height="14" rx="2.5" fill="#6B4A2E"/>
        <polygon points="0,-88 -24,-54 24,-54" fill="url(#xh-tree)"/>
        <polygon points="0,-64 -32,-26 32,-26" fill="#1B7048"/>
        <polygon points="0,-40 -38,-2 38,-2" fill="#166140"/>
        <path d="M0,-88 L-10,-70 Q-4,-74 0,-67 Q4,-74 10,-70 Z" fill="#FFFFFF" opacity=".92"/>
      </g>
      <g fill="#FFFFFF" opacity=".92">
        <circle cx="170" cy="112" r="2"/><circle cx="224" cy="94" r="1.7"/><circle cx="300" cy="106" r="2.1"/>
        <circle cx="366" cy="86" r="1.7"/><circle cx="34" cy="116" r="1.8"/><circle cx="462" cy="110" r="2"/>
      </g>
    </g>
    <!-- ===== ông già Noel + tuần lộc bay ngang chậm (nhấp nhô nhẹ) =====
         Lớp ngoài chạy translate ngang 50s; lớp trong .xh-bob nhấp nhô lên xuống 2.6s. -->
    <g class="xh-fly">
      <g class="xh-bob">
        <g transform="translate(0 44) scale(.62)">
          <!-- dây cương nối xe với 2 tuần lộc -->
          <path d="M100 22 Q126 17 140 17 M150 15 Q166 11 188 8" stroke="#FFD45E" stroke-width="2.4" fill="none" opacity=".8"/>
          <g transform="translate(128 20)">
            <path d="M-8 16 L-10 30" stroke="#C79A6B" stroke-width="2.4" stroke-linecap="round" fill="none"/>
            <path d="M-2 16 L-2 30" stroke="#C79A6B" stroke-width="2.4" stroke-linecap="round" fill="none"/>
            <path d="M6 16 L8 30" stroke="#C79A6B" stroke-width="2.4" stroke-linecap="round" fill="none"/>
            <ellipse cx="0" cy="10" rx="15" ry="6.5" fill="#B07C50"/>
            <path d="M10 8 L16 0" stroke="#B07C50" stroke-width="5" stroke-linecap="round"/>
            <ellipse cx="18" cy="-2" rx="6" ry="4.2" fill="#B07C50"/><circle cx="23" cy="-1" r="2" fill="#FF5C50"/>
            <path d="M15 -7 Q13 -14 9 -15 M17 -7 Q19 -14 23 -15" stroke="#E0BC8E" stroke-width="1.6" fill="none" stroke-linecap="round"/>
          </g>
          <g transform="translate(184 12)">
            <path d="M-8 16 L-10 30" stroke="#C79A6B" stroke-width="2.4" stroke-linecap="round" fill="none"/>
            <path d="M-2 16 L-2 30" stroke="#C79A6B" stroke-width="2.4" stroke-linecap="round" fill="none"/>
            <path d="M6 16 L8 30" stroke="#C79A6B" stroke-width="2.4" stroke-linecap="round" fill="none"/>
            <ellipse cx="0" cy="10" rx="15" ry="6.5" fill="#B07C50"/>
            <path d="M10 8 L16 0" stroke="#B07C50" stroke-width="5" stroke-linecap="round"/>
            <ellipse cx="18" cy="-2" rx="6" ry="4.2" fill="#B07C50"/><circle cx="23" cy="-1" r="2" fill="#FF5C50"/>
            <path d="M15 -7 Q13 -14 9 -15 M17 -7 Q19 -14 23 -15" stroke="#E0BC8E" stroke-width="1.6" fill="none" stroke-linecap="round"/>
          </g>
          <path d="M-14 24 Q-6 42 16 42 L52 42 Q68 42 74 30 L64 30 Q60 36 50 36 L6 36 Z" fill="#C2352F"/>
          <path d="M-18 50 L60 50 Q68 50 70 42" stroke="#FFD45E" stroke-width="2.6" fill="none" stroke-linecap="round"/>
          <path d="M10 24 Q16 40 38 38 L42 26 Z" fill="#C2352F"/>
          <ellipse cx="28" cy="22" rx="8" ry="6" fill="#FFFFFF"/>
          <circle cx="28" cy="15" r="9.5" fill="#FFD9B8"/>
          <path d="M18 12 L38 12 L33 0 Z" fill="#C2352F"/>
          <rect x="17" y="11" width="22" height="4" rx="2" fill="#FFFFFF"/>
          <circle cx="33" cy="-1" r="3" fill="#FFFFFF"/>
        </g>
      </g>
    </g>
    <!-- ===== cây thông hai bên cho màn rộng (điện thoại cắt mất) ===== -->
    <g transform="translate(46 158) scale(.62)">
      <rect x="-4" y="-12" width="8" height="14" rx="2.5" fill="#6B4A2E"/>
      <polygon points="0,-90 -24,-56 24,-56" fill="url(#xh-tree)"/>
      <polygon points="0,-66 -32,-28 32,-28" fill="#1B7048"/>
      <polygon points="0,-42 -38,-2 38,-2" fill="#166140"/>
      <path d="M0,-90 L-10,-72 Q-4,-76 0,-69 Q4,-76 10,-72 Z" fill="#FFFFFF" opacity=".92"/>
    </g>
    <g transform="translate(108 160) scale(.7)">
      <rect x="-4" y="-12" width="8" height="14" rx="2.5" fill="#6B4A2E"/>
      <polygon points="0,-92 -24,-56 24,-56" fill="url(#xh-tree)"/>
      <polygon points="0,-68 -32,-28 32,-28" fill="#1B7048"/>
      <polygon points="0,-42 -38,-2 38,-2" fill="#166140"/>
      <path d="M0,-92 L-10,-74 Q-4,-78 0,-71 Q4,-78 10,-74 Z" fill="#FFFFFF" opacity=".92"/>
    </g>
    <g transform="translate(160 156) scale(.5)">
      <rect x="-4" y="-12" width="8" height="14" rx="2.5" fill="#6B4A2E"/>
      <polygon points="0,-88 -24,-54 24,-54" fill="url(#xh-tree)"/>
      <polygon points="0,-64 -32,-26 32,-26" fill="#1B7048"/>
      <polygon points="0,-40 -38,-2 38,-2" fill="#166140"/>
      <path d="M0,-88 L-10,-70 Q-4,-74 0,-67 Q4,-74 10,-70 Z" fill="#FFFFFF" opacity=".9"/>
    </g>
    <g transform="translate(854 158) scale(.62)">
      <rect x="-4" y="-12" width="8" height="14" rx="2.5" fill="#6B4A2E"/>
      <polygon points="0,-90 -24,-56 24,-56" fill="url(#xh-tree)"/>
      <polygon points="0,-66 -32,-28 32,-28" fill="#1B7048"/>
      <polygon points="0,-42 -38,-2 38,-2" fill="#166140"/>
      <path d="M0,-90 L-10,-72 Q-4,-76 0,-69 Q4,-76 10,-72 Z" fill="#FFFFFF" opacity=".92"/>
    </g>
    <g transform="translate(792 160) scale(.7)">
      <rect x="-4" y="-12" width="8" height="14" rx="2.5" fill="#6B4A2E"/>
      <polygon points="0,-92 -24,-56 24,-56" fill="url(#xh-tree)"/>
      <polygon points="0,-68 -32,-28 32,-28" fill="#1B7048"/>
      <polygon points="0,-42 -38,-2 38,-2" fill="#166140"/>
      <path d="M0,-92 L-10,-74 Q-4,-78 0,-71 Q4,-78 10,-74 Z" fill="#FFFFFF" opacity=".92"/>
    </g>
    <g transform="translate(740 156) scale(.5)">
      <rect x="-4" y="-12" width="8" height="14" rx="2.5" fill="#6B4A2E"/>
      <polygon points="0,-88 -24,-54 24,-54" fill="url(#xh-tree)"/>
      <polygon points="0,-64 -32,-26 32,-26" fill="#1B7048"/>
      <polygon points="0,-40 -38,-2 38,-2" fill="#166140"/>
      <path d="M0,-88 L-10,-70 Q-4,-74 0,-67 Q4,-74 10,-70 Z" fill="#FFFFFF" opacity=".9"/>
    </g>
    <g fill="#FFFFFF" opacity=".9">
      <circle cx="28" cy="104" r="2"/><circle cx="200" cy="124" r="1.8"/><circle cx="680" cy="118" r="1.9"/>
      <circle cx="872" cy="100" r="2"/><circle cx="640" cy="92" r="1.6"/><circle cx="240" cy="96" r="1.6"/>
    </g>
  </svg>
</div>`;

// Ba theme mùa mới: bức SVG ở đáy mọi .hero-quest (JS chèn kèm XMAS_HERO_ART). Ẩn sẵn; CSS chỉ
// hiện khi html[data-season="newyear"|"tet"|"birthday"]. Nằm dưới chữ/nút, pointer-events none.
const NEWYEAR_HERO_ART = `<div class="newyear-hero-art" aria-hidden="true">
  <svg viewBox="0 0 900 170" preserveAspectRatio="xMidYMax slice" focusable="false">
    <defs>
      <radialGradient id="nyh-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#FFC857" stop-opacity=".55"/><stop offset="100%" stop-color="#FFC857" stop-opacity="0"/></radialGradient>
      <linearGradient id="nyh-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF2B8"/><stop offset="100%" stop-color="#FFC857"/></linearGradient>
    </defs>
    <ellipse cx="450" cy="164" rx="380" ry="46" fill="url(#nyh-glow)"/>
    <g fill="#2B1C66" opacity=".85">
      <rect x="20" y="112" width="54" height="58"/><rect x="86" y="98" width="40" height="72"/><rect x="140" y="120" width="58" height="50"/>
      <rect x="210" y="104" width="44" height="66"/><rect x="270" y="128" width="52" height="42"/><rect x="336" y="118" width="40" height="52"/>
      <rect x="392" y="132" width="56" height="38"/><rect x="464" y="124" width="44" height="46"/><rect x="524" y="112" width="50" height="58"/>
      <rect x="590" y="128" width="48" height="42"/><rect x="654" y="106" width="42" height="64"/><rect x="712" y="120" width="56" height="50"/>
      <rect x="784" y="96" width="42" height="74"/><rect x="840" y="114" width="44" height="56"/>
    </g>
    <g fill="#FFD86B">
      <rect class="nyh-win nyh-w1" x="34" y="122" width="5" height="6"/><rect class="nyh-win nyh-w2" x="48" y="136" width="5" height="6"/><rect class="nyh-win nyh-w3" x="98" y="108" width="5" height="6"/><rect class="nyh-win nyh-w1" x="110" y="124" width="5" height="6"/>
      <rect class="nyh-win nyh-w2" x="152" y="130" width="5" height="6"/><rect class="nyh-win nyh-w3" x="168" y="142" width="5" height="6"/><rect class="nyh-win nyh-w1" x="222" y="114" width="5" height="6"/><rect class="nyh-win nyh-w2" x="236" y="130" width="5" height="6"/>
      <rect class="nyh-win nyh-w3" x="282" y="138" width="5" height="6"/><rect class="nyh-win nyh-w1" x="300" y="148" width="5" height="6"/><rect class="nyh-win nyh-w2" x="348" y="128" width="5" height="6"/><rect class="nyh-win nyh-w3" x="362" y="142" width="5" height="6"/>
      <rect class="nyh-win nyh-w1" x="404" y="142" width="5" height="6"/><rect class="nyh-win nyh-w2" x="424" y="150" width="5" height="6"/><rect class="nyh-win nyh-w3" x="476" y="134" width="5" height="6"/><rect class="nyh-win nyh-w1" x="490" y="148" width="5" height="6"/>
      <rect class="nyh-win nyh-w2" x="538" y="122" width="5" height="6"/><rect class="nyh-win nyh-w3" x="552" y="138" width="5" height="6"/><rect class="nyh-win nyh-w1" x="602" y="138" width="5" height="6"/><rect class="nyh-win nyh-w2" x="620" y="150" width="5" height="6"/>
      <rect class="nyh-win nyh-w3" x="666" y="116" width="5" height="6"/><rect class="nyh-win nyh-w1" x="680" y="132" width="5" height="6"/><rect class="nyh-win nyh-w2" x="726" y="130" width="5" height="6"/><rect class="nyh-win nyh-w3" x="744" y="144" width="5" height="6"/>
      <rect class="nyh-win nyh-w1" x="796" y="106" width="5" height="6"/><rect class="nyh-win nyh-w2" x="810" y="124" width="5" height="6"/><rect class="nyh-win nyh-w3" x="852" y="124" width="5" height="6"/><rect class="nyh-win nyh-w1" x="866" y="140" width="5" height="6"/>
    </g>
    <g transform="translate(318 52)"><g class="nyh-fw nyh-fw1" stroke="#FFD45E" stroke-width="2.4" stroke-linecap="round" fill="none">
      <path d="M0 -10 L0 -34 M7 -7 L24 -24 M10 0 L34 0 M7 7 L24 24 M0 10 L0 34 M-7 7 L-24 24 M-10 0 L-34 0 M-7 -7 L-24 -24"/>
      <circle cx="0" cy="-38" r="2.2" fill="#FFD45E" stroke="none"/><circle cx="38" cy="0" r="2.2" fill="#FFD45E" stroke="none"/><circle cx="-38" cy="0" r="2.2" fill="#FFD45E" stroke="none"/><circle cx="0" cy="38" r="2.2" fill="#FFD45E" stroke="none"/>
    </g></g>
    <g transform="translate(456 30)"><g class="nyh-fw nyh-fw2" stroke="#FF8FD0" stroke-width="2.2" stroke-linecap="round" fill="none">
      <path d="M0 -9 L0 -30 M6 -6 L20 -20 M9 0 L30 0 M6 6 L20 20 M0 9 L0 30 M-6 6 L-20 20 M-9 0 L-30 0 M-6 -6 L-20 -20"/>
      <circle cx="0" cy="-34" r="2" fill="#FF8FD0" stroke="none"/><circle cx="34" cy="0" r="2" fill="#FF8FD0" stroke="none"/><circle cx="-34" cy="0" r="2" fill="#FF8FD0" stroke="none"/><circle cx="0" cy="34" r="2" fill="#FF8FD0" stroke="none"/>
    </g></g>
    <g transform="translate(596 54)"><g class="nyh-fw nyh-fw3" stroke="#7FD4FF" stroke-width="2.4" stroke-linecap="round" fill="none">
      <path d="M0 -10 L0 -32 M7 -7 L22 -22 M10 0 L32 0 M7 7 L22 22 M0 10 L0 32 M-7 7 L-22 22 M-10 0 L-32 0 M-7 -7 L-22 -22"/>
      <circle cx="0" cy="-36" r="2.1" fill="#7FD4FF" stroke="none"/><circle cx="36" cy="0" r="2.1" fill="#7FD4FF" stroke="none"/><circle cx="-36" cy="0" r="2.1" fill="#7FD4FF" stroke="none"/><circle cx="0" cy="36" r="2.1" fill="#7FD4FF" stroke="none"/>
    </g></g>
    <g transform="translate(96 48)"><g class="nyh-fw nyh-fw2" stroke="#B993FF" stroke-width="2" stroke-linecap="round" fill="none"><path d="M0 -8 L0 -24 M6 -6 L16 -16 M8 0 L24 0 M6 6 L16 16 M0 8 L0 24 M-6 6 L-16 16 M-8 0 L-24 0 M-6 -6 L-16 -16"/></g></g>
    <g transform="translate(812 52)"><g class="nyh-fw nyh-fw1" stroke="#FFD45E" stroke-width="2" stroke-linecap="round" fill="none"><path d="M0 -8 L0 -24 M6 -6 L16 -16 M8 0 L24 0 M6 6 L16 16 M0 8 L0 24 M-6 6 L-16 16 M-8 0 L-24 0 M-6 -6 L-16 -16"/></g></g>
    <g transform="translate(262 138)">
      <g class="nyh-bob">
        <path d="M-8 -4 L-8 18 Q-8 24 0 24 Q8 24 8 18 L8 -4 Q8 -14 4 -24 L4 -36 L-4 -36 L-4 -24 Q-8 -14 -8 -4 Z" fill="#1E8A5A"/>
        <rect x="-2" y="-42" width="4" height="10" fill="#FFD45E"/><rect x="-3.5" y="-46" width="7" height="5" rx="1.5" fill="#FFC857"/>
        <path d="M-8 2 Q0 8 8 2 L8 10 Q0 15 -8 10 Z" fill="#FFD45E"/>
        <circle cx="-3" cy="-12" r="1.4" fill="#FFFFFF" opacity=".7"/>
      </g>
    </g>
    <g transform="translate(616 132)">
      <g class="nyh-clink nyh-clink-l">
        <path d="M-14 -22 L14 -22 Q13 -4 0 2 Q-13 -4 -14 -22 Z" fill="url(#nyh-glass)"/>
        <path d="M-13 -17 L13 -17 Q12 -8 0 -3 Q-12 -8 -13 -17 Z" fill="#FFE9A8" opacity=".85"/>
        <line x1="0" y1="2" x2="0" y2="16" stroke="#FFD45E" stroke-width="2"/>
        <line x1="-10" y1="17" x2="10" y2="17" stroke="#FFD45E" stroke-width="2" stroke-linecap="round"/>
      </g>
      <g transform="translate(30 -2)">
        <g class="nyh-clink nyh-clink-r">
          <path d="M-14 -22 L14 -22 Q13 -4 0 2 Q-13 -4 -14 -22 Z" fill="url(#nyh-glass)"/>
          <path d="M-13 -17 L13 -17 Q12 -8 0 -3 Q-12 -8 -13 -17 Z" fill="#FFE9A8" opacity=".85"/>
          <line x1="0" y1="2" x2="0" y2="16" stroke="#FFD45E" stroke-width="2"/>
          <line x1="-10" y1="17" x2="10" y2="17" stroke="#FFD45E" stroke-width="2" stroke-linecap="round"/>
        </g>
      </g>
      <circle class="nyh-spark" cx="15" cy="-30" r="2.4" fill="#FFF2B8"/>
      <circle class="nyh-spark nyh-sp2" cx="6" cy="-38" r="1.8" fill="#FFD45E"/>
    </g>
    <g class="nyh-conf">
      <circle cx="360" cy="96" r="2.2" fill="#FFD45E"/><circle cx="410" cy="118" r="2" fill="#FF8FD0"/><circle cx="500" cy="100" r="2.2" fill="#7FD4FF"/>
      <circle cx="540" cy="120" r="1.8" fill="#FFD45E"/><circle cx="378" cy="140" r="1.8" fill="#B993FF"/><circle cx="470" cy="142" r="2" fill="#FFD45E"/>
      <circle cx="660" cy="92" r="2" fill="#B993FF"/><circle cx="700" cy="124" r="1.8" fill="#FF8FD0"/><circle cx="180" cy="96" r="2" fill="#7FD4FF"/>
    </g>
  </svg>
</div>`;

const TET_HERO_ART = `<div class="tet-hero-art" aria-hidden="true">
  <svg viewBox="0 0 900 170" preserveAspectRatio="xMidYMax slice" focusable="false">
    <defs>
      <linearGradient id="th-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFD45E"/><stop offset="100%" stop-color="#E9A61F"/></linearGradient>
      <radialGradient id="th-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#FFE08A" stop-opacity=".6"/><stop offset="100%" stop-color="#FFE08A" stop-opacity="0"/></radialGradient>
      <linearGradient id="th-lan" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FF6A4A"/><stop offset="100%" stop-color="#C81E1E"/></linearGradient>
      <clipPath id="th-cdc"><rect x="-17" y="0" width="34" height="92" rx="5"/></clipPath>
      <linearGradient id="th-cdgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF6C8" stop-opacity="0"/><stop offset="50%" stop-color="#FFF6C8" stop-opacity=".8"/><stop offset="100%" stop-color="#FFF6C8" stop-opacity="0"/></linearGradient>
    </defs>
    <ellipse cx="450" cy="166" rx="230" ry="34" fill="url(#th-glow)"/>
    <g transform="translate(278 44)">
      <rect x="-17" y="0" width="34" height="92" rx="5" fill="#B81616" stroke="#FFD45E" stroke-width="2"/>
      <g fill="#FFD45E" opacity=".9">
        <rect x="-8" y="10" width="16" height="5" rx="2.5"/><rect x="-8" y="22" width="16" height="3.4" rx="1.6"/><rect x="-4" y="29" width="8" height="10" rx="2"/>
        <rect x="-8" y="46" width="16" height="3.4" rx="1.6"/><rect x="-7" y="53" width="14" height="5" rx="2.5"/><rect x="-8" y="64" width="16" height="3.4" rx="1.6"/><rect x="-3" y="71" width="6" height="9" rx="1.6"/>
      </g>
      <g clip-path="url(#th-cdc)"><rect class="th-cd th-cd1" x="-17" y="-30" width="34" height="26" fill="url(#th-cdgl)"/></g>
    </g>
    <g transform="translate(622 44)">
      <rect x="-17" y="0" width="34" height="92" rx="5" fill="#B81616" stroke="#FFD45E" stroke-width="2"/>
      <g fill="#FFD45E" opacity=".9">
        <rect x="-8" y="10" width="16" height="3.4" rx="1.6"/><rect x="-4" y="17" width="8" height="10" rx="2"/><rect x="-8" y="33" width="16" height="5" rx="2.5"/>
        <rect x="-8" y="46" width="16" height="3.4" rx="1.6"/><rect x="-7" y="53" width="14" height="5" rx="2.5"/><rect x="-8" y="64" width="16" height="3.4" rx="1.6"/><rect x="-3" y="71" width="6" height="9" rx="1.6"/>
      </g>
      <g clip-path="url(#th-cdc)"><rect class="th-cd th-cd2" x="-17" y="-30" width="34" height="26" fill="url(#th-cdgl)"/></g>
    </g>
    <path d="M296 18 Q450 44 604 18" fill="none" stroke="#FFE08A" stroke-width="1.5" opacity=".55"/>
    <g transform="translate(342 26)"><g class="th-swing th-s2"><line x1="0" y1="0" x2="0" y2="7" stroke="#FFD45E" stroke-width="1.2"/><ellipse cx="0" cy="19" rx="9" ry="11" fill="url(#th-lan)"/><rect x="-5" y="6" width="10" height="3" rx="1.2" fill="#FFD45E"/><rect x="-5" y="29" width="10" height="2.6" rx="1.2" fill="#FFD45E"/><line x1="0" y1="32" x2="0" y2="40" stroke="#FFD45E" stroke-width="1.2"/></g></g>
    <g transform="translate(558 26)"><g class="th-swing th-s2"><line x1="0" y1="0" x2="0" y2="7" stroke="#FFD45E" stroke-width="1.2"/><ellipse cx="0" cy="19" rx="9" ry="11" fill="url(#th-lan)"/><rect x="-5" y="6" width="10" height="3" rx="1.2" fill="#FFD45E"/><rect x="-5" y="29" width="10" height="2.6" rx="1.2" fill="#FFD45E"/><line x1="0" y1="32" x2="0" y2="40" stroke="#FFD45E" stroke-width="1.2"/></g></g>
    <g transform="translate(450 30)"><g class="th-swing"><line x1="0" y1="0" x2="0" y2="7" stroke="#FFD45E" stroke-width="1.2"/><ellipse cx="0" cy="22" rx="12" ry="14" fill="url(#th-lan)"/><rect x="-6" y="7" width="12" height="3.4" rx="1.2" fill="#FFD45E"/><rect x="-6" y="34" width="12" height="3" rx="1.2" fill="#FFD45E"/><line x1="0" y1="37" x2="0" y2="47" stroke="#FFD45E" stroke-width="1.4"/></g></g>
    <g transform="translate(330 104)"><g class="th-fw th-fw2" stroke="#FFB86B" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="M0 -7 L0 -20 M5 -5 L14 -14 M7 0 L20 0 M5 5 L14 14 M0 7 L0 20 M-5 5 L-14 14 M-7 0 L-20 0 M-5 -5 L-14 -14"/></g></g>
    <g transform="translate(570 104)"><g class="th-fw th-fw2" stroke="#FFB86B" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="M0 -7 L0 -20 M5 -5 L14 -14 M7 0 L20 0 M5 5 L14 14 M0 7 L0 20 M-5 5 L-14 14 M-7 0 L-20 0 M-5 -5 L-14 -14"/></g></g>
    <g transform="translate(450 104)"><g class="th-fw th-fw1" stroke="#FFE08A" stroke-width="2" stroke-linecap="round" fill="none"><path d="M0 -6 L0 -18 M5 -4 L13 -12 M6 0 L18 0 M5 4 L13 12 M0 6 L0 18 M-5 4 L-13 12 M-6 0 L-18 0 M-5 -4 L-13 -12"/></g></g>
    <path d="M250 152 Q330 140 410 150 Q470 160 540 150 Q590 142 650 152 L650 170 L250 170 Z" fill="url(#th-ground)" opacity=".55"/>
    <g transform="translate(398 137) rotate(-4)">
      <rect x="-21" y="-18" width="42" height="36" rx="6" fill="#2F7D3B"/>
      <rect x="-21" y="-18" width="42" height="36" rx="6" fill="none" stroke="#1F5C2A" stroke-width="2"/>
      <path d="M-21 -6 L21 -6 M-21 6 L21 6 M-7 -18 L-7 18 M7 -18 L7 18" stroke="#66B36A" stroke-width="1.3" opacity=".55" fill="none"/>
      <path d="M0 -18 L0 18 M-21 0 L21 0" stroke="#FFD45E" stroke-width="2.8"/>
      <path d="M0 -18 Q7 -25 11 -17 M0 18 Q7 25 11 17" stroke="#FFD45E" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    </g>
    <g transform="translate(452 138)">
      <g class="th-env th-e1"><rect x="-10" y="-16" width="20" height="30" rx="3" fill="#D92626"/><rect x="-10" y="-16" width="20" height="30" rx="3" fill="none" stroke="#FFD45E" stroke-width="1.5"/><circle cx="0" cy="-2" r="6" fill="#FFD45E"/><rect x="-2.4" y="-5.2" width="4.8" height="6.6" rx="1" fill="#C81E1E"/></g>
      <g transform="translate(22 3)"><g class="th-env th-e2"><rect x="-10" y="-16" width="20" height="30" rx="3" fill="#E83232"/><rect x="-10" y="-16" width="20" height="30" rx="3" fill="none" stroke="#FFD45E" stroke-width="1.5"/><circle cx="0" cy="-2" r="6" fill="#FFD45E"/><rect x="-2.4" y="-5.2" width="4.8" height="6.6" rx="2" fill="#C81E1E"/></g></g>
    </g>
    <g transform="translate(510 146)" class="th-gold">
      <ellipse cx="0" cy="0" rx="14" ry="7" fill="#FFD45E"/><ellipse cx="0" cy="-4" rx="10.5" ry="5.4" fill="#FFE38A"/><rect x="-2.6" y="-9" width="5.2" height="6.4" rx="2" fill="#FFD45E"/>
    </g>
    <g transform="translate(640 148) scale(-1 1)" class="th-bl th-br">
      <path d="M0 0 Q36 -24 78 -42 M40 -18 Q56 -34 84 -30 M52 -27 Q58 -46 72 -52" fill="none" stroke="#7A4A22" stroke-width="3" stroke-linecap="round"/>
      <g><circle cx="22" cy="-14" r="6" fill="#FFD84A"/><circle cx="22" cy="-14" r="2.2" fill="#E9A61F"/></g>
      <g><circle cx="44" cy="-28" r="7" fill="#FFE066"/><circle cx="44" cy="-28" r="2.4" fill="#E9A61F"/></g>
      <g><circle cx="66" cy="-40" r="6" fill="#FFD84A"/><circle cx="72" cy="-52" r="4.6" fill="#FFE066"/></g>
      <g><circle cx="84" cy="-30" r="5.6" fill="#FFD84A"/><circle cx="84" cy="-30" r="2" fill="#E9A61F"/></g>
      <g><circle cx="58" cy="-12" r="4.8" fill="#FFE066"/><circle cx="96" cy="-46" r="4.4" fill="#FFD84A"/></g>
      <g><circle cx="34" cy="-48" r="4.2" fill="#FFE066"/><circle cx="12" cy="-6" r="4" fill="#FFD84A"/></g>
    </g>
    <g transform="translate(282 150)" class="th-bl th-blw">
      <path d="M0 0 Q30 -22 66 -40 M34 -18 Q48 -34 70 -32 M44 -27 Q52 -46 64 -52" fill="none" stroke="#7A4A22" stroke-width="3" stroke-linecap="round"/>
      <g><circle cx="18" cy="-13" r="5.6" fill="#FF9BC0"/><circle cx="18" cy="-13" r="2" fill="#E0507F"/></g>
      <g><circle cx="38" cy="-27" r="6.4" fill="#FFB3D0"/><circle cx="38" cy="-27" r="2.2" fill="#E0507F"/></g>
      <g><circle cx="56" cy="-38" r="5.6" fill="#FF9BC0"/><circle cx="62" cy="-50" r="4.4" fill="#FFB3D0"/></g>
      <g><circle cx="70" cy="-32" r="5" fill="#FF9BC0"/><circle cx="50" cy="-10" r="4.4" fill="#FFB3D0"/></g>
      <g><circle cx="84" cy="-44" r="4" fill="#FF9BC0"/><circle cx="30" cy="-46" r="4" fill="#FFB3D0"/></g>
    </g>
  </svg>
</div>`;

const BIRTHDAY_HERO_ART = `<div class="birthday-hero-art" aria-hidden="true">
  <svg viewBox="0 0 900 170" preserveAspectRatio="xMidYMax slice" focusable="false">
    <defs>
      <linearGradient id="bh-cake" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFE9C4"/><stop offset="100%" stop-color="#F4C27E"/></linearGradient>
    </defs>
    <path d="M20 10 Q450 64 880 10" fill="none" stroke="#B98CC9" stroke-width="1.6" opacity=".65"/>
    <g class="bh-flags">
      <polygon points="120,22 140,24 126,46" fill="#FF9BC0"/><polygon points="176,28 196,29 183,52" fill="#9FE3D4"/><polygon points="232,33 252,34 239,56" fill="#C4B0FF"/>
      <polygon points="288,37 308,37 297,60" fill="#FFD98A"/><polygon points="344,40 364,39 354,62" fill="#FF9BC0"/><polygon points="400,41 420,40 411,63" fill="#9FE3D4"/>
      <polygon points="456,41 476,41 467,64" fill="#C4B0FF"/><polygon points="512,40 532,39 522,62" fill="#FFD98A"/><polygon points="568,38 588,37 577,60" fill="#FF9BC0"/>
      <polygon points="624,35 644,34 632,57" fill="#9FE3D4"/><polygon points="680,31 700,29 688,52" fill="#C4B0FF"/><polygon points="736,26 756,24 743,47" fill="#FFD98A"/>
      <polygon points="790,20 810,17 798,41" fill="#FF9BC0"/>
    </g>
    <g transform="translate(282 96)">
      <path d="M0 66 Q-6 40 -22 14 M10 66 Q6 34 22 6 M4 66 Q2 44 0 22" fill="none" stroke="#B98CC9" stroke-width="1.4" opacity=".7"/>
      <g class="bh-bob bh-b1"><ellipse cx="-22" cy="0" rx="17" ry="21" fill="#FF9BC0"/><path d="M-30 -12 Q-26 -18 -18 -18" stroke="#FFFFFF" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/><polygon points="-22,21 -17,28 -27,28" fill="#FF9BC0"/></g>
      <g class="bh-bob bh-b2"><ellipse cx="4" cy="-16" rx="18" ry="22" fill="#C4B0FF"/><path d="M-4 -28 Q0 -34 8 -34" stroke="#FFFFFF" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/><polygon points="4,6 9,13 -1,13" fill="#C4B0FF"/></g>
      <g class="bh-bob bh-b3"><ellipse cx="28" cy="-6" rx="16" ry="20" fill="#FFD98A"/><path d="M20 -18 Q24 -24 32 -24" stroke="#FFFFFF" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/><polygon points="28,14 33,21 23,21" fill="#FFD98A"/></g>
    </g>
    <g transform="translate(616 96)">
      <path d="M-10 66 Q-6 38 -22 8 M0 66 Q-2 36 8 -4 M10 66 Q8 44 24 16" fill="none" stroke="#B98CC9" stroke-width="1.4" opacity=".7"/>
      <g class="bh-bob bh-b2"><ellipse cx="-22" cy="-4" rx="17" ry="21" fill="#9FE3D4"/><path d="M-30 -16 Q-26 -22 -18 -22" stroke="#FFFFFF" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/><polygon points="-22,17 -17,24 -27,24" fill="#9FE3D4"/></g>
      <g class="bh-bob bh-b3"><ellipse cx="6" cy="-16" rx="18" ry="22" fill="#FF9BC0"/><path d="M-2 -28 Q2 -34 10 -34" stroke="#FFFFFF" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/><polygon points="6,6 11,13 1,13" fill="#FF9BC0"/></g>
      <g class="bh-bob bh-b1"><ellipse cx="26" cy="0" rx="16" ry="20" fill="#C4B0FF"/><path d="M18 -12 Q22 -18 30 -18" stroke="#FFFFFF" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/><polygon points="26,20 31,27 21,27" fill="#C4B0FF"/></g>
    </g>
    <g transform="translate(450 130)">
      <ellipse cx="0" cy="32" rx="64" ry="10" fill="#C77FA8" opacity=".28"/>
      <rect x="-40" y="2" width="80" height="28" rx="6" fill="url(#bh-cake)"/>
      <path d="M-40 4 Q-30 14 -20 4 Q-10 14 0 4 Q10 14 20 4 Q30 14 40 4 L40 10 Q30 18 20 10 Q10 18 0 10 Q-10 18 -20 10 Q-30 18 -40 10 Z" fill="#FF9BC0"/>
      <rect x="-28" y="-18" width="56" height="22" rx="5" fill="url(#bh-cake)"/>
      <path d="M-28 -16 Q-20 -8 -12 -16 Q-4 -8 4 -16 Q12 -8 20 -16 Q24 -11 28 -15 L28 -11 Q20 -4 12 -11 Q4 -4 -4 -11 Q-12 -4 -20 -11 Q-24 -7 -28 -11 Z" fill="#FFF0F6"/>
      <circle cx="-22" cy="-2" r="3" fill="#FF6FA5"/><circle cx="22" cy="-2" r="3" fill="#FF6FA5"/><circle cx="0" cy="-2" r="3" fill="#FFD45E"/>
      <rect x="-20" y="-30" width="5" height="13" rx="2" fill="#FF9BC0"/>
      <rect x="-2.5" y="-32" width="5" height="15" rx="2" fill="#9FE3D4"/>
      <rect x="15" y="-30" width="5" height="13" rx="2" fill="#C4B0FF"/>
      <ellipse class="bh-flame bh-f1" cx="-17.5" cy="-36" rx="3.4" ry="5.6" fill="#FFD45E"/>
      <ellipse class="bh-flame bh-f2" cx="0" cy="-38" rx="3.6" ry="6" fill="#FFB347"/>
      <ellipse class="bh-flame bh-f3" cx="17.5" cy="-36" rx="3.4" ry="5.6" fill="#FFD45E"/>
      <g class="bh-spark bh-sk1"><path d="M0 -5 L1.3 -1.3 L5 0 L1.3 1.3 L0 5 L-1.3 1.3 L-5 0 L-1.3 -1.3 Z" fill="#FFF4C8"/></g>
      <g class="bh-spark bh-sk2" transform="translate(-44 -22)"><path d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1 Z" fill="#FFE08A"/></g>
      <g class="bh-spark bh-sk3" transform="translate(44 -16)"><path d="M0 -4.2 L1.1 -1.1 L4.2 0 L1.1 1.1 L0 4.2 L-1.1 1.1 L-4.2 0 L-1.1 -1.1 Z" fill="#FFF4C8"/></g>
      <g class="bh-spark bh-sk4" transform="translate(10 -58)"><circle r="1.8" fill="#FFF4C8"/></g>
      <g class="bh-spark bh-sk5" transform="translate(-14 -62)"><circle r="1.5" fill="#FFE08A"/></g>
    </g>
    <g transform="translate(368 152)"><rect x="-15" y="-18" width="30" height="24" rx="4" fill="#C4B0FF"/><rect x="-3" y="-18" width="6" height="24" fill="#FFF0F6"/><rect x="-15" y="-8" width="30" height="5" fill="#FFF0F6"/><path d="M0 -18 Q-9 -28 -12 -19 M0 -18 Q9 -28 12 -19" stroke="#FFF0F6" stroke-width="3" fill="none"/></g>
    <g transform="translate(534 152)"><rect x="-14" y="-16" width="28" height="22" rx="4" fill="#9FE3D4"/><rect x="-3" y="-16" width="6" height="22" fill="#FFF0F6"/><rect x="-14" y="-7" width="28" height="5" fill="#FFF0F6"/><path d="M0 -16 Q-8 -25 -11 -17 M0 -16 Q8 -25 11 -17" stroke="#FFF0F6" stroke-width="3" fill="none"/></g>
    <g class="bh-conf">
      <circle cx="330" cy="60" r="2.4" fill="#FF9BC0"/><circle cx="396" cy="76" r="2" fill="#9FE3D4"/><circle cx="486" cy="62" r="2.4" fill="#FFD98A"/>
      <circle cx="548" cy="84" r="2.2" fill="#C4B0FF"/><circle cx="412" cy="100" r="1.8" fill="#FFD98A"/><circle cx="500" cy="104" r="2" fill="#FF9BC0"/>
      <circle cx="168" cy="120" r="2.2" fill="#C4B0FF"/><circle cx="728" cy="112" r="2.2" fill="#9FE3D4"/><circle cx="110" cy="70" r="2" fill="#FF9BC0"/><circle cx="790" cy="74" r="2" fill="#FFD98A"/>
    </g>
  </svg>
</div>`;

function paintHeroArt() {
  // Chèn đủ 4 khối (ẩn/hiện bằng CSS theo data-season); thiếu khối nào thì chèn bù.
  document.querySelectorAll('.hero-quest').forEach((el) => {
    if (!el.querySelector('.xmas-hero-art')) el.insertAdjacentHTML('afterbegin', XMAS_HERO_ART);
    if (!el.querySelector('.newyear-hero-art')) el.insertAdjacentHTML('afterbegin', NEWYEAR_HERO_ART);
    if (!el.querySelector('.tet-hero-art')) el.insertAdjacentHTML('afterbegin', TET_HERO_ART);
    if (!el.querySelector('.birthday-hero-art')) el.insertAdjacentHTML('afterbegin', BIRTHDAY_HERO_ART);
  });
}

function render() {
  applySeason();
  // Đang làm bài/thi (chưa tới kết quả): tuyết nhẹ hơn nữa, không xao nhãng không gian học.
  document.body.classList.toggle('is-quizzing', !!(view.quiz && !view.quiz.done));
  renderStats();
  ({ home: renderHome, lesson: renderLesson, practice: renderPractice, exam: renderExam, missions: renderMissions, rewards: renderRewards, promos: renderPromos, gifts: renderGifts, collection: renderCollection, profile: renderProfile, map: renderMap, minigames: renderMinigames }[view.name] || renderHome)();
  paintPreview();
  paintPromoFab();
  paintHeroArt();
  paintMiniFab();
  checkPromoExpiry();
}

document.querySelectorAll('.nav-item').forEach((b) => {
  b.addEventListener('click', () => {
    view.quiz = null;
    show(b.dataset.nav);
  });
});

// ---- Đổi môn: một nút ở topbar, một menu cho cả app ----
if ($('#subject-pill')) $('#subject-pill').onclick = (e) => { e.stopPropagation(); toggleSubjectMenu(); };
document.querySelectorAll('[data-pick-subject]').forEach((b) => { b.onclick = () => pickSubject(b.dataset.pickSubject); });
// Bấm ra ngoài, Esc, hay chọn mục đều đóng menu.
document.addEventListener('click', (e) => { if (subjectMenuOpen() && !e.target.closest('#subject-menu, #subject-pill')) closeSubjectMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && subjectMenuOpen()) closeSubjectMenu(); });
window.addEventListener('hashchange', () => closeSubjectMenu());
window.addEventListener('hashchange', () => {
  const name = location.hash.slice(1);
  if (screens.includes(name) && name !== view.name) { view.quiz = null; show(name); }
});

subscribe(() => { if (['rewards', 'gifts', 'profile', 'missions'].includes(view.name)) renderStats(); });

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

// Đồng hồ đếm ngược Tết Dương lịch: cập nhật mỗi giây khi hero có #ny-count.
setInterval(() => {
  const el = document.getElementById('ny-count');
  if (el && seasonOn() === 'newyear') el.textContent = '⏳ ' + newYearCountdown(Date.now());
}, 1000);

const initialScreen = location.hash.slice(1);
if (screens.includes(initialScreen)) view.name = initialScreen;
setTimeout(hideSplash, 6000); // chốt an toàn: mạng chậm cũng không treo splash
loadState().then(async () => {
  splashText('Đang tải bài học...');
  await loadContentCache();
  show(view.name);
  const hasConn = getState().endpoint && getState().token;
  splashText(hasConn ? 'Đang lấy điểm & tiến trình...' : 'Sẵn sàng rồi!');
  await hydrate().catch(() => {});
  hideSplash();
  scheduleRegisterPrompt();
  // Tour chạy trên UI thật, chỉ ở lần mở đầu tiên. Đợi splash trượt xong cho khỏi chồng hình.
  if (!tourSeen()) setTimeout(() => startTour({ go: (name) => show(name) }), 520);
});
setInterval(() => hydrate().catch(() => {}), 5 * 60 * 1000);
// Trạng thái kết nối cập nhật gần realtime: ping nhẹ mỗi 15s. Ping cũng bắt configV —
// admin sửa quà/tỉ lệ thì app tự nạp lại ngay thay vì chờ 5 phút.
// ===== Nạp lại danh mục quà ngay (không chờ ping 15s) =====
// Popup và giá cùng đến từ 1 lần ping, nên bấm thông báo rồi mở Quà ngay có thể thấy giá
// cũ tới 15s. refreshShop() gọi 1 request `state`, ghi giá mới vào state rồi vẽ lại.
let shopFetchedAt = 0;
let refreshing = null;
async function refreshShop() {
  if (!getState().endpoint || !getState().token) return;
  if (refreshing) return refreshing;            // gộp nhiều lời gọi cùng lúc
  refreshing = (async () => {
    try {
      const data = await api('state');
      if (Array.isArray(data.rewards)) getState().rewards = data.rewards;
      if (Array.isArray(data.promotions)) getState().promotions = data.promotions;
      if (data.promo !== undefined) getState().promo = data.promo && data.promo.endsAt > Date.now() ? data.promo : null;
      if (data.promoNew) getState().promoNew = data.promoNew;
      if (typeof data.xmasTheme === 'boolean') { getState().xmasTheme = data.xmasTheme; cacheXmasFlag(data.xmasTheme); }
      if (data.themeOn && typeof data.themeOn === 'object') { getState().themeOn = data.themeOn; cacheThemeFlags(data.themeOn); }
      if (data.themePreview !== undefined) { getState().themePreview = getState().userId === PREVIEW_USER && data.themePreview ? data.themePreview : null; cachePreview(getState().themePreview, getState().userId); }
      shopFetchedAt = Date.now();
      await saveState();
      if (['rewards', 'home', 'promos', 'gifts'].includes(view.name)) render();
      else paintPromoFab();
    } catch { /* mất mạng: ping hoặc lần mở sau sẽ bù */ }
    finally { refreshing = null; }
  })();
  return refreshing;
}

let polling = false;
async function pollConn() {
  if (polling || !getState().endpoint || !getState().token || navigator.onLine === false) return;
  polling = true;
  try {
    const ping = await api('ping');
    // Thông báo hệ thống realtime: ping 15s mang về → hiện popup ngay, không cần reload.
    if (Array.isArray(ping.notices)) {
      getState().notices = ping.notices;
      if (ping.notices.length) checkSystemNotice().catch(() => {});
    }
    // shopV đổi (admin sửa/thêm/xoá quà, hoặc sửa code rồi restart server) -> nạp lại
    // danh mục quà (KHÔNG báo "quà mới" — chỉ push quà mới từ backlog mới báo).
    const seenV = getState().shopVSeen;
    // shopV đổi (sửa/xoá/làm mới quà) -> nạp lại danh mục, KHÔNG bật popup "quà mới".
    // Chỉ push quà mới từ backlog (ping.shopNew có version) mới bật thông báo đó.
    if (ping.shopNew) { getState().shopVSeen = ping.shopV || seenV; hydrate().catch(() => {}); }
    else if (seenV && ping.shopV && ping.shopV !== seenV) hydrate().catch(() => {});
    getState().shopVSeen = ping.shopV || seenV;
    // configV đổi (admin duyệt đơn, sửa quà, đổi tỉ lệ...) -> nạp lại ngay. Trước đây chỉ
    // ghi số rồi chờ hydrate 5 phút, nên admin bấm "đã gửi" mà giỏ quà user vẫn "đang tới".
    if (ping.configV && ping.configV !== getState().configV) {
      getState().configV = ping.configV;
      hydrate().catch(() => {});
    }
    // Danh mục quà server đã tính sẵn giá sau khuyến mãi. Ping trả kèm `rewards` — phải
    // gán vào state, nếu không popup hiện mà giá vẫn là bản cũ cho tới khi mở lại app.
    let rewardsChanged = false;
    const xmasChanged = typeof ping.xmasTheme === 'boolean' && ping.xmasTheme !== getState().xmasTheme;
    if (xmasChanged) { getState().xmasTheme = ping.xmasTheme; cacheXmasFlag(ping.xmasTheme); applySeason(); if (view.name === 'home') render(); }
    const themeChanged = !!(ping.themeOn && typeof ping.themeOn === 'object' && JSON.stringify(ping.themeOn) !== JSON.stringify(getState().themeOn || {}));
    if (themeChanged) { getState().themeOn = ping.themeOn; cacheThemeFlags(ping.themeOn); applySeason(); if (view.name === 'home') render(); }
    // Thử nghiệm theme (chỉ quantrandev): server trả themePreview; giá trị đổi -> áp ngay.
    if (previewEligible() && ping.themePreview !== undefined && (ping.themePreview || null) !== (getState().themePreview || null)) {
      getState().themePreview = ping.themePreview || null; cachePreview(getState().themePreview, getState().userId); applySeason(); render();
    }
    if (Array.isArray(ping.rewards)) {
      const before = JSON.stringify((getState().rewards || []).map((r) => [r.id, r.cost]));
      const after = JSON.stringify(ping.rewards.map((r) => [r.id, r.cost]));
      if (before !== after) { getState().rewards = ping.rewards; rewardsChanged = true; }
    }
    if (Array.isArray(ping.promotions)) getState().promotions = ping.promotions;
    // Khuyến mãi admin vừa bật: cập nhật trong RAM để nút nổi hiện ngay, rồi bật popup.
    const promoNow = ping.promo && ping.promo.endsAt > Date.now() ? ping.promo : null;
    const promoChanged = (promoNow?.id || '') !== (getState().promo?.id || '');
    if (promoChanged) { getState().promo = promoNow; paintPromoFab(); }
    if (ping.promoNew) { getState().promoNew = ping.promoNew; getState().promo = promoNow; refreshShop().catch(() => {}); checkPromoNews().catch(() => {}); }
    // Giá đổi (chương trình mới/hết hạn) -> vẽ lại màn đang mở ngay, không cần F5.
    if (rewardsChanged || promoChanged) {
      saveState();
      if (['rewards', 'home', 'promos', 'gifts'].includes(view.name)) render();
    }
  } catch { /* api() đã bật badge mất kết nối */ }
  finally { polling = false; }
}
setInterval(pollConn, 15000);
setTimeout(pollConn, 3000);
// mạng về thì chưa chắc server sống: để hydrate() tự xác nhận kết nối thật
window.addEventListener('online', () => { hydrate().catch(() => {}); });
window.addEventListener('offline', () => setConn(false));

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// ===== Bản mới: tự phát hiện và tải lại =====
// version.json do scripts/stamp-sw.mjs sinh từ hash nội dung file shell, nên đổi bất kỳ
// CSS/JS nào là số này đổi. Mở app mà thấy khác bản đã lưu: xoá cache SW + tải lại một lần.
// Nhờ vậy user không phải xoá dữ liệu trang hay cài lại app khi có bản mới.
// 'appver:reloaded' chặn vòng lặp: tải lại đúng 1 lần cho mỗi version.
const APPVER_KEY = 'appver:v1';
const APPVER_RELOADED = 'appver:reloaded';
async function checkAppVersion() {
  let res;
  try { res = await fetch(`./version.json?_=${Date.now()}`, { cache: 'no-store' }); } catch { return; }
  if (!res.ok) return;
  const next = String((await res.json().catch(() => ({})))?.version || '');
  if (!next) return;
  let saved = '';
  try { saved = localStorage.getItem(APPVER_KEY) || ''; } catch { return; }
  try { localStorage.setItem(APPVER_KEY, next); } catch { /* storage bị chặn: bỏ qua */ }
  // Lần đầu mở trên máy này thì chỉ ghi nhận, không tải lại.
  if (!saved || saved === next) return;
  let reloadedFor = '';
  try { reloadedFor = sessionStorage.getItem(APPVER_RELOADED) || ''; } catch { /* bỏ qua */ }
  if (reloadedFor === next) return;
  try { sessionStorage.setItem(APPVER_RELOADED, next); } catch { /* bỏ qua */ }
  try {
    if (globalThis.caches) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch { /* không xoá được thì cứ tải lại, SW mới sẽ tự thay */ }
  location.reload();
}
window.addEventListener('load', () => { checkAppVersion(); });
// Quay lại app (PWA hay tab cũ) cũng kiểm tra — bản deploy mới lên là thấy ngay.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkAppVersion();
  logUiEvent(document.hidden ? 'visibility-hidden' : 'visibility-visible');
});
window.addEventListener('focus', () => logUiEvent('focus'));
window.addEventListener('blur', () => logUiEvent('blur'));
window.addEventListener('pagehide', () => logUiEvent('pagehide'));

// Self-check: every question has a valid answer index and four options.
(function selfCheck() {
  for (const subject of Object.keys(SUBJECTS)) {
    const steps = getSteps(subject);
    for (const step of steps) {
      for (const q of step.questions) {
        if (q.options.length !== 4 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= 4) {
          console.error('Invalid question', subject, step.id, q.q);
        }
      }
    }
  }
})();
