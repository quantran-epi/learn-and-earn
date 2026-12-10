// Hiệu ứng "+N ✦" bay lên khi được cộng điểm, cho 2 trang chơi riêng
// (docs/sponza-secret.html, docs/winter-12-nights.html). Trong app thì dùng `celebrate()`
// có sẵn ở js/app.js — file này chỉ là bản nhẹ vì 2 trang kia không nạp app UI.
// Thuần DOM, không thư viện; tôn trọng prefers-reduced-motion.
let styleReady = false;
function ensureStyle() {
  if (styleReady) return;
  styleReady = true;
  const s = document.createElement('style');
  s.textContent = `
    .fx-gain{position:fixed;left:50%;top:38%;z-index:90;pointer-events:none;
      font-weight:800;font-size:30px;letter-spacing:.01em;color:#ffd166;
      text-shadow:0 2px 14px rgba(0,0,0,.75),0 0 28px rgba(255,209,102,.45);
      transform:translate(-50%,0);animation:fxGain 1.5s cubic-bezier(.2,.8,.3,1) forwards}
    .fx-gain small{display:block;font-size:12px;font-weight:600;color:#eef4ff;
      opacity:.85;margin-top:2px;letter-spacing:.02em}
    @keyframes fxGain{
      0%{opacity:0;transform:translate(-50%,14px) scale(.85)}
      18%{opacity:1;transform:translate(-50%,-4px) scale(1)}
      70%{opacity:1;transform:translate(-50%,-26px) scale(1)}
      100%{opacity:0;transform:translate(-50%,-52px) scale(.96)}}
    @media (prefers-reduced-motion:reduce){
      .fx-gain{animation-duration:.9s}
    }`;
  document.head.appendChild(s);
}

// amount: số điểm; note: dòng nhỏ dưới (bỏ trống được). Trả Promise xong khi hiệu ứng hết.
export function floatGain(amount, note = '') {
  ensureStyle();
  const el = document.createElement('div');
  el.className = 'fx-gain';
  el.setAttribute('role', 'status');
  el.innerHTML = `+${Math.round(amount)} ✦${note ? `<small>${note}</small>` : ''}`;
  document.body.appendChild(el);
  return new Promise((resolve) => setTimeout(() => { el.remove(); resolve(); }, 1500));
}
