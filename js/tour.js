// Tour guide chạy trên UI thật (không phải ảnh chụp). Hiện một lần ở lần mở app đầu
// tiên; bấm "Bỏ qua" ở bước nào thì thôi vĩnh viễn.
//
// Cách hoạt động: tìm phần tử thật bằng selector, tô sáng bằng một lớp phủ tối có
// "lỗ" (dùng box-shadow lớn quanh chính phần tử, không cắt cú pháp mask), tới gần
// phần tử đó nhờ flex order, rồi gọi onBefore để chuyển màn nếu bước đó ở màn khác.
// Phần tử không có trong DOM lúc chạy -> bỏ bước đó, không treo tour.

const KEY = 'tour-seen:v1';

export const tourSeen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };
const markSeen = () => { try { localStorage.setItem(KEY, '1'); } catch { /* private mode */ } };

// onBefore chạy TRƯỚC khi đo vị trí, để phần tử của màn đích đã có trong DOM.
const STEPS = [
  {
    sel: '#subject-pill',
    title: 'Đổi môn ở đây',
    body: 'Toán, Vật lý, Tiếng Anh — bấm vào đây là đổi. Lộ trình, luyện tập và thử thách đều đổi theo môn bạn chọn.',
  },
  {
    sel: '#stat-streak',
    title: 'Lửa là chuỗi ngày học',
    body: 'Học mỗi ngày để giữ lửa. Đứt một ngày là lửa tắt, nên cố giữ đều nhé.',
  },
  {
    sel: '#stat-xp',
    title: 'Điểm để đổi quà thật',
    body: 'Chữ ✦ là điểm bạn kiếm được. Mỗi đề luyện được cộng điểm 5 lượt mỗi tháng, mỗi môn tối đa 3 lượt mỗi ngày, tất cả các môn tối đa 9 lượt mỗi ngày. Đủ điểm là đổi quà.',
  },
  {
    sel: '#hero-cta',
    title: 'Bắt đầu từ đây',
    body: 'Mỗi ngày đi một bài. Nút này luôn dẫn tới bài tiếp theo cần học — không phải chọn gì cả.',
    onBefore: (ctx) => ctx.go('home'),
  },
  {
    sel: '[data-nav="rewards"]',
    title: 'Xem quà ở tab Đổi quà',
    body: 'Vào đây để xem mình đổi được món gì. Quà càng xịn càng cần chăm học lâu hơn.',
  },
];

let active = null;

export function startTour(ctx) {
  if (active) return;
  const steps = STEPS.map((s) => ({ ...s, el: document.querySelector(s.sel) })).filter((s) => s.el);
  if (!steps.length) { markSeen(); return; }

  const root = document.createElement('div');
  root.className = 'tour';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'tour-title');
  root.innerHTML = `
    <div class="tour-dim" aria-hidden="true">
      <i class="tour-pane tp-top"></i><i class="tour-pane tp-bottom"></i>
      <i class="tour-pane tp-left"></i><i class="tour-pane tp-right"></i>
    </div>
    <div class="tour-spot" aria-hidden="true"></div>
    <div class="tour-tip" role="document">
      <p class="tour-step" aria-hidden="true"></p>
      <h3 class="tour-title" id="tour-title"></h3>
      <p class="tour-body"></p>
      <div class="tour-actions">
        <button class="tour-skip" type="button">Bỏ qua</button>
        <button class="tour-next btn" type="button">Tiếp →</button>
      </div>
    </div>`;
  document.body.appendChild(root);
  document.documentElement.classList.add('tour-open');

  const spot = root.querySelector('.tour-spot');
  const panes = {
    top: root.querySelector('.tp-top'), bottom: root.querySelector('.tp-bottom'),
    left: root.querySelector('.tp-left'), right: root.querySelector('.tp-right'),
  };
  const tip = root.querySelector('.tour-tip');
  const stepEl = root.querySelector('.tour-step');
  const titleEl = root.querySelector('.tour-title');
  const bodyEl = root.querySelector('.tour-body');
  const nextBtn = root.querySelector('.tour-next');
  const skipBtn = root.querySelector('.tour-skip');

  let i = 0;
  let lastFocus = document.activeElement;

  const finish = () => {
    markSeen();
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', place);
    window.removeEventListener('scroll', place, true);
    document.documentElement.classList.remove('tour-open');
    root.remove();
    active = null;
    lastFocus?.focus?.({ preventScroll: true });
  };

  const place = () => {
    const step = steps[i];
    if (!step) return;
    const r = step.el.getBoundingClientRect();
    // Vùng tô sáng gồm cả phần đệm nhỏ để viền quanh pill nhìn thoáng.
    const pad = step.pad ?? 6;
    const vx = Math.max(0, r.left - pad);
    const vy = Math.max(0, r.top - pad);
    const vw = r.width + pad * 2;
    const vh = r.height + pad * 2;
    spot.style.left = `${vx}px`;
    spot.style.top = `${vy}px`;
    spot.style.width = `${vw}px`;
    spot.style.height = `${vh}px`;
    // Bốn tấm tối ghép quanh vùng sáng. Không dùng box-shadow lan 9999px hay mask:
    // Chrome có clamp cho bóng khổng lồ, và WebView cũ không có mask.
    const H = window.innerHeight, W = window.innerWidth;
    const box = (el, x, y, w, h) => {
      el.style.left = `${x}px`; el.style.top = `${y}px`;
      el.style.width = `${Math.max(0, w)}px`; el.style.height = `${Math.max(0, h)}px`;
    };
    box(panes.top, 0, 0, W, vy);
    box(panes.bottom, 0, vy + vh, W, H - (vy + vh));
    box(panes.left, 0, vy, vx, vh);
    box(panes.right, vx + vw, vy, W - (vx + vw), vh);

    // Đặt hộp chú thích: ưa dưới phần tử, không đủ chỗ thì lên trên, luôn trong màn.
    const tipGap = 12;
    const tipH = tip.offsetHeight || 160;
    const tipW = tip.offsetWidth || 300;
    const below = r.bottom + pad + tipGap;
    const above = r.top - pad - tipGap - tipH;
    const top = below + tipH <= window.innerHeight - 8 ? below : Math.max(8, above);
    const left = Math.min(Math.max(8, r.left + r.width / 2 - tipW / 2), window.innerWidth - tipW - 8);
    tip.style.top = `${top}px`;
    tip.style.left = `${left}px`;
  };

  const render = () => {
    const step = steps[i];
    if (!step) return finish();
    if (step.onBefore) step.onBefore(ctx);
    // Sau khi đổi màn, phần tử có thể được vẽ lại — lấy lại tham chiếu mới.
    step.el = document.querySelector(step.sel) || step.el;
    stepEl.textContent = `${i + 1}/${steps.length}`;
    titleEl.textContent = step.title;
    bodyEl.textContent = step.body;
    nextBtn.textContent = i === steps.length - 1 ? 'Bắt đầu học →' : 'Tiếp →';
    step.el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    // Chờ một nhịp để màn đích vẽ xong (render() đồng bộ, nhưng scroll mượt cần frame).
    requestAnimationFrame(() => requestAnimationFrame(place));
  };

  const advance = () => { if (i < steps.length - 1) { i++; render(); } else finish(); };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); finish(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); advance(); }
    else if (e.key === 'Tab') { e.preventDefault(); nextBtn.focus(); }
  };

  nextBtn.addEventListener('click', advance);
  skipBtn.addEventListener('click', finish);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, true);

  active = { finish };
  render();
  nextBtn.focus({ preventScroll: true });
}

export function stopTour() { active?.finish(); }
