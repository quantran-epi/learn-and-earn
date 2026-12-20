// SERVER-ONLY — quà tối thượng "Điện thoại Samsung" (id phone-pro): bức tranh SVG tự vẽ + 5 mảnh ghép jigsaw.
// Không bao giờ được import từ js/ (bundle client) hay sw.js. Server chỉ trả art của các mảnh user đã mở
// (từng phần, qua API có auth), tên/giá/tier khi đủ 5 mảnh.
// 5 mảnh phủ kín khung 400×400, mở tuần tự 1→2→3→4→5:
//   1: dải đế dưới (đế + bóng + ánh sáng) · 2: cột nền phải · 3: cột nền trái
//   4: giữa-trên (đỉnh máy + camera trước, chỉ gợi ý) · 5: giữa-dưới (màn hình chính + chữ SAMSUNG, lộ rõ quà).
export const ULTRA_ID = 'phone-pro';
export const ULTRA_NAME = 'Điện thoại Samsung';
export const ULTRA_ICON = '📱';
export const ULTRA_PIECES = 5;
export const ULTRA_REWARD = { id: ULTRA_ID, icon: ULTRA_ICON, name: ULTRA_NAME, cost: 63000, tierOnly: true, minDays: 120, minStreak: 90, ultra: true };

// Một cạnh ghép jigsaw từ A→B (ngang hoặc dọc), sign = hướng tai nhô ra: ngang +1 = xuống (+y), -1 = lên; dọc +1 = phải (+x), -1 = trái.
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
const EA = V(0, 140, 280, -1);
const EB = V(140, 278, 280, 1);
const EC = V(0, 140, 120, -1);
const ED = V(140, 278, 120, -1);
const EE = H(120, 280, 140, -1);
const EF = H(0, 120, 278, 1);
const EG = H(120, 280, 278, 1);
const EH = H(280, 400, 278, 1);
const PATHS = {
  1: `M 0 278 ${EF.fwd} ${EG.fwd} ${EH.fwd} L 400 400 L 0 400 Z`,
  2: `M 280 0 L 400 0 L 400 278 ${EH.rev} ${EB.rev} ${EA.rev} Z`,
  3: `M 0 0 L 120 0 ${EC.fwd} ${ED.fwd} ${EF.rev} Z`,
  4: `M 120 0 L 280 0 ${EA.fwd} ${EE.rev} ${EC.rev} Z`,
  5: `M 120 140 ${EE.fwd} ${EB.fwd} ${EG.rev} ${ED.rev} Z`,
};
export const ULTRA_TILES = [
  { n: 1, d: PATHS[1], cx: 200, cy: 335, label: 'Đế & bóng' },
  { n: 2, d: PATHS[2], cx: 340, cy: 120, label: 'Nền góc phải' },
  { n: 3, d: PATHS[3], cx: 60, cy: 120, label: 'Nền góc trái' },
  { n: 4, d: PATHS[4], cx: 200, cy: 74, label: 'Đỉnh máy' },
  { n: 5, d: PATHS[5], cx: 200, cy: 210, label: 'Màn hình chính' },
];

export function ultraPiecesOf(state) {
  const n = Math.floor(Number(state && state.ultraPieces) || 0);
  return Math.max(0, Math.min(ULTRA_PIECES, n));
}
export function ultraRevealed(state) {
  return ultraPiecesOf(state) >= ULTRA_PIECES;
}

export function ultraArtInner(sfx, mode = 'full') {
  sfx = sfx || 'a';
  const withPed = mode === 'full' || mode === 'p1';
  const withPhone = mode === 'full' || mode === 'p4' || mode === 'p5';
  const withText = mode === 'full' || mode === 'p5';
  const id = (s) => `ug-${s}-${sfx}`;
  const u = (s) => `url(#${id(s)})`;
  const stars = [
    [22, 26, 1.5, .8], [52, 88, 1.1, .55], [76, 34, 1.8, .9], [30, 150, 1.2, .5], [66, 214, 1.5, .7], [44, 262, 1.1, .45],
    [330, 30, 1.6, .85], [364, 74, 1.1, .5], [382, 140, 1.7, .8], [344, 198, 1.2, .55], [372, 250, 1.5, .7], [326, 270, 1, .45],
    [130, 24, 1.2, .6], [270, 20, 1.3, .7], [154, 100, 1, .5], [250, 86, 1.1, .55], [118, 118, 1.1, .6], [286, 120, 1, .5],
    [168, 152, 1, .45], [238, 160, 1.1, .5], [142, 276, 1.2, .55], [262, 280, 1, .45], [208, 296, 1.2, .5],
  ].map((s) => `<circle cx="${s[0]}" cy="${s[1]}" r="${s[2]}" fill="#fff6d8" opacity="${s[3]}"/>`).join('');
  const plus = (x, y, s, o) => `<path d="M${x} ${y - s}V${y + s}M${x - s} ${y}H${x + s}" stroke="#ffe9a8" stroke-width="1.4" stroke-linecap="round" opacity="${o}"/>`;
  return `<defs>
    <radialGradient id="${id('bg')}" cx="50%" cy="42%" r="76%">
      <stop offset="0" stop-color="#41218a"/><stop offset=".55" stop-color="#170c36"/><stop offset="1" stop-color="#060312"/>
    </radialGradient>
    <radialGradient id="${id('halo')}" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ffd76a" stop-opacity=".55"/><stop offset=".5" stop-color="#b46bff" stop-opacity=".24"/><stop offset="1" stop-color="#6a3cff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${id('frame')}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff0bd"/><stop offset=".33" stop-color="#b78cff"/><stop offset=".68" stop-color="#6b4de6"/><stop offset="1" stop-color="#ffe08a"/>
    </linearGradient>
    <linearGradient id="${id('screen')}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7b5cff"/><stop offset=".45" stop-color="#ff6fb5"/><stop offset="1" stop-color="#38d9ff"/>
    </linearGradient>
    <linearGradient id="${id('screen2')}" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#ffb86b" stop-opacity=".9"/><stop offset=".6" stop-color="#ff5fa2" stop-opacity=".25"/><stop offset="1" stop-color="#38d9ff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${id('ped')}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#6a3cff" stop-opacity="0"/><stop offset=".5" stop-color="#ffd76a"/><stop offset="1" stop-color="#6a3cff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${id('beam')}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffd76a" stop-opacity=".38"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="${id('vig')}" cx="50%" cy="50%" r="72%">
      <stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#050210" stop-opacity=".55"/>
    </radialGradient>
  </defs>
  <rect width="400" height="400" fill="${u('bg')}"/>
  <ellipse cx="86" cy="72" rx="150" ry="110" fill="#4de0ff" opacity=".11"/>
  <ellipse cx="332" cy="112" rx="150" ry="122" fill="#b06bff" opacity=".15"/>
  <ellipse cx="70" cy="252" rx="130" ry="112" fill="#ff6fb5" opacity=".09"/>
  ${stars}
  ${plus(58, 54, 5, .75)}${plus(348, 56, 4.5, .7)}${plus(42, 208, 4, .55)}${plus(356, 172, 4, .6)}
  ${plus(124, 74, 4, .55)}${plus(278, 232, 4.5, .6)}
  ${withPed ? `<ellipse cx="200" cy="318" rx="122" ry="13" fill="${u('ped')}" opacity=".6"/>
  <ellipse cx="200" cy="313" rx="92" ry="15" fill="#1a0f3d"/>
  <ellipse cx="200" cy="308" rx="88" ry="12" fill="none" stroke="${u('ped')}" stroke-width="2.2" opacity=".95"/>
  <ellipse cx="200" cy="306" rx="60" ry="7" fill="#ffd76a" opacity=".2"/>
  <rect x="188" y="314" width="24" height="80" rx="10" fill="${u('beam')}" opacity=".55"/>
  <ellipse cx="200" cy="284" rx="50" ry="6" fill="#05020f" opacity=".55"/>` : ''}
  ${withPhone ? `<g transform="translate(200 191.05) scale(0.73) translate(-200 -160)">
  <rect x="145" y="46" width="110" height="228" rx="20" fill="#05020f" opacity=".5"/>
  <rect x="144" y="45" width="112" height="230" rx="20" fill="${u('frame')}"/>
  <rect x="147" y="48" width="106" height="224" rx="17" fill="#0b0620"/>
  <rect x="150" y="51" width="100" height="203" rx="14" fill="${u('screen')}"/>
  <path d="M150 190 Q180 142 250 166 V240 Q250 254 236 254 H164 Q150 254 150 240 Z" fill="${u('screen2')}"/>
  <ellipse cx="177" cy="94" rx="34" ry="28" fill="#fff" opacity=".17"/>
  <circle cx="200" cy="62" r="3.2" fill="#0b0620"/>
  <g fill="#fff" opacity=".85">
    <rect x="159" y="59" width="10" height="2.2" rx="1"/><rect x="172" y="57.5" width="3" height="3.5" rx=".7"/>
    <rect x="177" y="56.5" width="3" height="4.5" rx=".7"/><rect x="182" y="56" width="3" height="5" rx="7"/>
    <rect x="228" y="57" width="11" height="5" rx="1.4"/><rect x="240" y="58.3" width="1.8" height="2.4" rx=".6"/>
  </g>
  ${withText ? `<text x="200" y="152" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="27" font-weight="700" fill="#fff">20:26</text>
  <text x="200" y="165" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="6.6" font-weight="600" fill="#fff" opacity=".88">Thứ Bảy · 20/12</text>` : ''}
  <g opacity=".92">
    <rect x="164" y="212" width="14" height="14" rx="4.2" fill="#fff" opacity=".8"/>
    <rect x="183" y="212" width="14" height="14" rx="4.2" fill="#ffd76a" opacity=".95"/>
    <rect x="202" y="212" width="14" height="14" rx="4.2" fill="#fff" opacity=".65"/>
    <rect x="221" y="212" width="14" height="14" rx="4.2" fill="#fff" opacity=".86"/>
  </g>
  <rect x="172" y="232" width="56" height="13" rx="6.5" fill="#fff" opacity=".22"/>
  <circle cx="184" cy="238.5" r="3" fill="#fff" opacity=".85"/><circle cx="200" cy="238.5" r="3" fill="#ffd76a" opacity=".95"/><circle cx="216" cy="238.5" r="3" fill="#fff" opacity=".85"/>
  ${withText ? `<text x="200" y="268" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="7.5" font-weight="700" letter-spacing="1.4" fill="#e9e4ff" opacity=".92">SAMSUNG</text>` : ''}
  </g>` : ''}
  <rect width="400" height="400" fill="${u('vig')}"/>`;
}

export function ultraSvg(sfx = 'full', cls = 'ug-art') {
  return `<svg class="${cls}" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${ultraArtInner(sfx)}</svg>`;
}

export function ultraPieceSvg(n, sfx = `p${n}`, cls = 'ug-art', bg = '#2a1b55', full = false) {
  const t = ULTRA_TILES.find((x) => x.n === Number(n)) || ULTRA_TILES[0];
  const inner = ultraArtInner(sfx, `p${t.n}`);
  if (full) return `<svg class="${cls}" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${inner}</svg>`;
  return `<svg class="${cls}" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><defs><clipPath id="ug-clip-${sfx}"><path d="${t.d}"/></clipPath></defs>${bg ? `<rect width="400" height="400" fill="${bg}"/>` : ''}<g clip-path="url(#ug-clip-${sfx})">${inner}</g><path d="${t.d}" fill="none" stroke="#0a0518" stroke-width="3" stroke-linejoin="round"/></svg>`;
}


// Phía client KHÔNG nhận module này; placement placeholder nằm ở js/ultra.js (chung, không art thật).

// Mosaic đầy đủ phía server (chỉ dùng test/ảnh duyệt nội bộ, không gửi client).
export function ultraMosaic(n, opts = {}) {
  const compact = !!opts.compact, fresh = Number(opts.fresh) || 0, sfx = opts.sfx || `m${n}`;
  let layers = '';
  let locks = '';
  ULTRA_TILES.forEach((t) => {
    if (t.n > n) {
      layers += `<svg class="ug-layer is-locked" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><defs><linearGradient id="ug-cov-${sfx}-${t.n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c1d5c"/><stop offset="1" stop-color="#140c2e"/></linearGradient></defs><path d="${t.d}" fill="url(#ug-cov-${sfx}-${t.n})" stroke="#0a0518" stroke-width="3" stroke-linejoin="round"/><path d="${t.d}" fill="none" stroke="rgba(190,175,255,.16)" stroke-width="1.2" stroke-linejoin="round" transform="translate(-1 -1) scale(1.005)" clip-path="none"/></svg>`;
      locks += `<span class="ug-lock" style="left:${(t.cx / 4).toFixed(1)}%;top:${(t.cy / 4).toFixed(1)}%"><span class="ug-lock-ico">🔒</span><span class="ug-lock-num">Mảnh ${t.n}</span></span>`;
    } else {
      const cls = `ug-layer is-open${t.n === fresh ? ' is-new' : ''}${t.n === 5 ? ' is-final' : ''}`;
      layers += `<svg class="${cls}" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><defs><clipPath id="ug-clip-${sfx}-${t.n}"><path d="${t.d}"/></clipPath></defs><g clip-path="url(#ug-clip-${sfx}-${t.n})">${ultraArtInner(sfx, `p${t.n}`)}</g><path d="${t.d}" fill="none" stroke="#0a0518" stroke-width="3" stroke-linejoin="round"/></svg>`;
    }
  });
  return `<div class="ug-mosaic${compact ? ' is-compact' : ''}" aria-label="5 mảnh ghép quà tối thượng, đã mở ${n}/5" data-pieces="${n}">${layers}${locks}</div>`;
}

// Art phía server cho client: CHỈ các mảnh ≤ n (user đã mở), mỗi mảnh 1 SVG vuông 400×400 đúng tỉ lệ.
// Mỗi mảnh chỉ chứa phần markup của chính nó (p1..p5): mảnh 1–4 không có chữ SAMSUNG/đồng hồ màn hình;
// màn hình + chữ thương hiệu chỉ xuất hiện khi mở mảnh 5 (tức đủ 5/5). n=0 → rỗng.
export function ultraOpenedPieces(n, sfx = 'srv') {
  const count = Math.max(0, Math.min(ULTRA_PIECES, Math.floor(Number(n) || 0)));
  const out = [];
  for (const t of ULTRA_TILES) {
    if (t.n > count) break;
    out.push({ n: t.n, svg: ultraPieceSvg(t.n, `${sfx}${t.n}`, 'ug-art', null, false) });
  }
  return out;
}
