// Chợ quê Việt Nam — đêm 30 Tết. Bản đồ hoạ MAX (sếp chốt 2026-12-11).
// Gánh tre tròn + quang gánh, thúng mây đan lưới, mái lá từng lớp, đèn lồng có gân,
// đào/quất thật, bếp củi khói mịn, ông đồ giấy mực, 9 quán khác hình dáng, bóng đổ + AO.
// Chạy được WebView Chrome cũ: KHÔNG ?. ?? Array.at Object.fromEntries structuredClone.
// Dùng: const m = await mountMarket(host); m.dispose();
import * as THREE from 'three';
import { loadNpcModel, findBone, paintBody, measureBones } from './tet-npc-models.js';
import { TET_LIXI_COUNT } from './tet-lixi.js';

/* ================= tiện ích ================= */
function rnd(a, b) { return a + Math.random() * (b - a); }
function rint(a, b) { return Math.floor(rnd(a, b + 1)); }
// đoạn thẳng 3D có cắt hộp trục-aligned không (slab method) — audit NPC bị che, không cần mesh
function segBox(x0, y0, z0, x1, y1, z1, bx0, bx1, by0, by1, bz0, bz1) {
  let t0 = 0, t1 = 1;
  const d = [x1 - x0, y1 - y0, z1 - z0], p = [x0, y0, z0];
  const lo = [bx0, by0, bz0], hi = [bx1, by1, bz1];
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-9) { if (p[k] < lo[k] || p[k] > hi[k]) return false; continue; }
    let a = (lo[k] - p[k]) / d[k], b = (hi[k] - p[k]) / d[k];
    if (a > b) { const s = a; a = b; b = s; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  return true;
}
function canvasTex(w, h, draw, opts) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = (opts && opts.linear) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// normal map sinh từ chính ảnh màu (Sobel độ sáng) — pattern đan/gỗ/tre nổi khối.
function normalFrom(src, strength) {
  const w = src.width, h = src.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, w, h);
  const px = img.data;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) lum[i] = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
  const out = g.createImageData(w, h);
  const o = out.data, k = (strength || 1.6);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const xl = lum[y * w + ((x - 1 + w) % w)], xr = lum[y * w + ((x + 1) % w)];
      const yt = lum[((y - 1 + h) % h) * w + x], yb = lum[((y + 1) % h) * w + x];
      let nx = (xl - xr) * k, ny = (yt - yb) * k, nz = 1;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len; ny /= len; nz /= len;
      const i4 = (y * w + x) * 4;
      o[i4] = (nx * 0.5 + 0.5) * 255;
      o[i4 + 1] = (ny * 0.5 + 0.5) * 255;
      o[i4 + 2] = (nz * 0.5 + 0.5) * 255;
      o[i4 + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
function canvasOf(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function texOf(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function softDot(rgb, inner) {
  return canvasTex(64, 64, function (g) {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(' + rgb + ',1)');
    gr.addColorStop(inner || 0.45, 'rgba(' + rgb + ',.32)');
    gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
}
// AO / bóng tiếp xúc: trắng ở rìa, đen ở tâm — nhân (Multiply) vào nền.
function aoTex() {
  return canvasTex(64, 64, function (g) {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.45, 'rgba(0,0,0,.55)');
    gr.addColorStop(0.8, 'rgba(0,0,0,.12)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 32, 0, 6.2832); g.fill();
  });
}

/* ================= texture vật liệu (vẽ canvas → màu + normal map) ================= */
function drawBamboo(g, w, h) {
  g.fillStyle = '#c2a35e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = 'rgba(' + rint(120, 170) + ',' + rint(96, 140) + ',' + rint(40, 80) + ',' + rnd(0.05, 0.18) + ')';
    g.lineWidth = rnd(1, 3);
    const x = Math.random() * w;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + rnd(-6, 6), h); g.stroke();
  }
  for (let y = 24; y < h; y += 64) {
    g.fillStyle = 'rgba(110,84,32,.55)'; g.fillRect(0, y, w, 3);
    g.fillStyle = 'rgba(226,206,150,.5)'; g.fillRect(0, y + 4, w, 2);
  }
}
function drawThatch(g, w, h) {
  g.fillStyle = '#a8813f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 190; i++) {
    const y = Math.random() * h;
    g.strokeStyle = 'rgba(' + rint(90, 200) + ',' + rint(70, 160) + ',' + rint(26, 80) + ',' + rnd(0.15, 0.5) + ')';
    g.lineWidth = rnd(1, 3);
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + rnd(-7, 7)); g.stroke();
  }
}
function drawWeave(g, w, h) {
  g.fillStyle = '#a98a4e'; g.fillRect(0, 0, w, h);
  const s = 16;
  for (let y = 0; y < h; y += s) {
    for (let x = 0; x < w; x += s) {
      const alt = ((x / s + y / s) % 2) === 0;
      g.fillStyle = alt ? '#c3a465' : '#8f7038';
      g.fillRect(x + 1, y + 1, s - 2, s - 2);
      g.strokeStyle = 'rgba(70,52,20,.55)'; g.lineWidth = 1;
      g.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
      g.strokeStyle = alt ? 'rgba(255,236,180,.4)' : 'rgba(255,236,180,.18)';
      if (alt) { g.beginPath(); g.moveTo(x + 3, y + s / 2); g.lineTo(x + s - 3, y + s / 2); g.stroke(); }
      else { g.beginPath(); g.moveTo(x + s / 2, y + 3); g.lineTo(x + s / 2, y + s - 3); g.stroke(); }
    }
  }
}
function drawWood(g, w, h) {
  g.fillStyle = '#8a5f33'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = 'rgba(' + rint(60, 120) + ',' + rint(36, 80) + ',' + rint(14, 44) + ',' + rnd(0.15, 0.45) + ')';
    g.lineWidth = rnd(1, 3);
    const y = Math.random() * h;
    g.beginPath(); g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + rnd(-5, 5), w * 0.7, y + rnd(-5, 5), w, y + rnd(-3, 3));
    g.stroke();
  }
}
function drawMat(g, w, h) {
  g.fillStyle = '#cdb07a'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 5) {
    g.strokeStyle = 'rgba(' + rint(120, 190) + ',' + rint(96, 160) + ',' + rint(50, 100) + ',.5)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + rnd(-1, 1)); g.stroke();
  }
  for (let x = 0; x < w; x += 18) {
    g.strokeStyle = 'rgba(96,70,30,.45)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
  }
}
function drawLeaf(g, w, h) {
  g.fillStyle = '#2f6b35'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(200,226,150,.45)'; g.lineWidth = 2;
  for (let i = -8; i < 24; i++) {
    g.beginPath(); g.moveTo(0, i * 8); g.lineTo(w, i * 8 + 70); g.stroke();
  }
  g.strokeStyle = 'rgba(18,44,20,.7)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
}
function drawPaperGradient(g, w, h) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#a3241c');
  gr.addColorStop(0.28, '#ffb36a');
  gr.addColorStop(0.5, '#ffdf9a');
  gr.addColorStop(0.72, '#ffb36a');
  gr.addColorStop(1, '#a3241c');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(120,26,16,.5)';
  for (let x = 8; x < w; x += 20) g.fillRect(x, 0, 2.5, h);
}
function drawClay(g, w, h) {
  g.fillStyle = '#8f4a33'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = 'rgba(' + rint(60, 170) + ',' + rint(40, 100) + ',' + rint(24, 70) + ',' + rnd(0.06, 0.22) + ')';
    g.beginPath(); g.arc(Math.random() * w, Math.random() * h, rnd(1, 5), 0, 6.2832); g.fill();
  }
}
function drawCalligraphy(g, w, h) {
  g.fillStyle = '#b8271f'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(246,224,160,.75)'; g.lineWidth = 2;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = '#1a1410';
  g.font = 'bold 34px "Songti SC",serif'; g.textAlign = 'center';
  const chars = ['福', '祿', '壽', '春'];
  for (let i = 0; i < 4; i++) g.fillText(chars[i], w / 2, 38 + i * 40);
}
/* ============ helpers hình học ============ */
function meshBuilder() {
  const P = [], U = [], I = [];
  return {
    P: P, U: U, I: I,
    quad: function (a, b, c, d, u0, v0, u1, v1, uvScale) {
      const base = P.length / 3;
      const us = uvScale || 1;
      const uvs = [
        [u0, v0], [u1, v0], [u1, v1], [u0, v1],
      ];
      const pts = [a, b, c, d];
      for (let i = 0; i < 4; i++) {
        P.push(pts[i][0], pts[i][1], pts[i][2]);
        U.push(uvs[i][0] * us, uvs[i][1] * us);
      }
      I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    },
    tri: function (a, b, c, u0, v0, u1, v1, u2, v2) {
      const base = P.length / 3;
      P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      U.push(u0, v0, u1, v1, u2, v2);
      I.push(base, base + 1, base + 2);
    },
    geo: function () {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    },
  };
}

// Mái lá / mái ngói: từng lớp, mặt cong, mép răng cưa. 1 geometry dùng cho nhiều gánh.
function roofGeom(w, d, rise, eaveY, layers, fringe) {
  const B = meshBuilder();
  const SX = 12;
  const yAt = function (x, z, lift) {
    const t = (z + d / 2) / d;
    const curve = 0.16 * (2 * x / w) * (2 * x / w);
    return eaveY + rise * (1 - t) + curve + (lift || 0);
  };
  const zAt = function (l) { return -d / 2 + (l * d) / layers; };
  for (let l = 0; l < layers; l++) {
    const z0 = zAt(l) - (l ? 0.02 : 0);
    const z1 = zAt(l + 1) + 0.03;
    const lift = -l * 0.014;
    for (let i = 0; i < SX; i++) {
      const x0 = -w / 2 + (i * w) / SX, x1 = -w / 2 + ((i + 1) * w) / SX;
      const jagF = fringe * (i % 2 ? 0.55 : 1);
      const a = [x0, yAt(x0, z0, lift), z0];
      const b = [x1, yAt(x1, z0, lift), z0];
      const c = [x1, yAt(x1, z1, lift), z1];
      const dd = [x0, yAt(x0, z1, lift), z1];
      B.quad(a, dd, c, b, i / SX, l / layers, (i + 1) / SX, (l + 1) / layers, 2.2);
      // rìa lá rủ xuống (silhouette răng cưa) ở mép trước mỗi lớp
      const e0 = [x0, yAt(x0, z1, lift), z1], e1 = [x1, yAt(x1, z1, lift), z1];
      B.tri(e1, e0, [(x0 + x1) / 2, yAt((x0 + x1) / 2, z1, lift) - jagF, z1],
        i / SX, 0.4, (i + 1) / SX, 0.4, (i + 0.5) / SX, 1);
    }
  }
  // sống mái
  const r0 = [-w / 2 - 0.04, yAt(-w / 2, -d / 2, 0) + 0.05, -d / 2];
  const r1 = [w / 2 + 0.04, yAt(w / 2, -d / 2, 0) + 0.05, -d / 2];
  B.quad(r1, r0, [r0[0], r0[1] + 0.07, r0[2]], [r1[0], r1[1] + 0.07, r1[2]], 0, 0, 1, 1, 3);
  return B.geo();
}

// Thúng / sọt đan: trụ cụt có vành, UV theo chu vi → texture đan nổi.
function basketGeom(rTop, rBot, h, seg) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg || 14, 1, true);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 2.2);
  return g;
}

/* ============ vật liệu ============ */
function makeMaterials() {
  const CB = canvasOf(128, 256, drawBamboo);
  const CT = canvasOf(128, 128, drawThatch);
  const CW = canvasOf(128, 128, drawWeave);
  const CD = canvasOf(128, 128, drawWood);
  const CM = canvasOf(128, 128, drawMat);
  const CL = canvasOf(128, 128, drawLeaf);
  const CC = canvasOf(128, 128, drawClay);

  const bambooMap = texOf(CB), thatchMap = texOf(CT), weaveMap = texOf(CW);
  const woodMap = texOf(CD), matMap = texOf(CM), leafMap = texOf(CL), clayMap = texOf(CC);
  [bambooMap, thatchMap, weaveMap, woodMap, matMap, leafMap, clayMap].forEach(function (t) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  });

  const std = function (map, normalMap, opt) {
    opt = opt || {};
    return new THREE.MeshPhongMaterial({
      map: map || null, normalMap: normalMap || null,
      normalScale: opt.ns || new THREE.Vector2(0.7, 0.7),
      color: opt.color === undefined ? 0xffffff : opt.color,
      shininess: opt.shininess === undefined ? 8 : opt.shininess,
      specular: opt.specular === undefined ? 0x1a1208 : opt.specular,
      side: opt.side || THREE.FrontSide,
    });
  };

  return {
    bambooMap: bambooMap, normalBamboo: normalFrom(CB, 1.4),
    thatchMap: thatchMap, normalThatch: normalFrom(CT, 2.2),
    weaveMap: weaveMap, normalWeave: normalFrom(CW, 2.4),
    woodMap: woodMap, normalWood: normalFrom(CD, 1.5),
    matMap: matMap, normalMat: normalFrom(CM, 1.0),
    leafMap: leafMap, normalLeaf: normalFrom(CL, 1.2),
    clayMap: clayMap, normalClay: normalFrom(CC, 1.6),
    paperMap: drawPaperGradientPaper(),
    std: std,
  };
}
function drawPaperGradientPaper() {
  const t = canvasTex(128, 128, drawPaperGradient);
  return t;
}

/* ============ cảnh ============ */
export async function mountMarket(host) {
  const scene = new THREE.Scene();
  const NIGHT = 0x1a1226;
  const DUSK = 0x3a2030;                 // nền ấm hơn: chàm pha hoàng hôn
  scene.background = new THREE.Color(NIGHT);
  scene.fog = new THREE.Fog(DUSK, 30, 110);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 140);
  camera.position.set(0.2, 3.35, 9.6);
  camera.lookAt(0, 0.95, -1.4);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const small = (window.innerWidth || 1200) < 760;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  // Bóng đổ thật chỉ bật ở màn rộng; mobile dùng AO decal + bóng dán (giữ 60fps).
  const wantShadow = !small && renderer.capabilities.maxTextureSize >= 2048;
  renderer.shadowMap.enabled = wantShadow;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const props = [];
  const smokeSys = [];
  const geos = [], mats = [];
  function keep(o) { if (o && o.geometry) geos.push(o.geometry); if (o && o.material) mats.push(o.material); return o; }
  function add(o) { scene.add(o); props.push(o); return keep(o); }
  // vật chạm được bằng screen-space hit test (không thêm Raycaster): {x,y,z} + bán kính px
  const taps = [];
  // audit "đứng trên đất": chỉ đăng ký vật phải chạm đất (cây/thân, nhà, đồ trang trí nền)
  const grounded = [];
  function groundIt(name, obj) { grounded.push({ name: name, obj: obj }); return obj; }
  // hộp bao (AABB) các nhà làng — audit NPC bị nhà che khi nhìn từ camera
  const houseBoxes = [];
  let onTap = null;              // UI gắn callback: onTap({id:'lixi',index,hide()})
  const lixiHooks = [];          // điểm treo bao lì xì trên cành đào, đổ đầy lúc dựng cây
  const lixiTaps = [];           // index bao → tap entry, để UI ẩn bao server đã ghi nhận
  const lixiSpots = [];          // [x, z] từng bao — crowd né chỗ này để không che

  const TX = makeMaterials();
  const S = TX.std;
  const dummy = new THREE.Object3D();
  const tmpQ = new THREE.Color();

  const M = {
    bamboo: S(TX.bambooMap, TX.normalBamboo),
    bambooDark: S(TX.bambooMap, TX.normalBamboo, { color: 0xa08a58 }),
    thatch: S(TX.thatchMap, TX.normalThatch),
    weave: S(TX.weaveMap, TX.normalWeave),
    weaveDark: S(TX.weaveMap, TX.normalWeave, { color: 0xbfa070 }),
    weaveIn: (function () {
      const m = S(TX.weaveMap, TX.normalWeave, { side: THREE.DoubleSide });
      m.emissive = new THREE.Color(0x2a1e0c);
      return m;
    })(),
    wood: S(TX.woodMap, TX.normalWood),
    woodDark: S(TX.woodMap, TX.normalWood, { color: 0x8a7550 }),
    mat: S(TX.matMap, TX.normalMat, { side: THREE.DoubleSide }),
    leaf: S(TX.leafMap, TX.normalLeaf, { side: THREE.DoubleSide }),
    clay: S(TX.clayMap, TX.normalClay),
    white: S(null, null, { color: 0xf1ece0, shininess: 40, specular: 0x555555 }),
    whiteDull: S(null, null, { color: 0xdcd5c6, shininess: 12 }),
    gold: S(null, null, { color: 0xd8a844, shininess: 60, specular: 0x6a5320 }),
    red: S(null, null, { color: 0xb52a20 }),
    redPaper: S(null, null, { color: 0xc23a28, side: THREE.DoubleSide }),
    ink: S(null, null, { color: 0x1c1a1c }),
    stone: S(null, null, { color: 0x6e6a68 }),
    meat: S(null, null, { color: 0xc9704a }),
    egg: S(null, null, { color: 0xe8c47a }),
    dog: S(null, null, { color: 0xf0c47a }),
    dogDark: S(null, null, { color: 0xb98b4a }),
    chicken: S(null, null, { color: 0xf2e0c0 }),
    chickenRed: S(null, null, { color: 0xc83a2a }),
    orangeFill: S(null, null, { color: 0xe88a20, emissive: 0x3a1e02 }),
    cloth: S(null, null, { color: 0x9b3a4a, side: THREE.DoubleSide }),
    candy: S(null, null, { color: 0xe04a6a, emissive: 0x2a0a12, shininess: 40 }),
    tangerine: S(null, null, { color: 0xff8a1e, emissive: 0x4a2400, shininess: 30 }),
    yellowFl: S(null, null, { color: 0xffcf3a, emissive: 0x5a4000, shininess: 25 }),
    redFl: S(null, null, { color: 0xe02a2a, emissive: 0x4a0808, shininess: 25 }),
    starLamp: new THREE.MeshBasicMaterial({ color: 0xffe9a0 }),
    lanternBody: new THREE.MeshPhongMaterial({ map: TX.paperMap, emissiveMap: TX.paperMap, emissive: 0xff9a50, emissiveIntensity: 0.95, color: 0x2a1208, shininess: 4 }),
    lanternRib: S(null, null, { color: 0x8a2418 }),

  };
  Object.keys(M).forEach(function (k) { if (M[k] && M[k].isMaterial) mats.push(M[k]); });

  /* ---------- trời: gradient đêm + sao + trăng ---------- */
  {
    const skyTex = canvasTex(4, 256, function (g, w, h) {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#0e0a1e');
      gr.addColorStop(0.4, '#241634');
      gr.addColorStop(0.66, '#4a2a3c');
      gr.addColorStop(0.86, '#8a4a38');
      gr.addColorStop(1, '#3a2028');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }));
    scene.add(dome); props.push(dome); geos.push(dome.geometry); mats.push(dome.material);
  }
  {
    const n = 380, pos = new Float32Array(n * 3), sizes = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, r = rnd(34, 62);
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = rnd(8, 40);
      pos[i * 3 + 2] = Math.sin(a) * r;
      sizes[i] = rnd(0.06, 0.16);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: 0xd6dcff, size: 0.13, transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true });
    const p = new THREE.Points(g, m); scene.add(p); props.push(p); geos.push(g); mats.push(m);
    // trăng
    const moon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xfff3d0 }));
    moon.position.set(-16, 22, -34); add(moon);
    const haloM = new THREE.SpriteMaterial({ map: softDot('255,240,200', 0.25), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    const halo = new THREE.Sprite(haloM); halo.position.copy(moon.position); halo.scale.set(16, 16, 1);
    scene.add(halo); props.push(halo); mats.push(haloM);
  }

  /* ---------- đất nện + AO + vệt sáng ---------- */
  {
    const dirtC = canvasOf(512, 512, function (g, w, h) {
      g.fillStyle = '#57402c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = 'rgba(' + rint(36, 104) + ',' + rint(26, 74) + ',' + rint(12, 46) + ',' + rnd(0.06, 0.3) + ')';
        g.beginPath(); g.arc(Math.random() * w, Math.random() * h, rnd(3, 26), 0, 6.2832); g.fill();
      }
      // sỏi + rơm rải
      for (let i = 0; i < 260; i++) {
        g.fillStyle = 'rgba(' + rint(120, 180) + ',' + rint(104, 150) + ',' + rint(70, 110) + ',.45)';
        g.beginPath(); g.arc(Math.random() * w, Math.random() * h, rnd(0.7, 2.2), 0, 6.2832); g.fill();
      }
      for (let i = 0; i < 130; i++) {
        g.strokeStyle = 'rgba(196,166,104,' + rnd(0.15, 0.4) + ')'; g.lineWidth = rnd(0.6, 1.6);
        const x = Math.random() * w, y = Math.random() * h, a = rnd(0, 6.2832);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * rnd(3, 11), y + Math.sin(a) * rnd(3, 11)); g.stroke();
      }
    });
    const dirtMap = texOf(dirtC);
    dirtMap.wrapS = dirtMap.wrapT = THREE.RepeatWrapping;
    dirtMap.repeat.set(20, 20);   // sàn lớn 130m → giữ mật độ vân đất
    const gm = new THREE.MeshPhongMaterial({
      map: dirtMap, normalMap: normalFrom(dirtC, 1.1),
      normalScale: new THREE.Vector2(0.55, 0.55), shininess: 2, specular: 0x120c06,
    });
    const g = new THREE.PlaneGeometry(130, 130, 1, 1);   // phủ hết lớp nhà xa (90m) — không lộ mép
    const ground = new THREE.Mesh(g, gm); ground.rotation.x = -Math.PI / 2; add(ground);

    // vệt sáng đèn hắt xuống đất
    const glowM = new THREE.MeshBasicMaterial({ map: softDot('255,168,88'), transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending });
    const gg = new THREE.PlaneGeometry(1, 1);
    const pools = new THREE.InstancedMesh(gg, glowM, 8);
    const poolSpots = [[-3.2, 1.2], [3.2, 1.2], [-1.5, -2.6], [1.7, -2.8], [0.2, 0.4], [-3.9, 2.4], [3.9, 2.2], [0.1, -0.9]];
    for (let i = 0; i < poolSpots.length; i++) {
      dummy.position.set(poolSpots[i][0], 0.014, poolSpots[i][1]);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      const sz = rnd(2.2, 3.1); dummy.scale.set(sz, sz, 1);
      dummy.updateMatrix(); pools.setMatrixAt(i, dummy.matrix);
    }
    scene.add(pools); props.push(pools); geos.push(gg); mats.push(glowM);

    // AO decal dưới từng gánh (bóng tiếp xúc mềm, mobile vẫn có)
    const aoM = new THREE.MeshBasicMaterial({ map: aoTex(), transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.MultiplyBlending });
    const aoG = new THREE.PlaneGeometry(1, 1);
    const aos = new THREE.InstancedMesh(aoG, aoM, 14);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * 6.2832;
      dummy.position.set(Math.cos(a) * rnd(2.6, 5.2), 0.02 + i * 0.0002, Math.sin(a) * rnd(2.6, 4.6) - 0.6);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      const s = rnd(1.7, 3.0); dummy.scale.set(s, s, 1);
      dummy.updateMatrix(); aos.setMatrixAt(i, dummy.matrix);
    }
    scene.add(aos); props.push(aos); geos.push(aoG); mats.push(aoM);
  }

  /* ---------- 9 quán, mỗi quán một dáng khác ---------- */
  // x,z,ry,loại,dáng mái: 0 lá thấp (thúng), 1 lá cao, 2 ngói
  const STALLS = [
    { x: -4.5, z: -1.0, ry: 1.12, kind: 'banh-chung', roof: 0, w: 2.6, d: 2.0, who: 0 },
    { x: -2.5, z: -3.1, ry: 0.52, kind: 'gio-cha', roof: 1, w: 2.4, d: 1.9, who: 3 },
    { x: -0.2, z: -3.7, ry: 0.0, kind: 'cau-doi', roof: 2, w: 2.8, d: 2.0, who: 1 },
    { x: 2.1, z: -3.4, ry: -0.42, kind: 'banh-keo', roof: 0, w: 2.3, d: 1.8, who: 4 },
    { x: 4.3, z: -2.2, ry: -0.82, kind: 'ga-thit', roof: 1, w: 2.4, d: 2.0, who: 4 },
    { x: -5.1, z: 1.9, ry: 1.52, kind: 'rau-cu', roof: 0, w: 2.2, d: 1.7, who: 5 },
    { x: 5.0, z: 1.8, ry: -1.5, kind: 'do-ma', roof: 1, w: 2.2, d: 1.7, who: 2 },
    { x: 3.0, z: 1.0, ry: -1.12, kind: 'bat-dia', roof: 0, w: 2.1, d: 1.6, who: 3 },
    { x: -2.9, z: 1.4, ry: 1.0, kind: 'dao', roof: -1, w: 0, d: 0, who: 2 },
  ];
  const STALL_LABEL = {
    'banh-chung': 'BÁNH CHƯNG', 'gio-cha': 'GIÒ CHẢ', 'cau-doi': 'CÂU ĐỐI',
    'banh-keo': 'MỨT TẾT', 'ga-thit': 'GÀ LUỘC', 'rau-cu': 'RAU CỦ',
    'do-ma': 'ĐỒ MÃ', 'bat-dia': 'BÁT ĐĨA', 'dao': 'HOA ĐÀO',
  };
  const posts = [], matsArr = [];
  const stallGroups = [];
  STALLS.forEach(function (s, si) {
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    g.rotation.y = s.ry;
    stallGroups.push(g);
    scene.add(g);
    if (s.kind === 'dao') return;

    // 4 cột tre TRÒN (đường kính thật, không box)
    [[-s.w / 2 + 0.06, -s.d / 2 + 0.06], [s.w / 2 - 0.06, -s.d / 2 + 0.06], [-s.w / 2 + 0.06, s.d / 2 - 0.06], [s.w / 2 - 0.06, s.d / 2 - 0.06]].forEach(function (p) {
      const wx = s.x + p[0] * Math.cos(s.ry) - p[1] * Math.sin(s.ry);
      const wz = s.z + p[1] * Math.cos(s.ry) + p[0] * Math.sin(s.ry);
      posts.push([wx, wz, s.ry, s.roof === 2 ? 2.32 : 2.1, si]);
    });
    matsArr.push([s.x, s.z, s.ry, s.w - 0.16, s.d - 0.16]);

    // quang gánh dựng BÊN HÔNG quán (NPC đứng lệch +x) — trước quầy sẽ che mặt NPC khi nhìn cận
    const poleY = 1.34;
    const poleX = -(s.w / 2 - 0.3);
    if (s.kind !== 'cau-doi') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, s.d - 0.36, 8), M.bambooDark);
    pole.rotation.x = Math.PI / 2; pole.position.set(poleX, poleY, 0);
    g.add(pole); geos.push(pole.geometry);
    [-(s.d / 2 - 0.42), s.d / 2 - 0.42].forEach(function (pz, i) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.44, 4), M.bambooDark);
      rope.position.set(poleX, poleY - 0.22, pz); g.add(rope); geos.push(rope.geometry);
      const bg = basketGeom(i ? 0.26 : 0.29, i ? 0.21 : 0.23, 0.32, 14);
      const bk = new THREE.Mesh(bg, M.weaveIn);
      bk.position.set(poleX, poleY - 0.6, pz); g.add(bk); geos.push(bg);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(i ? 0.26 : 0.29, 0.022, 6, 18), M.bambooDark);
      rim.rotation.x = Math.PI / 2; rim.position.set(poleX, poleY - 0.42, pz); g.add(rim); geos.push(rim.geometry);
    });
    }

    // mâm / quầy: mỗi loại một dáng
    const counterH = s.roof === 2 ? 0.86 : 0.8;
    if (s.kind === 'cau-doi') {
      // chiếu cói + bàn gỗ THẤP (ông đồ ngồi xếp bằng viết chữ)
      const chieu = new THREE.Mesh(new THREE.PlaneGeometry(s.w - 0.15, s.d - 0.12), M.mat);
      chieu.rotation.x = -Math.PI / 2; chieu.position.set(0, 0.045, -0.06); g.add(chieu); geos.push(chieu.geometry);
      const lh = 0.4;
      const top = new THREE.Mesh(new THREE.BoxGeometry(s.w - 0.3, 0.07, 0.72), M.wood);
      top.position.set(0, lh, 0.05); g.add(top); geos.push(top.geometry);
      const legG = new THREE.BoxGeometry(0.055, lh, 0.055);
      const legIm = new THREE.InstancedMesh(legG, M.woodDark, 4);
      [[-0.75, -0.24], [0.75, -0.24], [-0.75, 0.34], [0.75, 0.34]].forEach(function (p, i) {
        dummy.position.set(p[0], lh / 2, p[1] + 0.05); dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1); dummy.updateMatrix(); legIm.setMatrixAt(i, dummy.matrix);
      });
      g.add(legIm); geos.push(legG);
    } else if (s.kind === 'bat-dia') {
      // bàn thấp + 3 tầng chồng bát (dáng thấp hơn mọi quán)
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 0.09, 16), M.wood);
      top.position.set(0, 0.52, 0); g.add(top); geos.push(top.geometry);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.48, 8), M.woodDark);
      leg.position.set(0, 0.27, 0); g.add(leg); geos.push(leg.geometry);
    } else {
      const top = new THREE.Mesh(new THREE.BoxGeometry(s.w - 0.22, 0.1, s.d - 0.5), s.kind === 'ga-thit' ? M.wood : M.woodDark);
      top.position.set(0, counterH, 0); g.add(top); geos.push(top.geometry);
      const clothM = M.cloth.clone();
      clothM.color.setHex(s.kind === 'ga-thit' ? 0x8a2f3a : s.kind === 'cau-doi' ? 0x2f4a6b : 0x7a5a30);
      mats.push(clothM);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(s.w - 0.26, 0.3), clothM);
      cloth.position.set(0, counterH - 0.2, (s.d - 0.5) / 2 + 0.005); g.add(cloth); geos.push(cloth.geometry);
    }

    // --- hàng trên quầy, mỗi loại một kiểu riêng ---
    const G = function (mesh, x, y, z, ry) {
      mesh.position.set(x, y, z); if (ry) mesh.rotation.y = ry;
      g.add(mesh); if (mesh.geometry) geos.push(mesh.geometry); return mesh;
    };
    const ch = s.kind === 'bat-dia' ? 0.57 : s.kind === 'cau-doi' ? 0.435 : counterH + 0.05;

    if (s.kind === 'banh-chung') {
      // thúng lá xanh + bánh chưng VUÔNG thật, dây lạt chéo, lớp lá dong
      const bg = basketGeom(0.5, 0.42, 0.3, 18);
      G(new THREE.Mesh(bg, M.weave), 0, ch + 0.15, 0);
      const leafG = new THREE.CircleGeometry(0.46, 18);
      G(new THREE.Mesh(leafG, M.leaf), 0, ch + 0.28, 0, 0).rotation.x = -Math.PI / 2;
      [[-0.15, -0.13, 0.24], [0.17, -0.05, -0.22], [0.02, 0.02, 0.42]].forEach(function (p, i) {
        const cut = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.24), M.leaf);
        cut.rotation.y = p[2]; cut.position.set(p[0], ch + 0.36 + i * 0.008, p[1]);
        g.add(cut); geos.push(cut.geometry);
        // lạt: 2 vòng dây quanh bánh
        const latM = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.012, 0.012), M.bambooDark);
        latM.position.set(p[0], ch + 0.425, p[1]); latM.rotation.y = p[2]; g.add(latM); geos.push(latM.geometry);
        const lat2 = latM.clone(); lat2.rotation.y = p[2] + Math.PI / 2; g.add(lat2); geos.push(lat2.geometry);
        // nẹp góc lá
        const fold = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.02, 0.02), M.leaf);
        fold.position.set(p[0], ch + 0.35, p[1] + 0.12); fold.rotation.y = p[2]; g.add(fold); geos.push(fold.geometry);
      });
      // thúng nhỏ bên cạnh đựng gạo nếp
      const bg2 = basketGeom(0.24, 0.2, 0.24, 14);
      G(new THREE.Mesh(bg2, M.weaveDark), 0.72, ch + 0.12, 0.15);
      G(new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), M.whiteDull), 0.72, ch + 0.22, 0.15).scale.set(1, 0.5, 1);
    } else if (s.kind === 'gio-cha') {
      // mâm gỗ tròn + lá chuối + giò lụa bọc lá + chả
      G(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.44, 0.06, 20), M.wood), 0, ch + 0.03, 0);
      const bl = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), M.leaf);
      bl.rotation.x = -Math.PI / 2; bl.position.set(0, ch + 0.07, 0); g.add(bl); geos.push(bl.geometry);
      for (let i = 0; i < 4; i++) {
        const roll = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.34, 4, 10), M.meat);
        roll.rotation.z = Math.PI / 2; roll.rotation.y = i * 0.4;
        roll.position.set(rnd(-0.14, 0.14), ch + 0.14, rnd(-0.12, 0.12));
        g.add(roll); geos.push(roll.geometry);
        // lá gói mỗi cuộn
        const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 10, 1, true), M.leaf);
        wrap.rotation.z = Math.PI / 2; wrap.position.copy(roll.position); wrap.rotation.y = roll.rotation.y;
        g.add(wrap); geos.push(wrap.geometry);
      }
      G(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.12, 12), M.whiteDull), -0.3, ch + 0.1, 0.26);
      // mâm thứ hai đựng nem sống
      G(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.05, 14), M.wood), 0.66, ch + 0.03, 0.1);
      for (let i = 0; i < 4; i++) {
        const roll = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.16, 3, 8), M.meat);
        roll.rotation.z = Math.PI / 2; roll.rotation.y = 0.3;
        roll.position.set(0.66 + rnd(-0.08, 0.08), ch + 0.08, 0.1 + i * 0.06);
        g.add(roll); geos.push(roll.geometry);
      }
    } else if (s.kind === 'cau-doi') {
      // ông đồ: 2 cuộn giấy đỏ dựng + tờ đang viết + nghiên + ống bút + ấn triện + lọ mực + túi vải
      const paperM = new THREE.MeshPhongMaterial({ map: texOf(canvasOf(64, 192, drawCalligraphy)), side: THREE.DoubleSide, emissive: 0x2a1208 });
      mats.push(paperM);
      // cuộn giấy đỏ (cylinder) dựng đứng + vành giấy
      [[-0.78, 0.12, 0.1], [-0.58, 0.02, -0.05], [-0.95, -0.1, 0.16]].forEach(function (p, i) {
        const rollH = i === 2 ? 0.34 : 0.5;
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, rollH, 12, 1, true), M.redPaper);
        roll.position.set(p[0], ch + rollH / 2, p[2]); g.add(roll); geos.push(roll.geometry);
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, rollH + 0.01, 8), M.bambooDark);
        core.position.copy(roll.position); g.add(core); geos.push(core.geometry);
        const lip = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.008, 5, 12), M.redPaper);
        lip.rotation.x = Math.PI / 2; lip.position.set(p[0], ch + rollH, p[2]); g.add(lip); geos.push(lip.geometry);
      });
      // tờ giấy đỏ đang viết nằm trên bàn, dằn 2 thanh tre
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.58), paperM);
      sheet.rotation.set(-Math.PI / 2, 0, 0.04); sheet.position.set(0.10, ch + 0.055, -0.14);
      g.add(sheet); geos.push(sheet.geometry);
      [[-0.12, -0.36], [0.3, 0.04]].forEach(function (p) {
        G(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.022, 0.032), M.bambooDark), p[0], ch + 0.09, p[1]);
      });
      // nghiên đá (khoét lòng) + lọ mực + ống bút có 3 cây bút
      const yan = G(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.055, 14), M.ink), 0.62, ch + 0.075, -0.16);
      yan.scale.set(1, 1, 0.82);
      G(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.012, 12), 0x0d0c0e), 0.62, ch + 0.101, -0.16).scale.set(1, 1, 0.82);
      const inkJar = G(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.075, 10), M.clay), 0.82, ch + 0.09, -0.02);
      inkJar.scale.set(1, 1, 0.9);
      G(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.012, 10), M.ink), 0.82, ch + 0.13, -0.02).scale.set(1, 1, 0.9);
      const cup = G(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.17, 12), M.bambooDark), 0.86, ch + 0.14, 0.16);
      cup.rotation.z = 0.04;
      [[0, 0], [0.018, 0.01], [-0.015, -0.012]].forEach(function (p, i) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.3, 5), M.woodDark);
        b.rotation.set(0.09 * i - 0.05, 0, p[0] * 12); b.position.set(0.86 + p[0], ch + 0.27, 0.16 + p[1]);
        g.add(b); geos.push(b.geometry);
      });
      // ấn triện vuông + túi vải đựng giấy
      const seal = G(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.06), M.woodDark), 0.44, ch + 0.09, -0.3);
      G(new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.016, 0.064), 0xb52a20), 0.44, ch + 0.045, -0.3);
      const bag = G(new THREE.Mesh(new THREE.SphereGeometry(0.1, 9, 7), M.weaveDark), -0.42, ch + 0.09, -0.3);
      bag.scale.set(1.1, 0.9, 0.7);
      // tờ giấy chưa viết + đèn dầu ấm chiếu lên tờ đỏ
      const blank = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), M.whiteDull);
      blank.rotation.set(-Math.PI / 2, 0, -0.06); blank.position.set(-0.3, ch + 0.055, 0.16);
      g.add(blank); geos.push(blank.geometry);
      const oil = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.09, 10), M.clay);
      oil.position.set(-0.36, ch + 0.1, 0.3); g.add(oil); geos.push(oil.geometry);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.06, 6),
        new THREE.MeshBasicMaterial({ color: 0xffb85a }));
      flame.position.set(-0.36, ch + 0.18, 0.3); g.add(flame); geos.push(flame.geometry);
      if (flame.geometry) mats.push(flame.material);
      // đèn ấm riêng của bàn ông đồ (bán kính nhỏ, không tốn fps)
      const deskLight = new THREE.PointLight(0xffb066, 3.2, 1.6, 2.0);
      deskLight.position.set(-0.36, ch + 0.24, 0.3);
      g.add(deskLight);
    } else if (s.kind === 'banh-keo') {
      // khay nhôm nhiều ngăn + mứt kẹo nhiều màu, túi giấy
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.6), M.whiteDull);
      G(tray, 0, ch + 0.03, 0);
      // vách ngăn
      [[-0.16, 0.3, 0.02], [0.16, 0.3, 0.02]].forEach(function (p) {
        G(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.56), M.whiteDull), p[0], ch + 0.08, 0);
      });
      const candyG = new THREE.SphereGeometry(0.045, 8, 6);
      const candyM = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 30 });
      mats.push(candyM);
      const candy = new THREE.InstancedMesh(candyG, candyM, 27);
      const cols = [0xe07a30, 0xd8443c, 0xe8c447, 0x7aa84a, 0xc05a8a, 0xf0e0b0];
      for (let i = 0; i < 27; i++) {
        const cix = i % 3, ciz = Math.floor(i / 3) % 3, lay = Math.floor(i / 9);
        dummy.position.set(-0.3 + cix * 0.3 + rnd(-0.03, 0.03), ch + 0.09 + lay * 0.03, -0.17 + ciz * 0.17 + rnd(-0.03, 0.03));
        dummy.rotation.set(0, rnd(0, 3), 0);
        const sc = rnd(0.8, 1.25); dummy.scale.set(sc, sc * 0.8, sc);
        dummy.updateMatrix(); candy.setMatrixAt(i, dummy.matrix);
        tmpQ.setHex(cols[i % cols.length]); candy.setColorAt(i, tmpQ);
      }
      candy.instanceColor.needsUpdate = true;
      g.add(candy); geos.push(candyG);
      // hộp mứt sen giấy kính
      G(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.26), M.red), 0.66, ch + 0.11, -0.12);
    } else if (s.kind === 'ga-thit') {
      // mâm tròn + gà luộc vàng + lồng tre đậy + đĩa lòng
      G(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.42, 0.07, 20), M.wood), 0, ch + 0.03, 0);
      const hen = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), M.chicken);
      body.scale.set(1.25, 0.8, 0.9); body.position.set(0, 0.18, 0); hen.add(body);
      geos.push(body.geometry);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), M.chicken);
      head.position.set(0.27, 0.32, 0); hen.add(head); geos.push(head.geometry);
      const comb = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.06, 5), M.chickenRed);
      comb.position.set(0.29, 0.41, 0); hen.add(comb); geos.push(comb.geometry);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 5), M.gold);
      beak.rotation.z = -Math.PI / 2; beak.position.set(0.37, 0.31, 0); hen.add(beak); geos.push(beak.geometry);
      // 2 đùi
      [-0.06, 0.06].forEach(function (z) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.16, 3, 8), M.chicken);
        leg.rotation.z = 0.7; leg.position.set(-0.24, 0.2, z); hen.add(leg); geos.push(leg.geometry);
      });
      hen.position.set(-0.06, ch + 0.06, 0); g.add(hen);
      // lồng tre đậy mâm
      const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.5, 16, 1, true), M.bamboo);
      cage.position.set(0, ch + 0.28, 0); g.add(cage); geos.push(cage.geometry);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 16), M.bambooDark);
      lid.position.set(0, ch + 0.53, 0); g.add(lid); geos.push(lid.geometry);
      // mâm lòng thứ hai
      G(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.05, 14), M.white), 0.62, ch + 0.03, 0.1);
      G(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), M.meat), 0.62, ch + 0.09, 0.1);
    } else if (s.kind === 'rau-cu') {
      // sọt mây thấp + rau xanh thật (lá tỏa) + củ hành
      const sk = basketGeom(0.42, 0.34, 0.3, 16);
      G(new THREE.Mesh(sk, M.weave), 0, ch + 0.15, 0);
      const leafG = new THREE.PlaneGeometry(0.13, 0.3);
      const leafM = new THREE.MeshPhongMaterial({ color: 0x3f7a44, side: THREE.DoubleSide });
      mats.push(leafM);
      const leaves = new THREE.InstancedMesh(leafG, leafM, 22);
      for (let i = 0; i < 22; i++) {
        const a = i / 22 * 6.2832 + rnd(-0.2, 0.2);
        dummy.position.set(Math.cos(a) * 0.2, ch + 0.34, Math.sin(a) * 0.2);
        dummy.rotation.set(rnd(-0.7, 0.7), a, rnd(-1.1, -0.3));
        dummy.scale.set(rnd(0.8, 1.3), rnd(0.8, 1.4), 1);
        dummy.updateMatrix(); leaves.setMatrixAt(i, dummy.matrix);
        tmpQ.setHex(i % 3 ? 0x3f7a44 : 0x4f8a3a); leaves.setColorAt(i, tmpQ);
      }
      leaves.instanceColor.needsUpdate = true;
      g.add(leaves); geos.push(leafG); mats.push(leafM);
      // sọt hành
      const sk2 = basketGeom(0.22, 0.18, 0.18, 12);
      G(new THREE.Mesh(sk2, M.weaveDark), 0.66, ch + 0.1, 0.06);
      const onion = new THREE.SphereGeometry(0.05, 8, 6);
      const onionM = S(null, null, { color: 0xd8c08a });
      const onions = new THREE.InstancedMesh(onion, onionM, 6);
      for (let i = 0; i < 6; i++) {
        dummy.position.set(0.66 + rnd(-0.1, 0.1), ch + 0.18, 0.06 + rnd(-0.1, 0.1));
        dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1.2, 1);
        dummy.updateMatrix(); onions.setMatrixAt(i, dummy.matrix);
      }
      g.add(onions); geos.push(onion);
    } else if (s.kind === 'do-ma') {
      // giá tre + giấy vàng, vàng lá, quần áo giấy
      const frameM = M.bambooDark;
      [-0.34, 0.34].forEach(function (x) {
        G(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.4, 6), frameM), x, 0.72, 0);
      });
      G(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 6), frameM), 0, 1.42, 0).rotation.z = Math.PI / 2;
      G(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 6), frameM), 0, 0.72, 0).rotation.z = Math.PI / 2;
      // buộc giấy vàng lủng lẳng
      const goldM = new THREE.MeshPhongMaterial({ color: 0xe8c24a, emissive: 0x3a2a06, shininess: 70 });
      mats.push(goldM);
      const slipG = new THREE.PlaneGeometry(0.11, 0.24);
      const slips = new THREE.InstancedMesh(slipG, goldM, 9);
      for (let i = 0; i < 9; i++) {
        dummy.position.set(-0.34 + (i % 3) * 0.34, 1.2 - Math.floor(i / 3) * 0.26, 0.03);
        dummy.rotation.set(0, rnd(-0.3, 0.3), rnd(-0.1, 0.1));
        dummy.scale.set(1, 1, 1); dummy.updateMatrix(); slips.setMatrixAt(i, dummy.matrix);
      }
      g.add(slips); geos.push(slipG);
      // bó hương đỏ
      [0, 1, 2].forEach(function (i) {
        const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 5), M.red);
        h.position.set(-0.3 + i * 0.05, 0.2, 0.2); h.rotation.z = 0.05 * i; g.add(h); geos.push(h.geometry);
      });
    } else if (s.kind === 'bat-dia') {
      // chồng bát men trắng (7 cái), đĩa, ấm
      const bowlG = new THREE.SphereGeometry(0.1, 14, 8, 0, 6.2832, Math.PI * 0.42, Math.PI * 0.58);
      const bowl = new THREE.InstancedMesh(bowlG, M.white, 7);
      for (let i = 0; i < 7; i++) {
        dummy.position.set(-0.18 + (i % 2) * 0.34, 0.6 + Math.floor(i / 2) * 0.075, (i % 3 - 1) * 0.12);
        dummy.rotation.set(0, rnd(0, 3), 0); dummy.scale.set(1, 1, 1);
        dummy.updateMatrix(); bowl.setMatrixAt(i, dummy.matrix);
      }
      g.add(bowl); geos.push(bowlG);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.02, 16), M.white);
      plate.position.set(0.3, 0.6, -0.1); g.add(plate); geos.push(plate.geometry);
      const pot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), M.white);
      pot.position.set(0.32, 0.66, 0.16); g.add(pot); geos.push(pot.geometry);
      G(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6), M.white), 0.32, 0.76, 0.16, 0);
      // chồng bát trên sạp đất, thấp hơn quầy
      const bowl2 = new THREE.InstancedMesh(bowlG, M.white, 4);
      for (let i = 0; i < 4; i++) {
        dummy.position.set(-0.42, 0.1 + i * 0.07, 0.44); dummy.rotation.set(0, rnd(0, 3), 0);
        dummy.scale.set(1.5, 1.5, 1.5); dummy.updateMatrix(); bowl2.setMatrixAt(i, dummy.matrix);
      }
      g.add(bowl2); geos.push(bowlG);
    }

  });
  /* ---------- cột tre tròn (instanced) ---------- */
  {
    const g = new THREE.CylinderGeometry(0.05, 0.062, 1, 8);
    const im = new THREE.InstancedMesh(g, M.bamboo, posts.length);
    posts.forEach(function (p, i) {
      dummy.position.set(p[0], p[3] / 2, p[1]);
      dummy.rotation.set(0, p[2], rnd(-0.015, 0.015));
      dummy.scale.set(1, p[3], 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
    });
    scene.add(im); props.push(im); geos.push(g);
    // đốt tre (khoanh đen) trên từng cột — 2 đốt/cột
    const ringG = new THREE.TorusGeometry(0.058, 0.008, 4, 10);
    const ringIm = new THREE.InstancedMesh(ringG, M.bambooDark, posts.length * 2);
    posts.forEach(function (p, i) {
      for (let k = 0; k < 2; k++) {
        dummy.position.set(p[0], 0.35 + k * p[3] * 0.5, p[1]);
        dummy.rotation.set(Math.PI / 2, 0, p[2]);
        dummy.scale.set(1, 1, 1); dummy.updateMatrix(); ringIm.setMatrixAt(i * 2 + k, dummy.matrix);
      }
    });
    scene.add(ringIm); props.push(ringIm); geos.push(ringG);
  }

  /* ---------- mái lá từng lớp + mái ngói ---------- */
  {
    STALLS.forEach(function (s) {
      if (s.kind === 'dao' || !s.w) return;
      if (s.roof === 2) {
        // mái ngói cong (cau-doi): 2 lớp ngói xếp so le, mép cong
        const rg = roofGeom(s.w + 0.5, s.d + 0.5, 0.78, 2.28, 7, 0.06);
        const rm = new THREE.MeshPhongMaterial({
          map: TX.thatchMap, color: 0xc06244, shininess: 6, specular: 0x1a0e08,
          emissive: new THREE.Color(0x2a120a), side: THREE.FrontSide,
        });
        const roof = new THREE.Mesh(rg, rm);
        roof.position.set(s.x, 0, s.z); roof.rotation.y = s.ry;
        scene.add(roof); props.push(roof); geos.push(rg); mats.push(rm);
        const ceilG = new THREE.PlaneGeometry(s.w + 0.2, s.d + 0.2);
        ceilG.rotateX(-Math.PI / 2);
        { const cu = ceilG.attributes.uv; for (let q = 0; q < cu.count; q++) cu.setXY(q, cu.getX(q) * 2.4, cu.getY(q) * 2.0); }
        const ceilM = M.mat.clone(); ceilM.side = THREE.DoubleSide;
        ceilM.color.setHex(0x7a5a34); ceilM.emissive = new THREE.Color(0x5a3612);

        const ceil = new THREE.Mesh(ceilG, ceilM);
        ceil.position.set(s.x, 2.06, s.z);
        ceil.rotation.y = s.ry; scene.add(ceil); geos.push(ceilG); mats.push(ceilM);
      } else {
        const rg = roofGeom(s.w + 0.62, s.d + 0.62, s.roof === 1 ? 0.7 : 0.52, s.roof === 1 ? 2.14 : 1.95, s.roof === 1 ? 7 : 5, 0.09);
        const thatchM = new THREE.MeshPhongMaterial({
          map: TX.thatchMap, color: 0xffe6bc, shininess: 5, specular: 0x1c1206,
          emissive: new THREE.Color(0x2e1a08), side: THREE.FrontSide,
        }); thatchM.emissiveMap = TX.thatchMap;
        const roof = new THREE.Mesh(rg, thatchM); mats.push(thatchM);
        roof.position.set(s.x, 0, s.z); roof.rotation.y = s.ry;
        scene.add(roof); props.push(roof); geos.push(rg);
        // trần cói ấm dưới mái (mặt dưới mái không còn thành mảng đen)
        const ceilG = new THREE.PlaneGeometry(s.w + 0.2, s.d + 0.2);
        ceilG.rotateX(-Math.PI / 2);
        { const cu = ceilG.attributes.uv; for (let q = 0; q < cu.count; q++) cu.setXY(q, cu.getX(q) * 2.4, cu.getY(q) * 2.0); }
        const ceilM = M.mat.clone(); ceilM.side = THREE.DoubleSide;
        ceilM.color.setHex(0x8a6236); ceilM.emissive = new THREE.Color(0x6a4218);

        const ceil = new THREE.Mesh(ceilG, ceilM);
        ceil.position.set(s.x, s.roof === 1 ? 1.92 : 1.76, s.z);
        ceil.rotation.y = s.ry; scene.add(ceil); geos.push(ceilG); mats.push(ceilM);
        // diềm vải ấm dưới mép mái (che mặt cắt tối của lá)
        const valG = new THREE.PlaneGeometry(s.w + 0.5, 0.22, 8, 1);
        const valM = M.mat.clone(); valM.side = THREE.DoubleSide;
        valM.color.setHex(0xb08a4a); valM.emissive = new THREE.Color(0x5a3410);
        const val = new THREE.Mesh(valG, valM);
        val.position.set(s.x, s.roof === 1 ? 2.02 : 1.86, s.z + Math.cos(s.ry) * (s.d / 2 + 0.28));
        val.position.x += Math.sin(s.ry) * (s.d / 2 + 0.28);
        val.rotation.y = s.ry; scene.add(val); geos.push(valG); mats.push(valM);
        // dầm tre đỡ mái
        const beamX = -s.w / 2 + 0.06, beamZ = -s.d / 2 + 0.06;
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, s.w, 6), M.bambooDark);
        beam.rotation.z = Math.PI / 2; beam.position.set(s.x, 1.98, s.z);
        beam.rotation.y = s.ry; add(beam);
      }
    });
  }

  /* ---------- chiếu cói ---------- */
  {
    const g = new THREE.PlaneGeometry(1, 1, 1, 1);
    const im = new THREE.InstancedMesh(g, M.mat, matsArr.length);
    matsArr.forEach(function (m, i) {
      dummy.position.set(m[0], 0.035, m[1]);
      dummy.rotation.set(-Math.PI / 2, 0, m[2]);
      dummy.scale.set(m[3], m[4], 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
    });
    scene.add(im); props.push(im); geos.push(g);
  }

  /* ---------- NPC 3D: giải phẫu đầy đủ, trang phục nhiều lớp, 6 dáng ---------- */
  const stallInfo = [];
  const NPC_H = {};                  // npcMat + kit + mergeParts cho block đông người dùng lại
  {
    // 1 material chung + vertex color → mỗi người chỉ 4–5 mesh.
    // Toon 3 bậc (LUT 1×3) = mảng màu phẳng kiểu cartoon, thay vì khối bóng trơn "nhựa".
    const toonLUT = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat);
    toonLUT.needsUpdate = true; toonLUT.minFilter = toonLUT.magFilter = THREE.NearestFilter;
    const npcMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonLUT });
    const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1a1410, side: THREE.BackSide });
    mats.push(npcMat, outlineMat);
    const BROW = 0x2a1c16, LIP = 0x8a3b34, BLUSH = 0xd98a80, EYE = 0x1a1210, SANDAL = 0x3a2a1c;

    // gộp nhiều mảnh (geometry + ma trận + màu) thành 1 geometry có vertex color
    function mergeParts(parts) {
      const chunks = [];
      let total = 0;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        // NaN guard: 1 mảnh lỗi (ma trận/đỉnh) từng làm cả geometry có NaN →
        // computeBoundingSphere báo lỗi, cả NPC biến mất. Bỏ mảnh lỗi + báo rõ mảnh nào.
        const me = p.m.elements;
        let bad = false;
        for (let k = 0; k < 16; k++) if (!Number.isFinite(me[k])) { bad = true; break; }
        if (bad) { console.error('NPC part matrix NaN:', p.g.type); p.g.dispose(); continue; }
        const g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
        g.applyMatrix4(p.m);
        const pa = g.attributes.position.array;
        for (let k = 0; k < pa.length; k++) if (!Number.isFinite(pa[k])) {
          console.error('NPC part vertex NaN:', p.g.type, 'at', k);
          bad = true; break;
        }
        if (bad) { g.dispose(); p.g.dispose(); continue; }
        if (!g.attributes.normal) g.computeVertexNormals();
        chunks.push({ p: g.attributes.position.array, n: g.attributes.normal.array, c: p.c });
        total += g.attributes.position.array.length;
        g.dispose();
        p.g.dispose();
      }
      const P = new Float32Array(total), N = new Float32Array(total), C = new Float32Array(total);
      const col = new THREE.Color();
      let off = 0;
      for (let i = 0; i < chunks.length; i++) {
        const ch = chunks[i];
        col.setHex(ch.c);
        P.set(ch.p, off); N.set(ch.n, off);
        for (let k = 0; k < ch.p.length; k += 3) { C[off + k] = col.r; C[off + k + 1] = col.g; C[off + k + 2] = col.b; }
        off += ch.p.length;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
      geo.computeBoundingSphere();
      geos.push(geo);
      return new THREE.Mesh(geo, npcMat);
    }
    // Viền đen kiểu anime: bản sao BackSide phóng 3% quanh tâm geometry.
    function addOutline(mesh, grow) {
      const g = mesh.geometry.clone();
      g.computeBoundingBox();
      const c = g.boundingBox.getCenter(new THREE.Vector3());
      g.translate(-c.x, -c.y, -c.z); g.scale(1 + (grow || 0.03), 1 + (grow || 0.03), 1 + (grow || 0.03));
      g.translate(c.x, c.y, c.z);
      const o = new THREE.Mesh(g, outlineMat);
      o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale);
      geos.push(g);
      mesh.parent.add(o);
      return o;
    }

    function kit() {
      const list = [];
      const o = new THREE.Object3D();
      function add(g, hex, px, py, pz, rx, ry, rz, sx, sy, sz) {
        o.position.set(px || 0, py || 0, pz || 0);
        o.rotation.set(rx || 0, ry || 0, rz || 0);
        o.scale.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz);
        o.updateMatrix();
        list.push({ g: g, m: o.matrix.clone(), c: hex });
      }
      return { add: add, list: list };
    }

    // thân: hông – bụng – ngực – vai – cổ áo – khuy – tà áo. trả về y vai.
    // Khối tròn thuôn (LatheGeometry): profile cong thay trụ tiết diện đều → silhouette mượt,
    // vai/eo/hông có tỉ lệ thật. 1 mesh/mảnh, vẫn gộp vertex color nên draw call không tăng.
    function latheGeo(profile, segs) {
      const pts = [];
      for (let i = 0; i < profile.length; i++) pts.push(new THREE.Vector2(profile[i][0], profile[i][1]));
      return new THREE.LatheGeometry(pts, segs || 18);
    }

    function torso(k, c, hipY, o) {
      const shoulderY = hipY + 0.37;
      // thân 1 khối thuôn: hông → EO RÕ (0.104) → ngực → vai; dẹt theo trục Z
      k.add(latheGeo([
        [0.128, -0.09], [0.134, -0.03], [0.126, 0.03], [0.112, 0.07],
        [0.104, 0.10], [0.112, 0.14], [0.128, 0.20], [0.141, 0.26],
        [0.148, 0.32], [0.146, 0.355],
      ], 20), c.shirt, 0, hipY, 0, 0, 0, 0, 1, 1, 0.84);
      // vai xuôi (vòm) thay cho mặt phẳng cắt ngang
      k.add(new THREE.SphereGeometry(0.149, 16, 10, 0, 6.2832, 0, 1.1), c.shirt, 0, shoulderY - 0.02, 0, 0, 0, 0, 1, 0.62, 0.82);
      [-1, 1].forEach(function (sd) {   // múi vai
        k.add(new THREE.SphereGeometry(0.058, 12, 9), c.shirt, sd * 0.118, shoulderY - 0.035, 0, 0, 0, 0, 1.3, 0.95, 1);
      });
      // thắt lưng vải đúng chỗ eo
      k.add(new THREE.CylinderGeometry(0.109, 0.107, 0.045, 16), c.belt || 0x3a2a20, 0, hipY + 0.10, 0, 0, 0, 0, 1, 1, 0.86);
      // cổ áo: vành tròn + 2 nẹp áo dọc ngực
      k.add(new THREE.TorusGeometry(0.058, 0.012, 6, 16), c.collar || c.shirt, 0, shoulderY + 0.045, 0.004, Math.PI / 2, 0, 0, 1, 0.86, 0.82);
      [-1, 1].forEach(function (sd) {
        k.add(new THREE.BoxGeometry(0.011, 0.16, 0.008), c.collar || c.shirt, sd * 0.016, hipY + 0.32, 0.116, 0.06, 0, 0);
      });
      // khuy áo chạy theo ngực (z bám mặt trước thân)
      for (let i = 0; i < 4; i++) k.add(new THREE.SphereGeometry(0.0095, 6, 5), 0x2a1c14, 0.004, hipY + 0.29 - i * 0.075, 0.115 + (i > 1 ? 0.012 : 0));
      // tà áo
      if (o.dress === 'tu-than') {
        [-1, 1].forEach(function (sd) {
          k.add(latheGeo([[0.10, 0.02], [0.115, -0.10], [0.128, -0.24], [0.135, -0.40]], 14),
            c.shirt, -sd * 0.002, hipY - 0.005, 0.0, 0, 0, sd * 0.05, 1, 1, 0.62);
        });
      } else if (o.dress === 'the') {
        // áo the dài: vạt thuôn phủ kín chân
        k.add(latheGeo([[0.166, 0.03], [0.185, -0.10], [0.215, -0.22], [0.252, -0.34], [0.268, -0.40]], 18),
          c.shirt, 0, hipY, 0.01, 0, 0, 0, 1, 1, 0.92);
      } else {
        [-1, 1].forEach(function (sd) {
          k.add(new THREE.BoxGeometry(0.08, 0.27, 0.014), c.shirt, sd * 0.05, hipY - 0.11, 0.068, 0.03, 0, sd * 0.05);
        });
      }
      // cổ thuôn (to ở gốc, nhỏ ở đầu)
      k.add(latheGeo([[0.049, 0.0], [0.044, 0.05], [0.040, 0.11]], 12), c.skin, 0, shoulderY + 0.005, 0);
      return shoulderY;
    }

    // đầu: gốc = đỉnh cổ (0,0,0)
    function headM(c, o) {
      const k = kit();
      const HY = 0.13;
      // hộp sọ: dài về sau (z 1.1), trán hơi phẳng (y 1.04), gò má (x 1.0)
      k.add(new THREE.SphereGeometry(0.122, 18, 14), c.skin, 0, HY + 0.004, -0.012, 0, 0, 0, 1.0, 1.06, 1.12);
      // trán phẳng nhẹ
      k.add(new THREE.SphereGeometry(0.112, 14, 10), c.skin, 0, HY + 0.052, 0.028, 0, 0, 0, 0.94, 0.62, 0.7);
      // cằm nhỏ thuôn
      k.add(new THREE.SphereGeometry(0.062, 12, 9), c.skin, 0, HY - 0.078, 0.036, 0, 0, 0, 0.92, 0.66, 0.86);
      // gò má
      [-1, 1].forEach(function (sd) {
        k.add(new THREE.SphereGeometry(0.042, 10, 8), c.skin, sd * 0.086, HY - 0.026, 0.062, 0, 0, 0, 0.9, 0.8, 0.62);
      });
      [-1, 1].forEach(function (sd) {
        k.add(new THREE.SphereGeometry(0.03, 10, 8), c.skin, sd * 0.118, HY + 0.004, -0.016, 0, 0, 0, 0.42, 1, 0.78); // tai dẹt
        k.add(new THREE.SphereGeometry(0.0165, 10, 8), EYE, sd * 0.046, HY + 0.022, 0.104);
        k.add(new THREE.SphereGeometry(0.005, 5, 4), 0xfff4e0, sd * 0.040, HY + 0.031, 0.116);
        k.add(new THREE.BoxGeometry(0.05, 0.010, 0.012), c.brow || BROW, sd * 0.047, HY + 0.057, 0.105, 0, 0, -sd * 0.13);
        k.add(new THREE.SphereGeometry(0.024, 8, 6), BLUSH, sd * 0.068, HY - 0.03, 0.086, 0, 0, 0, 1, 0.6, 0.46);
      });
      // mũi: sống mũi thuôn (lathe) + đầu mũi
      k.add(latheGeo([[0.010, 0.0], [0.015, -0.02], [0.019, -0.035]], 8), c.skin, 0, HY - 0.004, 0.116, Math.PI * 0.5, 0, 0);
      k.add(new THREE.SphereGeometry(0.0135, 8, 6), c.skin, 0, HY - 0.036, 0.126, 0, 0, 0, 1, 0.85, 0.9);
      k.add(new THREE.TorusGeometry(0.018, 0.0042, 5, 10, Math.PI * 0.72), LIP, 0, HY - 0.05, 0.112, 0.2, 0, Math.PI * 1.14);
      // tóc: chỏm + gáy
      k.add(new THREE.SphereGeometry(0.129, 16, 11, 0, 6.2832, 0, o.bald ? 0.85 : 1.72), c.hair, 0, HY + 0.012, -0.014, 0, 0, 0, 1, 1, 1.1);
      if (!o.bald) k.add(new THREE.SphereGeometry(0.112, 12, 9), c.hair, 0, HY - 0.02, -0.058, 0, 0, 0, 1, 1, 0.76);
      headDress(k, o, c);
      return mergeParts(k.list);
    }

    // mũ/khăn + râu, gốc toạ độ = đáy đầu (đỉnh cổ). Tách riêng để model GLB gắn
    // được cùng bộ đồ lên bone Head.
    function headDress(k, o, c, HY) {
      HY = HY === undefined ? 0.13 : HY;
      if (o.hat === 'khan-van') {          // bà: khăn vấn quấn quanh đầu, nút sau gáy
        const kc = c.hatColor || 0xb9a98a;
        k.add(new THREE.SphereGeometry(0.132, 14, 9), kc, 0, HY + 0.028, -0.008, 0, 0, 0, 1, 0.66, 1);
        k.add(new THREE.TorusGeometry(0.118, 0.022, 6, 16), kc, 0, HY + 0.052, -0.006, Math.PI / 2, 0, 0);
        k.add(new THREE.SphereGeometry(0.042, 8, 6), kc, -0.055, HY + 0.058, -0.1, 0, 0, 0.4, 1.3, 0.8, 1.1);
      } else if (o.hat === 'xep') {        // ông đồ: khăn xếp đen quấn nhiều vòng
        const kc = c.hatColor || 0x1c1a20;
        k.add(new THREE.SphereGeometry(0.138, 14, 9), kc, 0, HY + 0.035, -0.008, 0, 0, 0, 1, 0.72, 1);
        [0, 0.042, 0.078].forEach(function (dy, i) {
          k.add(new THREE.TorusGeometry(0.126 - i * 0.013, 0.024, 6, 16), kc, 0, HY + 0.06 + dy, -0.006, Math.PI / 2, 0, 0);
        });
        k.add(new THREE.SphereGeometry(0.05, 9, 7), kc, 0, HY + 0.15, -0.06, 0, 0, 0, 1.3, 0.75, 1.1);
      } else if (o.hat === 'mo-qua') {     // cô: khăn mỏ quạ — vành quấn + mỏ nhọn chĩa RA TRƯỚC
        const mc = c.hatColor || 0x15131a;
        k.add(new THREE.CylinderGeometry(0.134, 0.136, 0.075, 16, 1, true), mc, 0, HY + 0.155, -0.004);
        k.add(new THREE.ConeGeometry(0.09, 0.19, 4), mc, 0, HY + 0.2, 0.075, 1.15, 0.785, 0, 1.2, 1, 0.42);
        k.add(new THREE.TorusGeometry(0.129, 0.014, 5, 14), mc, 0, HY + 0.185, -0.004, Math.PI / 2 + 0.12, 0, 0);
        k.add(new THREE.SphereGeometry(0.06, 9, 7), mc, 0, HY + 0.1, -0.11, 0, 0, 0, 1.4, 0.8, 0.9);  // nút vải sau gáy
      } else if (o.hat === 'non') {        // nón lá: vành + chóp + gân
        k.add(new THREE.ConeGeometry(0.245, 0.2, 18), c.nonColor || 0xd8b878, 0, HY + 0.37, 0);
        k.add(new THREE.TorusGeometry(0.24, 0.011, 5, 20), 0xa8894e, 0, HY + 0.28, 0, Math.PI / 2, 0, 0);
        k.add(new THREE.CylinderGeometry(0.009, 0.024, 0.05, 6), 0xa8894e, 0, HY + 0.475, 0);
      } else if (o.hat === 'pigtail') {    // bé: 2 bím + nơ
        [-1, 1].forEach(function (sd) {
          k.add(new THREE.SphereGeometry(0.055, 9, 7), c.hair, sd * 0.128, HY + 0.06, -0.01, 0, 0, 0, 1, 1, 0.9);
          k.add(new THREE.CapsuleGeometry(0.026, 0.1, 3, 7), c.hair, sd * 0.145, HY - 0.045, -0.02, 0.2, 0, sd * 0.25);
          k.add(new THREE.TorusGeometry(0.03, 0.011, 5, 10), 0xd8443c, sd * 0.138, HY + 0.02, -0.015, Math.PI / 2, 0, 0);
        });
      }
      if (o.beard) {                       // râu ông đồ: thuôn dài từ cằm xuống ngực + ria mép
        // đầu cúi 0.55 rad → bù -0.55 + đẩy z để râu vẫn rủ trước ngực, không lọt vào thân
        const bc = c.beardColor || 0xe6e2da;
        k.add(new THREE.CylinderGeometry(0.014, 0.052, 0.24, 9), bc, 0, HY - 0.1, 0.206, -0.55, 0, 0, 1, 1, 0.6);
        k.add(new THREE.CylinderGeometry(0.009, 0.026, 0.15, 8), bc, -0.038, HY - 0.12, 0.19, -0.55, 0, 0.12, 1, 1, 0.55);
        k.add(new THREE.CylinderGeometry(0.009, 0.026, 0.15, 8), bc, 0.038, HY - 0.12, 0.19, -0.55, 0, -0.12, 1, 1, 0.55);
        [-1, 1].forEach(function (sd) {
          k.add(new THREE.CapsuleGeometry(0.01, 0.05, 2, 6), bc, sd * 0.026, HY - 0.045, 0.125, 0, 0, sd * 0.9);
        });
      }
    }

    // tay trên (vai→khuỷu), gốc = khớp vai. Thuôn: vai 0.058 → khuỷu 0.040
    function armM(c, o) {
      const k = kit();
      const wide = o.wide ? 0.016 : 0;
      k.add(new THREE.SphereGeometry(0.057 + wide * 0.5, 12, 9), c.shirt, 0, -0.01, 0);
      k.add(latheGeo([
        [0.058 + wide, -0.02], [0.056 + wide, -0.07], [0.050 + wide, -0.13],
        [0.044 + wide, -0.17], [0.040 + wide, -0.20],
      ], 14), c.shirt, 0, 0, 0);
      if (!o.bare) k.add(new THREE.SphereGeometry(0.041, 10, 8), c.shirt, 0, -0.2, 0);   // khớp khuỷu
      k.add(latheGeo([[0.040, -0.2], [0.038, -0.24], [0.034, -0.28]], 12), c.skin, 0, 0, 0);
      return mergeParts(k.list);
    }
    // cẳng tay + bàn tay (gốc = khuỷu); ông đồ cầm bút
    function foreM(c, o) {
      const k = kit();
      const L = 0.22;
      const skinMat = o.sleeve ? c.shirt : c.skin;
      // thuôn: khuỷu 0.040 → cổ tay 0.027
      k.add(latheGeo([
        [0.041, 0], [0.039, -0.05], [0.035, -0.10], [0.030, -0.15], [0.027, -L + 0.02],
      ], 12), skinMat, 0, 0, 0);
      if (o.sleeve) k.add(latheGeo([[0.068, 0.01], [0.062, -0.03], [0.050, -0.075]], 14), c.shirt, 0, 0, 0);
      // bàn tay: khối dẹt + 1 khối ngón gộp
      k.add(new THREE.SphereGeometry(0.036, 12, 9), c.skin, 0, -L - 0.015, 0.006, 0, 0, 0, 0.95, 1.15, 0.56);
      k.add(new THREE.CapsuleGeometry(0.019, 0.026, 3, 8), c.skin, 0, -L - 0.052, 0.012, 0.25, 0, 0);
      k.add(new THREE.SphereGeometry(0.012, 8, 6), c.skin, 0.022, -L - 0.008, 0.012, 0, 0, 0, 0.7, 1.1, 0.7); // ngón cái
      if (o.brush) {
        k.add(new THREE.CylinderGeometry(0.006, 0.0085, 0.24, 6), 0x6a4a2a, 0, -L - 0.1, 0.075, 0.62, 0, 0);
        k.add(new THREE.ConeGeometry(0.011, 0.06, 6), 0x14100e, 0, -L - 0.21, 0.155, 0.62, 0, 0);
      }
      return mergeParts(k.list);
    }
    // bàn chân có mũi (hộp thuôn đầu trước) + dép quai
    function foot(k, c, x, y, z, snd, ry) {
      k.add(new THREE.BoxGeometry(0.072, 0.042, 0.135), c.skin, x, y, z + 0.028, 0, ry || 0, 0);
      k.add(new THREE.SphereGeometry(0.036, 10, 7), c.skin, x, y + 0.002, z + 0.092, 0, 0, 0, 1, 0.75, 1.15); // mũi bàn chân
      k.add(new THREE.BoxGeometry(0.084, 0.018, 0.155), snd, x, y - 0.026, z + 0.032, 0, ry || 0, 0);        // đế dép
      k.add(new THREE.TorusGeometry(0.032, 0.007, 4, 10, Math.PI * 1.05), snd, x, y + 0.006, z + 0.03, 0, Math.PI / 2, 0); // quai
    }
    // chân: đứng / xếp bằng / ngồi xổm — đùi thuôn + gối + bắp chân thuôn + cổ chân + bàn chân
    function legsM(c, hipY, pose) {
      const k = kit();
      const snd = c.sandal === undefined ? SANDAL : c.sandal;
      [-1, 1].forEach(function (sd) {
        const x = sd * 0.078;
        if (pose === 'cross') {
          // đùi nằm ngang (thuôn), gối, bắp chân gập, bàn chân bắt chéo
          k.add(latheGeo([[0.072, 0.02], [0.066, -0.08], [0.055, -0.17]], 12), c.pants, sd * 0.09, hipY + 0.06, 0.04, -1.5, sd * 0.5, 0);
          k.add(new THREE.SphereGeometry(0.053, 10, 8), c.pants, sd * 0.17, hipY, 0.15);
          k.add(latheGeo([[0.050, 0], [0.045, -0.1], [0.036, -0.2]], 12), c.pants, sd * 0.05, hipY - 0.01, 0.23, -0.1, sd * 1.35, 0);
          foot(k, c, sd * 0.02, hipY - 0.05, 0.2, snd, sd * 1.35);
        } else if (pose === 'seat') {
          k.add(latheGeo([[0.072, 0.01], [0.064, -0.1], [0.054, -0.2]], 12), c.pants, x, hipY, 0.12, -1.45, 0, 0);
          k.add(new THREE.SphereGeometry(0.053, 10, 8), c.pants, x, hipY - 0.015, 0.26);
          k.add(latheGeo([[0.050, 0], [0.044, -0.12], [0.036, -0.26]], 12), c.pants, x, hipY - 0.2, 0.28);
          foot(k, c, x, 0.045, 0.27, snd);
        } else if (pose === 'squat') {
          // đùi gập trước, gối ra trước, bắp chân dựng đứng về sau
          k.add(latheGeo([[0.074, 0.02], [0.068, -0.08], [0.056, -0.17]], 12), c.pants, x, hipY, 0.05, -1.0, 0, 0);
          k.add(new THREE.SphereGeometry(0.054, 10, 8), c.pants, x, hipY - 0.13, 0.19);
          k.add(latheGeo([[0.052, 0], [0.046, -0.12], [0.036, -0.24]], 12), c.pants, x, hipY - 0.26, 0.22, 0.16, 0, 0);
          foot(k, c, x, 0.04, 0.23, snd);
        } else {
          k.add(latheGeo([[0.072, -0.02], [0.070, -0.1], [0.058, -0.19]], 12), c.pants, x, hipY - 0.19, 0);  // đùi
          k.add(new THREE.SphereGeometry(0.054, 10, 8), c.pants, x, hipY - 0.38, 0);                          // gối
          k.add(latheGeo([[0.052, 0], [0.047, -0.12], [0.034, -0.25]], 12), c.pants, x, hipY - 0.42, 0);     // bắp chân + cổ chân
          foot(k, c, x, 0.045, 0.02, snd);
        }
      });
      return mergeParts(k.list);
    }
    // tay tĩnh gộp vào thân: 'down' | 'counter' | 'basket' | 'tray' | 'press'
    // skipR: NPC có tay phải động (armR) → không vẽ tay phải tĩnh (tránh 2 tay chồng)
    function armStatic(k, c, shoulderY, pose, skipR) {
      [-1, 1].forEach(function (sd) {
        if (skipR && sd > 0) return;
        if (pose === 'press') {   // ông đồ: tay trái đè tờ giấy đỏ trên bàn
          k.add(new THREE.SphereGeometry(0.058, 9, 7), c.shirt, sd * 0.155, shoulderY - 0.02, 0.01);
          k.add(new THREE.CapsuleGeometry(0.05, 0.22, 3, 8), c.shirt, sd * 0.14, shoulderY - 0.1, 0.12, -1.1, 0, -sd * 0.2);
          k.add(new THREE.CapsuleGeometry(0.042, 0.2, 3, 8), c.shirt, sd * 0.08, shoulderY - 0.25, 0.26, -0.3, 0, -sd * 0.35);
          k.add(new THREE.SphereGeometry(0.05, 8, 6), c.skin, sd * 0.07, shoulderY - 0.3, 0.37, 0, 0, 0, 1.1, 0.5, 1.2);
        } else if (pose === 'counter') {
          k.add(new THREE.SphereGeometry(0.058, 9, 7), c.shirt, sd * 0.155, shoulderY - 0.03, 0.02);
          k.add(new THREE.CapsuleGeometry(0.05, 0.2, 3, 8), c.shirt, sd * 0.15, shoulderY - 0.15, 0.09, -0.5, 0, -sd * 0.12);
          k.add(new THREE.CapsuleGeometry(0.042, 0.18, 3, 8), c.skin, sd * 0.135, shoulderY - 0.3, 0.2, -1.25, 0, 0);
          k.add(new THREE.SphereGeometry(0.045, 8, 6), c.skin, sd * 0.13, shoulderY - 0.35, 0.33, 0, 0, 0, 0.9, 0.8, 1.1);
        } else if (pose === 'tray') {   // chú bưng mâm: 2 tay chìa trước, khuỷu gập
          k.add(new THREE.SphereGeometry(0.058, 9, 7), c.shirt, sd * 0.155, shoulderY - 0.02, 0.01);
          k.add(new THREE.CapsuleGeometry(0.05, 0.2, 3, 8), c.shirt, sd * 0.16, shoulderY - 0.08, 0.12, -1.25, 0, -sd * 0.1);
          k.add(new THREE.CapsuleGeometry(0.042, 0.16, 3, 8), c.skin, sd * 0.15, shoulderY - 0.17, 0.3, -0.25, 0, 0);
          k.add(new THREE.SphereGeometry(0.044, 8, 6), c.skin, sd * 0.145, shoulderY - 0.2, 0.42, 0, 0, 0, 0.95, 0.8, 1.05);
        } else if (pose === 'lap') {
          k.add(new THREE.SphereGeometry(0.058, 9, 7), c.shirt, sd * 0.155, shoulderY - 0.02, 0.01);
          k.add(new THREE.CapsuleGeometry(0.05, 0.2, 3, 8), c.shirt, sd * 0.155, shoulderY - 0.1, 0.1, -1.15, 0, -sd * 0.1);
          k.add(new THREE.CapsuleGeometry(0.042, 0.16, 3, 8), c.skin, sd * 0.14, shoulderY - 0.24, 0.17, -0.35, 0, 0);
          k.add(new THREE.SphereGeometry(0.044, 8, 6), c.skin, sd * 0.135, shoulderY - 0.33, 0.2, 0, 0, 0, 0.95, 0.8, 1.05);
        } else if (pose === 'basket') {
          k.add(new THREE.SphereGeometry(0.058, 9, 7), c.shirt, sd * 0.155, shoulderY - 0.02, 0);
          k.add(new THREE.CapsuleGeometry(0.048, 0.22, 3, 8), c.shirt, sd * 0.175, shoulderY - 0.15, 0.03, -0.28, 0, sd * 0.1);
          k.add(new THREE.CapsuleGeometry(0.04, 0.18, 3, 8), c.skin, sd * 0.155, shoulderY - 0.33, 0.1, -0.55, 0, 0);
          k.add(new THREE.SphereGeometry(0.043, 8, 6), c.skin, sd * 0.145, shoulderY - 0.41, 0.16, 0, 0, 0, 0.9, 0.9, 1);
        } else {
          // khớp vai: đẩy vào 0.132 + phủ rộng hơn để không hở khe với thân lathe
          k.add(new THREE.SphereGeometry(0.061, 12, 9), c.shirt, sd * 0.132, shoulderY - 0.028, 0, 0, 0, 0, 1.12, 0.95, 1);
          k.add(new THREE.CapsuleGeometry(0.047, 0.22, 3, 8), c.shirt, sd * 0.168, shoulderY - 0.15, 0.01, 0, 0, -sd * 0.1);
          k.add(new THREE.CapsuleGeometry(0.039, 0.18, 3, 8), c.skin, sd * 0.185, shoulderY - 0.35, 0.05, 0.12, 0, -sd * 0.05);
          k.add(new THREE.SphereGeometry(0.042, 8, 6), c.skin, sd * 0.19, shoulderY - 0.47, 0.07, 0, 0, 0, 0.9, 1.15, 0.8);
        }
      });
    }

    // dựng 1 người → Group: legs + upper(chest+head+armR)
    // ---- chibi (sếp chốt 2026-12-11): đầu ~1/3 chiều cao, thân 1/3, chân 1/3 ----
    // Trả cùng shape userData {legs, upper, head, armR, foreR} để idle cũ chạy nguyên.
    function chibiFigure(cfg) {
      const c = cfg;
      const H = cfg.scale ? 1.2 * cfg.scale : 1.2;   // cao tổng; đầu 0.42
      const seated = cfg.pose === 'squat' || cfg.pose === 'seat';
      const hipY = H * (seated ? 0.20 : 0.34);
      const bodyH = H * 0.28;
      const headR = H * 0.175;                        // bán kính sọ
      const root = new THREE.Group();

      // chân: 2 capsule mập, chibi không khuỷu/gối
      const legs = new THREE.Group(); root.add(legs);
      const lk = kit();
      [-1, 1].forEach(function (sd) {
        const x = sd * H * 0.055;
        if (seated) {
          // ngồi xổm: đùi ngang + cẳng đứng, vẫn 1 khối capsule mỗi bên
          lk.add(new THREE.CapsuleGeometry(H * 0.048, H * 0.09, 4, 10), c.pants, x, hipY * 0.75, H * 0.03, Math.PI / 2.2, 0, 0);
          lk.add(new THREE.CapsuleGeometry(H * 0.045, hipY * 0.75 - H * 0.09, 4, 10), c.pants, x, hipY * 0.36, H * 0.075);
          lk.add(new THREE.SphereGeometry(H * 0.055, 12, 9), c.sandal || 0x3a2a1c, x, H * 0.02, H * 0.10, 0, 0, 0, 1, 0.55, 1.35);
        } else {
          lk.add(new THREE.CapsuleGeometry(H * 0.048, H * 0.16, 4, 10), c.pants, x, hipY * 0.6, 0);
          lk.add(new THREE.SphereGeometry(H * 0.055, 12, 9), c.sandal || 0x3a2a1c, x, H * 0.028, H * 0.018, 0, 0, 0, 1, 0.55, 1.4);
        }
      });
      const legMesh = mergeParts(lk.list); legs.add(legMesh);

      const upper = new THREE.Group(); root.add(upper);
      const k = kit();
      const shoulderY = hipY + bodyH;
      // thân: capsule thon + 2 vai cầu mềm
      k.add(new THREE.CapsuleGeometry(H * 0.115, bodyH * 0.62, 5, 14), c.shirt, 0, hipY + bodyH * 0.52, 0, 0, 0, 0, 1, 1, 0.9);
      k.add(new THREE.SphereGeometry(H * 0.115, 16, 12), c.shirt, 0, shoulderY, 0, 0, 0, 0, 1, 0.72, 0.9);
      // tay: capsule mập buông + bàn tay cầu
      [-1, 1].forEach(function (sd) {
        k.add(new THREE.CapsuleGeometry(H * 0.042, bodyH * 0.5, 4, 10), c.shirt, sd * H * 0.135, shoulderY - bodyH * 0.34, 0.005, 0, 0, -sd * 0.16);
        k.add(new THREE.SphereGeometry(H * 0.045, 12, 9), c.skin, sd * H * 0.165, shoulderY - bodyH * 0.68, 0.012);
      });
      // áo the: vạt rộng che thân
      if (c.dress === 'the') {
        k.add(new THREE.CylinderGeometry(H * 0.125, H * 0.16, bodyH * 1.25, 16, 1, true), c.shirt, 0, hipY + bodyH * 0.3, 0);
      }
      const bodyMesh = mergeParts(k.list);
      upper.add(bodyMesh);
      addOutline(bodyMesh, 0.025);

      // ---- đầu ----
      const head = new THREE.Group();
      head.position.set(0, shoulderY + headR * 0.72, 0);
      const hk = kit(), bk = kit();
      const R = headR;
      // sọ hơi dẹt
      hk.add(new THREE.SphereGeometry(R, 20, 14), c.skin, 0, 0, 0, 0, 0, 0, 1, 0.95, 0.98);
      // mắt to đen bóng + highlight
      [-1, 1].forEach(function (sd) {
        // tròng đen to hơi dài + mống mắt nâu + 2 đốm sáng (to trên trái, nhỏ dưới phải)
        // z đặt theo mặt cầu (bán kính z = 0.98R) để không bị chìm vào sọ
        hk.add(new THREE.SphereGeometry(R * 0.125, 16, 12), 0x14100e, sd * R * 0.34, R * 0.02, R * 0.94, 0, 0, 0, 1, 1.25, 0.6);
        hk.add(new THREE.SphereGeometry(R * 0.075, 12, 9), 0x6b4526, sd * R * 0.34, -R * 0.04, R * 1.0, 0, 0, 0, 1, 1.05, 0.35);
        hk.add(new THREE.SphereGeometry(R * 0.045, 8, 6), 0xffffff, sd * R * 0.34 - R * 0.05, R * 0.10, R * 1.03);
        hk.add(new THREE.SphereGeometry(R * 0.022, 7, 5), 0xe8f0ff, sd * R * 0.34 + R * 0.05, -R * 0.10, R * 1.03);
        // lông mi: 2 que mảnh nghiêng ra ngoài
        hk.add(new THREE.BoxGeometry(R * 0.12, R * 0.022, R * 0.025), 0x14100e, sd * R * 0.44, R * 0.16, R * 0.97, 0, 0, -sd * 0.55);
        hk.add(new THREE.BoxGeometry(R * 0.09, R * 0.02, R * 0.025), 0x14100e, sd * R * 0.5, R * 0.22, R * 0.96, 0, 0, -sd * 0.95);
        if (c.brow) hk.add(new THREE.BoxGeometry(R * 0.3, R * 0.045, R * 0.05), c.brow, sd * R * 0.34, R * 0.33, R * 0.93, 0, 0, -sd * 0.12);
        // má hồng: thấu kính dẹt cắm gần hết vào sọ, mesh RIÊNG không viền (viền BackSide sẽ thành vòng đen)
        bk.add(new THREE.SphereGeometry(R * 0.21, 12, 9), 0xe0736a, sd * R * 0.56, -R * 0.24, R * 0.77, 0, 0, 0, 1, 0.72, 0.05);
      });
      // miệng: cung cười rõ hơn (2 torus chồng cho nét dày)
      hk.add(new THREE.TorusGeometry(R * 0.15, R * 0.028, 6, 14, Math.PI * 0.85), 0x7d2f2a, 0, -R * 0.28, R * 0.95, 0.3, 0, Math.PI * 1.08);
      hk.add(new THREE.TorusGeometry(R * 0.15, R * 0.02, 5, 14, Math.PI * 0.55), 0x9c3f36, 0, -R * 0.29, R * 0.96, 0.3, 0, Math.PI * 1.24);
      // tóc: nền ôm sọ + 5 khối dẹt xếp lệch → có khối như tóc chibi, không chỉ như mũ
      hk.add(new THREE.SphereGeometry(R * 1.05, 18, 12, 0, 6.2832, 0, 1.9), c.hair, 0, R * 0.03, -R * 0.1, 0, 0, 0, 1, 1, 0.95);
      [[0, 0.55, 0.15, 0.62, -0.12], [-0.5, 0.42, -0.18, 0.5, 0.15], [0.5, 0.45, -0.14, 0.52, -0.18],
       [-0.22, 0.62, -0.5, 0.46, 0.05], [0.26, 0.6, -0.46, 0.44, -0.08]].forEach(function (q) {
        hk.add(new THREE.SphereGeometry(R * q[3], 12, 9), c.hair, q[0] * R, q[1] * R, q[2] * R,
          0, 0, q[4], 1.15, 0.62, 1.0);
      });
      const headMesh = mergeParts(hk.list);
      head.add(headMesh);
      addOutline(headMesh, 0.025);   // viền quanh cả đầu (đã gồm mắt/miệng/tóc vẽ đè)
      // má hồng tách riêng: không có viền đen
      const blushMesh = mergeParts(bk.list);
      head.add(blushMesh);

      // ---- mũ/khăn Việt (dựng theo bán kính sọ R) ----
      const mk = kit();
      const hc = c.hatColor || 0x1a1820, nc = c.nonColor || 0xd8b878;
      const top = R * 0.92;
      if (c.hat === 'khan-van') {                    // bà Tư: khăn vấn
        mk.add(new THREE.TorusGeometry(R * 0.92, R * 0.16, 7, 18), hc, 0, top * 0.42, -R * 0.02, Math.PI / 2, 0, 0);
        mk.add(new THREE.TorusGeometry(R * 0.86, R * 0.14, 7, 18), hc, 0, top * 0.66, -R * 0.02, Math.PI / 2, 0, 0);
        mk.add(new THREE.SphereGeometry(R * 0.62, 14, 10, 0, 6.2832, 0, 1.55), hc, 0, top * 0.5, -R * 0.02, 0, 0, 0, 1.02, 0.75, 1.02);
        mk.add(new THREE.SphereGeometry(R * 0.22, 10, 8), hc, 0, top * 0.5, -R * 0.95);
      } else if (c.hat === 'xep') {                  // cụ Đồ: khăn xếp vuông
        mk.add(new THREE.BoxGeometry(R * 1.35, R * 0.5, R * 1.3), hc, 0, top * 0.75, 0, 0, 0.1, 0);
        mk.add(new THREE.BoxGeometry(R * 1.15, R * 0.3, R * 1.1), hc, 0, top * 1.05, 0, 0, -0.08, 0);
      } else if (c.hat === 'mo-qua') {                // cô Hạnh: khăn mỏ quạ = 2 dải xuôi sau
        mk.add(new THREE.TorusGeometry(R * 0.95, R * 0.12, 6, 16), hc, 0, top * 0.5, 0, Math.PI / 2, 0, 0);
        [-1, 1].forEach(function (sd) {
          mk.add(new THREE.CapsuleGeometry(R * 0.09, R * 0.55, 3, 8), hc, sd * R * 0.35, top * 0.35, -R * 0.85, -0.5, 0, sd * 0.18);
        });
      } else if (c.hat === 'non') {                   // chú Bảy: nón lá
        mk.add(new THREE.ConeGeometry(R * 1.85, R * 0.85, 20), nc, 0, top * 0.95, 0);
        mk.add(new THREE.TorusGeometry(R * 1.78, R * 0.035, 5, 20), 0xa8894e, 0, top * 0.62, 0, Math.PI / 2, 0, 0);
      } else if (c.hat === 'pigtail') {               // bé Na: 2 bím
        [-1, 1].forEach(function (sd) {
          mk.add(new THREE.SphereGeometry(R * 0.3, 12, 9), c.hair, sd * R * 0.9, top * 0.62, -R * 0.1);
          mk.add(new THREE.SphereGeometry(R * 0.22, 10, 8), c.hair, sd * R * 1.12, top * 0.2, -R * 0.25);
          mk.add(new THREE.TorusGeometry(R * 0.16, R * 0.06, 5, 10), 0xd8443c, sd * R * 0.98, top * 0.45, -R * 0.16, Math.PI / 2, 0, 0);
        });
      }
      if (c.beard) {                                   // cụ Đồ: râu 3 lớp
        const bc = c.beardColor || 0xe6e2da;
        mk.add(new THREE.SphereGeometry(R * 0.5, 14, 10, 0, 6.2832, 0, 1.4), bc, 0, -R * 0.52, R * 0.42, 0, 0, 0, 1, 1.35, 0.7);
        mk.add(new THREE.ConeGeometry(R * 0.3, R * 0.7, 12), bc, 0, -R * 1.0, R * 0.5, 0.25, 0, 0);
        [-1, 1].forEach(function (sd) {
          mk.add(new THREE.CapsuleGeometry(R * 0.04, R * 0.16, 2, 6), bc, sd * R * 0.18, -R * 0.42, R * 0.82, 0, 0, sd * 1.0);
        });
      }
      const hatMesh = mergeParts(mk.list);
      head.add(hatMesh);
      upper.add(head);

      // tay phải động (phe/quạt/chấm bút): group riêng ở vai phải
      let armR = null, foreR = null;
      if (c.armR) {
        armR = new THREE.Group();
        armR.position.set(H * 0.14, shoulderY - bodyH * 0.1, 0);
        const ak = kit();
        ak.add(new THREE.CapsuleGeometry(H * 0.045, bodyH * 0.42, 4, 10), c.shirt, 0, -bodyH * 0.28, 0);
        ak.add(new THREE.SphereGeometry(H * 0.047, 12, 9), c.skin, 0, -bodyH * 0.58, 0);
        armR.add(mergeParts(ak.list));
        upper.add(armR);
        if (c.foreR) {
          foreR = new THREE.Group();
          foreR.position.set(0, -bodyH * 0.5, 0);
          const fk = kit();
          fk.add(new THREE.CapsuleGeometry(H * 0.042, bodyH * 0.38, 4, 10), c.shirt, 0, -bodyH * 0.2, 0);
          fk.add(new THREE.SphereGeometry(H * 0.044, 12, 9), c.skin, 0, -bodyH * 0.44, 0);
          if (c.foreR.brush) {
            fk.add(new THREE.CylinderGeometry(0.005, 0.007, 0.2, 6), 0x6a4a2a, 0, -bodyH * 0.5, 0.055, 0.6, 0, 0);
          }
          foreR.add(mergeParts(fk.list));
          armR.add(foreR);
        }
        if (c.wave) armR.rotation.set(-0.3, 0.1, 1.95);
        else if (c.fanAnim) armR.rotation.set(-2.05, 0, 0.55);
        else armR.rotation.set(0, 0, 0.12);
      }
      if (c.hunch) upper.rotation.x = 0.08;
      root.userData = { legs: legs, upper: upper, head: head, armR: armR, foreR: foreR, shoulderY: shoulderY, chibi: true };
      return root;
    }

    function figure(cfg) { return chibiFigure(cfg); }
    NPC_H.mat = npcMat; NPC_H.kit = kit; NPC_H.merge = mergeParts;

    const NPC_SHAPE = [      { // 0 · Bà Tư — già, ngồi xổm bên thúng bánh chưng, khăn vấn, áo bà ba
        skin: 0xe8bd97, shirt: 0x8a3f52, pants: 0x4a3630, hair: 0xaea79f, collar: 0x6f2f42, belt: 0x2e2320,
        hat: 'khan-van', hatColor: 0x5e4a3a, pose: 'squat', hipY: 0.52, armsL: 'lap', dress: 'baba',
        hunch: true,
        brow: 0x8a8078, sandal: 0x584a3a,
      },
      { // 1 · Cụ Đồ — khăn xếp, râu dài, áo the, NGỒI XỔM trên chiếu viết câu đối
        skin: 0xe9bb94, shirt: 0x2c3242, pants: 0x2a2a30, hair: 0xcdc7be, collar: 0x1e2330, belt: 0x191d26,
        hat: 'xep', hatColor: 0x1a1820, beard: true, beardColor: 0xe8e4da, pose: 'squat', hipY: 0.44,
        dress: 'the', brow: 0xe0dcd4, armsL: 'press',
        armR: { wide: true }, foreR: { sleeve: true, brush: true },
      },
      { // 2 · Cô Hạnh — khăn mỏ quạ, áo tứ thân, đứng phe tay gọi khách
        skin: 0xf0c8a0, shirt: 0xb85a3a, pants: 0x3a3038, hair: 0x241a16, collar: 0x8f4028, belt: 0x8a6a2a,
        hat: 'mo-qua', hatColor: 0x14121a, pose: 'stand', hipY: 0.78, dress: 'tu-than',
        brow: 0x2a1c16, armR: {}, wave: true, sandal: 0x6a4a30,
      },
      { // 3 · Chú Bảy — trung niên, nón lá, áo bà ba xanh, BƯNG MÂM
        skin: 0xe4b48a, shirt: 0x4a6b52, pants: 0x38302a, hair: 0x2b201a, collar: 0x37503e, belt: 0x2a2018,
        hat: 'non', nonColor: 0xd2b070, pose: 'stand', hipY: 0.78, armsL: 'tray', dress: 'baba',
        brow: 0x241a14, sandal: 0x3a2a1c,
      },
      { // 4 · Anh Tám — trẻ, ngồi xổm phe quạt giấy (đặt trước quầy, không bị quầy che)
        skin: 0xf0c49c, shirt: 0x7a5a9b, pants: 0x3a3444, hair: 0x241a16, collar: 0x5f4478, belt: 0x2a2430,
        pose: 'squat', hipY: 0.52, dress: 'baba', brow: 0x241a16,
        armR: {}, fanAnim: true, sandal: 0x4a3a2a,
      },
      { // 5 · Bé Na — bé gái, bím tóc, ôm rổ rau
        skin: 0xf6d0aa, shirt: 0xd4738f, pants: 0x5a4a68, hair: 0x2b201a, collar: 0xb85e78, belt: 0xd8443c,
        hat: 'pigtail', pose: 'stand', hipY: 0.78, armsL: 'basket', dress: 'baba',
        brow: 0x2b201a, scale: 0.74, sandal: 0xd8a03a,
      },
    ];

    // dao động có ease (dừng mềm ở hai đầu) — sin tuyến tính trông máy móc
    function eased(t, f, ph) {
      const u = 0.5 + 0.5 * Math.sin(t * f + ph);
      return 2 * (u * u * (3 - 2 * u)) - 1;
    }

    function placeNpc(cfg, x, z, ry, who) {
      const f = figure(cfg);
      const holder = new THREE.Group();          // model GLB thay figure vào đây, giữ toạ độ quán
      holder.position.set(x, 0, z);
      holder.rotation.y = ry;
      if (cfg.scale) f.scale.setScalar(cfg.scale);
      holder.add(f); scene.add(holder);
      f.userData.holder = holder;
      f.userData.who = who;                       // debug/chụp ảnh: biết figure nào là NPC nào
      const u = f.userData;
      // seed theo vị trí → mỗi NPC nhịp + pha riêng, không "robot đồng loạt"
      const seed = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
      const fq = function (b) { return b * (0.8 + seed * 0.55); };
      const p0 = seed * 6.283;
      props.push({ update: function (t) {
        if (!f.parent) return;                   // đã thay bằng GLB
        const breath = eased(t, fq(1.3), p0);
        // thở: ngực phồng + vai nhún nhẹ, kèm dồn trọng tâm sang hai bên
        u.upper.scale.y = 1 + breath * 0.013;
        u.upper.scale.x = 1 - breath * 0.006;
        u.upper.rotation.z = eased(t, fq(0.5), p0 + 1.7) * (who === 0 ? 0.035 : 0.018);
        // đầu: ngó quanh chậm + gật lệch pha so với thân
        u.head.rotation.y = eased(t, fq(0.3), p0 + 2.1) * 0.15;
        u.head.rotation.x = (cfg.hunch ? 0.04 : 0) + eased(t, fq(0.46), p0 + 4.2) * 0.03;
        if (who === 5) u.head.rotation.z = eased(t, fq(0.7), p0 + 0.6) * 0.09;   // bé Na nghiêng đầu tò mò
        if (u.armR) {
          const lag = eased(t, fq(1.3), p0 - 0.9);   // tay theo sau thân, lệch pha
          if (cfg.wave) {                            // cô Hạnh phe tay mềm
            u.armR.rotation.z = 1.95 + eased(t, fq(1.5), p0) * 0.26;
            u.armR.rotation.x = -0.25 + lag * 0.07;
          } else if (cfg.fanAnim) {                  // anh Tám quạt có quán tính
            u.armR.rotation.x = -2.05 + eased(t, fq(2.4), p0) * 0.22;
            u.armR.rotation.z = 0.55 + eased(t, fq(2.4), p0 + 1.1) * 0.13;
          } else {
            u.armR.rotation.x += (lag * 0.05 - u.armR.rotation.x) * 0.08;   // tay buông đu đưa
          }
        }
        // chibi: nhún dọc + đầu nghiêng (sếp chốt)
        f.position.y = Math.max(0, eased(t, fq(1.8), p0)) * 0.008;
        u.head.rotation.z = eased(t, fq(0.6), p0 + 0.8) * 0.06;
      } });
      // Model GLB thật (Quaternius CC0). Không tải được → giữ figure primitive.
      return f;
    }

    // ---- model GLB + đồ Việt gắn theo bone ----
    function cloth(hex) {
      const m = new THREE.MeshPhongMaterial({ color: hex, shininess: 14, specular: 0x141210, emissive: 0x0a0806, side: THREE.DoubleSide });
      mats.push(m); return m;
    }
    // gắn obj (đã đặt trong hệ holder) vào bone, giữ nguyên vị trí thế giới
    function boneAttach(holder, bone, obj) {
      if (!bone) return false;
      holder.updateMatrixWorld(true);
      bone.attach(obj);
      return true;
    }

    function upgradeToGlb(holder, fig, cfg, who) {
      loadNpcModel(who).then(function (nm) {
        if (!nm) return;                       // offline/404 → giữ figure primitive
        const root = nm.root;
        const sc = nm.scale;
        root.scale.setScalar(sc);
        holder.add(root);
        holder.updateMatrixWorld(true);
        const B = function (n) { return findBone(root, n); };
        const seated = who === 0 || who === 1;
        // toạ độ bone theo hệ holder (holder có position + rotation.y) — không phải world
        const inv = new THREE.Matrix4();
        const posOf = function (bn) {
          const b = B(bn);
          if (!b) return null;
          holder.updateMatrixWorld(true);
          inv.copy(holder.matrixWorld).invert();
          return new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv);
        };

        // Quần áo: tô thẳng lên mesh thân theo bone → vừa khít mọi dáng, không hở khe.
        // (Ống hình trụ gắn cứng vào xương đã thử: trông phồng và hở khớp khi clip gập.)
        paintBody(root, cfg.shirt, cfg.pants, cfg.skin, cfg.dress === 'baba' || cfg.dress === 'tu-than' || cfg.dress === 'the');
        // cổ áo + thắt lưng: 2 vòng mảnh, giúp màu thân đọc ra "áo" chứ không như da trần
        {
          const neck = posOf('neck_01');
          if (neck) {
            const g = new THREE.TorusGeometry(0.085 * sc, 0.014 * sc, 6, 18);
            const m = new THREE.Mesh(g, cloth(cfg.collar || cfg.shirt));
            m.position.copy(neck); m.position.y -= 0.02 * sc;
            m.rotation.x = Math.PI / 2;
            holder.add(m); geos.push(g);
            boneAttach(holder, B('neck_01'), m);
          }
          const waist = posOf('spine_01');
          if (waist) {
            const g = new THREE.TorusGeometry(0.155 * sc, 0.018 * sc, 6, 20);
            const m = new THREE.Mesh(g, cloth(cfg.belt || 0x3a2a20));
            m.position.copy(waist);
            m.rotation.x = Math.PI / 2;
            holder.add(m); geos.push(g);
            boneAttach(holder, B('spine_01'), m);
          }
        }
        // mũ/khăn + râu: dựng thẳng ở cỡ sọ thật (bán kính ~0.10 m), đặt ngay trên
        // bone Head rồi gắn vào chính bone đó → clip chạy thì mũ đi theo đầu.
        if (cfg.hat || cfg.beard) {
          if (nm.mixer) nm.mixer.update(0);
          holder.updateMatrixWorld(true);
          const headBone = B('Head');
          if (headBone) {
            const hw = new THREE.Vector3().setFromMatrixPosition(headBone.matrixWorld);
            const c = hw.applyMatrix4(new THREE.Matrix4().copy(holder.matrixWorld).invert());
            const R = 0.10, H = 0.19;             // sọ model: rộng 0.20, cao 0.21
            const k = kit();
            const hc = cfg.hatColor || 0x1a1820, nc = cfg.nonColor || 0xd8b878;
            const ringY = c.y + H * 0.55;          // vành khăn ngang trán
            if (cfg.hat === 'khan-van') {          // khăn vấn: vành quấn + nút sau gáy
              k.add(new THREE.TorusGeometry(R * 1.12, R * 0.2, 7, 18), hc, c.x, ringY, c.z, Math.PI / 2, 0, 0);
              k.add(new THREE.TorusGeometry(R * 1.04, R * 0.17, 7, 18), hc, c.x, ringY + 0.05, c.z, Math.PI / 2, 0, 0);
              k.add(new THREE.SphereGeometry(R * 0.55, 12, 9, 0, 6.2832, 0, 1.6), hc, c.x, ringY + 0.01, c.z, 0, 0, 0, 1.05, 0.7, 1.05);
              k.add(new THREE.SphereGeometry(R * 0.3, 8, 6), hc, c.x, ringY, c.z - R * 1.05);
            } else if (cfg.hat === 'xep') {        // khăn xếp: chồng vành dẹt
              [0, 0.045, 0.09].forEach(function (dy, i) {
                k.add(new THREE.CylinderGeometry(R * (1.18 - i * 0.06), R * (1.22 - i * 0.06), 0.05, 16, 1, true), hc, c.x, ringY + dy, c.z);
              });
            } else if (cfg.hat === 'mo-qua') {     // khăn mỏ quạ: vành + nút sau gáy
              k.add(new THREE.CylinderGeometry(R * 1.1, R * 1.14, 0.055, 16, 1, true), hc, c.x, ringY, c.z);
              k.add(new THREE.TorusGeometry(R * 1.06, R * 0.14, 5, 16), hc, c.x, ringY + 0.035, c.z, Math.PI / 2, 0, 0);
              k.add(new THREE.SphereGeometry(R * 0.35, 8, 6), hc, c.x, ringY, c.z - R * 1.02);
            } else if (cfg.hat === 'non') {        // nón lá
              k.add(new THREE.ConeGeometry(R * 2.5, 0.26, 18), nc, c.x, c.y + H * 1.4, c.z);
              k.add(new THREE.TorusGeometry(R * 2.4, 0.01, 5, 20), 0xa8894e, c.x, ringY + 0.04, c.z, Math.PI / 2, 0, 0);
            } else if (cfg.hat === 'pigtail') {    // 2 bím + nơ đỏ
              [-1, 1].forEach(function (sd) {
                k.add(new THREE.SphereGeometry(R * 0.45, 9, 7), cfg.hair, c.x + sd * R, ringY + 0.02, c.z - R * 0.1);
                k.add(new THREE.CapsuleGeometry(R * 0.22, R * 0.75, 3, 7), cfg.hair, c.x + sd * R * 1.15, ringY - 0.14, c.z - R * 0.25, 0.2, 0, sd * 0.2);
                k.add(new THREE.TorusGeometry(R * 0.24, R * 0.09, 5, 10), 0xd8443c, c.x + sd * R * 1.06, ringY - 0.02, c.z - R * 0.15, Math.PI / 2, 0, 0);
              });
            }
            if (cfg.beard) {                       // râu cụ Đồ: chùm thuôn dưới cằm
              const bc = cfg.beardColor || 0xe6e2da;
              k.add(new THREE.CylinderGeometry(R * 0.12, R * 0.45, 0.22, 9), bc, c.x, c.y + H * 0.05, c.z + R * 0.45, -0.18, 0, 0, 1, 1, 0.6);
              k.add(new THREE.CapsuleGeometry(0.011, 0.05, 2, 6), bc, c.x - R * 0.3, c.y + H * 0.42, c.z + R * 0.35, 0, 0, 1.1);
              k.add(new THREE.CapsuleGeometry(0.011, 0.05, 2, 6), bc, c.x + R * 0.3, c.y + H * 0.42, c.z + R * 0.35, 0, 0, -1.1);
            }
            const hm = mergeParts(k.list);
            if (hm.material) mats.push(hm.material);
            holder.add(hm);
            boneAttach(holder, headBone, hm);
          }
        }
        // Đồ cầm tay: bám theo bone mỗi khung hình, giữ hướng cố định trong hệ holder
        // (bone.attach giữ ma trận T-pose nên đồ sẽ lơ lửng chỗ cũ khi clip chạy).
        const follow = [];
        function held(boneName, obj, off) { follow.push({ b: B(boneName), o: obj, off: off }); holder.add(obj); return obj; }
        // quạt giấy anh Tám → tay phải, dựng đứng trước ngực
        if (who === 4) {
          const fan = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12, -0.5, 2.0),
            new THREE.MeshPhongMaterial({ color: 0xe6d2a0, side: THREE.DoubleSide, shininess: 6 }));
          fan.rotation.set(0, 0.35, 0.15);
          mats.push(fan.material);
          held('hand_r', fan, new THREE.Vector3(0.02, 0.10, 0.05));
        }
        // rổ rau bé Na → tay trái, treo dưới bàn tay
        if (who === 5) {
          const grp = new THREE.Group();
          const bsk = new THREE.Mesh(basketGeom(0.15, 0.11, 0.14, 12), M.weave);
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 9, 6), M.leaf);
          leaf.scale.set(1, 0.45, 1); leaf.position.y = 0.08;
          grp.add(bsk); grp.add(leaf);
          held('hand_l', grp, new THREE.Vector3(0, -0.02, 0.02));
        }
        // mâm giò chả chú Bảy → tay trái, đỡ ngang hông
        if (who === 3) {
          const grp = new THREE.Group();
          const trey = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.03, 14), M.wood);
          const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.02, 12), M.whiteDull);
          plate.position.y = 0.025;
          grp.add(trey); grp.add(plate);
          [-0.05, 0.05].forEach(function (dx) {
            const roll = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.1, 3, 8), M.meat);
            roll.rotation.z = Math.PI / 2; roll.position.set(dx, 0.06, 0);
            grp.add(roll);
          });
          held('hand_l', grp, new THREE.Vector3(0, 0.04, 0.02));
        }
        if (follow.length) {
          props.push({ update: function () {
            for (let i = 0; i < follow.length; i++) {
              const f = follow[i];
              const p = f.b && posOf(f.b.name);
              if (!p) continue;
              f.o.position.copy(p).add(f.off);
            }
          } });
        }
        // NPC ngồi (clip Sitting) lơ lửng → ghế gỗ thấp + chiếu cói dưới chân
        if (seated) {
          const pv = posOf('pelvis');
          if (pv) {
            const seatY = Math.max(0.30, pv.y - 0.16);
            const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.04, 12), M.wood);
            stool.position.set(0, seatY, pv.z - 0.02);
            holder.add(stool); geos.push(stool.geometry);
            ['l', 'r'].forEach(function (sd) {
              const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, seatY, 6), M.bambooDark);
              lg.position.set(sd === 'l' ? 0.09 : -0.09, seatY / 2, pv.z - 0.02 + (sd === 'l' ? 0.07 : -0.07));
              holder.add(lg); geos.push(lg.geometry);
            });
          }
        }
        // bỏ figure primitive: đồ của nó (mũ, mâm, rổ, quạt, tay) đi theo
        holder.remove(fig);
        fig.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
        if (nm.mixer) props.push({ update: function (t, dt) { nm.mixer.update(dt || 0.016); } });
        root.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
        holder.userData.glb = root;
      });
    }

    STALLS.forEach(function (s, si) {
      if (s.kind === 'dao') return;
      const cfg = NPC_SHAPE[s.who];
      // người đứng sau quầy (như thật); ông đồ ngồi xổm SAU bàn thấp;
      // bà Tư, Bé Na, Anh Tám (ngồi xổm) thấp → đứng TRƯỚC mép quầy, không bị quầy che.
      const front = s.who === 0 || s.who === 5 || s.who === 4;
      const back = s.kind === 'cau-doi' ? 0.5 : (front ? -(s.d / 2 + 0.12) : s.d / 2 - 0.2);
      const side = s.who === 5 ? (s.w / 2 - 0.35) : (s.kind === 'cau-doi' ? 0.0 : (s.who === 0 ? (s.w / 2 - 0.42) : (s.who === 4 ? 0.12 : 0.55)));
      const px = s.x - Math.sin(s.ry) * back + Math.cos(s.ry) * side;
      const pz = s.z - Math.cos(s.ry) * back - Math.sin(s.ry) * side;
      const f = placeNpc(cfg, px, pz, s.ry, s.who);   // local +z = hướng khách
      const u = f.userData;
      if (s.kind === 'cau-doi') {
        // ông đồ: cúi nhìn giấy, tay phải cầm bút chấm xuống tờ đỏ (tay trái đè giấy nằm trong armStatic 'press')
        u.head.rotation.x = 0.55;
        u.armR.rotation.set(-1.05, 0.06, 0.1);
        u.foreR.rotation.set(-0.05, 0, 0.06);
        props.push({ update: function (t) {
          if (!f.parent) return;               // đã thay bằng GLB
          // nhịp viết: cổ tay nhích nhanh theo nhịp nét chữ, đầu gật chậm theo nhịp thở
          const stroke = eased(t, 2.6, s.x * 3.1);
          u.head.rotation.x = 0.55 + eased(t, 0.9, 1.3) * 0.035;
          u.armR.rotation.x = -1.05 + eased(t, 1.1, 0.4) * 0.03;
          u.foreR.rotation.x = -0.05 + stroke * 0.075;
          u.foreR.rotation.z = 0.06 + eased(t, 2.6, s.x * 3.1 + 1.2) * 0.11;
        } });
      } else if (s.who === 2) {
        u.armR.rotation.set(-0.3, 0.1, 1.95);   // giơ tay phe gọi khách
      } else if (s.who === 4) {
        u.armR.rotation.set(-2.05, 0, 0.55);    // phe quạt ngang ngực, khuỷu nâng
        // quạt giấy: quay mặt về phía khách. armR đã xoay -2.05 → fan phải bù +2.05 để đĩa
        // không bị ép nghiêng (nghiêng thì chỉ thấy 1 vạch mỏng và lọt vào mặt quầy).
        const fan = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12, -0.5, 2.0),
          new THREE.MeshPhongMaterial({ color: 0xe6d2a0, side: THREE.DoubleSide, shininess: 6 }));
        fan.position.set(0, -0.32, 0.06); fan.rotation.set(2.05, 0, -0.15);
        u.armR.add(fan); geos.push(fan.geometry); mats.push(fan.material);
      } else if (cfg.armR) {
        u.armR.rotation.set(0, 0, 0.12);
      }
      // Bé Na ôm rổ rau trước bụng (bé scale 0.74 → 0.76/0.85 quy về gốc)
      if (s.who === 5) {
        const bsk = new THREE.Mesh(basketGeom(0.17, 0.13, 0.16, 12), M.weave);
        bsk.position.set(0, 0.76, 0.19);
        f.add(bsk); geos.push(bsk.geometry);
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.145, 9, 6), M.leaf);
        leaf.scale.set(1, 0.45, 1); leaf.position.set(0, 0.85, 0.19);
        f.add(leaf); geos.push(leaf.geometry);
      }
      // Chú Bảy bưng mâm: mâm gỗ + đĩa giò chả, 2 tay đỡ dưới
      if (s.who === 3) {
        const trey = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.03, 14), M.wood);
        trey.position.set(0, 0.92, 0.4); f.add(trey); geos.push(trey.geometry);
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.02, 12), M.whiteDull);
        plate.position.set(0, 0.945, 0.4); f.add(plate); geos.push(plate.geometry);
        [-0.05, 0.05].forEach(function (dx) {
          const roll = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.1, 3, 8), M.meat);
          roll.rotation.z = Math.PI / 2; roll.position.set(dx, 0.98, 0.4);
          f.add(roll); geos.push(roll.geometry);
        });
      }

      // ---- biển hiệu: banner chữ ngắn trên mái + bảng treo tên quán ----
      const label = STALL_LABEL[s.kind] || '';
      const bannerTex = texOf(canvasOf(256, 64, function (gg, w, h) {
        gg.fillStyle = '#b8271f'; gg.fillRect(0, 0, w, h);
        gg.strokeStyle = '#f0cf72'; gg.lineWidth = 3; gg.strokeRect(4, 4, w - 8, h - 8);
        gg.fillStyle = '#ffe9b0';
        gg.font = 'bold 34px system-ui,sans-serif';
        gg.textAlign = 'center'; gg.textBaseline = 'middle';
        gg.fillText(label, w / 2, h / 2 + 1);
      }));
      bannerTex.wrapS = THREE.RepeatWrapping; bannerTex.repeat.x = -1; bannerTex.offset.x = 1;
      const bannerM = new THREE.MeshPhongMaterial({ map: bannerTex, side: THREE.DoubleSide, emissive: 0x5a1a0c, shininess: 20 });
      mats.push(bannerM);
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1.5, s.w * 0.72), 0.3), bannerM);
      banner.position.set(s.x + Math.sin(s.ry) * (s.d / 2 + 0.62), s.roof === 1 ? 2.52 : 2.34,
        s.z + Math.cos(s.ry) * (s.d / 2 + 0.62));
      banner.rotation.y = s.ry + Math.PI; scene.add(banner); props.push(banner); geos.push(banner.geometry);
      const lampM = new THREE.SpriteMaterial({ map: softDot('255,190,110'), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
      mats.push(lampM);
      [-1, 1].forEach(function (sd) {
        const sp = new THREE.Sprite(lampM);
        sp.position.set(banner.position.x + Math.cos(s.ry) * sd * 0.72, banner.position.y + 0.06,
          banner.position.z - Math.sin(s.ry) * sd * 0.72);
        sp.scale.set(0.5, 0.5, 1); scene.add(sp); props.push(sp);
      });

      stallInfo.push({
        index: si, kind: s.kind, label: label, who: s.who, fig: f.userData.holder,
        x: s.x, z: s.z, ry: s.ry, w: s.w, d: s.d,
        npcX: px, npcZ: pz, npcY: 0.95 * (cfg.scale || 1),
        // điểm nhìn cận: trước quầy, ngang tầm hàng
        focus: [s.x + Math.sin(s.ry) * (s.d / 2 + 3.3), 2.0, s.z + Math.cos(s.ry) * (s.d / 2 + 3.3)],
        look: [s.x, 1.15, s.z],
      });
    });

    // bé đứng cạnh bếp, tay phe
    {
      const kid = figure({
        skin: 0xf6d0aa, shirt: 0xd4738f, pants: 0x5a4a68, hair: 0x2b201a, collar: 0xb85e78, belt: 0xd8443c,
        hat: 'pigtail', pose: 'stand', hipY: 0.78, dress: 'baba', brow: 0x2b201a,
        sandal: 0xd8a03a, armR: {},
      });
      kid.position.set(-3.35, 0, 3.15);
      kid.rotation.y = 0.9;
      kid.scale.setScalar(0.78);
      scene.add(kid);
      kid.userData.armR.rotation.set(-0.35, 0, 0.9);
      const ku = kid.userData;
      props.push({ update: function (t) {
        ku.upper.scale.y = 1 + Math.sin(t * 2.2) * 0.01;
        ku.head.rotation.y = Math.sin(t * 0.9) * 0.25;
        ku.armR.rotation.z = 0.9 + Math.sin(t * 2.4) * 0.35;
      } });
    }
  }

  /* ---------- đèn lồng: thân giấy gradient + gân dọc + vai + dây ---------- */
  const lanternPos = [];
  {
    const segPts = [];
    function string(x0, y0, z0, x1, y1, z1, n, sag) {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        const y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag;
        pts.push(new THREE.Vector3(x, y, z));
        if (i > 0 && i < n) lanternPos.push([x, y - 0.22, z, t]);
      }
      for (let i = 0; i < pts.length - 1; i++) segPts.push(pts[i], pts[i + 1]);
    }
    string(-5.4, 3.05, 1.7, 5.4, 3.05, 1.7, 10, 0.46);
    string(-4.2, 3.28, -2.9, 4.2, 3.28, -2.9, 9, 0.4);
    lanternPos.push([0.2, 2.62, -1.0, 0.5]);
    const lg = new THREE.BufferGeometry().setFromPoints(segPts);
    const lm = new THREE.LineBasicMaterial({ color: 0x5a4234 });
    const line = new THREE.LineSegments(lg, lm); scene.add(line); props.push(line); geos.push(lg); mats.push(lm);
  }
  {
    // thân: sphere dẹt với UV chu vi → texture có gân dọc
    const g = new THREE.SphereGeometry(0.2, 14, 10);
    const lantM = M.lanternBody.clone();
    lantM.color = new THREE.Color(0xffffff);
    mats.push(lantM);
    const im = new THREE.InstancedMesh(g, lantM, lanternPos.length);
    const LANT_COLS = [0xffffff, 0xffd9de, 0xfff0c0, 0xd9f0ff, 0xffe0f0];
    // vai lồng: 2 vành + chụp
    const rimG = new THREE.TorusGeometry(0.075, 0.014, 5, 12);
    const rimIm = new THREE.InstancedMesh(rimG, M.lanternRib, lanternPos.length * 2);
    lanternPos.forEach(function (p, i) {
      dummy.position.set(p[0], p[1], p[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1.2, 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      tmpQ.setHex(LANT_COLS[i % LANT_COLS.length]); im.setColorAt(i, tmpQ);
      [-0.205, 0.205].forEach(function (dy, k) {
        dummy.position.set(p[0], p[1] + dy, p[2]);
        dummy.rotation.set(Math.PI / 2, 0, 0); dummy.scale.set(1, 1, 1);
        dummy.updateMatrix(); rimIm.setMatrixAt(i * 2 + k, dummy.matrix);
      });
    });
    im.instanceColor.needsUpdate = true;
    scene.add(im); props.push(im); geos.push(g);
    scene.add(rimIm); props.push(rimIm); geos.push(rimG);
    // dây treo ngắn + tua rua
    const cordG = new THREE.CylinderGeometry(0.006, 0.006, 0.14, 4);
    const cordIm = new THREE.InstancedMesh(cordG, M.lanternRib, lanternPos.length);
    const tasselG = new THREE.ConeGeometry(0.02, 0.1, 5);
    const tasselIm = new THREE.InstancedMesh(tasselG, M.lanternRib, lanternPos.length);
    lanternPos.forEach(function (p, i) {
      dummy.position.set(p[0], p[1] + 0.33, p[2]); dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1); dummy.updateMatrix(); cordIm.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p[0], p[1] - 0.3, p[2]);
      dummy.updateMatrix(); tasselIm.setMatrixAt(i, dummy.matrix);
    });
    scene.add(cordIm); props.push(cordIm); geos.push(cordG);
    scene.add(tasselIm); props.push(tasselIm); geos.push(tasselG);
    // quầng sáng
    const glTex = softDot('255,124,52');
    const pg = new THREE.BufferGeometry();
    const pp = new Float32Array(lanternPos.length * 3);
    lanternPos.forEach(function (p, i) { pp[i * 3] = p[0]; pp[i * 3 + 1] = p[1]; pp[i * 3 + 2] = p[2]; });
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const pm = new THREE.PointsMaterial({ map: glTex, size: 1.05, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xff9a4a });
    const glow = new THREE.Points(pg, pm); scene.add(glow); props.push(glow); geos.push(pg); mats.push(pm);
  }

  /* ---------- cây nêu + cờ + đèn ---------- */
  {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.2, 9), M.bamboo);
    pole.position.set(0.2, 2.1, -1.0); add(pole);
    const lg = new THREE.ConeGeometry(0.16, 0.52, 5);
    const im = new THREE.InstancedMesh(lg, M.leaf, 18);
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * 6.2832;
      dummy.position.set(0.2 + Math.cos(a) * 0.24, 3.9 + rnd(-0.3, 0.3), -1.0 + Math.sin(a) * 0.24);
      dummy.rotation.set(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9);
      dummy.scale.set(1, rnd(0.8, 1.5), 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
    }
    scene.add(im); props.push(im); geos.push(lg);
    const flagTex = texOf(canvasOf(128, 96, function (g, w, h) {
      g.fillStyle = '#c8231c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f5cf4a';
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? w * 0.16 : w * 0.36, a = -Math.PI / 2 + i * Math.PI / 5;
        const x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath(); g.fill();
    }));
    const fm = new THREE.MeshPhongMaterial({ map: flagTex, side: THREE.DoubleSide });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.44), fm);
    flag.position.set(0.58, 3.86, -1.0); add(flag);
    props.push({ update: function (t) { flag.rotation.y = Math.sin(t * 1.7) * 0.18; } });
  }

  /* ---------- cây đào: cành cong nhiều đốt + chùm hoa 5 cánh ---------- */
  {
    const DAO = { x: -2.9, z: 1.4 };
    const branchG = new THREE.CylinderGeometry(0.022, 0.05, 1, 6);
    const branches = [];
    const flowers = [];
    function limb(x, y, z, dirX, dirY, dirZ, len, depth) {
      const ex = x + dirX * len, ey = y + dirY * len, ez = z + dirZ * len;
      branches.push([x, y, z, ex, ey, ez]);
      if (depth > 0) {
        for (let i = 0; i < 2; i++) {
          const a = rnd(0, 6.2832), spread = rnd(0.45, 0.9);
          const nd = new THREE.Vector3(dirX + Math.cos(a) * spread, dirY * 0.85 + rnd(0.1, 0.3), dirZ + Math.sin(a) * spread).normalize();
          limb(ex, ey, ez, nd.x, nd.y, nd.z, len * rnd(0.55, 0.7), depth - 1);
        }
        // chùm hoa ở đầu cành
        const n = rint(3, 5);
        for (let i = 0; i < n; i++) flowers.push([ex + rnd(-0.1, 0.1), ey + rnd(-0.05, 0.12), ez + rnd(-0.1, 0.1)]);
        // đầu cành đủ cao + đủ xa thân: ứng viên treo bao lì xì (chọn ở khối lì xì bên dưới)
        if (ey > 1.45 && Math.hypot(ex - DAO.x, ez - DAO.z) > 0.35) lixiHooks.push([ex, ey, ez]);
      }
    }
    limb(DAO.x, 0, DAO.z, 0.05, 1, 0, 1.1, 3);
    // thân chính dày + bầu đất/chậu
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 1.3, 8), M.woodDark);
    trunk.position.set(DAO.x, 0.65, DAO.z); trunk.rotation.z = -0.05; add(trunk);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.42, 14), M.clay);
    pot.position.set(DAO.x, 0.21, DAO.z); add(pot);
    const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.028, 5, 18), M.clay);
    potRim.rotation.x = Math.PI / 2; potRim.position.set(DAO.x, 0.42, DAO.z); add(potRim);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 14), M.woodDark);
    soil.position.set(DAO.x, 0.42, DAO.z); add(soil);
    // cành instanced, mỗi cành 1 cylinder kéo dài giữa 2 điểm
    const bi = new THREE.InstancedMesh(branchG, M.woodDark, branches.length);
    const vFrom = new THREE.Vector3(), vTo = new THREE.Vector3(), vMid = new THREE.Vector3();
    const qAlign = new THREE.Quaternion(), upV = new THREE.Vector3(0, 1, 0);
    branches.forEach(function (b, i) {
      vFrom.set(b[0], b[1], b[2]); vTo.set(b[3], b[4], b[5]);
      vMid.addVectors(vFrom, vTo).multiplyScalar(0.5);
      const dir = vTo.clone().sub(vFrom);
      const L = dir.length();
      qAlign.setFromUnitVectors(upV, dir.normalize());
      dummy.position.copy(vMid); dummy.quaternion.copy(qAlign);
      dummy.scale.set(1, L, 1); dummy.updateMatrix(); bi.setMatrixAt(i, dummy.matrix);
    });
    scene.add(bi); props.push(bi); geos.push(branchG);
    // hoa: 5 cánh (instanced, mỗi hoa 5 cánh = 5 phép) + nhụy
    const petalG = new THREE.CircleGeometry(0.035, 5);
    const petalM = new THREE.MeshPhongMaterial({ color: 0xffb7ce, emissive: 0x4a1828, side: THREE.DoubleSide, shininess: 20 });
    mats.push(petalM);
    const pi = new THREE.InstancedMesh(petalG, petalM, flowers.length * 5);
    const centerG = new THREE.SphereGeometry(0.012, 5, 4);
    const centerM = new THREE.MeshPhongMaterial({ color: 0xffd34a, emissive: 0x5a3a06 });
    mats.push(centerM);
    const ci = new THREE.InstancedMesh(centerG, centerM, flowers.length);
    flowers.forEach(function (f, i) {
      for (let p = 0; p < 5; p++) {
        const a = p / 5 * 6.2832 + rnd(-0.1, 0.1);
        dummy.position.set(f[0] + Math.cos(a) * 0.032, f[1] + Math.sin(a) * 0.032 * 0.6, f[2]);
        dummy.rotation.set(rnd(-0.4, 0.4), a, a); dummy.scale.set(1, 1, 1);
        dummy.updateMatrix(); pi.setMatrixAt(i * 5 + p, dummy.matrix);
      }
      dummy.position.set(f[0], f[1], f[2] + 0.006); dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1); dummy.updateMatrix(); ci.setMatrixAt(i, dummy.matrix);
    });
    scene.add(pi); props.push(pi); geos.push(petalG);
    scene.add(ci); props.push(ci); geos.push(centerG);
  }

  /* ---------- cây quất: quả cầu + lá thật ---------- */
  {
    const QUAT = { x: 2.9, z: 1.1 };
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.46, 14), M.clay);
    pot.position.set(QUAT.x, 0.23, QUAT.z); add(pot);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.9, 7), M.woodDark);
    trunk.position.set(QUAT.x, 0.9, QUAT.z); add(trunk);
    // tán lá: nhiều cụm cầu, texture lá
    const canopyG = new THREE.IcosahedronGeometry(1, 1);
    const canopyM = new THREE.MeshPhongMaterial({ map: TX.leafMap, color: 0xffffff, shininess: 14, flatShading: true });
    mats.push(canopyM);
    const canopy = [[0, 1.62, 0, 0.62], [-0.42, 1.38, 0.06, 0.44], [0.42, 1.4, -0.05, 0.46], [0.04, 1.15, 0.22, 0.38], [0, 0.92, 0, 0.3], [-0.22, 1.86, -0.1, 0.34], [0.26, 1.84, 0.12, 0.32]];
    const cim = new THREE.InstancedMesh(canopyG, canopyM, canopy.length);
    canopy.forEach(function (c, i) {
      dummy.position.set(QUAT.x + c[0], c[1], QUAT.z + c[2]);
      dummy.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
      dummy.scale.set(c[3], c[3] * 0.85, c[3]); dummy.updateMatrix(); cim.setMatrixAt(i, dummy.matrix);
    });
    scene.add(cim); props.push(cim); geos.push(canopyG);
    // 34 quả cam nhỏ
    const qg = new THREE.SphereGeometry(0.052, 9, 7);
    const qm = new THREE.MeshPhongMaterial({ color: 0xffa31e, emissive: 0x5a3000, shininess: 40 });
    mats.push(qm);
    const qi = new THREE.InstancedMesh(qg, qm, 34);
    for (let i = 0; i < 34; i++) {
      const c = canopy[i % canopy.length];
      const a = Math.random() * 6.2832, ph = rnd(-1.1, 0.9);
      dummy.position.set(
        QUAT.x + c[0] + Math.cos(a) * c[3] * 0.92 * Math.cos(ph),
        c[1] + Math.sin(ph) * c[3] * 0.8,
        QUAT.z + c[2] + Math.sin(a) * c[3] * 0.92 * Math.cos(ph)
      );
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      dummy.updateMatrix(); qi.setMatrixAt(i, dummy.matrix);
    }
    scene.add(qi); props.push(qi); geos.push(qg);
  }

  /* ---------- bếp củi: đá, củi thật, nồi, lửa, khói mịn ---------- */
  {
    const BX = -1.55, BZ = 2.5;
    const sg = new THREE.DodecahedronGeometry(0.24, 0);
    const stones = new THREE.InstancedMesh(sg, M.stone, 7);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.2832;
      dummy.position.set(BX + Math.cos(a) * 0.34, 0.12, BZ + Math.sin(a) * 0.34);
      dummy.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
      const s = rnd(0.75, 1.25); dummy.scale.set(s, s * 0.8, s);
      dummy.updateMatrix(); stones.setMatrixAt(i, dummy.matrix);
    }
    scene.add(stones); props.push(stones); geos.push(sg);
    // củi: 4 khúc gỗ nằm ngang chéo nhau
    const logG = new THREE.CylinderGeometry(0.045, 0.055, 0.62, 7);
    const logs = new THREE.InstancedMesh(logG, M.woodDark, 4);
    for (let i = 0; i < 4; i++) {
      dummy.position.set(BX + rnd(-0.08, 0.08), 0.1 + i * 0.03, BZ + rnd(-0.08, 0.08));
      dummy.rotation.set(Math.PI / 2, 0, i * 0.8 + rnd(-0.2, 0.2));
      dummy.scale.set(1, 1, 1); dummy.updateMatrix(); logs.setMatrixAt(i, dummy.matrix);
    }
    scene.add(logs); props.push(logs); geos.push(logG);
    // nồi đen trên kiềng 3 chân
    const potG = new THREE.SphereGeometry(0.26, 14, 10, 0, 6.2832, 0, Math.PI * 0.62);
    const potM = S(null, null, { color: 0x24201e, shininess: 22, specular: 0x333333 });
    mats.push(potM);
    const pot = new THREE.Mesh(potG, M.ink);
    pot.position.set(BX, 0.78, BZ); pot.scale.set(1, 0.9, 1); add(pot);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 5, 16), M.ink);
    rim.rotation.x = Math.PI / 2; rim.position.set(BX, 0.79, BZ); add(rim);
    const triG = new THREE.CylinderGeometry(0.016, 0.016, 0.5, 5);
    const tri = new THREE.InstancedMesh(triG, M.ink, 3);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * 6.2832 + 0.3;
      dummy.position.set(BX + Math.cos(a) * 0.2, 0.35, BZ + Math.sin(a) * 0.2);
      dummy.rotation.set(0.18 * Math.sin(a), 0, -0.18 * Math.cos(a));
      dummy.scale.set(1, 1, 1); dummy.updateMatrix(); tri.setMatrixAt(i, dummy.matrix);
    }
    scene.add(tri); props.push(tri); geos.push(triG);
    // lửa: 3 lớp cone trong suốt + lõi sáng
    const flameG = new THREE.ConeGeometry(0.16, 0.46, 8);
    const flameM1 = new THREE.MeshBasicMaterial({ color: 0xff5a12, transparent: true, opacity: 0.82 });
    const f1 = new THREE.InstancedMesh(flameG, flameM1, 3);
    const flameM2 = new THREE.MeshBasicMaterial({ color: 0xffd05a, transparent: true, opacity: 0.9 });
    const f2 = new THREE.InstancedMesh(flameG, flameM2, 2);
    [[0, 1, 0], [-0.08, 0.75, 0.03], [0.07, 0.68, -0.02]].forEach(function (t, i) {
      dummy.position.set(BX + t[0] * 0.5, 0.3 + 0.12 * i, BZ + t[2]);
      dummy.rotation.set(0, 0, 0); dummy.scale.set(t[1], t[1] * 1.1, t[1]);
      dummy.updateMatrix(); f1.setMatrixAt(i, dummy.matrix);
    });
    [[0, 0.8, 0], [0.02, 0.55, 0.02]].forEach(function (t, i) {
      dummy.position.set(BX + t[0], 0.32 + i * 0.06, BZ + t[2]);
      dummy.rotation.set(0, 0, 0); dummy.scale.set(t[1], t[1], t[1]);
      dummy.updateMatrix(); f2.setMatrixAt(i, dummy.matrix);
    });
    scene.add(f1); props.push(f1); geos.push(flameG); mats.push(flameM1);
    scene.add(f2); props.push(f2); mats.push(flameM2);
    const fireGlowM = new THREE.SpriteMaterial({ map: softDot('255,140,50'), transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending });
    const fireGlow = new THREE.Sprite(fireGlowM);
    fireGlow.position.set(BX, 0.45, BZ); fireGlow.scale.set(1.9, 1.9, 1); scene.add(fireGlow); props.push(fireGlow); mats.push(fireGlowM);
    props.push({ update: function (t) { fireGlow.scale.setScalar(1.8 + Math.sin(t * 7.3) * 0.18); fireGlowM.opacity = 0.6 + Math.sin(t * 9.1) * 0.08; } });

    // khói mịn: hạt NHỎ, thở nhẹ, xoáy tròn khi lên cao
    const n = 70;
    const pos = new Float32Array(n * 3), ph = new Float32Array(n), sp = new Float32Array(n), rad = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, r = rnd(0, 0.08);
      pos[i * 3] = BX + Math.cos(a) * r; pos[i * 3 + 1] = rnd(0.8, 3.6); pos[i * 3 + 2] = BZ + Math.sin(a) * r;
      ph[i] = Math.random() * 6.28; sp[i] = rnd(0.2, 0.42); rad[i] = r;
    }
    const sg2 = new THREE.BufferGeometry();
    sg2.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sm = new THREE.PointsMaterial({ map: softDot('216,208,232'), size: 0.24, transparent: true, opacity: 0.2, depthWrite: false, color: 0xcac2dc });
    const smk = new THREE.Points(sg2, sm); scene.add(smk); props.push(smk); geos.push(sg2); mats.push(sm);
    smokeSys.push({ pts: smk, ph: ph, sp: sp, baseY: 0.8, topY: 3.6, x: BX, z: BZ });
  }

  /* ---------- chi tiết rải: chum, rổ, ống tre, tiền vàng, chó, gà, trẻ con ---------- */
  {
    // chum sành (2 cái), rổ tre, ống đũa tre, tiền vàng rải
    const jarG = new THREE.SphereGeometry(0.3, 14, 10);
    [[-5.4, 0.32, 0.4], [5.5, 0.28, -0.4]].forEach(function (p) {
      const jar = new THREE.Mesh(jarG, M.clay);
      jar.position.set(p[0], p[1], p[2]); jar.scale.set(1, 1.15, 1); add(jar);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.12, 12), M.clay);
      neck.position.set(p[0], p[1] + 0.32, p[2]); add(neck);
    });
    const trayG = new THREE.CylinderGeometry(0.34, 0.3, 0.08, 16);
    [[-3.9, 0.06, 2.4], [3.7, 0.06, 2.5], [-0.9, 0.06, 1.9]].forEach(function (p) {
      const t = new THREE.Mesh(trayG, M.weave); t.position.set(p[0], p[1] + 0.04, p[2]); add(t);
    });
    // bó ống tre (quang gánh)
    const bg = new THREE.CylinderGeometry(0.045, 0.055, 2.4, 7);
    const bi = new THREE.InstancedMesh(bg, M.bamboo, 9);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.2832;
      dummy.position.set(-5.9 + Math.cos(a) * 0.15, 1.2, 0.9 + Math.sin(a) * 0.15);
      dummy.rotation.set(rnd(-0.05, 0.05), 0, rnd(-0.05, 0.05));
      dummy.scale.set(1, 1, 1); dummy.updateMatrix(); bi.setMatrixAt(i, dummy.matrix);
    }
    scene.add(bi); props.push(bi); geos.push(bg);
    // tiền vàng rải trên đất (hạt dẹt vàng)
    const coinG = new THREE.CylinderGeometry(0.035, 0.035, 0.008, 8);
    const coinM = new THREE.MeshPhongMaterial({ color: 0xe8c04a, emissive: 0x3a2804, shininess: 70 });
    mats.push(coinM);
    const coins = new THREE.InstancedMesh(coinG, coinM, 26);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.2832, r = rnd(0.6, 4.6);
      dummy.position.set(Math.cos(a) * r, 0.012, Math.sin(a) * r - 0.4);
      dummy.rotation.set(rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2));
      dummy.updateMatrix(); coins.setMatrixAt(i, dummy.matrix);
    }
    scene.add(coins); props.push(coins); geos.push(coinG);
  }

  /* ---------- chó vàng (nằm ngủ) ---------- */
  {
    const dog = new THREE.Group();
    dog.position.set(-2.5, 0, 2.9); dog.rotation.y = 0.7;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 4, 10), M.dog);
    body.position.set(0, 0.17, 0); body.rotation.z = Math.PI / 2; dog.add(body); geos.push(body.geometry);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 9), M.dog);
    head.position.set(0.44, 0.16, 0); dog.add(head); geos.push(head.geometry);
    // mõm tròn đặt trên đất (chó ngủ gục đầu)
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.1, 9, 7), M.dogDark);
    muzzle.position.set(0.6, 0.1, 0); muzzle.scale.set(1.2, 0.8, 1); dog.add(muzzle); geos.push(muzzle.geometry);
    const earG = new THREE.ConeGeometry(0.075, 0.19, 5);
    const ears = new THREE.InstancedMesh(earG, M.dogDark, 2);
    [[0.38, 0.3, 0.11, -0.4], [0.38, 0.3, -0.11, 0.4]].forEach(function (e, i) {
      dummy.position.set(e[0], e[1], e[2]); dummy.rotation.set(0, 0, e[3]);
      dummy.scale.set(1, 1, 1); dummy.updateMatrix(); ears.setMatrixAt(i, dummy.matrix);
    });
    dog.add(ears); geos.push(earG);
    // mắt nhắm (2 vạch), mũi
    const eyeG = new THREE.BoxGeometry(0.05, 0.008, 0.008);
    const eyes = new THREE.InstancedMesh(eyeG, M.ink, 2);
    [[0.52, 0.19, 0.1], [0.52, 0.19, -0.1]].forEach(function (e, i) {
      dummy.position.set(e[0], e[1], e[2]); dummy.rotation.set(0, 0.5, 0.3);
      dummy.scale.set(1, 1, 1); dummy.updateMatrix(); eyes.setMatrixAt(i, dummy.matrix);
    });
    dog.add(eyes); geos.push(eyeG);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.22, 3, 6), M.dogDark);
    tail.position.set(-0.32, 0.1, 0.1); tail.rotation.z = 1.1; dog.add(tail); geos.push(tail.geometry);
    const pawsG = new THREE.SphereGeometry(0.055, 7, 5);
    const paws = new THREE.InstancedMesh(pawsG, M.dogDark, 4);
    [[0.2, 0.05, 0.13], [0.2, 0.05, -0.13], [-0.2, 0.05, 0.13], [-0.2, 0.05, -0.13]].forEach(function (p, i) {
      dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 0.7, 1); dummy.updateMatrix(); paws.setMatrixAt(i, dummy.matrix);
    });
    dog.add(paws); geos.push(pawsG);
    scene.add(dog); props.push(dog);
    props.push({ update: function (t) { dog.scale.y = 1 + Math.sin(t * 1.4) * 0.012; } });  // thở đều
  }

  /* ---------- gà đi quanh bếp ---------- */
  {
    const hensList = [[-0.7, 2.9, 0.4], [0.3, 3.3, -0.5]];
    hensList.forEach(function (h, idx) {
      const hen = new THREE.Group();
      hen.position.set(h[0], 0, h[1]); hen.rotation.y = h[2];
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 11, 8), M.chicken);
      body.scale.set(1.3, 1, 1); body.position.set(0, 0.2, 0); hen.add(body); geos.push(body.geometry);
      const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.12, 3, 7), M.chicken);
      neck.position.set(0.14, 0.32, 0); neck.rotation.z = -0.35; hen.add(neck); geos.push(neck.geometry);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), M.chicken);
      head.position.set(0.2, 0.4, 0); hen.add(head); geos.push(head.geometry);
      const comb = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.04, 4), M.chickenRed);
      comb.position.set(0.2, 0.46, 0); hen.add(comb); geos.push(comb.geometry);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.04, 4), M.gold);
      beak.rotation.z = -Math.PI / 2; beak.position.set(0.26, 0.4, 0); hen.add(beak); geos.push(beak.geometry);
      const tailF = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), M.dogDark);
      tailF.rotation.z = 0.9; tailF.position.set(-0.15, 0.28, 0); hen.add(tailF); geos.push(tailF.geometry);
      const legG = new THREE.CylinderGeometry(0.01, 0.01, 0.14, 4);
      const legs = new THREE.InstancedMesh(legG, M.gold, 2);
      [-0.03, 0.03].forEach(function (z, i) {
        dummy.position.set(0, 0.07, z); dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1); dummy.updateMatrix(); legs.setMatrixAt(i, dummy.matrix);
      });
      hen.add(legs); geos.push(legG);
      scene.add(hen); props.push(hen);
      const phase = idx * 1.7;
      props.push({ update: function (t) {
        hen.rotation.y = h[2] + Math.sin(t * 0.35 + phase) * 0.8;
        hen.position.x = h[0] + Math.sin(t * 0.3 + phase) * 0.25;
        hen.position.y = Math.abs(Math.sin(t * 4 + phase)) * 0.012;
      } });
    });
  }

  /* ---------- luỹ tre + nhà làng tầng xa (lấp chân trời) ---------- */
  {
    // quầng sáng ấm quanh chân trời sau chợ: trụ gradient, 1 draw call
    const hazeTex = canvasTex(4, 128, function (g, w, h) {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(90,40,40,0)');
      gr.addColorStop(0.55, 'rgba(150,74,40,.35)');
      gr.addColorStop(0.82, 'rgba(190,110,54,.55)');
      gr.addColorStop(1, 'rgba(120,60,34,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const hazeM = new THREE.MeshBasicMaterial({ map: hazeTex, transparent: true, opacity: 0.85, side: THREE.BackSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    const hazeG = new THREE.CylinderGeometry(17, 17, 9, 32, 1, true);
    const haze = new THREE.Mesh(hazeG, hazeM);
    haze.position.set(0, 3.6, -2.2); scene.add(haze); props.push(haze); geos.push(hazeG); mats.push(hazeM);
  }
  {
    const n = 90;
    const caneG = new THREE.CylinderGeometry(0.075, 0.085, 5.4, 6);
    const canes = new THREE.InstancedMesh(caneG, M.bamboo, n);
    const caneTops = [];                    // đỉnh thân THẬT (đã tính scale) — tán bám đúng đỉnh, không lơ lửng
    const CANE_H = 5.4;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 0.96 + (i / n) * Math.PI * 1.08;   // cung sau lưng chợ (nhoài ngoài nhà làng)
      const r = rnd(23, 27);
      const sy = rnd(0.8, 1.2), s2 = rnd(0.7, 1.25);
      const half = CANE_H * 0.5 * sy;
      dummy.position.set(Math.cos(a) * r, half, Math.sin(a) * r * 0.72 - 1.5);   // đáy = 0 (mặt đất)
      dummy.rotation.set(rnd(-0.05, 0.05), rnd(0, 3), rnd(-0.06, 0.06));
      dummy.scale.set(s2, sy, s2);
      dummy.updateMatrix(); canes.setMatrixAt(i, dummy.matrix);
      caneTops.push([Math.cos(a) * r, half * 2, Math.sin(a) * r * 0.72 - 1.5, s2, Math.sin(a)]);
    }
    scene.add(canes); props.push(canes); geos.push(caneG);
    // tán tre phía trên
    const crownG = new THREE.IcosahedronGeometry(1.05, 1);
    const crownM = new THREE.MeshPhongMaterial({
      map: TX.leafMap, color: 0x7fae62, shininess: 8, flatShading: true,
      emissive: new THREE.Color(0x16240e),
    });
    mats.push(crownM);
    const crowns = new THREE.InstancedMesh(crownG, crownM, n);
    for (let i = 0; i < n; i++) {
      const top = caneTops[i];              // [x, topY, z, scaleXZ, _]
      const rr2 = top[0] * 0.92, rz = top[2] * 0.92;
      const s2 = rnd(0.85, 1.35);
      // tán chồng lên đỉnh thân ~0.25 (không hở trời, không chôn vào mái)
      dummy.position.set(rr2, top[1] - 0.15 + s2 * 0.42 * 0.6, rz);
      dummy.rotation.set(rnd(-0.25, 0.25), rnd(0, 3), rnd(-0.3, 0.3));
      dummy.scale.set(s2 * 1.35, s2 * 0.42, s2 * 1.35);
      dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix);
    }
    scene.add(crowns); props.push(crowns); geos.push(crownG);
    // (nhà làng xa cũ đã bỏ — thay bằng cụm nhà quanh chợ ở block "làng quanh chợ")
  }

  /* ---------- đồ sát camera: đống củi, đụn rơm, ghế thấp ---------- */
  {
    // đống củi bó
    const logG2 = new THREE.CylinderGeometry(0.055, 0.065, 1.0, 7);
    const pile = new THREE.InstancedMesh(logG2, M.woodDark, 14);
    for (let i = 0; i < 14; i++) {
      const row = Math.floor(i / 5), col = i % 5;
      dummy.position.set(-5.0 + col * 0.13 + rnd(-0.02, 0.02), 0.07 + row * 0.11, 3.15 + rnd(-0.03, 0.03));
      dummy.rotation.set(0, rnd(-0.08, 0.08), Math.PI / 2 + rnd(-0.05, 0.05));
      dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pile.setMatrixAt(i, dummy.matrix);
    }
    scene.add(pile); props.push(pile); geos.push(logG2);
    // đụn rơm
    const hay = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.9, 10), M.thatch);
    hay.position.set(4.3, 0.45, 4.4); add(hay);
    const hayBase = new THREE.Mesh(new THREE.CylinderGeometry(0.63, 0.68, 0.24, 10), M.thatch);
    hayBase.position.set(4.3, 0.12, 4.4); add(hayBase);
    // chồng mâm bánh sát camera + chum nhỏ
    [[-2.6, 0.1, 5.4], [3.0, 0.1, 5.2]].forEach(function (q, i) {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.08, 16), M.weave);
      tr.position.set(q[0], q[1], q[2]); add(tr);
      const cake = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.24), i ? M.leaf : M.whiteDull);
      cake.position.set(q[0], q[1] + 0.1, q[2]); cake.rotation.y = 0.4; add(cake);
    });
    // ghế thấp + khay bánh sát camera trái
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.3), M.wood);
    bench.position.set(-3.15, 0.34, 3.85); bench.rotation.y = 0.25; add(bench);
    [[-0.36, -0.1], [0.36, -0.1], [-0.36, 0.1], [0.36, 0.1]].forEach(function (q) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.05), M.woodDark);
      l.position.set(-3.15 + q[0] * Math.cos(0.25) + q[1] * Math.sin(0.25), 0.17,
        3.85 + q[1] * Math.cos(0.25) - q[0] * Math.sin(0.25)); add(l);
    });

    // vài bao tải / thúng rải nền trước
    // thúng rải nền trước: vài cái có hàng bên trong, không rải đều như hạt
    const FGB = [[-1.0, 3.7, 1], [0.9, 3.9, 0], [2.6, 3.5, 1], [-2.0, 5.0, 0], [1.6, 5.6, 1], [-3.5, 6.3, 0], [3.2, 6.6, 1]];
    FGB.forEach(function (p, i) {
      const sk = basketGeom(0.26, 0.19, 0.22, 12);
      const b = new THREE.Mesh(sk, M.weaveIn);
      b.position.set(p[0], 0.11, p[1]); b.rotation.y = rnd(0, 3); add(b);
      if (p[2]) {
        const fillG = p[1] > 5 ? new THREE.SphereGeometry(0.17, 10, 7) : new THREE.BoxGeometry(0.2, 0.09, 0.2);
        const fillM = p[1] > 5 ? M.orangeFill : M.leaf;
        const fill = new THREE.Mesh(fillG, fillM);
        fill.position.set(p[0], 0.21, p[1]); add(fill);
      }
    });
  }

  /* ---------- bao lì xì: TRÊN mặt quầy, TRONG thúng, TRÊN cành đào ----------
     Sếp chốt 2026-12-11: KHÔNG rải dưới đất — bao nằm trong cảnh bán hàng.
     12 bao khớp TET_LIXI_COUNT (js/tet-lixi.js); thứ tự dựng = index gửi lên server. */
  {
    const envTex = texOf(canvasOf(64, 96, function (g, w, h) {
      g.fillStyle = '#c8231c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f5cf4a';
      g.beginPath(); g.arc(w / 2, h * 0.44, w * 0.22, 0, 6.2832); g.fill();
      g.fillStyle = '#c8231c';
      g.font = 'bold 22px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('福', w / 2, h * 0.45);
      g.fillStyle = '#f5cf4a'; g.fillRect(0, h * 0.12, w, 3);
      g.fillStyle = 'rgba(255,255,255,.20)'; g.fillRect(0, h - 2, w, 2);   // gờ giấy mép dưới
    }));
    // emissive mạnh: bao phải NỔI giữa cảnh tối và giữa chùm hoa đào cùng tông hồng
    const envM = new THREE.MeshPhongMaterial({ map: envTex, side: THREE.DoubleSide, emissive: 0x9a1a0c, emissiveMap: envTex, shininess: 40 });
    mats.push(envM);
    const envG = new THREE.PlaneGeometry(0.3, 0.42);   // to hơn bao thật: vật phải bắt mắt, không phải chi tiết nền

    // [x, y, z, rotX, rotY, rotZ] — toạ độ THẾ GIỚI (quầy có group xoay riêng).
    const spots = [];
    // 6 bao TREO CAO 2.2 m ở cột trước quầy — trên đường chân trời mái, đám đông không che được.
    // Chợ Tết thật cũng treo lì xì trên cành/cột tầm này.
    [0, 1, 3, 4, 5, 7].forEach(function (si) {
      const s = STALLS[si];
      const lx = -(s.w / 2 - 0.06);                    // bên trái quầy
      const lz = s.d / 2 + 0.05;                       // sát mép trước quầy
      spots.push([
        s.x + lx * Math.cos(s.ry) - lz * Math.sin(s.ry), 1.72,
        s.z + lz * Math.cos(s.ry) + lx * Math.sin(s.ry),
        -Math.PI / 2 + 0.15, s.ry + rnd(-0.16, 0.16), rnd(-0.08, 0.08),
      ]);
    });
    // 3 bao cắm nghiêng TRONG thúng treo bên hông gánh (thúng: tâm y 0,74, cao 0,32 → miệng 0,90)
    [0, 1, 5].forEach(function (si, i) {
      const s = STALLS[si];
      const lx = -(s.w / 2 - 0.3), lz = (i % 2 ? 1 : -1) * (s.d / 2 - 0.42);
      spots.push([
        s.x + lx * Math.cos(s.ry) - lz * Math.sin(s.ry), 1.34 - 0.6 + 0.08,
        s.z + lz * Math.cos(s.ry) + lx * Math.sin(s.ry),
        -0.3, s.ry + Math.PI * 0.5 + rnd(-0.4, 0.4), rnd(-0.18, 0.18),
      ]);
    });
    // 3 bao treo trên cành đào — lấy đúng đầu cành đã dựng (lixiHooks), không bịa toạ độ.
    // Đẩy ra xa thân theo hướng ly tâm để không lẫn vào chùm hoa hồng cùng màu.
    const DAO_X = -2.9, DAO_Z = 1.4;
    const hooks = lixiHooks.slice();
    for (let i = 0; hooks.length < 3 && i < 3; i++) {
      hooks.push([DAO_X + (i - 1) * 0.52, 2.0 + i * 0.18, DAO_Z + (i % 2 ? 0.34 : -0.3)]);
    }
    hooks.slice(0, 3).forEach(function (h) {
      const dx = h[0] - DAO_X, dz = h[2] - DAO_Z;
      const len = Math.hypot(dx, dz) || 1;
      const ox = (dx / len) * 0.42, oz = (dz / len) * 0.42;   // ra ngoài 42 cm, khỏi chùm hoa
      const px2 = h[0] + ox, pz2 = h[2] + oz;
      // quay mặt về khung nhìn mặc định (BASE_POS) để luôn thấy mặt trước 福
      const ry = Math.atan2(0.2 - px2, 9.6 - pz2);
      spots.push([px2, h[1] - 0.04, pz2, -Math.PI / 2 + 0.35, ry, 0]);
    });

    const envs = new THREE.InstancedMesh(envG, envM, spots.length);
    const glowPos = new Float32Array(spots.length * 3);
    spots.forEach(function (p, i) {
      dummy.position.set(p[0], p[1], p[2]);
      dummy.rotation.set(p[3], p[4], p[5]);
      dummy.scale.set(1, 1, 1); dummy.updateMatrix(); envs.setMatrixAt(i, dummy.matrix);
      glowPos[i * 3] = p[0]; glowPos[i * 3 + 1] = p[1] + 0.02; glowPos[i * 3 + 2] = p[2];
      lixiSpots.push([p[0], p[2]]);
    });
    scene.add(envs); props.push(envs); geos.push(envG);

    // quầng ấm để mắt bắt được trong tối — MỘT Points cho cả 12 bao, không thêm draw call
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
    const em = new THREE.PointsMaterial({ map: softDot('255,190,120'), size: 0.45, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffb060 });
    const glow2 = new THREE.Points(eg, em); scene.add(glow2); props.push(glow2); geos.push(eg); mats.push(em);

    const gp = eg.attributes.position;
    spots.forEach(function (p, i) {
      const tap = {
        pos: new THREE.Vector3(p[0], p[1], p[2]), px: 0.045, id: 'lixi', index: i,
        hidden: false,
        hide: function () {
          dummy.position.set(0, -99, 0); dummy.scale.set(0, 0, 0); dummy.updateMatrix();
          envs.setMatrixAt(i, dummy.matrix); envs.instanceMatrix.needsUpdate = true;
          gp.setY(i, -99); gp.needsUpdate = true;
          this.hidden = true;
        },
      };
      taps.push(tap); lixiTaps[i] = tap;
    });
    if (spots.length !== TET_LIXI_COUNT) {
      console.warn('[tet] dựng', spots.length, 'bao lì xì ≠ TET_LIXI_COUNT', TET_LIXI_COUNT);
    }
  }

  /* ---------- bảng câu đố nhanh giữa chợ (nguồn vàng số 3) ---------- */
  {
    const boardTex = texOf(canvasOf(256, 320, function (g, w, h) {
      g.fillStyle = '#7a2b1c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e8cf9e'; g.fillRect(10, 12, w - 20, h - 60);
      g.fillStyle = '#8a2a1c';
      g.font = 'bold 30px system-ui,sans-serif'; g.textAlign = 'center';
      g.fillText('CÂU ĐỐ NHANH', w / 2, 58);
      g.font = '20px system-ui,sans-serif'; g.fillStyle = '#4a2b18';
      g.fillText('Đúng 3 câu liền', w / 2, 104);
      g.fillText('+12 vàng', w / 2, 134);
      g.fillStyle = '#b8271f';
      for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(w * 0.3 + i * w * 0.2, 190, 15, 0, 6.2832); g.fill(); }
      g.fillStyle = '#5a3a24'; g.font = '17px system-ui,sans-serif';
      g.fillText('mỗi ngày 3 câu', w / 2, 246);
      g.fillStyle = '#3a2412'; g.fillRect(0, h - 48, w, 48);
      g.fillStyle = '#f0d9a8'; g.font = 'bold 18px system-ui,sans-serif';
      g.fillText('bấm để thử', w / 2, h - 18);
    }));
    const bm = new THREE.MeshPhongMaterial({ map: boardTex, side: THREE.DoubleSide, emissive: 0x2a1208, shininess: 20 });
    mats.push(bm);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.06), bm);
    board.position.set(1.62, 1.1, 1.95); board.rotation.y = -0.28; add(board);
    // "bấm để thử" ghi trên bảng → chạm vào bảng phải mở thật
    taps.push({ pos: new THREE.Vector3(1.62, 1.1, 1.95), px: 0.055, id: 'quiz' });
    // khung gỗ + 2 chân chéo
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.14, 0.06), M.woodDark);
    frame.position.set(1.62, 1.1, 1.9); frame.rotation.y = -0.28; add(frame);
    [[-0.62, 0.3], [0.62, 0.3]].forEach(function (q) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.3, 6), M.bambooDark);
      leg.position.set(1.62 + q[0] * 0.6, 0.62, 1.95 + q[1] * 0.2);
      leg.rotation.set(0.12, 0, -q[0] * 0.22); add(leg);
    });

  }

  /* ---------- bụi li ti dưới đèn + pháo hoa chân trời ---------- */
  {
    const n = 160;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = rnd(-6, 6); pos[i * 3 + 1] = rnd(0.4, 3.2); pos[i * 3 + 2] = rnd(-3.5, 5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ map: softDot('255,214,150'), size: 0.055, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffc880 });
    const dust = new THREE.Points(g, m); scene.add(dust); props.push(dust); geos.push(g); mats.push(m);
    props.push({ update: function (t) {
      const a = g.attributes.position;
      for (let i = 0; i < n; i++) {
        a.setY(i, a.getY(i) + Math.sin(t * 0.4 + i) * 0.0009);
        a.setX(i, a.getX(i) + Math.cos(t * 0.31 + i * 0.7) * 0.0008);
      }
      a.needsUpdate = true;
    } });

    // pháo hoa nhỏ chân trời (3 cụm, nở rồi tàn theo chu kỳ)
    const fwTex = softDot('255,220,180');
    for (let k = 0; k < 3; k++) {
      const px = -18 + k * 18, py = 12 + k * 2.5, pz = -30 - k * 3;
      const nHits = 40, fp = new Float32Array(nHits * 3), life = [];
      for (let i = 0; i < nHits; i++) {
        const a = (i / nHits) * 6.2832, r = rnd(1.0, 2.2);
        fp[i * 3] = px + Math.cos(a) * r; fp[i * 3 + 1] = py + Math.sin(a) * r; fp[i * 3 + 2] = pz + rnd(-0.4, 0.4);
        life.push(rnd(0, 1));
      }
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
      const fm2 = new THREE.PointsMaterial({ map: fwTex, size: 0.7, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, color: [0xffb0c0, 0xffe08a, 0xa8d8ff][k] });
      const fw = new THREE.Points(fg, fm2); scene.add(fw); props.push(fw); geos.push(fg); mats.push(fm2);
      const phase = k * 2.1;
      props.push({ update: function (t) {
        const c = (t * 0.35 + phase) % 3.2;         // chu kỳ 3.2s, 0.5s sáng
        fm2.opacity = c < 0.55 ? Math.max(0, 0.9 - c * 1.7) : 0;
        fw.scale.setScalar(1 + Math.max(0, c) * 0.35);
      } });
    }
  }

  /* ---------- thêm quán nhỏ rực rỡ quanh sân ---------- */
  {
    // A) hàng bánh trôi nước: nồi gang + chén + thìa, khói hơi
    {
      const x = -3.6, z = 0.2;
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.1, 14), M.wood);
      table.position.set(x, 0.66, z); add(table);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.62, 8), M.woodDark);
      leg.position.set(x, 0.32, z); add(leg);
      const pot2 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 9, 0, 6.2832, 0, Math.PI * 0.6), M.ink);
      pot2.position.set(x, 0.82, z); add(pot2);
      const steamM = new THREE.PointsMaterial({ map: softDot('226,220,240'), size: 0.18, transparent: true, opacity: 0.22, depthWrite: false, color: 0xded8e8 });
      const sg = new THREE.BufferGeometry();
      const sp = new Float32Array(24 * 3);
      for (let i = 0; i < 24; i++) { sp[i * 3] = x + rnd(-0.08, 0.08); sp[i * 3 + 1] = rnd(0.9, 1.9); sp[i * 3 + 2] = z + rnd(-0.08, 0.08); }
      sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      const steam = new THREE.Points(sg, steamM); scene.add(steam); props.push(steam); geos.push(sg); mats.push(steamM);
      smokeSys.push({ pts: steam, ph: (function(){const a=[];for(let i=0;i<24;i++)a.push(Math.random()*6.28);return a;})(), sp: (function(){const a=[];for(let i=0;i<24;i++)a.push(0.18);return a;})(), baseY: 0.9, topY: 1.9, x: x, z: z });
    }
    // B) tranh Tết: giá treo 4 tranh dân gian vẽ canvas
    {
      const px = 3.55, pz = 0.15;
      const posts2 = [[-0.5, 0], [0.5, 0]];
      posts2.forEach(function (p) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.0, 6), M.bambooDark);
        c.position.set(px + p[0], 1.0, pz); add(c);
      });
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.08, 6), M.bambooDark);
      bar.rotation.z = Math.PI / 2; bar.position.set(px, 1.95, pz); add(bar);
      const paintTex = texOf(canvasOf(128, 160, function (g, w, h) {
        g.fillStyle = '#e8cb8a'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#3a2412'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6);
        g.fillStyle = '#c8281e'; g.beginPath(); g.arc(w / 2, h * 0.42, w * 0.22, 0, 6.2832); g.fill();
        g.fillStyle = '#2f6b35'; g.fillRect(w * 0.2, h * 0.68, w * 0.6, h * 0.16);
        g.fillStyle = '#1a1410'; g.font = 'bold 15px serif'; g.textAlign = 'center';
        g.fillText('T\u1EBET', w / 2, h * 0.93);
      }));
      const pm = new THREE.MeshPhongMaterial({ map: paintTex, side: THREE.DoubleSide, emissive: 0x1a1008 });
      mats.push(pm);
      for (let i = 0; i < 4; i++) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), pm);
        p.position.set(px - 0.4 + i * 0.27, 1.7, pz + 0.01);
        p.rotation.y = -0.3; scene.add(p); props.push(p); geos.push(p.geometry);
      }
    }
    // C) rổ cam quýt + giỏ hoa cúc/vạn thọ (2 nơi, instancing)
    {
      const basketG2 = basketGeom(0.36, 0.3, 0.26, 14);
      [[-4.9, 3.6], [4.9, 3.4]].forEach(function (p, bi) {
        const b = new THREE.Mesh(basketG2, M.weaveIn);
        b.position.set(p[0], 0.14, p[1]); add(b);
        const fruitG = new THREE.SphereGeometry(0.075, 9, 7);
        const fruitM = bi ? M.tangerine : M.orange;
        const fm3 = new THREE.InstancedMesh(fruitG, fruitM, 14);
        for (let i = 0; i < 14; i++) {
          const a = i / 14 * 6.2832, rr = rnd(0.05, 0.2);
          dummy.position.set(p[0] + Math.cos(a) * rr, 0.3 + Math.floor(i / 5) * 0.09, p[1] + Math.sin(a) * rr);
          dummy.rotation.set(0, rnd(0, 3), 0); dummy.scale.set(1, 0.9, 1);
          dummy.updateMatrix(); fm3.setMatrixAt(i, dummy.matrix);
        }
        scene.add(fm3); props.push(fm3); geos.push(fruitG);
      });
      // giỏ hoa cúc vàng + vạn thọ đỏ trước cổng
      const flowerG = new THREE.SphereGeometry(0.06, 8, 6);
      [[-1.9, 4.1], [1.9, 4.2]].forEach(function (p, fi) {
        const pot2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.26, 12), M.clay);
        pot2.position.set(p[0], 0.13, p[1]); add(pot2);
        const fm4 = new THREE.InstancedMesh(flowerG, fi ? M.yellowFl : M.redFl, 16);
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * 6.2832, rr = rnd(0, 0.2);
          dummy.position.set(p[0] + Math.cos(a) * rr, 0.34 + rnd(0, 0.28), p[1] + Math.sin(a) * rr);
          dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(rnd(0.9, 1.5));
          dummy.updateMatrix(); fm4.setMatrixAt(i, dummy.matrix);
        }
        scene.add(fm4); props.push(fm4); geos.push(flowerG);
        // lá xanh đỡ hoa
        const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), M.leaf);
        lf.position.set(p[0], 0.3, p[1]); lf.scale.set(1, 0.6, 1); add(lf);
      });
    }
    // D) lồng đèn ông sao (5 cánh) treo trước vài gánh
    {
      const starShape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.13 : 0.3, a = -Math.PI / 2 + i * Math.PI / 5;
        const px2 = Math.cos(a) * r, py2 = Math.sin(a) * r;
        if (i) starShape.lineTo(px2, py2); else starShape.moveTo(px2, py2);
      }
      starShape.closePath();
      const starG = new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelEnabled: false, curveSegments: 2 });
      const starM = new THREE.MeshPhongMaterial({ color: 0xffd45a, emissive: 0xb06a10, emissiveIntensity: 0.85, shininess: 30 });
      mats.push(starM);
      [[-2.35, 2.05, 2.45], [2.5, 2.0, 2.4], [-4.55, 2.1, 0.7]].forEach(function (p) {
        const st = new THREE.Mesh(starG, starM);
        st.position.set(p[0], p[1], p[2]); st.rotation.y = rnd(0, 3);
        scene.add(st); props.push(st); geos.push(starG);
        const sp2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot('255,210,110'), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
        sp2.position.copy(st.position); sp2.scale.set(1.1, 1.1, 1); scene.add(sp2); props.push(sp2);
      });
    }
    // E) người đi chợ 3D (3 người đứng trong sân, xoay chậm)
    {
      const walkers = [[-1.4, 2.0, 0x8a5a9b], [2.2, 2.2, 0x3a6b7a], [-4.1, 1.1, 0xb87a3a]];
      walkers.forEach(function (w, wi) {
        const g = new THREE.Group();
        g.position.set(w[0], 0, w[1]);
        const shirt = new THREE.MeshPhongMaterial({ color: w[2], emissive: 0x120808, shininess: 8 });
        mats.push(shirt);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.24, 0.5, 9), shirt);
        body.position.y = 0.6; g.add(body); geos.push(body.geometry);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 11, 8), M.egg);
        head.position.y = 0.98; g.add(head); geos.push(head.geometry);
        const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.19, 12), M.thatch);
        hat.position.y = 1.15; g.add(hat); geos.push(hat.geometry);
        const legG = new THREE.CylinderGeometry(0.045, 0.04, 0.3, 6);
        [-0.08, 0.08].forEach(function (dx) {
          const l = new THREE.Mesh(legG, M.woodDark);
          l.position.set(dx, 0.15, 0); g.add(l); geos.push(legG);
        });
        // giỏ hàng trên tay
        const bg3 = basketGeom(0.12, 0.1, 0.12, 10);
        const bk = new THREE.Mesh(bg3, M.weaveIn);
        bk.position.set(0.24, 0.42, 0.05); g.add(bk); geos.push(bg3);
        scene.add(g); props.push(g);
        const ph2 = wi * 2.3;
        props.push({ update: function (t) {
          g.rotation.y = Math.sin(t * 0.22 + ph2) * 0.5;
          g.position.y = Math.abs(Math.sin(t * 1.6 + ph2)) * 0.012;
        } });
      });
    }
    // F) tràng pháo treo ở 2 cột
    {
      const fpTex = texOf(canvasOf(32, 96, function (g, w, h) {
        g.fillStyle = '#c8281e'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#7a0e08';
        for (let y = 8; y < h; y += 16) g.fillRect(0, y, w, 4);
      }));
      const fpM = new THREE.MeshPhongMaterial({ map: fpTex, emissive: 0x3a0604 });
      mats.push(fpM);
      [[-4.25, 1.6, 2.35], [4.3, 1.55, 2.3]].forEach(function (p) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.62), fpM);
        f.position.set(p[0], p[1], p[2]); f.rotation.y = 0.5;
        scene.add(f); props.push(f); geos.push(f.geometry);
      });
    }
  }

  /* ---------- làng quanh chợ: nhà, cổng làng, cây đa, cau, bụi tre ---------- */
  // 4 mesh Instanced (thân nhà / mái / cửa sáng / thân cau) → giữ draw call thấp.
  {
    // --- nhà dân: 14 căn vòng 2 lớp, che hết tầm nhìn ra đồng trống ---
    const wallG = new THREE.BoxGeometry(1, 1, 1);
    const wallM = S(null, null, { color: 0xc9a878, specular: 0x2a2018, emissive: 0x2a1c10 });   // tường đất nện, tự hắt sáng nhẹ
    const wallM2 = S(null, null, { color: 0xdcc8a4, specular: 0x2a2018, emissive: 0x2a2418 });  // tường vôi
    const roofG = new THREE.ConeGeometry(0.74, 0.55, 4);                    // mái chóp 4 cạnh (xoay 45°)
    const roofM = S(TX.thatchMap, TX.normalThatch, { color: 0x9a6a44, emissive: 0x1e120a });
    const roofM2 = S(null, null, { color: 0x7a5a58, emissive: 0x1a1010 });  // mái ngói
    const winG = new THREE.PlaneGeometry(0.34, 0.3);   // đủ to để đọc được từ camera tổng
    const winM = new THREE.MeshBasicMaterial({ color: 0xffd08a });

    const houses = [], roofs = [], roofs2 = [], wins = [];
    const midH = [], farH = [], glowPts = [];
    // hFix: cao hơn mái quầy (~2.9) để mái nhà nhô lên trên đường chân trời
    const addHouse = function (hx, hz, ry2, wScale, hFix) {
      if (hz > 3.2) return;                     // trước camera tổng: nhà sẽ chắn ngang khung
      const w = rnd(2.0, 2.8) * (wScale || 1), h = hFix || rnd(2.2, 3.0), d = rnd(2.0, 2.6);
      houses.push({ x: hx, z: hz, ry: ry2, sx: w, sy: h, sz: d });
      houseBoxes.push({ x0: hx - w / 2, x1: hx + w / 2, z0: hz - d / 2, z1: hz + d / 2, h: h });
      const r = { x: hx, z: hz, ry: ry2 + Math.PI / 4, sx: w * 1.5, sy: h * 0.7, sz: d * 1.5 };
      (Math.random() < 0.45 ? roofs2 : roofs).push(r);
      wins.push({ x: hx, z: hz, ry: ry2, sx: w, sy: h, sz: d });
    };
    // lớp trong: ngay sau dãy quầy, mái nhô trên mái quầy
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.25;
      if (Math.abs(Math.sin(a)) < 0.34 && Math.cos(a) > 0) continue;   // chừa phía trước để vào chợ
      const r = rnd(12.5, 14.5);
      addHouse(Math.cos(a) * r, Math.sin(a) * r * 0.85 - 1.6, a + Math.PI / 2, 1, rnd(3.4, 4.2));
    }
    // lớp kế: xếp đặc hơn, cao hơn
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.1;
      const r = rnd(17, 21);
      addHouse(Math.cos(a) * r, Math.sin(a) * r * 0.85 - 2.0, a + Math.PI / 2, 1.15, rnd(4.0, 5.0));
    }
    // phía sau camera tổng (z > 11) — khung hình khi xoay 180° không lộ đồng
    for (let i = 0; i < 8; i++) {
      const hx = -10 + i * 2.9 + rnd(-0.5, 0.5), hz = rnd(12.5, 18);
      const hsx = rnd(2.2, 3.2), hsy = rnd(2.8, 3.8), hsz = rnd(2.1, 2.9);
      houses.push({ x: hx, z: hz, ry: Math.PI + rnd(-0.3, 0.3), sx: hsx, sy: hsy, sz: hsz });
      houseBoxes.push({ x0: hx - hsx / 2, x1: hx + hsx / 2, z0: hz - hsz / 2, z1: hz + hsz / 2, h: hsy });
      const rr3 = { x: hx, z: hz, ry: Math.PI + Math.PI / 4, sx: rnd(3.2, 4.6), sy: rnd(2.0, 2.6), sz: rnd(3.0, 4.2) };
      (i % 2 ? roofs2 : roofs).push(rr3);
      wins.push({ x: hx, z: hz, ry: Math.PI, sx: 2.7, sy: 3.3, sz: 2.5 });
    }
    // vòng GẦN (8–12 m): nhà thấp ≤2.5 m chỉ ở 2 bên hông + sau lưng camera,
    // chừa hành lang giữa (|x|<5.5) cho khung nhìn tổng và đường vào chợ
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.18;
      const r = rnd(8, 12);
      const hx = Math.cos(a) * r, hz = Math.sin(a) * r * 0.92 - 0.6;
      if (Math.abs(hx) < 5.5) continue;                    // chừa hành lang giữa
      const hh = rnd(1.8, 2.5);                            // ≤2.5 m: dưới tầm mắt camera, không chắn
      const hsx = rnd(2.0, 2.8), hsz = rnd(1.8, 2.4);
      houses.push({ x: hx, z: hz, ry: a + Math.PI / 2 + rnd(-0.2, 0.2), sx: hsx, sy: hh, sz: hsz });
      houseBoxes.push({ x0: hx - hsx / 2, x1: hx + hsx / 2, z0: hz - hsz / 2, z1: hz + hsz / 2, h: hh });
      roofs.push({ x: hx, z: hz, ry: a + Math.PI / 2 + Math.PI / 4, sx: rnd(3.0, 4.2), sy: hh * 0.7, sz: rnd(2.7, 3.6) });
      wins.push({ x: hx, z: hz, ry: a + Math.PI / 2, sx: 2.4, sy: hh, sz: 2.1 });
    }
    // --- lớp GIỮA (22–45 m): box + mái chóp, không cửa chi tiết, cửa sổ = điểm sáng ---
    for (let ring = 0; ring < 3; ring++) {
      const n = 20;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.11 + rnd(-0.05, 0.05);
        const r = ring === 0 ? rnd(22, 29) : ring === 1 ? rnd(30, 37) : rnd(38, 45);
        const hx = Math.cos(a) * r, hz = Math.sin(a) * r * 0.9 - 2.2;
        if (hz > 9) continue;                 // không chắn trước camera
        const hh = rnd(3.4, 5.2) + ring * 0.4;
        midH.push({ x: hx, z: hz, ry: a + Math.PI / 2 + rnd(-0.35, 0.35), sx: rnd(2.3, 3.6), sy: hh, sz: rnd(2.2, 3.3) });
        if (Math.random() < 0.55) glowPts.push([hx + Math.cos(a) * 1.2, hh * 0.55, hz + Math.sin(a) * 1.2]);
      }
    }
    // --- lớp XA (46–90 m): chỉ silhouette mái, sương + điểm sáng thưa ---
    for (let ring = 0; ring < 3; ring++) {
      const n = 26;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.09 + rnd(-0.04, 0.04);
        const r = ring === 0 ? rnd(46, 58) : ring === 1 ? rnd(60, 74) : rnd(76, 90);
        const hx = Math.cos(a) * r, hz = Math.sin(a) * r * 0.9 - 2.4;
        if (hz > 20) continue;
        const hh = rnd(4.2, 7.0) + ring * 0.8;
        farH.push({ x: hx, z: hz, ry: a + Math.PI / 2 + rnd(-0.4, 0.4), sx: rnd(2.6, 4.4), sy: hh, sz: rnd(2.6, 4.0) });
        if (Math.random() < 0.34) glowPts.push([hx + Math.cos(a) * 1.5, hh * 0.55, hz + Math.sin(a) * 1.5]);
      }
    }
    const mkInst = function (list, geo, mat, place) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(function (it, i) { place(it, i); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
      scene.add(im); props.push(im); geos.push(geo); return im;
    };
    const placeWall = function (it) {
      dummy.position.set(it.x, it.sy / 2, it.z); dummy.rotation.set(0, it.ry, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
    };
    const walls = new THREE.InstancedMesh(wallG, wallM, houses.length);
    const walls2 = new THREE.InstancedMesh(wallG, wallM2, houses.length);
    // 1 mesh 2 màu: tách theo danh sách (mỗi căn vào 1 trong 2)
    walls.count = 0; walls2.count = 0;
    const A = [], B = [];
    houses.forEach(function (h, i) { (i % 3 === 0 ? B : A).push(h); });
    walls.count = A.length; A.forEach(function (it, i) { placeWall(it); dummy.updateMatrix(); walls.setMatrixAt(i, dummy.matrix); });
    walls2.count = B.length; B.forEach(function (it, i) { placeWall(it); dummy.updateMatrix(); walls2.setMatrixAt(i, dummy.matrix); });
    [walls, walls2].forEach(function (o, wi) { o.instanceMatrix.needsUpdate = true; scene.add(o); props.push(o); groundIt('house-walls-' + wi, o); });

    const placeRoof = function (it) {
      dummy.position.set(it.x, it.sy * 0.5 + it.sy, it.z); dummy.rotation.set(0, it.ry, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
    };
    [roofs, roofs2].forEach(function (list, k) {
      const im = new THREE.InstancedMesh(roofG, k ? roofM2 : roofM, list.length);
      list.forEach(function (it, i) { placeRoof(it); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
      scene.add(im); props.push(im); geos.push(roofG);
    });
    // cửa sổ ấm: 2–4 ô/nhà dán đúng mặt tường hướng tâm chợ (z = nửa sâu + 0.012),
    // 1/4 nhà để tối cho đa dạng; 1 InstancedMesh, 1 draw call
    const winSpots = [];
    wins.forEach(function (it, hi) {
      if (hi % 4 === 3) return;                            // nhà tối
      const dx = -it.x, dz = -it.z, len = Math.hypot(dx, dz) || 1;
      const nx = dx / len, nz = dz / len;                  // pháp tuyến mặt tường
      const tx = -nz, tz = nx;                             // trục ngang tường
      const faceY = Math.atan2(nx, nz);
      // tìm nhà tương ứng để lấy bề rộng thật
      const h = houses.find(function (q) { return q.x === it.x && q.z === it.z; }) || { sx: 2.4, sy: 2.6, sz: 2.2 };
      const half = (Math.abs(nx) > Math.abs(nz) ? h.sx : h.sz) / 2 + 0.012;
      const n = 2 + ((hi * 7) % 3);                        // 2–4 ô
      for (let k = 0; k < n; k++) {
        const off = (k - (n - 1) / 2) * 0.55;
        winSpots.push([
          it.x + nx * half + tx * off,                     // trên mặt tường
          Math.min(1.5 + (k % 2) * 0.42, h.sy - 0.32),     // nhà thấp: cửa hạ xuống cho nằm trong tường
          it.z + nz * half + tz * off,
          faceY,
        ]);
      }
    });
    // mặt ngoài cũng có cửa sổ (camera đứng ngoài vòng nhà vẫn thấy nhà sáng đèn)
    wins.forEach(function (it, hi) {
      if (hi % 4 === 3) return;
      const dx = -it.x, dz = -it.z, len = Math.hypot(dx, dz) || 1;
      const nx = dx / len, nz = dz / len;
      const tx = -nz, tz = nx;
      const faceY = Math.atan2(-nx, -nz);
      const h = houses.find(function (q) { return q.x === it.x && q.z === it.z; }) || { sx: 2.4, sy: 2.6, sz: 2.2 };
      const half = (Math.abs(nx) > Math.abs(nz) ? h.sx : h.sz) / 2 + 0.012;
      const n = 2 + ((hi * 7) % 3);
      for (let k = 0; k < n; k++) {
        const off = (k - (n - 1) / 2) * 0.55;
        winSpots.push([it.x - nx * half + tx * off, Math.min(1.5 + (k % 2) * 0.42, h.sy - 0.32), it.z - nz * half + tz * off, faceY]);
      }
    });
    const wim = new THREE.InstancedMesh(winG, winM, winSpots.length);
    winSpots.forEach(function (q, i) {
      dummy.position.set(q[0], q[1], q[2]);
      dummy.rotation.set(0, q[3], 0); dummy.scale.set(1, 1, 1);
      dummy.updateMatrix(); wim.setMatrixAt(i, dummy.matrix);
    });
    scene.add(wim); props.push(wim); geos.push(winG); mats.push(wallM, wallM2, roofM, roofM2, winM);

    // --- lớp giữa + xa: cùng geometry, thêm 4 InstancedMesh + 1 Points ---
    const placeBox = function (it) {
      dummy.position.set(it.x, it.sy / 2, it.z); dummy.rotation.set(0, it.ry, 0);
      dummy.scale.set(it.sx, it.sy, it.sz); dummy.updateMatrix();
    };
    const placeRoof2 = function (it) {
      dummy.position.set(it.x, it.sy * 1.5, it.z); dummy.rotation.set(0, it.ry + Math.PI / 4, 0);
      dummy.scale.set(it.sx * 1.5, it.sy * 0.7, it.sz * 1.5); dummy.updateMatrix();
    };
    const mkList = function (list, geo, mat, place) {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(function (it, i) { place(it); im.setMatrixAt(i, dummy.matrix); });
      scene.add(im); props.push(im); geos.push(geo); mats.push(mat);
    };
    const midWallM = S(null, null, { color: 0xb08a62, emissive: 0x241a10 });
    const midWallM2 = S(null, null, { color: 0xa2774e, emissive: 0x20150c });
    mkList(midH.filter(function (_, i) { return i % 2; }), wallG, midWallM, placeBox);
    mkList(midH.filter(function (_, i) { return !(i % 2); }), wallG, midWallM2, placeBox);
    mkList(midH, roofG, roofM, placeRoof2);
    // xa: silhouette tối, không đổ bóng, không phản sáng — sương làm mờ là đủ
    const farWallM = S(null, null, { color: 0x5a4048, emissive: 0x1a1418 });
    const farRoofM = S(null, null, { color: 0x4a3438, emissive: 0x140f12 });
    mkList(farH, wallG, farWallM, placeBox); mkList(farH, roofG, farRoofM, placeRoof2);
    // cửa sổ sáng rải đều mọi lớp → làng sống
    if (glowPts.length) {
      const gp2 = new Float32Array(glowPts.length * 3);
      glowPts.forEach(function (p, i) { gp2[i * 3] = p[0]; gp2[i * 3 + 1] = p[1]; gp2[i * 3 + 2] = p[2]; });
      const gg2 = new THREE.BufferGeometry();
      gg2.setAttribute('position', new THREE.BufferAttribute(gp2, 3));
      const gm2 = new THREE.PointsMaterial({ map: softDot('255,196,120'), size: 0.55, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffb060 });
      const pts = new THREE.Points(gg2, gm2); scene.add(pts); props.push(pts); geos.push(gg2); mats.push(gm2);
    }

    // --- cổng làng 2 trụ + mái, phía vào chợ (nam), ngoài tầm camera tổng ---
    const gateM = S(TX.woodMap, TX.normalWood, { color: 0x9a7a4a });
    [-1, 1].forEach(function (sd) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.0, 0.34), gateM);
      pil.position.set(sd * 1.9, 1.5, 13.6); add(pil);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 0.34), gateM);
    lintel.position.set(0, 3.15, 13.6); add(lintel);
    const gateRoof = new THREE.Mesh(new THREE.ConeGeometry(2.9, 0.75, 4), roofM2);
    gateRoof.position.set(0, 3.75, 13.6); gateRoof.rotation.y = Math.PI / 4; add(gateRoof);
    // tấm biển "LÀNG" trên cổng
    const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.5),
      new THREE.MeshBasicMaterial({ map: texOf(canvasOf(128, 34, function (g, w, h) {
        g.fillStyle = '#7a2b1c'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#f2d9a4'; g.font = 'bold 22px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('ĐÌNH LÀNG', w / 2, h / 2 + 1);
      })) }));
    gateSign.position.set(0, 2.62, 13.42); gateSign.rotation.y = Math.PI; add(gateSign);

    // --- cây đa to giữa làng (góc chợ), vài cây cau + bụi tre quanh rìa ---
    const figTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 4.2, 8), M.woodDark);
    figTrunk.position.set(-7.2, 2.1, -5.6); add(figTrunk); groundIt('fig-trunk', figTrunk);
    const figLeafM = S(TX.leafMap, TX.normalLeaf, { color: 0x6e9a52, emissive: 0x101a08 });
    [[0, 4.6, 0, 1.9], [-0.9, 3.9, 0.6, 1.2], [0.9, 4.1, -0.4, 1.25], [0.2, 5.4, 0.3, 1.35]].forEach(function (q) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(q[3], 1), figLeafM);
      c.position.set(-7.2 + q[0], q[1], -5.6 + q[2]); c.scale.set(1.4, 0.85, 1.4);
      c.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); add(c);
    });
    // cau: thân mảnh cao + tán lá xoè (lưu vị trí trước — 2 vòng lặp rnd riêng sẽ lệch thân/tán)
    const arecaG = new THREE.CylinderGeometry(0.05, 0.075, 4.6, 5);
    const arecaM = S(TX.bambooMap, TX.normalBamboo, { color: 0xb8a878 });
    const arecaPts = [];
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.15 + (i / 6) * Math.PI * 1.4;
      const r = rnd(11, 14.5);
      arecaPts.push({ x: Math.cos(a) * r, z: Math.sin(a) * r * 0.9 - 1.6, s: rnd(0.9, 1.25), r: rnd(-0.04, 0.04), y: rnd(0, 3) });
    }
    const areca = new THREE.InstancedMesh(arecaG, arecaM, arecaPts.length);
    arecaPts.forEach(function (p, i) {
      dummy.position.set(p.x, 2.3 * p.s, p.z);   // tâm = nửa cao → đáy chạm đất
      dummy.rotation.set(p.r, p.y, p.r);
      dummy.scale.set(1, p.s, 1);
      dummy.updateMatrix(); areca.setMatrixAt(i, dummy.matrix);
    });
    scene.add(areca); props.push(areca); geos.push(arecaG); mats.push(arecaM); groundIt('areca', areca);
    const arecaCrownM = S(TX.leafMap, TX.normalLeaf, { color: 0x86b060, emissive: 0x121e08 });
    arecaPts.forEach(function (p, i) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), arecaCrownM);
      c.position.set(p.x, 4.6 * p.s - 0.06, p.z);   // đỉnh thân thật (4.6·s) — trước đây 2.3+2.7s lệch 0.4s
      c.scale.set(1.5, 0.5, 1.5); c.rotation.set(rnd(0, 3), p.y, rnd(0, 3));
      add(c);
    });
    // bụi tre lấp khe giữa các nhà
    const clumpG = new THREE.IcosahedronGeometry(1.0, 1);
    const clumpM = S(TX.leafMap, TX.normalLeaf, { color: 0x6a8c4a, emissive: 0x0e1806 });
    const clumps = new THREE.InstancedMesh(clumpG, clumpM, 16);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.3;
      const r = rnd(16, 21);
      dummy.position.set(Math.cos(a) * r, rnd(1.6, 2.8), Math.sin(a) * r * 0.85 - 1.8);
      dummy.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
      const s2 = rnd(0.9, 1.6); dummy.scale.set(s2 * 1.3, s2 * 1.5, s2 * 1.3);
      dummy.updateMatrix(); clumps.setMatrixAt(i, dummy.matrix);
    }
    scene.add(clumps); props.push(clumps); geos.push(clumpG); mats.push(clumpM, figLeafM, arecaCrownM); groundIt('clumps', clumps);

    // --- lấp sân trước chợ (6–12 m): chõng tre, chum vại, đụn rơm, chậu cảnh, xe bò ---
    // thấp, không che khung nhìn; 1 InstancedMesh mỗi loại
    const strawM = S(null, null, { color: 0xc8a25a, emissive: 0x241a08 });
    const plankM = S(TX.woodMap, TX.normalWood, { color: 0xa08458 });
    const benchG = new THREE.BoxGeometry(0.9, 0.06, 0.32);
    const stoolG = new THREE.BoxGeometry(0.26, 0.08, 0.26);
    const jarG2 = new THREE.CylinderGeometry(0.16, 0.2, 0.42, 8);
    const strawG = new THREE.ConeGeometry(0.75, 1.05, 9);
    const potG = new THREE.CylinderGeometry(0.16, 0.12, 0.26, 8);
    const spots3 = [];
    for (let i = 0; i < 40; i++) {
      const a = rnd(0, 6.283), r = rnd(4.4, 11.5);
      const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9 + 1.2;
      if (Math.abs(x) < 1.9 && z < 8 && z > 0) continue;      // chừa lối giữa
      spots3.push({ x: x, z: z, t: (Math.random() * 5) | 0, ry: rnd(0, 3.14), s: rnd(0.8, 1.25) });
    }
    const KINDS = [[benchG, plankM], [stoolG, plankM], [jarG2, M.clay], [strawG, strawM], [potG, M.clay]];
    KINDS.forEach(function (kd, k) {
      const list = spots3.filter(function (q) { return q.t === k; });
      if (!list.length) return;
      const im = new THREE.InstancedMesh(kd[0], kd[1], list.length);
      list.forEach(function (q, i) {
        dummy.position.set(q.x, kd[0] === strawG ? 0.52 * q.s : (kd[0] === jarG2 ? 0.21 * q.s : 0.06), q.z);
        dummy.rotation.set(0, q.ry, 0); dummy.scale.setScalar(q.s);
        dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      });
      scene.add(im); props.push(im); geos.push(kd[0]); mats.push(kd[1]); groundIt('prop-' + k, im);
    });
    // chậu quất cảnh nhỏ (màu cam, tự phát sáng nhẹ) rải sân
    const quatG = new THREE.SphereGeometry(0.19, 7, 5);
    const quatM = S(null, null, { color: 0xd8662c, emissive: 0x3a1404 });
    const quats = new THREE.InstancedMesh(quatG, quatM, 10);
    for (let i = 0; i < 10; i++) {
      const a = rnd(0, 6.283), r = rnd(3.2, 7.5);
      dummy.position.set(Math.cos(a) * r, 0.24, Math.sin(a) * r * 0.85 + 0.6);
      dummy.rotation.set(0, rnd(0, 3), 0); dummy.scale.set(1, rnd(1, 1.5), 1);
      dummy.updateMatrix(); quats.setMatrixAt(i, dummy.matrix);
    }
    scene.add(quats); props.push(quats); geos.push(quatG); mats.push(quatM); groundIt('quat', quats);
  }

  /* ---------- đông người tấp nập: 4 bảng màu × 2 dáng, InstancedMesh ---------- */
  // 1 geometry/kiểu (đã nướng vertex color) → cả chợ chỉ thêm 8 draw call.
  // Không rig: người đi trượt theo vòng nhỏ + nhún + xoay mặt theo hướng đi.
  const crowd = [];
  const NPC_AUDIT = { agents: [] };   // audit: vị trí NPC để check xuyên quầy / hướng đi
  {
    const PALS = [
      { shirt: 0xb5482e, pants: 0x2e2a3c, hair: 0x241a16, skin: 0xe8bd97 },   // áo dài đỏ
      { shirt: 0x2f6a72, pants: 0x33302e, hair: 0x1e1a16, skin: 0xf0c8a0 },   // áo len xanh
      { shirt: 0x7a5a9b, pants: 0x3a3444, hair: 0x2b201a, skin: 0xe4b48a },   // áo bà ba tím
      { shirt: 0xd8a03a, pants: 0x4a3630, hair: 0x2a1c16, skin: 0xf6d0aa },   // áo vàng
    ];
    // người lớn cao ~1.7 m như NPC đứng quán: chân dài ra, đầu chibi giữ cỡ cũ (không phình)
    const CH = 1.8;
    const HR = 0.24;   // bán kính đầu: chibi vừa, không phình như bóng bay khi thân cao lên
    function crowdGeo(c, walk) {
      const k = NPC_H.kit();
      const hipY = CH * 0.44, bodyH = CH * 0.31, headR = HR, shoulderY = hipY + bodyH;
      const sw = walk ? 0.075 : 0;
      [-1, 1].forEach(function (sd) {
        const z0 = sd * sw * CH;
        k.add(new THREE.CapsuleGeometry(CH * 0.05, hipY * 0.8, 1, 4), c.pants, sd * CH * 0.055, hipY * 0.5, z0);
        k.add(new THREE.SphereGeometry(CH * 0.05, 5, 3), 0x3a2a1c, sd * CH * 0.055, CH * 0.028, z0 + CH * 0.02, 0, 0, 0, 1, 0.55, 1.3);
        k.add(new THREE.CapsuleGeometry(CH * 0.035, bodyH * 0.55, 1, 4), c.shirt, sd * CH * 0.11, shoulderY - bodyH * 0.34, -z0 + 0.004, 0, 0, -sd * 0.16);
      });
      k.add(new THREE.CapsuleGeometry(CH * 0.09, bodyH * 0.62, 1, 6), c.shirt, 0, hipY + bodyH * 0.52, 0, 0, 0, 0, 1, 1, 0.9);
      k.add(new THREE.SphereGeometry(CH * 0.09, 6, 4), c.shirt, 0, shoulderY, 0, 0, 0, 0, 1, 0.72, 0.9);
      const hy = shoulderY + headR * 0.72;
      k.add(new THREE.SphereGeometry(headR, 6, 5), c.skin, 0, hy, 0, 0, 0, 0, 1, 0.95, 0.98);
      k.add(new THREE.SphereGeometry(headR * 1.04, 6, 4, 0, 6.2832, 0, 1.9), c.hair, 0, hy + headR * 0.03, -headR * 0.06);
      [-1, 1].forEach(function (sd) {
        k.add(new THREE.SphereGeometry(headR * 0.13, 4, 3), 0x14100e, sd * headR * 0.34, hy + headR * 0.02, headR * 0.9, 0, 0, 0, 1, 1.25, 0.5);
      });
      return NPC_H.merge(k.list).geometry;
    }
    // --- thêm 2 dáng: chạm hàng (1 tay giơ) + gánh hàng (đòn gánh 2 thúng) ---
    function reachGeo(c) {
      const k = NPC_H.kit();
      const hipY = CH * 0.44, bodyH = CH * 0.31, headR = HR, shoulderY = hipY + bodyH;
      [-1, 1].forEach(function (sd) {
        k.add(new THREE.CapsuleGeometry(CH * 0.05, hipY * 0.8, 1, 4), c.pants, sd * CH * 0.055, hipY * 0.5, 0);
        k.add(new THREE.SphereGeometry(CH * 0.05, 5, 3), 0x3a2a1c, sd * CH * 0.055, CH * 0.028, CH * 0.02, 0, 0, 0, 1, 0.55, 1.3);
      });
      k.add(new THREE.CapsuleGeometry(CH * 0.09, bodyH * 0.62, 1, 6), c.shirt, 0, hipY + bodyH * 0.52, 0, 0, 0, 0, 1, 1, 0.9);
      k.add(new THREE.SphereGeometry(CH * 0.09, 6, 4), c.shirt, 0, shoulderY, 0, 0, 0, 0, 1, 0.72, 0.9);
      // tay trái buông, tay phải giơ chạm hàng
      k.add(new THREE.CapsuleGeometry(CH * 0.035, bodyH * 0.5, 1, 4), c.shirt, -CH * 0.11, shoulderY - bodyH * 0.34, 0.004, 0, 0, 0.16);
      k.add(new THREE.CapsuleGeometry(CH * 0.035, bodyH * 0.46, 1, 4), c.shirt, CH * 0.17, shoulderY - bodyH * 0.16, CH * 0.12, 1.1, 0, -0.5);
      const hy = shoulderY + headR * 0.72;
      k.add(new THREE.SphereGeometry(headR, 6, 5), c.skin, 0, hy, 0, 0, 0, 0, 1, 0.95, 0.98);
      k.add(new THREE.SphereGeometry(headR * 1.04, 6, 4, 0, 6.2832, 0, 1.9), c.hair, 0, hy + headR * 0.03, -headR * 0.06);
      [-1, 1].forEach(function (sd) {
        k.add(new THREE.SphereGeometry(headR * 0.13, 4, 3), 0x14100e, sd * headR * 0.34, hy + headR * 0.02, headR * 0.9, 0, 0, 0, 1, 1.25, 0.5);
      });
      return NPC_H.merge(k.list).geometry;
    }
    function porterGeo(c) {
      const k = NPC_H.kit();
      const hipY = CH * 0.44, bodyH = CH * 0.31, headR = HR, shoulderY = hipY + bodyH;
      [-1, 1].forEach(function (sd) {
        k.add(new THREE.CapsuleGeometry(CH * 0.05, hipY * 0.8, 1, 4), c.pants, sd * CH * 0.055, hipY * 0.5, 0);
        k.add(new THREE.SphereGeometry(CH * 0.05, 5, 3), 0x3a2a1c, sd * CH * 0.055, CH * 0.028, CH * 0.02, 0, 0, 0, 1, 0.55, 1.3);
      });
      k.add(new THREE.CapsuleGeometry(CH * 0.09, bodyH * 0.62, 1, 6), c.shirt, 0, hipY + bodyH * 0.52, 0, 0, 0, 0, 1, 1, 0.9);
      k.add(new THREE.SphereGeometry(CH * 0.09, 6, 4), c.shirt, 0, shoulderY, 0, 0, 0, 0, 1, 0.72, 0.9);
      const hy = shoulderY + headR * 0.72;
      k.add(new THREE.SphereGeometry(headR, 6, 5), c.skin, 0, hy, 0, 0, 0, 0, 1, 0.95, 0.98);
      k.add(new THREE.SphereGeometry(headR * 1.04, 6, 4, 0, 6.2832, 0, 1.9), c.hair, 0, hy + headR * 0.03, -headR * 0.06);
      [-1, 1].forEach(function (sd) {
        k.add(new THREE.SphereGeometry(headR * 0.13, 4, 3), 0x14100e, sd * headR * 0.34, hy + headR * 0.02, headR * 0.9, 0, 0, 0, 1, 1.25, 0.5);
      });
      // đòn gánh ngang vai + 2 thúng treo
      k.add(new THREE.CylinderGeometry(0.016, 0.016, 1.5, 4), 0x8a6a3a, 0, shoulderY + 0.06, 0, 0, 0, Math.PI / 2);
      [-1, 1].forEach(function (sd) {
        k.add(new THREE.CylinderGeometry(0.004, 0.004, 0.34, 3), 0x6a4a2a, sd * 0.62, shoulderY - 0.1, 0);
        k.add(new THREE.CylinderGeometry(0.17, 0.13, 0.2, 6), 0xa8844a, sd * 0.62, shoulderY - 0.3, 0);
      });
      return NPC_H.merge(k.list).geometry;
    }

    // --- NPC đa hành vi: túm tụm / tản mát / đi phố / trẻ chạy / gánh hàng ---
    const agents = [];
    // cao thân thực của geometry (đỉnh đầu ≈ 1.71 m ở CH=1.8) — audit dùng, không đoán
    const H_ADULT = 1.76;
    const addAgent = function (pose, kind, opt) {
      agents.push({ pose: pose, kind: kind, pal: (Math.random() * PALS.length) | 0, o: opt, h: H_ADULT * (opt.sc || 1) });
    };
    // 1) túm tụm mua hàng ở 4 quầy: cụm 2–4 người quay vào quầy, có người giơ tay
    // cụm đứng NGOÀI chân quầy: tâm quầy + hướng ra tâm chợ * (nửa sâu + 0.75)
    [0, 2, 4, 5, 7].forEach(function (si) {
      const st = STALLS[si];
      const fx = Math.sin(st.ry), fz = Math.cos(st.ry);     // hướng mặt quầy (local +z)
      // đứng cách quầy ~1.9 m (d/2 + 1.9): đủ xa để thấy mặt hàng + bao, như người ngó hàng thật
      const bx = st.x + fx * (st.d / 2 + 1.9), bz = st.z + fz * (st.d / 2 + 1.9);
      const n = 2 + ((Math.random() * 2) | 0);   // 2–3 người/cụm (trước 2–4)
      const face = Math.atan2(-fx, -fz);         // quay mặt VÀO quầy
      for (let i = 0; i < n; i++) {
        const pose = i === 0 && Math.random() < 0.7 ? 'reach' : 'stand';
        // xếp hàng ngang, cách nhau 0.55 cho thoáng
        const sx = Math.cos(face), sz = -Math.sin(face);
        const off = (i - (n - 1) / 2) * 0.55;
        addAgent(pose, 'cluster', {
          x: bx + sx * off + rnd(-0.05, 0.05), z: bz + sz * off + rnd(-0.05, 0.05),
          ry: face + rnd(-0.35, 0.35), ph: rnd(0, 6.283), sc: rnd(0.94, 1.04), si: si,
        });
      }
    });
    // 2) đi dạo tản mát: mỗi người 1 path 3–4 điểm quanh sân, tốc độ khác nhau
    // clearOf: né quầy VÀ né bán kính 1.2 m quanh mỗi bao lì xì (NPC đứng chồng che mất bao)
    const LIXI_CLEAR = 0.9;
    const STALL_GAP = 0.7;   // người đi cũng không dán lưng vào quầy (vùng 2,5 m trước quầy thoáng)
    const clearOf = function (x, z, pad) {
      for (let k = 0; k < STALLS.length; k++) {
        const st = STALLS[k]; if (!st.w) continue;
        const dx = x - st.x, dz = z - st.z;
        const lx = dx * Math.cos(st.ry) - dz * Math.sin(st.ry), lz = dz * Math.cos(st.ry) + dx * Math.sin(st.ry);
        if (Math.abs(lx) < st.w / 2 + pad + STALL_GAP && Math.abs(lz) < st.d / 2 + pad + STALL_GAP) return false;
      }
      for (let k = 0; k < lixiSpots.length; k++) {
        if (Math.hypot(x - lixiSpots[k][0], z - lixiSpots[k][1]) < LIXI_CLEAR) return false;
      }
      return true;
    };
    const wp = function (xa, xb, za, zb, pad) {
      for (let k = 0; k < 6; k++) {
        const x = rnd(xa, xb), z = rnd(za, zb);
        if (clearOf(x, z, pad || 0.5)) return [x, z];
      }
      return null;
    };
    // điểm chắc chắn trống (dò lưới) — dùng làm waypoint dự phòng, không bao giờ rơi vào quầy
    const safePt = function () {
      for (let k = 0; k < 200; k++) {
        const x = rnd(-5, 5), z = rnd(-4.2, 3.6);
        if (clearOf(x, z, 0.55)) return [x, z];
      }
      return [0, 2.8];
    };
    for (let i = 0; i < 14; i++) {
      const path = [];
      const n = 3 + ((Math.random() * 2) | 0);
      for (let k = 0; k < n; k++) { const p = wp(-4.6, 4.6, -3.8, 3.4); if (p) path.push(p); }
      addAgent('walk', 'wander', { path: path, sp: rnd(0.32, 0.62), ph: rnd(0, 6.283), sc: rnd(0.95, 1.04), pt: (Math.random() * n) | 0, mode: 'walk', mt: 0 });
    }
    // 3) đi khắp phố: path dài men vòng ngoài (bán kính 5.5–9.5), có cặp 2 người
    for (let i = 0; i < 10; i++) {
      const a0 = rnd(0, 6.283), dir = Math.random() < 0.5 ? 1 : -1;
      const path = [];
      for (let k = 0; k < 5; k++) {
        const a = a0 + dir * k * 0.9;
        const r = rnd(5.6, 9.2);
        const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8 - 1.4;
        if (clearOf(x, z, 0.6)) path.push([x, z]);   // vòng ngoài nhưng vẫn có quầy chìa ra: lọc
      }
      if (path.length < 2) { const p = wp(-4.6, 4.6, -3.8, 3.4); path.push(p || safePt()); }
      addAgent('walk', 'street', { path: path, sp: rnd(0.42, 0.66), ph: rnd(0, 6.283), sc: rnd(0.96, 1.04), pt: 0, mode: 'walk', mt: 0 });
    }
    // 4) trẻ con chạy: path ngắn, nhanh, đổi hướng liên tục
    for (let i = 0; i < 5; i++) {
      const path = [];
      for (let k = 0; k < 6; k++) { const p = wp(-3.6, 3.6, -2.6, 2.8, 0.45); if (p) path.push(p); }
      addAgent('walk', 'kid', { path: path, sp: rnd(1.1, 1.6), ph: rnd(0, 6.283), sc: rnd(0.62, 0.72), pt: 0, mode: 'walk', mt: 0 });
    }
    // 5) gánh hàng: đi chậm vòng ngoài
    for (let i = 0; i < 3; i++) {
      const a0 = rnd(0, 6.283);
      const path = [];
      for (let k = 0; k < 4; k++) {
        const a = a0 + k * 1.2;
        const x = Math.cos(a) * 4.2, z = Math.sin(a) * 3.2 - 1.2;
        if (clearOf(x, z, 0.55)) path.push([x, z]);   // bán kính 4.2 vẫn chạm chân quầy: lọc
      }
      if (path.length < 2) { const p = wp(-4.6, 4.6, -3.8, 3.4); path.push(p || safePt()); }
      addAgent('porter', 'porter', { path: path, sp: rnd(0.2, 0.3), ph: rnd(0, 6.283), sc: rnd(0.96, 1.04), pt: 0, mode: 'walk', mt: 0 });
    }

    // gom theo (bảng màu, dáng) → mỗi nhóm 1 InstancedMesh
    const groups = {};
    agents.forEach(function (ag, i) {
      const key = ag.pal + '_' + ag.pose;
      (groups[key] = groups[key] || { pal: ag.pal, pose: ag.pose, list: [] }).list.push(i);
    });
    Object.keys(groups).forEach(function (key) {
      const g = groups[key];
      const geo = g.pose === 'reach' ? reachGeo(PALS[g.pal])
        : g.pose === 'porter' ? porterGeo(PALS[g.pal])
        : crowdGeo(PALS[g.pal], g.pose === 'walk');
      const im = new THREE.InstancedMesh(geo, NPC_H.mat, g.list.length);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      g.list.forEach(function (ai, k) { agents[ai].mesh = im; agents[ai].idx = k; });
      scene.add(im); props.push(im); geos.push(geo);
      crowd.push({ im: im });
    });

    NPC_AUDIT.agents = agents;
    // state machine nhẹ: walk → tới waypoint; đôi khi browse (đứng xem) rồi đi tiếp
    const _v2 = new THREE.Vector2();
    let slowFrame = 0;
    props.push({ update: function (t, dt) {
      slowFrame++;
      const farTick = slowFrame % 3 === 0;      // xa: cập nhật 20fps là đủ
      for (let i = 0; i < agents.length; i++) {
        const ag = agents[i], o = ag.o;
        if (ag.kind !== 'cluster' && o.x === undefined) {
          if (!o.path.length) { o.path.push(safePt()); }   // wp() lọc hết → chừa điểm chắc chắn trống
          o.pt = o.pt % o.path.length;                 // path ngắn hơn n dự kiến → pt có thể vượt
          const p0 = o.path[o.pt];
          o.x = p0[0] + rnd(-0.05, 0.05); o.z = p0[1] + rnd(-0.05, 0.05);
        }
        if (ag.kind === 'cluster') {
          // đứng quay vào quầy; đầu liếc; giơ tay thì nhấp nhô nhẹ
          // né bao lì xì: nếu lỡ đứng chồng lên bao thì đẩy ra ngoài (bán kính 1.1 m)
          let cx = o.x, cz = o.z;
          for (let k = 0; k < lixiSpots.length; k++) {
            const dxl = cx - lixiSpots[k][0], dzl = cz - lixiSpots[k][1];
            const dl = Math.hypot(dxl, dzl);
            if (dl > 0.001 && dl < 1.1) { cx = lixiSpots[k][0] + (dxl / dl) * 1.1; cz = lixiSpots[k][1] + (dzl / dl) * 1.1; }
          }
          dummy.position.set(cx + Math.sin(t * 0.6 + o.ph) * 0.02, 0, cz + Math.cos(t * 0.5 + o.ph) * 0.02);   // đứng yên: chân chạm đất
          dummy.rotation.set(0, o.ry + Math.sin(t * 0.45 + o.ph) * 0.22, 0);
          dummy.scale.setScalar(o.sc);
        } else {
          if (o.mode === 'browse') {
            o.mt -= dt || 0.016;
            if (o.mt <= 0) { o.mode = 'walk'; o.pt = (o.pt + 1) % o.path.length; }
            dummy.position.set(o.x, Math.sin(t * 1.3 + o.ph) * 0.012, o.z);
            dummy.rotation.set(0, o.ry + Math.sin(t * 0.5 + o.ph) * 0.3, 0);
            dummy.scale.setScalar(o.sc);
          } else {
            const p = o.path[o.pt];
            const dx = p[0] - o.x, dz = p[1] - o.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.12) {
              // tới điểm: 35% đứng xem hàng 2–6s, còn lại đi tiếp
              if (Math.random() < 0.35) { o.mode = 'browse'; o.mt = rnd(2, 6); o.ry = Math.atan2(-o.x, -o.z); }
              else o.pt = (o.pt + 1) % o.path.length;
            } else {
              const st = Math.min(d, o.sp * (dt || 0.016));
              const nx2 = o.x + (dx / d) * st, nz2 = o.z + (dz / d) * st;
              // đoạn nối 2 waypoint có thể cắt quầy/bao: gặp thì bỏ waypoint, đi tiếp — không xuyên
              if (clearOf(nx2, nz2, 0.45)) { o.x = nx2; o.z = nz2; o.ry = Math.atan2(dx, dz); }
              else o.pt = (o.pt + 1) % o.path.length;
            }
            const hop = ag.kind === 'kid' ? 0.06 : 0.025;
            dummy.position.set(o.x, Math.abs(Math.sin(t * (ag.kind === 'kid' ? 9 : 5) + o.ph)) * hop, o.z);
            dummy.rotation.set(0, o.ry, 0);
            dummy.scale.setScalar(o.sc);
          }
        }
        dummy.updateMatrix();
        // nhóm xa (> 40m) chỉ cập nhật cách frame — hiện chợ bán kính < 25m nên luôn gần
        ag.mesh.setMatrixAt(ag.idx, dummy.matrix);
      }
      for (let i = 0; i < crowd.length; i++) crowd[i].im.instanceMatrix.needsUpdate = true;
    } });
  }

  /* ---------- đèn ---------- */
  {
    const hemi = new THREE.HemisphereLight(0x6a5488, 0x4a3020, 1.55); scene.add(hemi);   // toon cần nền sáng hơn; ground ấm = hắt sáng đất
    const moon = new THREE.DirectionalLight(0xa9bde8, 0.55); moon.position.set(-8, 12, 7); scene.add(moon);
    // 2 PointLight ấm (đèn lồng) — không thêm nữa để giữ 60fps
    const l1 = new THREE.PointLight(0xffa050, 42, 18, 2.0); l1.position.set(-2.4, 2.7, 1.2); scene.add(l1);
    const l2 = new THREE.PointLight(0xffa050, 42, 18, 2.0); l2.position.set(2.4, 2.7, 1.2); scene.add(l2);
    // ánh lửa bếp nhấp nháy (PointLight thứ 3, bán kính nhỏ)
    const fire = new THREE.PointLight(0xff7a2a, 8, 4.5, 2.0); fire.position.set(-1.55, 0.7, 2.5); scene.add(fire);
    props.push({ update: function (t) { fire.intensity = 7 + Math.sin(t * 8.3) * 1.6 + Math.sin(t * 13.7) * 0.9; } });
    // rim light lạnh từ sau — tách silhouette NPC khỏi nền tối (không đổ bóng, rẻ)
    const rim = new THREE.DirectionalLight(0x9db6ee, 0.62);
    rim.position.set(-5, 4.2, -8); scene.add(rim);
    if (wantShadow) {
      // 1 đèn chính đổ bóng (desktop). Mobile: AO decal + vệt sáng lo bóng.
      const key = new THREE.DirectionalLight(0xffd9a8, 0.85);
      key.position.set(3.2, 7.5, 5.5);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -8; key.shadow.camera.right = 8;
      key.shadow.camera.top = 8; key.shadow.camera.bottom = -8;
      key.shadow.camera.near = 1; key.shadow.camera.far = 26;
      key.shadow.bias = -0.0016;
      scene.add(key);

      scene.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
      // sàn nhận bóng
      const catcher = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), new THREE.ShadowMaterial({ opacity: 0.34 }));
      catcher.rotation.x = -Math.PI / 2; catcher.position.y = 0.004; catcher.receiveShadow = true;
      scene.add(catcher); geos.push(catcher.geometry); mats.push(catcher.material);
    }
  }

  /* ---------- resize ---------- */
  const BASE_POS = new THREE.Vector3(0.2, 3.35, 9.6);
  const LOOK_AT = new THREE.Vector3(0, 0.95, -1.4);
  let camDist = 1;
  let ctl = null;   // OrbitControls, tạo sau (resize chạy trước)
  let touched = false;   // user đã tự xoay/zoom chưa (resize không được kéo camera về khung tổng)
  let fly = null;   // tween bay tới quán (resize đọc để biết đang bay)
  let camMode = 'overview';   // 'overview' | 'focus'
  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    const aspect = w / h;
    camera.aspect = aspect;
    // khung dọc: lùi camera theo tỷ lệ để giữ bề ngang cảnh
    const k = Math.max(1, Math.min(1.16, 1.3 / aspect));
    camDist = k;
    camera.fov = 50 + (k - 1) * 26;
    camera.updateProjectionMatrix();
    // OrbitControls đang giữ khung: chỉ kéo về khung dọc khi user chưa tự chỉnh góc nhìn
    if (!ctl || (!touched && camMode === 'overview' && !fly)) {
      camera.position.set(BASE_POS.x, BASE_POS.y * (1 + (k - 1) * 0.18), BASE_POS.z * k);
      camera.lookAt(LOOK_AT.x, LOOK_AT.y - (k - 1) * 0.95, LOOK_AT.z);
      if (ctl) { ctl.target.set(LOOK_AT.x, LOOK_AT.y - (k - 1) * 0.95, LOOK_AT.z); ctl.update(); }
    }
    renderer.setSize(w, h, false);
  }
  resize();
  let ro = null, onWin = null;
  if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(resize); ro.observe(host); }
  else { onWin = resize; window.addEventListener('resize', onWin); }

  /* ---------- camera fly vào quán (bezier + ease, không cắt) ---------- */
  const ease = function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const camHome = function () {
    const k = camDist;
    return {
      pos: new THREE.Vector3(BASE_POS.x, BASE_POS.y * (1 + (k - 1) * 0.18), BASE_POS.z * k),
      look: new THREE.Vector3(LOOK_AT.x, LOOK_AT.y - (k - 1) * 0.95, LOOK_AT.z),
    };
  };
  const _tmpLook = new THREE.Vector3();
  const _camPos = new THREE.Vector3();
  function startFly(toPos, toLook, dur) {
    touched = false;   // khung do code đặt → resize được phép áp lại khung dọc
    const from = { pos: camera.position.clone(), look: camera.userData.look ? camera.userData.look.clone() : camHome().look.clone() };
    const mid = from.pos.clone().add(toPos).multiplyScalar(0.5);
    // vòng cung: nâng nhẹ ở giữa để camera không xuyên mái
    mid.y = Math.max(from.pos.y, toPos.y) + 0.55;
    const lookMid = from.look.clone().add(toLook).multiplyScalar(0.5);
    fly = { t: 0, dur: dur || 1.15, p0: from.pos, p1: mid, p2: mid.clone(), p3: toPos.clone(),
      l0: from.look, l1: lookMid, l2: lookMid.clone(), l3: toLook.clone() };
  }
  // ---- điều khiển: OrbitControls cùng bộ tham số với Vùng Đất Báu Vật ----
  // damping khi xoay + zoom theo con trỏ + pinch mượt do Ba.js lo, không tự viết toán.
  if (!ctl) {
    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js');
      ctl = new mod.OrbitControls(camera, renderer.domElement);
      ctl.enableDamping = true; ctl.dampingFactor = 0.055;
      ctl.rotateSpeed = 0.55; ctl.zoomSpeed = 0.85;
      ctl.zoomToCursor = true;
      ctl.minDistance = 2.4; ctl.maxDistance = 15;
      ctl.minPolarAngle = 0.35; ctl.maxPolarAngle = Math.PI / 2.08;
      ctl.target.copy(camHome().look);
      ctl.addEventListener('start', function () { fly = null; touched = true; });   // user cầm lái thì bỏ tween
      resize();   // áp khung dọc (fov + vị trí) cho controls vừa tạo
    } catch (err) {
      console.warn('Không tải được OrbitControls — camera đứng yên', err);
    }
  }
  {
    const el = renderer.domElement;
    // chạm (không kéo) → hit test screen-space: vật gần nhất trong bán kính px
    let tapAt = null;
    function tapTest(e) {
      const r = el.getBoundingClientRect();
      const w = r.width || 1, h = r.height || 1;
      const x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 1e9;
      const v = new THREE.Vector3();
      for (let i = 0; i < taps.length; i++) {
        const t = taps[i];
        if (t.hidden) continue;
        v.copy(t.pos).project(camera);
        if (v.z > 1) continue;                          // sau camera
        const sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
        const d = Math.hypot(sx - x, sy - y);
        const rad = Math.max(24, t.px * Math.min(w, h));  // hitbox tối thiểu 24px mỗi bên
        if (d < rad && d < bd) { bd = d; best = t; }
      }
      return best;
    }
    // tap = pointerdown/up gần như không dời chuột (<6px); xoay/zoom để OrbitControls lo
    el.addEventListener('pointerdown', function (e) {
      tapAt = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
    });
    el.addEventListener('pointermove', function (e) {
      if (!tapAt) return;
      tapAt.moved += Math.abs(e.clientX - tapAt.x) + Math.abs(e.clientY - tapAt.y);
      tapAt.x = e.clientX; tapAt.y = e.clientY;
    });
    const stop = function (e) {
      if (tapAt && e.type === 'pointerup' && tapAt.moved < 6 && performance.now() - tapAt.t < 450) {
        const hit = tapTest(e);
        if (hit && typeof onTap === 'function') onTap(hit);
      }
      tapAt = null;
    };
    el.addEventListener('pointerup', stop);
    el.addEventListener('pointercancel', stop);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function bez(p0, p1, p2, p3, u, out) {
    const v = 1 - u;
    out.set(0, 0, 0);
    out.addScaledVector(p0, v * v * v);
    out.addScaledVector(p1, 3 * v * v * u);
    out.addScaledVector(p2, 3 * v * u * u);
    out.addScaledVector(p3, u * u * u);
    return out;
  }
  // API dùng cho UI: bay tới quán theo index của STALLS; -1 = về cảnh tổng.
  function flyTo(index, dur) {
    if (index === -1 || index === null || index === undefined) {
      const h = camHome(); camMode = 'overview';
      startFly(h.pos, h.look, dur || 1.15);
      return null;
    }
    const st = null;
    let hit = null;
    for (let i = 0; i < stallInfo.length; i++) if (stallInfo[i].index === index) hit = stallInfo[i];
    if (!hit) return null;
    camMode = 'focus';
    const pos = new THREE.Vector3(hit.focus[0], hit.focus[1], hit.focus[2]);
    const look = new THREE.Vector3(hit.look[0], hit.look[1], hit.look[2]);
    startFly(pos, look, dur || 1.15);
    return hit;
  }
  function stalls() { return stallInfo.map(function (v) { return { index: v.index, kind: v.kind, label: v.label, who: v.who }; }); }
  // debug: khung nhìn cận 1 NPC (dùng cho chụp ảnh duyệt)
  function npcView(index) {
    for (let i = 0; i < stallInfo.length; i++) {
      const v = stallInfo[i];
      if (v.index !== index) continue;
      v.fig.updateWorldMatrix(true, true);
      const bb = new THREE.Box3().setFromObject(v.fig);
      const c = bb.getCenter(new THREE.Vector3());
      const h = Math.max(0.5, bb.max.y - bb.min.y);
      const fwd = new THREE.Vector3(Math.sin(v.ry), 0, Math.cos(v.ry));
      const side = new THREE.Vector3(Math.cos(v.ry), 0, -Math.sin(v.ry));
      // đứng ngoài quầy, hơi chếch sang bên, ngang tầm ngực NPC
      const eye = bb.min.y + h * 0.82;
      // ngoài mép quầy (thúng/mâm đặt giữa quầy che mặt nếu đứng sát), hơi cao nhìn xuống
      const p = c.clone().addScaledVector(fwd, 1.5).addScaledVector(side, 0.3);
      p.y = eye + 0.3;
      return { target: [c.x, eye - 0.02, c.z], pos: [p.x, p.y, p.z] };
    }
    return null;
  }

  /* ---------- vòng lặp ---------- */
  const clock = new THREE.Clock();
  let elapsed = 0, running = true, raf = 0;
  function tick() {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    // khói cuộn (hạt nhỏ, xoáy theo độ cao)
    for (let s = 0; s < smokeSys.length; s++) {
      const sys = smokeSys[s], arr = sys.pts.geometry.attributes.position;
      for (let i = 0; i < arr.count; i++) {
        let y = arr.getY(i) + dt * sys.sp[i];
        if (y > sys.topY) y = sys.baseY;
        arr.setY(i, y);
        const swirl = (y - sys.baseY) * 0.35;
        arr.setX(i, sys.x + Math.sin(elapsed * 0.8 + sys.ph[i] + y) * (0.03 + swirl * 0.12));
        arr.setZ(i, sys.z + Math.cos(elapsed * 0.7 + sys.ph[i] * 0.7) * 0.04);
      }
      arr.needsUpdate = true;
    }
    // camera: đang bay tới quán, hoặc OrbitControls tự xoay/zoom (có damping) ở cảnh tổng
    if (fly) {
      fly.t += dt / fly.dur;
      const u = ease(Math.min(1, fly.t));
      bez(fly.p0, fly.p1, fly.p2, fly.p3, u, _camPos);
      bez(fly.l0, fly.l1, fly.l2, fly.l3, u, _tmpLook);
      camera.position.copy(_camPos);
      camera.lookAt(_tmpLook);
      camera.userData.look = _tmpLook.clone();
      if (fly.t >= 1) {
        // bay xong: OrbitControls nhận đúng khung đích, nếu không nó sẽ kéo camera về khung cũ
        if (ctl) { ctl.target.copy(fly.l3); ctl.update(); }
        fly = null;
      }
    } else if (ctl) {
      // giới hạn pan: không cho kéo target ra khỏi khu chợ
      ctl.target.x = Math.max(-7, Math.min(7, ctl.target.x));
      ctl.target.z = Math.max(-6, Math.min(8, ctl.target.z));
      ctl.target.y = Math.max(0.5, Math.min(4.0, ctl.target.y));
      ctl.update();
      camera.userData.look = ctl.target.clone();
    }
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p && typeof p.update === 'function') p.update(elapsed, dt);
    }
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(tick);

  /* ---------- API ---------- */
  return {
    scene: scene, camera: camera, renderer: renderer,
    info: function () { return renderer.info.render; },
    stalls: stalls,
    npcView: npcView,
    flyTo: flyTo,
    onTap: function (fn) { onTap = fn; },
    // UI gọi sau khi server ghi nhận: ẩn bao đã mở (ẩn instance + quầng sáng, tapTest bỏ qua)
    hideLixi: function (i) { const t = lixiTaps[i]; if (t && !t.hidden) t.hide(); },
    hideLixiClaimed: function (arr) {
      (arr || []).forEach(function (i) { const t = lixiTaps[i]; if (t && !t.hidden) t.hide(); });
    },
    // danh sách bao còn mở được (audit/UI)
    lixiOpen: function () { return lixiTaps.map(function (t) { return !t.hidden; }); },
    // self-check: mọi vật ĐỨNG TRÊN ĐẤT phải có đáy ≤ 0.06 (mặt đất phẳng y=0).
    // Chỉ duyệt danh sách đăng ký — đèn lồng/biển/mâm trên quầy cố ý treo.
    audit: function () {
      const bb = new THREE.Box3(), fail = [];
      grounded.forEach(function (g) {
        bb.setFromObject(g.obj);
        if (!isFinite(bb.min.y)) { fail.push({ name: g.name, minY: 'NaN' }); return; }
        if (bb.min.y > 0.06) fail.push({ name: g.name, minY: +bb.min.y.toFixed(2) });
      });
      // (2) NPC xuyên quầy: tâm quầy + nửa sâu + 0.45 (bán kính người)
      const npcInStall = [];
      NPC_AUDIT.agents.forEach(function (ag, i) {
        const o = ag.o;
        const x = ag.kind === 'cluster' ? o.x : o.x, z = ag.kind === 'cluster' ? o.z : o.z;
        if (x === undefined) return;
        for (let k = 0; k < stallInfo.length; k++) {
          const st = stallInfo[k];
          const dx = x - st.x, dz = z - st.z;
          // đổi về hệ quầy (ry) rồi so nửa kích thước
          const lx = dx * Math.cos(st.ry) - dz * Math.sin(st.ry), lz = dz * Math.cos(st.ry) + dx * Math.sin(st.ry);
          // bán kính thân ~0.2: người đứng SÁT mép quầy (mua hàng) không tính là xuyên
          if (Math.abs(lx) < st.w / 2 + 0.2 && Math.abs(lz) < st.d / 2 + 0.2) { npcInStall.push(i + ':' + st.kind + '@' + x.toFixed(1) + ',' + z.toFixed(1) + ':' + ag.kind); break; }        }
      });
      return { n: grounded.length, fail: fail.length, sample: fail.slice(0, 10), npcInStall: npcInStall.length, inStall: npcInStall.slice(0, 8) };
    },
    // self-check chất lượng NPC: quay mặt, tỉ lệ, bị che
    // (1) cluster phải quay vào quầy của mình (sai > 75°); (2) cao 1.6–1.8 m;
    // (3) không bị quầy/nhà che khi nhìn từ camera tổng (screen-space + raycast đơn giản).
    auditNpc: function () {
      const V = THREE.Vector3, res = { n: NPC_AUDIT.agents.length, facing: [], scale: [], occluded: [] };
      const rc = new THREE.Raycaster();
      const camPos = camera.position.clone();
      // quầy: dựng lại hộp bao từ STALLS (không raycast vào chính quầy mà NPC đứng bán)
      const stalls = stallInfo.map(function (s) { return { x: s.x, z: s.z, ry: s.ry, w: s.w, d: s.d }; });

      NPC_AUDIT.agents.forEach(function (ag, i) {
        const o = ag.o;
        // (1) cluster phải quay vào quầy: vector tới quầy so với hướng mặt (sin ry, cos ry)
        if (ag.kind === 'cluster' && typeof o.si === 'number') {
          const st = STALLS[o.si];
          const dx = st.x - o.x, dz = st.z - o.z, d = Math.hypot(dx, dz) || 1;
          const dot = (Math.sin(o.ry) * dx + Math.cos(o.ry) * dz) / d;
          if (dot < 0.26) res.facing.push({ i: i, dot: +dot.toFixed(2) });   // lệch > 75°
        }
        // (2) tỉ lệ: chiều cao thật đã tính lúc tạo agent (kid thấp hơn người lớn)
        const geoH = ag.h;
        if (ag.kind === 'kid') { if (geoH < 0.9 || geoH > 1.35) res.scale.push({ i: i, h: +geoH.toFixed(2), kid: 1 }); }
        else if (geoH < 1.55 || geoH > 1.85) res.scale.push({ i: i, h: +geoH.toFixed(2) });
        // (3) bị che: đoạn camera→ngực NPC có cắt hộp quầy/nhà nào không.
        // Quầy chỉ tính phần THÂN đặc (mặt hàng 0–0,9 m) — mái quầy cao hơn tầm ngực nên
        // người đứng sau quầy vẫn lộ đầu/vai; tính cả mái sẽ báo động sai.
        if (o.x === undefined) return;
        const ax = camPos.x, ay = camPos.y, az = camPos.z;
        const bx2 = o.x, by2 = 0.95, bz2 = o.z;
        const hitStall = stalls.some(function (s) {
          if (!s.w) return false;
          // đổi 2 đầu đoạn về hệ quầy rồi cắt hộp thân quầy
          const cs = Math.cos(s.ry), sn = Math.sin(s.ry);
          const lx = function (x, z) { const dx = x - s.x, dz = z - s.z; return dx * cs - dz * sn; };
          const lz = function (x, z) { const dx = x - s.x, dz = z - s.z; return dz * cs + dx * sn; };
          return segBox(lx(ax, az), ay, lz(ax, az), lx(bx2, bz2), by2, lz(bx2, bz2),
            -s.w / 2, s.w / 2, 0, 0.9, -s.d / 2, s.d / 2);
        }) || houseBoxes.some(function (h) {
          return segBox(ax, ay, az, bx2, by2, bz2, h.x0, h.x1, 0, h.h, h.z0, h.z1);
        });
        if (hitStall) res.occluded.push({ i: i, x: +o.x.toFixed(1), z: +o.z.toFixed(1) });
      });
      return {
        n: res.n,
        facingFail: res.facing.length,
        scaleFail: res.scale.length,
        occluded: res.occluded.length,
        sample: { facing: res.facing.slice(0, 5), scale: res.scale.slice(0, 5), occluded: res.occluded.slice(0, 5) },
      };
    },
    mode: function () { return camMode; },
    resetView: function () { flyTo(-1, 1.0); },
    // debug/chụp ảnh: đặt góc nhìn thay cho OrbitControls
    orbit: function (o) {
      const base = ctl ? ctl.target : LOOK_AT;
      const off = camera.position.clone().sub(base);
      const len = off.length() || 1;
      let theta = Math.atan2(off.x, off.z);
      let phi = Math.acos(Math.max(-1, Math.min(1, off.y / len)));
      let dist = len;
      let target = base.clone();
      if (o) {
        if (typeof o.theta === 'number') theta = o.theta;
        if (typeof o.phi === 'number') phi = Math.max(0.35, Math.min(Math.PI / 2.08, o.phi));
        if (typeof o.dist === 'number') dist = Math.max(0.5, o.dist);
        if (o.target) target = new THREE.Vector3(o.target[0], o.target[1], o.target[2]);
        camera.position.set(
          target.x + dist * Math.sin(phi) * Math.sin(theta),
          target.y + dist * Math.cos(phi),
          target.z + dist * Math.sin(phi) * Math.cos(theta)
        );
        camera.lookAt(target);
        camera.userData.look = target.clone();
        if (ctl) { ctl.target.copy(target); ctl.update(); }
        fly = null; camMode = 'focus';
      }
      return { theta: theta, phi: phi, dist: dist, target: target.toArray() };
    },
    dispose: function () {
      running = false; cancelAnimationFrame(raf);
      if (ctl) { try { ctl.dispose(); } catch (e) { /* cũ */ } ctl = null; }
      try { if (ro) ro.disconnect(); } catch (e) { /* cũ */ }
      if (onWin) window.removeEventListener('resize', onWin);
      scene.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        const m = o.material;
        if (m) (Array.isArray(m) ? m : [m]).forEach(function (x) {
          if (!x || typeof x.dispose !== 'function') return;   // vài prop gắn mã màu làm material
          if (x.map) x.map.dispose();
          if (x.normalMap) x.normalMap.dispose();
          x.dispose();
        });
      });
      scene.traverse(function (o) {
        if (o.isInstancedMesh) o.dispose();
        if (o.isSprite) { if (o.material && o.material.map) o.material.map.dispose(); if (o.material) o.material.dispose(); }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    },
  };
}








