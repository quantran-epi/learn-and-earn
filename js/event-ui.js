// Phần UI dùng chung cho 3 trang event (Cá Lớn, Đền Hùng, Chùa Hương) — vanilla DOM,
// không framework, không tailwind. Chỉ dựng chuỗi HTML + icon SVG (chép từ component boss).
export const ICON = {
  sound: (muted) => `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 9.5 H8 L13 5.5 V18.5 L8 14.5 H4 Z" fill="currentColor"/>${muted ? '<path d="M16.5 9.5 L21 14 M21 9.5 L16.5 14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' : '<path d="M16.2 9.2 C17.6 10.6 17.6 13.4 16.2 14.8 M19 6.8 C21.8 9.6 21.8 14.4 19 17.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'}</svg>`,
  help: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M9.6 9.5 C9.6 8.1 10.7 7.2 12.1 7.2 C13.5 7.2 14.5 8 14.5 9.2 C14.5 10.6 12.8 11.2 12.2 12.4 V13.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12.2" cy="16.4" r="1.1" fill="currentColor"/></svg>`,
  back: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5 L8 12 L15 19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2" stroke="currentColor" stroke-width="1.9"/><path d="M8.5 10.5 V8 C8.5 6 10.1 4.5 12 4.5 C13.9 4.5 15.5 6 15.5 8 V10.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12.5 L9.8 17.2 L19 7.8" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  heart: (on) => `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 20 C5 15 3 11.5 3 8.8 C3 6.3 5 4.5 7.3 4.5 C9.2 4.5 10.9 5.6 12 7.3 C13.1 5.6 14.8 4.5 16.7 4.5 C19 4.5 21 6.3 21 8.8 C21 11.5 19 15 12 20 Z" fill="${on ? '#ff6b7a' : 'rgba(255,255,255,.12)'}" stroke="${on ? '#ffc2c8' : 'rgba(255,255,255,.35)'}" stroke-width="1.5"/></svg>`,
  lantern: (on) => `<svg viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M14 4 C16.8 8 18.8 11.4 18.8 15 C18.8 18.3 16.7 21 14 21 C11.3 21 9.2 18.3 9.2 15 C9.2 11.4 11.2 8 14 4 Z" fill="${on ? '#f7c954' : 'rgba(255,245,220,.12)'}" stroke="${on ? '#6d1c15' : 'rgba(247,225,180,.38)'}" stroke-width="1.6"/><path d="M9.4 16 C6.5 14.5 5 12.2 5.4 9.5 C8 10.2 9.8 11.8 10.8 14" fill="${on ? '#d9483b' : 'rgba(255,245,220,.08)'}" stroke="${on ? '#6d1c15' : 'rgba(247,225,180,.3)'}" stroke-width="1.3"/><path d="M18.6 16 C21.5 14.5 23 12.2 22.6 9.5 C20 10.2 18.2 11.8 17.2 14" fill="${on ? '#d9483b' : 'rgba(255,245,220,.08)'}" stroke="${on ? '#6d1c15' : 'rgba(247,225,180,.3)'}" stroke-width="1.3"/>${on ? '<circle cx="14" cy="14.5" r="2.6" fill="#fff8dc"/>' : ''}<path d="M8.5 22.5 H19.5" stroke="${on ? '#e7b54b' : 'rgba(247,225,180,.3)'}" stroke-width="2" stroke-linecap="round"/></svg>`,
  blossom: (on) => `<svg viewBox="0 0 28 28" fill="none" aria-hidden="true"><g transform="translate(14,14)">${[0, 72, 144, 216, 288].map((d) => `<ellipse cx="0" cy="-5.2" rx="3.4" ry="4.8" transform="rotate(${d})" fill="${on ? '#e04f3e' : 'rgba(244,238,224,.12)'}" stroke="${on ? '#681a13' : 'rgba(242,201,104,.38)'}" stroke-width="1.1"/>`).join('')}<circle cx="0" cy="0" r="2.4" fill="${on ? '#ffe599' : 'rgba(244,238,224,.18)'}"/></g></svg>`,
  crestHung: (cls = '') => `<svg viewBox="0 0 64 64" fill="none" class="${cls}" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#3b1b16" stroke="#e7b54b" stroke-width="2.4"/><circle cx="32" cy="32" r="24" stroke="#f5cf72" stroke-width="1" stroke-dasharray="3 3"/><circle cx="32" cy="32" r="17" stroke="#e7b54b" stroke-width="1.3"/><circle cx="32" cy="32" r="11" stroke="#f5cf72" stroke-width="0.9"/><path d="M32 22 L33.8 27.5 L38.5 24 L36.6 29.4 L42 30.2 L36.9 32.5 L40.6 37 L35.2 35.5 L35.4 41.2 L32 36.7 L28.6 41.2 L28.8 35.5 L23.4 37 L27.1 32.5 L22 30.2 L27.4 29.4 L25.5 24 L30.2 27.5 Z" fill="#f7c954"/></svg>`,
  crestHuong: (cls = '') => `<svg viewBox="0 0 64 64" fill="none" class="${cls}" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#183233" stroke="#f2c968" stroke-width="2.2"/><circle cx="32" cy="32" r="23.5" stroke="rgba(242,201,104,.45)" stroke-width="1" stroke-dasharray="3 3"/><path d="M13 38 Q22 20 32 28 Q42 18 51 38 Z" fill="#2e5958"/><g transform="translate(32,23)"><circle cx="0" cy="-6" r="4.2" fill="#e04f3e"/><circle cx="5.7" cy="-1.8" r="4.2" fill="#d94636"/><circle cx="3.5" cy="4.8" r="4.2" fill="#e04f3e"/><circle cx="-3.5" cy="4.8" r="4.2" fill="#d94636"/><circle cx="-5.7" cy="-1.8" r="4.2" fill="#e04f3e"/><circle cx="0" cy="0" r="2.4" fill="#ffe58f"/></g><path d="M15 41 Q23 38 32 41 T49 41 M19 47 Q25.5 44.5 32 47 T45 47" stroke="#f2c968" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  giftHung: (id) => {
    if (id === 'trau_cau') return `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#3a2018" stroke="#e7b54b" stroke-width="1.6"/><path d="M13 28 C10 19 14 11 22 9 C24 16 21 24 13 28 Z" fill="#4a8c57"/><ellipse cx="25" cy="24" rx="5.5" ry="7" fill="#a8c963"/></svg>`;
    if (id === 'banh_giay') return `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#3a2018" stroke="#e7b54b" stroke-width="1.6"/><ellipse cx="20" cy="26" rx="12" ry="5" fill="#467b4b"/><ellipse cx="16.5" cy="20" rx="7.5" ry="5.5" fill="#faf4e4"/><ellipse cx="24" cy="18" rx="7.2" ry="5.2" fill="#fffaf0"/></svg>`;
    if (id === 'banh_chung') return `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#3a2018" stroke="#e7b54b" stroke-width="1.6"/><rect x="9" y="9" width="22" height="22" rx="3" fill="#3e7d47"/><path d="M16 9 V31 M24 9 V31 M9 16 H31 M9 24 H31" stroke="#ebd398" stroke-width="1.6"/></svg>`;
    return ICON.crestHung('');
  },
  giftHuong: (id) => {
    if (id === 'hoa_gao') return `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#183233" stroke="#f2c968" stroke-width="1.6"/><g transform="translate(20,20)">${[0, 72, 144, 216, 288].map((d) => `<ellipse cx="0" cy="-6.2" rx="4.2" ry="6" transform="rotate(${d})" fill="#e04f3e"/>`).join('')}<circle cx="0" cy="0" r="3" fill="#ffe599"/></g></svg>`;
    if (id === 'la_sen') return `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#183233" stroke="#f2c968" stroke-width="1.6"/><path d="M20 20 L31 18 A11.5 11.5 0 1 1 28 11 Z" fill="#4a9165"/><ellipse cx="22" cy="14" rx="3.8" ry="5" fill="#f3a6b8"/></svg>`;
    if (id === 'nhanh_truc') return `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#183233" stroke="#f2c968" stroke-width="1.6"/><path d="M16 31 L22 9" stroke="#7fb37c" stroke-width="2.8" stroke-linecap="round"/><path d="M19 20 Q27 17 31 19 Q26 23 19 20 Z" fill="#5b9b63"/><path d="M21 13 Q13 10 9 14 Q14 16 21 13 Z" fill="#6fb075"/></svg>`;
    return `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#183233" stroke="#f2c968" stroke-width="1.6"/><path d="M15 12 H25 L27 28 H13 Z" fill="#d9a441"/><circle cx="20" cy="31" r="2.4" fill="#f2c968"/></svg>`;
  },
};
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Bơm HTML vào #ui và gắn handler theo data-act (delegation 1 chỗ).
export function mountUI(root, html, actions) {
  root.innerHTML = html;
  if (actions && !root.__bound) {
    root.__bound = true;
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      if (b.tagName === 'BUTTON') b.blur();
      const fn = root.__acts && root.__acts[b.dataset.act];
      if (fn) fn(b, e);
    });
    root.addEventListener('mouseover', (e) => {
      const b = e.target.closest('[data-hover]');
      if (!b) return;
      const fn = root.__acts && root.__acts.hover;
      if (fn) fn(b, e);
    });
  }
  root.__acts = Object.assign(root.__acts || {}, actions || {});
}
export function denyHTML(msg) {
  return `<div class="deny"><p style="font-size:15px;line-height:1.5;max-width:340px">${esc(msg)}</p><a href="../index.html">← Về app</a></div>`;
}
