// Khung 5 mảnh ghép quà tối thượng — CHỈ placeholder/khung chung phía client.
// Không tên quà, không chữ thương hiệu, không hình/art thật, không id/giá/tier thật:
// server giữ toàn bộ và chỉ trả art từng mảnh đã mở + tên/giá khi đủ 5 mảnh (API có auth).
export const ULTRA_PIECES = 5;

export function ultraPiecesOf(state) {
  const n = Math.floor(Number(state && state.ultraPieces) || 0);
  return Math.max(0, Math.min(ULTRA_PIECES, n));
}


// Khung jigsaw chung 400×400 (5 ô khớp nhau, chỉ là hình khối chung — không chứa hình/tên quà).
function knobEdge(ax, ay, bx, by, sign) {
  const dx = bx - ax, dy = by - ay;
  const L = Math.hypot(dx, dy);
  const ux = dx / L, uy = dy / L;
  const nx = dy === 0 ? 0 : sign, ny = dy === 0 ? sign : 0;
  const Hh = 0.28 * L;
  const pt = (f, g) => [ax + ux * L * f + nx * Hh * g, ay + uy * L * f + ny * Hh * g];
  const P = [
    pt(0.35, 0), pt(0.35, 0.22), pt(0.30, 0.35), pt(0.30, 0.5),
    pt(0.30, 0.78), pt(0.38, 1), pt(0.5, 1),
    pt(0.62, 1), pt(0.70, 0.78), pt(0.70, 0.5),
    pt(0.70, 0.35), pt(0.65, 0.22), pt(0.65, 0),
  ];
  const f = (q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  const fwd = `L ${f(P[0])} C ${f(P[1])} ${f(P[2])} ${f(P[3])} C ${f(P[4])} ${f(P[5])} ${f(P[6])} C ${f(P[7])} ${f(P[8])} ${f(P[9])} C ${f(P[10])} ${f(P[11])} ${f(P[12])} L ${bx} ${by}`;
  const rev = `L ${f(P[12])} C ${f(P[11])} ${f(P[10])} ${f(P[9])} C ${f(P[8])} ${f(P[7])} ${f(P[6])} C ${f(P[5])} ${f(P[4])} ${f(P[3])} C ${f(P[2])} ${f(P[1])} ${f(P[0])} L ${ax} ${ay}`;
  return { fwd, rev };
}
const V = (y0, y1, x, sign) => knobEdge(x, y0, x, y1, sign);
const H = (x0, x1, y, sign) => knobEdge(x0, y, x1, y, sign);
const EA = V(0, 140, 280, -1), EB = V(140, 278, 280, 1), EC = V(0, 140, 120, -1), ED = V(140, 278, 120, -1);
const EE = H(120, 280, 140, -1), EF = H(0, 120, 278, 1), EG = H(120, 280, 278, 1), EH = H(280, 400, 278, 1);
const FRAME = [
  { n: 1, d: `M 0 278 ${EF.fwd} ${EG.fwd} ${EH.fwd} L 400 400 L 0 400 Z`, cx: 200, cy: 335 },
  { n: 2, d: `M 280 0 L 400 0 L 400 278 ${EH.rev} ${EB.rev} ${EA.rev} Z`, cx: 340, cy: 120 },
  { n: 3, d: `M 0 0 L 120 0 ${EC.fwd} ${ED.fwd} ${EF.rev} Z`, cx: 60, cy: 120 },
  { n: 4, d: `M 120 0 L 280 0 ${EA.fwd} ${EE.rev} ${EC.rev} Z`, cx: 200, cy: 74 },
  { n: 5, d: `M 120 140 ${EE.fwd} ${EB.fwd} ${EG.rev} ${ED.rev} Z`, cx: 200, cy: 210 },
];

// Mosaic 5 ô jigsaw chung: ô ≤ n vẽ art server trả (srvPieces: [{n, svg}]), ô > n là ô khoá "🔒 Mảnh N".
// fresh: số mảnh vừa mở (chạy hiệu ứng pop), 0 = không. Không nhận/không chứa art thật.
export function ultraMosaic(n, opts = {}) {
  const compact = !!opts.compact, fresh = Number(opts.fresh) || 0, sfx = opts.sfx || `m${n}`;
  const srv = Array.isArray(opts.pieces) ? opts.pieces : [];
  const artOf = (k) => { const p = srv.find((x) => x && Number(x.n) === k && typeof x.svg === 'string'); return p ? p.svg : ''; };
  let layers = '';
  let locks = '';
  for (let k = 1; k <= ULTRA_PIECES; k++) {
    if (k > n) {
      const t = FRAME[k - 1];
      layers += `<svg class="ug-layer is-locked" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><defs><linearGradient id="ug-cov-${sfx}-${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c1d5c"/><stop offset="1" stop-color="#140c2e"/></linearGradient></defs><path d="${t.d}" fill="url(#ug-cov-${sfx}-${k})" stroke="#0a0518" stroke-width="3" stroke-linejoin="round"/><path d="${t.d}" fill="none" stroke="rgba(190,175,255,.16)" stroke-width="1.2" stroke-linejoin="round" transform="translate(-1 -1) scale(1.005)"/></svg>`;
      locks += `<span class="ug-lock" style="left:${(t.cx / 4).toFixed(1)}%;top:${(t.cy / 4).toFixed(1)}%"><span class="ug-lock-ico">🔒</span><span class="ug-lock-num">Mảnh ${k}</span></span>`;
    } else {
      const cls = `ug-layer is-open${k === fresh ? ' is-new' : ''}${k === ULTRA_PIECES ? ' is-final' : ''}`;
      // Mảnh đã mở: trước khi lộ diện (chưa có art thật từ server) vẽ placeholder chung; đủ 5/5 server trả art thật.
      const art = artOf(k);
      const real = art && !(Number((srv.find((x) => x && Number(x.n) === k) || {}).n) === k && (srv.find((x) => x && Number(x.n) === k) || {}).placeholder === true);
      const inner = real ? art : `<div class="ug-ph" data-piece="${k}">${ultraPlaceholderSvg(k, `${sfx}${k}`)}</div>`;
      layers += `<div class="${cls}" data-piece="${k}">${inner}</div>`;
    }
  }
  return `<div class="ug-mosaic${compact ? ' is-compact' : ''}" aria-label="5 mảnh ghép quà tối thượng, đã mở ${n}/5" data-pieces="${n}">${layers}${locks}</div>`;
}

// Ô khoá placeholder cho mảnh đã mở nhưng chưa lộ diện (server chưa gửi art): nền tím chung + "?".
// Không chứa hình quà/tên/chữ thật. Mảnh 5 (đủ 5/5) mới dùng art server trả.
export function ultraPlaceholderSvg(k, sfx = `ph${k}`) {
  return `<svg class="ug-art" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><defs><radialGradient id="ugp-bg-${sfx}" cx="50%" cy="42%" r="76%"><stop offset="0" stop-color="#24124d"/><stop offset=".6" stop-color="#120a2c"/><stop offset="1" stop-color="#070313"/></radialGradient></defs><rect width="400" height="400" fill="url(#ugp-bg-${sfx})"/><circle cx="200" cy="200" r="118" fill="none" stroke="rgba(255,233,168,.35)" stroke-width="2" stroke-dasharray="8 10"/><text x="200" y="220" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="64" font-weight="800" fill="#e9e4ff" opacity=".85">?</text></svg>`;
}
