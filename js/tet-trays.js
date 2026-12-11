// Mâm cỗ Tết 3D — 3 mâm. Cute, 60fps, chạy WebView Chrome cũ.
// Dùng: const g = renderTray(scene, 'tray-1'); g.position.x = 0;
// Không dùng ?. ?? dynamic import Array.at Object.fromEntries.
import * as THREE from 'three';

/* ---------------------------------- tiện ích ---------------------------------- */
function rnd(a, b) { return a + Math.random() * (b - a); }
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function lam(color, emissive, side) {
  return new THREE.MeshLambertMaterial({ color: color, emissive: emissive || 0x000000, side: side || THREE.FrontSide });
}
function put(p, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  m.rotation.set(rx || 0, ry || 0, rz || 0);
  m.scale.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz);
  p.add(m); return m;
}

/* lưới dùng chung — mọi món tái dùng, không cấp phát lặp */
const G = {
  sph: new THREE.SphereGeometry(1, 12, 9),
  sphLo: new THREE.SphereGeometry(1, 8, 6),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cylLo: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 8),
  tor: new THREE.TorusGeometry(1, 0.09, 6, 18),
  banana: new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.10, 0, 0.035), new THREE.Vector3(0, 0, -0.03), new THREE.Vector3(0.10, 0, 0.035)
  ), 12, 0.021, 7, false),
  ring: new THREE.RingGeometry(0.90, 1, 56),
  plane: new THREE.PlaneGeometry(1, 1),
};
G.bowl = (function () {
  const p = [new THREE.Vector2(0, 0), new THREE.Vector2(0.34, 0), new THREE.Vector2(0.40, 0.04)];
  for (let i = 1; i <= 9; i++) {
    const t = i / 9;
    p.push(new THREE.Vector2(0.40 + 0.60 * Math.sin(t * 1.45), 0.04 + 0.56 * t));
  }
  return new THREE.LatheGeometry(p, 18);
})();
G.jar = (function () {
  const p = [new THREE.Vector2(0, 0), new THREE.Vector2(0.30, 0), new THREE.Vector2(0.42, 0.10),
    new THREE.Vector2(0.46, 0.28), new THREE.Vector2(0.40, 0.46), new THREE.Vector2(0.30, 0.54),
    new THREE.Vector2(0.32, 0.60)];
  return new THREE.LatheGeometry(p, 16);
})();
G.cup = (function () {
  const p = [new THREE.Vector2(0, 0), new THREE.Vector2(0.22, 0), new THREE.Vector2(0.30, 0.24),
    new THREE.Vector2(0.27, 0.28)];
  return new THREE.LatheGeometry(p, 12);
})();

/* ---------------------------------- vật liệu ---------------------------------- */
const M = {
  // mâm
  ceramic: lam(0xf0e5cc), ceramicBlue: lam(0x3f6490), lacquer: lam(0x5e1410, 0x0e0201), lacquerRim: lam(0x43100c),
  brass: lam(0xd6b468, 0x201404), brassDark: lam(0x9a7a3c, 0x140c02), wood: lam(0x7a4a26),
  // bát đĩa
  bowl: lam(0xf3ede0, 0, THREE.DoubleSide), bowlRim: lam(0x3f6490),
  // lá / rau
  leaf: lam(0x3f7a34), leafDark: lam(0x2f5c27), leafBright: lam(0x5b9440),
  scallion: lam(0x6aa83e), herb: lam(0x4f8a3c),
  // món
  chicken: lam(0xf2cf8a, 0x201002), chickenDark: lam(0xd9ac62), comb: lam(0xc93a2c), beak: lam(0xe8912f),
  gio: lam(0xe8ad9c), gioRim: lam(0xcd8a78), cha: lam(0xa8622e), nem: lam(0xd08a3c), nemDark: lam(0xa9682a),
  jelly: new THREE.MeshLambertMaterial({ color: 0xefe6d2, transparent: true, opacity: 0.88 }),
  meat: lam(0x9a5a30), fat: lam(0xf2e4c4), egg: lam(0xf6eede), yolk: lam(0xf0b73c),
  broth: lam(0xe0b45c), brothOrange: lam(0xe08a34), brothPale: lam(0xefe0b8),
  bamboo: lam(0xd6c184), carrot: lam(0xea7a3a),
  xoiYellow: lam(0xf2c744), xoiRed: lam(0xcf3d2a, 0x2a0500), xoiGreen: lam(0xc6cf7a),
  banhTet: lam(0x3d6a2c), string: lam(0xe0c878), rice: lam(0xf6f0d8),
  caramel: lam(0x8a4a1c), clay: lam(0x8f4a30), clayRim: lam(0x6e3522),
  onion: lam(0xf4efe0), onionSkin: lam(0xd8c8a8),
  pomelo: lam(0xcfd05a), orange: lam(0xf29a2c), banana: lam(0xf2d24a), apple: lam(0xd23c2c),
  mango: lam(0xf2b01e), fruitLeaf: lam(0x3f7a34),
  candyA: lam(0xe04a5a), candyB: lam(0xf0c030), candyC: lam(0x4a9ad0), candyD: lam(0x8a5ab8),
  seed: lam(0x6a5a3a), sesame: lam(0xf0e0b0),
  incense: lam(0x8a3a2a), incenseTip: new THREE.MeshBasicMaterial({ color: 0xff6a2a }),
  flame: new THREE.MeshBasicMaterial({ color: 0xffc04a }),
  candle: lam(0xf6e8c8), sand: lam(0xd8c8a0),
  cupWhite: lam(0xf2ecdc, 0, THREE.DoubleSide), wine: lam(0xe0b050, 0x2a1a00),
  plate2: lam(0xf0e8d8),
};

/* mâm tròn + AO */
const aoTex = (function () {
  return canvasTex(128, 128, function (g, w, h) {
    const gr = g.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.5);
    gr.addColorStop(0, 'rgba(20,6,2,.55)');
    gr.addColorStop(0.6, 'rgba(30,10,4,.28)');
    gr.addColorStop(1, 'rgba(30,10,4,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
})();
const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false });

function trayBase(kind) {
  const g = new THREE.Group();
  const baseMat = kind === 'lacquer' ? M.lacquer : kind === 'brass' ? M.brass : M.ceramic;
  const rimMat = kind === 'lacquer' ? M.lacquerRim : kind === 'brass' ? M.brassDark : M.ceramicBlue;
  // bóng mềm
  const ao = new THREE.Mesh(G.plane, aoMat);
  ao.rotation.x = -Math.PI / 2; ao.position.y = 0.003; ao.scale.set(4.0, 4.0, 1);
  g.add(ao);
  // chân mâm
  put(g, G.cyl, M.wood, 0, 0.02, 0, 0, 0, 0, 0.50, 0.04, 0.50);
  // thân
  put(g, G.cyl, baseMat, 0, 0.075, 0, 0, 0, 0, 1.24, 0.09, 1.24);
  // vành men phẳng (RingGeometry, không phóng torus méo)
  put(g, G.ring, rimMat, 0, 0.1205, 0, -Math.PI / 2, 0, 0, 1.26, 1.26, 1);
  // hoa văn men: chấm xanh quanh mép
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * 6.2832;
    put(g, G.sphLo, rimMat, Math.cos(a) * 1.19, 0.122, Math.sin(a) * 1.19, 0, 0, 0, 0.016, 0.004, 0.016);
  }
  put(g, G.ring, rimMat, 0, 0.1204, 0, -Math.PI / 2, 0, 0, 0.12, 0.12, 1);
  if (kind === 'lacquer') { // quai mâm sơn son, không phải vàng
    for (let s = -1; s <= 1; s += 2) {
      put(g, G.tor, baseMat, s * 1.26, 0.085, 0, 0, 0, 0, 0.09, 0.09, 0.6);
    }
  }
  return g;
}

/* ------------------------------- món: hàm dựng -------------------------------- */
function plate(p, r, mat) {
  put(p, G.cyl, mat || M.plate2, 0, 0.018, 0, 0, 0, 0, r, 0.036, r);
  put(p, G.ring, M.ceramicBlue, 0, 0.0365, 0, -Math.PI / 2, 0, 0, r, r, 1);
  put(p, G.ring, M.plate2, 0, 0.0368, 0, -Math.PI / 2, 0, 0, r * 0.86, r * 0.86, 1);
}
function bowl(p, r, mat) {
  const m = put(p, G.bowl, mat || M.bowl, 0, 0, 0, 0, 0, 0, r, r, r);
  put(p, G.ring, M.bowlRim, 0, 0.60 * r, 0, -Math.PI / 2, 0, 0, 1.02 * r, 1.02 * r, 1);
  put(p, G.ring, mat || M.bowl, 0, 0.601 * r, 0, -Math.PI / 2, 0, 0, 0.90 * r, 0.90 * r, 1);
  return m;
}
let steamTex = null;
function steam(p, x, y, z, fx, n) {
  if (!steamTex) {
    steamTex = canvasTex(32, 32, function (g, w, h) {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,250,240,.9)');
      gr.addColorStop(1, 'rgba(255,250,240,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  }
  n = n || 7;
  const pos = new Float32Array(n * 3), ph = new Float32Array(n), sp = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = rnd(-0.04, 0.04);
    pos[i * 3 + 1] = rnd(0, 0.04);
    pos[i * 3 + 2] = rnd(-0.04, 0.04);
    ph[i] = Math.random(); sp[i] = rnd(0.25, 0.45);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ map: steamTex, size: 0.11, transparent: true, opacity: 0.22, depthWrite: false, color: 0xfff4e0 });
  const pts = new THREE.Points(geo, mat);
  pts.position.set(x, y, z);
  p.add(pts);
  fx.push(function (t) {
    const arr = geo.attributes.position;
    for (let i = 0; i < n; i++) {
      const k = (t * sp[i] + ph[i]) % 1;
      arr.setY(i, k * 0.34);
      arr.setX(i, Math.sin(t * 1.4 + ph[i] * 6.28) * 0.05);
    }
    arr.needsUpdate = true;
  });
}

function sprig(p, x, z, y, s) {
  for (let i = 0; i < 3; i++) {
    const a = rnd(0, 6.28);
    put(p, G.cone, i % 2 ? M.herb : M.leafBright, x + Math.cos(a) * 0.05, (y || 0.05) + 0.03, z + Math.sin(a) * 0.05,
      Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9, 0.035 * (s || 1), 0.14 * (s || 1), 0.035 * (s || 1));
  }
}

/* --- 9 món mâm 1 --- */
function banhChung() {
  const g = new THREE.Group();
  plate(g, 0.30);
  const box = put(g, G.box, M.banhTet, 0, 0.125, 0, 0, 0.2, 0, 0.30, 0.20, 0.30);
  // dây lạt 2 chiều + nút buộc
  for (let i = -1; i <= 1; i += 2) {
    put(g, G.box, M.string, i * 0.085, 0.127, 0, 0, 0.2, 0, 0.028, 0.212, 0.315);
    put(g, G.box, M.string, 0, 0.127, i * 0.085, 0, 0.2, 0, 0.315, 0.212, 0.028);
  }
  put(g, G.sphLo, M.string, 0.16, 0.20, 0.155, 0, 0, 0, 0.024, 0.02, 0.024);
  // mép lá xanh lộ
  put(g, G.box, M.leafDark, 0, 0.03, 0, 0, 0.2, 0, 0.33, 0.015, 0.33);
  sprig(g, 0.2, -0.18, 0.05, 0.8);
  return g;
}

function gaChicken(scale, upright) {
  const g = new THREE.Group();
  const c = new THREE.Group(); g.add(c);
  // thân thuôn, úp như gà luộc để ráo
  put(c, G.sph, M.chicken, 0, 0.115, -0.02, 0, 0, 0, 0.185, 0.125, 0.26);
  put(c, G.sph, M.chickenDark, 0, 0.07, -0.01, 0, 0, 0, 0.16, 0.075, 0.23);
  put(c, G.sph, M.chicken, 0, 0.14, -0.10, 0, 0, 0, 0.15, 0.10, 0.14);
  // cổ + đầu vươn lên phía trước (không dính thân)
  const hy = upright ? 0.40 : 0.33;
  const hz = 0.24;
  put(c, G.cyl, M.chicken, 0, hy - 0.10, hz - 0.06, -0.38, 0, 0, 0.055, 0.20, 0.055);
  put(c, G.sph, M.chicken, 0, hy, hz + 0.02, 0, 0, 0, 0.080, 0.078, 0.086);
  // mào đỏ, mỏ, mắt
  put(c, G.sph, M.comb, 0, hy + 0.066, hz + 0.015, 0, 0, 0, 0.026, 0.036, 0.062);
  put(c, G.sph, M.comb, 0, hy + 0.055, hz + 0.05, 0, 0, 0, 0.020, 0.024, 0.020);
  put(c, G.cone, M.beak, 0, hy - 0.004, hz + 0.105, Math.PI / 2, 0, 0, 0.020, 0.045, 0.020);
  for (let s = -1; s <= 1; s += 2) {
    put(c, G.sphLo, M.comb, s * 0.060, hy + 0.012, hz + 0.055, 0, 0, 0, 0.011, 0.011, 0.011);
    put(c, G.sphLo, M.comb, s * 0.024, hy - 0.045, hz + 0.075, 0, 0, 0, 0.018, 0.036, 0.015);
  }
  // cánh áp sát
  for (let s = -1; s <= 1; s += 2) {
    put(c, G.sph, M.chickenDark, s * 0.15, 0.115, -0.03, 0, s * 0.35, 0.30, 0.045, 0.078, 0.145);
  }
  // đùi gập sát hông, chân dúi về sau
  for (let s = -1; s <= 1; s += 2) {
    put(c, G.cyl, M.chickenDark, s * 0.085, 0.105, -0.20, -1.30, 0, s * 0.08, 0.030, 0.14, 0.030);
    put(c, G.box, M.beak, s * 0.085, 0.135, -0.265, 0.55, s * 0.2, 0, 0.055, 0.009, 0.045);
  }
  // đuôi vểnh
  put(c, G.cone, M.chickenDark, 0, 0.165, -0.28, -2.1, 0, 0, 0.065, 0.13, 0.065);
  c.scale.setScalar(scale || 1);
  // đĩa bầu dục + rau
  put(g, G.cyl, M.plate2, 0, 0.015, 0, 0, 0, 0, 0.29, 0.028, 0.23);
  put(g, G.ring, M.ceramicBlue, 0, 0.0366, 0, -Math.PI / 2, 0, 0, 0.29, 0.23, 1);
  put(g, G.ring, M.plate2, 0, 0.0370, 0, -Math.PI / 2, 0, 0, 0.25, 0.19, 1);
  put(g, G.sph, M.leafBright, 0, 0.045, 0.19, 0, 0, 0, 0.13, 0.016, 0.07);
  sprig(g, -0.22, -0.08, 0.04, 0.9); sprig(g, 0.24, 0.10, 0.04, 0.8);
  return g;
}
function gaLuoc() { const g = new THREE.Group(); g.add(gaChicken(0.88, false)); return g; }
function gaCung() {
  const g = new THREE.Group(); g.add(gaChicken(0.86, true));
  // giấy đỏ cúng dưới đĩa
  put(g, G.cyl, M.candyA, 0, 0.008, 0, 0, 0, 0, 0.30, 0.016, 0.23);
  return g;
}

function gioLua() {
  const g = new THREE.Group();
  plate(g, 0.28);
  put(g, G.cyl, M.leafDark, 0, 0.042, 0, 0, 0.2, 0, 0.26, 0.012, 0.21);
  // khoanh giò nằm
  const roll = new THREE.Group(); roll.position.set(0, 0.10, -0.05); roll.rotation.z = Math.PI / 2; roll.rotation.y = 0.25;
  g.add(roll);
  put(roll, G.cyl, M.gio, 0, 0, 0, 0, 0, 0, 0.085, 0.26, 0.085);
  for (let s = -1; s <= 1; s += 2) put(roll, G.cyl, M.gioRim, 0, s * 0.10, 0, 0, 0, 0, 0.087, 0.010, 0.087);
  // lát xếp nghiêng
  for (let i = 0; i < 3; i++) {
    put(g, G.cyl, M.gio, 0.11, 0.085, 0.09 - i * 0.085, 0.1, 0, 0.2, 0.088, 0.026, 0.088);
    put(g, G.cyl, M.gioRim, 0.11, 0.099, 0.09 - i * 0.085, Math.PI / 2 + 0.1, 0, 0.2, 0.089, 0.005, 0.089);
  }
  sprig(g, -0.15, 0.12, 0.04, 0.8);
  return g;
}

function thitDong() {
  const g = new THREE.Group();
  bowl(g, 0.24);
  put(g, G.cyl, M.jelly, 0, 0.128, 0, 0, 0, 0, 0.218, 0.010, 0.218);
  // thịt ba chỉ + trứng trong đông
  put(g, G.box, M.meat, -0.055, 0.142, 0.025, 0, 0.4, 0, 0.145, 0.030, 0.09);
  put(g, G.box, M.fat, -0.055, 0.159, 0.025, 0, 0.4, 0, 0.145, 0.010, 0.09);
  put(g, G.box, M.meat, 0.062, 0.138, -0.05, 0, -0.5, 0, 0.115, 0.028, 0.08);
  put(g, G.sph, M.egg, 0.07, 0.175, 0.08, 0, 0, 0, 0.068, 0.045, 0.068);
  put(g, G.sph, M.yolk, 0.07, 0.205, 0.08, 0, 0, 0, 0.040, 0.018, 0.040);
  // cà rốt tỉa hoa
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * 6.2832;
    put(g, G.sphLo, M.carrot, -0.08 + Math.cos(a) * 0.040, 0.170, 0.10 + Math.sin(a) * 0.040, 0, 0, 0, 0.022, 0.007, 0.022);
  }
  sprig(g, 0.11, 0.10, 0.13, 0.45);
  return g;
}

function nemRan() {
  const g = new THREE.Group();
  plate(g, 0.30);
  put(g, G.sph, M.leafBright, 0, 0.045, 0, 0, 0.4, 0, 0.24, 0.02, 0.22);
  // nem nằm ngang, chồng 2 lớp như bánh xếp
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Group();
    const row = i < 2 ? 0 : 1;
    r.position.set(-0.07 + (i % 2) * 0.14, 0.075 + row * 0.058, -0.02 + (row ? 0.045 : 0));
    r.rotation.set(0, 0.18 + rnd(-0.1, 0.1), Math.PI / 2); g.add(r);
    put(r, G.cyl, i % 2 ? M.nem : M.nemDark, 0, 0, 0, 0, 0, 0, 0.040, 0.21, 0.040);
  }
  // bát nước chấm nhỏ
  const dip = new THREE.Group(); dip.position.set(0.15, 0.04, 0.15); g.add(dip);
  bowl(dip, 0.085, M.bowl);
  put(dip, G.cyl, M.broth, 0, 0.038, 0, 0, 0, 0, 0.070, 0.006, 0.070);
  put(dip, G.sphLo, M.carrot, 0, 0.047, 0, 0, 0, 0, 0.026, 0.007, 0.007);
  return g;
}

function canhMang(fx) {
  const g = new THREE.Group();
  bowl(g, 0.25);
  put(g, G.cyl, M.broth, 0, 0.130, 0, 0, 0, 0, 0.222, 0.010, 0.222);
  for (let i = 0; i < 7; i++) {
    const a = rnd(0, 6.28), r = rnd(0.02, 0.13);
    put(g, G.box, M.bamboo, Math.cos(a) * r, 0.142 + rnd(0, 0.018), Math.sin(a) * r, rnd(-0.2, 0.2), rnd(0, 3), 0, 0.10, 0.008, 0.019);
  }
  for (let i = 0; i < 6; i++) {
    const a = rnd(0, 6.28), r = rnd(0.03, 0.14);
    put(g, G.sphLo, M.scallion, Math.cos(a) * r, 0.150, Math.sin(a) * r, 0, 0, 0, 0.015, 0.006, 0.015);
  }
  put(g, G.sph, M.meat, 0.04, 0.140, 0.04, 0, 0, 0, 0.065, 0.016, 0.048);
  steam(g, 0, 0.22, 0, fx, 7);
  return g;
}

function xoiGap() {
  const g = new THREE.Group();
  plate(g, 0.28);
  put(g, G.sph, M.xoiYellow, 0, 0.075, 0, 0, 0, 0, 0.165, 0.09, 0.165);
  // gói xôi gấp nằm trên mô xôi: lá xanh gấp 2 lớp, xôi vàng lộ giữa
  const fold = new THREE.Group(); fold.position.set(-0.005, 0.155, 0.015); fold.rotation.set(-0.06, 0.55, 0.10); g.add(fold);
  put(fold, G.box, M.leaf, 0, 0, 0, 0, 0, 0, 0.24, 0.018, 0.19);
  put(fold, G.box, M.leafDark, 0.02, 0.012, -0.015, 0, 0.05, 0, 0.20, 0.02, 0.155);
  put(fold, G.box, M.xoiYellow, 0, 0.033, -0.01, 0, 0.1, 0, 0.17, 0.035, 0.13);
  put(fold, G.box, M.leafBright, -0.03, 0.055, 0.02, 0, -0.3, 0, 0.19, 0.016, 0.15);
  for (let i = 0; i < 12; i++) {
    const a = rnd(0, 6.28), r = rnd(0.03, 0.13);
    put(g, G.sphLo, M.sesame, Math.cos(a) * r, 0.168 - r * 0.18, Math.sin(a) * r, 0, 0, 0, 0.009, 0.005, 0.009);
  }
  return g;
}

function duaHanh() {
  const g = new THREE.Group();
  bowl(g, 0.19);
  put(g, G.cyl, M.brothPale, 0, 0.100, 0, 0, 0, 0, 0.168, 0.008, 0.168);
  for (let i = 0; i < 5; i++) {
    const a = rnd(0, 6.28), r = rnd(0, 0.09);
    put(g, G.cyl, M.onion, Math.cos(a) * r, 0.108 + i * 0.016, Math.sin(a) * r, rnd(-0.4, 0.4), rnd(0, 3), rnd(-0.4, 0.4), 0.058, 0.011, 0.058);
  }
  for (let i = 0; i < 3; i++) {
    const a = rnd(0, 6.28);
    put(g, G.box, M.scallion, Math.cos(a) * 0.08, 0.103, Math.sin(a) * 0.08, 0, rnd(0, 3), 0, 0.055, 0.006, 0.011);
  }
  return g;
}

function hanhMuoi() {
  const g = new THREE.Group();
  bowl(g, 0.19);
  put(g, G.cyl, M.brothPale, 0, 0.100, 0, 0, 0, 0, 0.166, 0.008, 0.166);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.28 + rnd(0, 0.4), r = i < 4 ? 0.055 : 0.11;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    put(g, G.sph, M.onion, x, 0.118, z, 0, 0, 0, 0.045, 0.040, 0.045);
    put(g, G.cone, M.scallion, x + rnd(-0.01, 0.01), 0.158, z + rnd(-0.01, 0.01), rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3), 0.014, 0.05, 0.014);
  }
  return g;
}

/* --- món mâm 2 --- */
function banhTet() {
  const g = new THREE.Group();
  plate(g, 0.28);
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Group();
    r.position.set(-0.09 + i * 0.09, 0.075 + i * 0.04, 0.03 - i * 0.03);
    r.rotation.set(0, 0.9 + i * 0.15, Math.PI / 2); g.add(r);
    put(r, G.cyl, M.banhTet, 0, 0, 0, 0, 0, 0, 0.075, 0.27, 0.075);
    for (let s = -1; s <= 1; s += 2) put(r, G.cyl, M.string, 0, s * 0.075, 0, 0, 0, 0, 0.078, 0.010, 0.078);
    put(r, G.cyl, M.rice, 0, 0.136, 0, 0, 0, 0, 0.068, 0.005, 0.068);
  }
  sprig(g, -0.14, 0.13, 0.04, 0.9);
  return g;
}

function thitKhoTrung() {
  const g = new THREE.Group();
  // nồi đất
  put(g, G.jar, M.clay, 0, 0.02, 0, 0, 0, 0, 0.58, 0.38, 0.58);
  put(g, G.ring, M.clayRim, 0, 0.235, 0, -Math.PI / 2, 0, 0, 0.27, 0.27, 1);
  put(g, G.cyl, M.caramel, 0, 0.228, 0, 0, 0, 0, 0.255, 0.012, 0.255);
  // thịt ba chỉ kho (miếng dẹt xếp)
  put(g, G.box, M.caramel, -0.06, 0.252, 0.03, 0, 0.45, 0.08, 0.15, 0.055, 0.095);
  put(g, G.box, M.fat, -0.06, 0.281, 0.03, 0, 0.45, 0.08, 0.15, 0.012, 0.095);
  put(g, G.box, M.caramel, 0.07, 0.248, -0.04, 0, -0.35, -0.08, 0.13, 0.05, 0.085);
  put(g, G.box, M.fat, 0.07, 0.274, -0.04, 0, -0.35, -0.08, 0.13, 0.011, 0.085);
  // trứng kho nguyên quả, ám nâu
  const eggMat = lam(0xd9b88a), eggDark = lam(0xb08a58);
  for (let i = 0; i < 2; i++) {
    put(g, G.sph, eggMat, -0.10 + i * 0.19, 0.268, i ? 0.11 : -0.13, 0, 0, 0, 0.062, 0.06, 0.062);
    put(g, G.sphLo, eggDark, -0.10 + i * 0.19, 0.30, i ? 0.11 : -0.13, 0, 0, 0, 0.035, 0.025, 0.035);
  }
  put(g, G.sphLo, M.scallion, 0, 0.30, 0.05, 0, 0, 0, 0.018, 0.007, 0.018);
  return g;
}

function duaGia() {
  const g = new THREE.Group();
  bowl(g, 0.22);
  put(g, G.cyl, M.brothPale, 0, 0.118, 0, 0, 0, 0, 0.195, 0.008, 0.195);
  for (let i = 0; i < 16; i++) {
    const a = rnd(0, 6.28), r = rnd(0, 0.14);
    put(g, G.cyl, M.onion, Math.cos(a) * r, 0.135 + rnd(0, 0.05), Math.sin(a) * r,
      rnd(-0.9, 0.9), rnd(0, 3), rnd(-0.9, 0.9), 0.010, 0.10, 0.010);
  }
  for (let i = 0; i < 4; i++) {
    const a = rnd(0, 6.28), r = rnd(0.02, 0.1);
    put(g, G.box, M.carrot, Math.cos(a) * r, 0.15, Math.sin(a) * r, rnd(0, 1), rnd(0, 3), 0, 0.016, 0.006, 0.07);
  }
  sprig(g, 0, 0, 0.18, 0.5);
  return g;
}

function canhBi(fx) {
  const g = new THREE.Group();
  bowl(g, 0.25);
  put(g, G.cyl, M.brothOrange, 0, 0.128, 0, 0, 0, 0, 0.222, 0.010, 0.222);
  // miếng bí chín mềm (cầu dẹt, bo tròn)
  const biMat = lam(0xf2a838);
  for (let i = 0; i < 5; i++) {
    const a = rnd(0, 6.28), r = rnd(0.02, 0.12);
    put(g, G.sph, biMat, Math.cos(a) * r, 0.138 + rnd(0, 0.02), Math.sin(a) * r,
      rnd(-0.3, 0.3), rnd(0, 3), rnd(-0.3, 0.3), 0.052, 0.040, 0.052);
    put(g, G.sphLo, M.orange, Math.cos(a) * r + 0.012, 0.168, Math.sin(a) * r, 0, 0, 0, 0.020, 0.012, 0.020);
  }
  for (let i = 0; i < 6; i++) {
    const a = rnd(0, 6.28), r = rnd(0.03, 0.14);
    put(g, G.sphLo, M.scallion, Math.cos(a) * r, 0.145, Math.sin(a) * r, 0, 0, 0, 0.014, 0.006, 0.014);
  }
  steam(g, 0, 0.22, 0, fx, 7);
  return g;
}

function chaGio() {
  const g = new THREE.Group();
  plate(g, 0.30);
  put(g, G.sph, M.leafBright, 0, 0.045, 0, 0, 0.4, 0, 0.24, 0.02, 0.20);
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Group();
    const row = i < 3 ? 0 : 1;
    r.position.set(-0.08 + (i % 3) * 0.08, 0.072 + row * 0.052, -0.03 + (row ? 0.04 : 0));
    r.rotation.set(0, 0.2 + rnd(-0.1, 0.1), Math.PI / 2); g.add(r);
    put(r, G.cyl, i % 2 ? M.nem : M.nemDark, 0, 0, 0, 0, 0, 0, 0.034, 0.18, 0.034);
  }
  const dip = new THREE.Group(); dip.position.set(0.16, 0.04, 0.14); g.add(dip);
  bowl(dip, 0.085);
  put(dip, G.cyl, M.broth, 0, 0.038, 0, 0, 0, 0, 0.070, 0.006, 0.070);
  return g;
}

function xoiVo() {
  const g = new THREE.Group();
  plate(g, 0.30);
  put(g, G.sph, M.xoiGreen, 0, 0.09, 0, 0, 0, 0, 0.22, 0.10, 0.22);
  put(g, G.sph, M.xoiYellow, 0, 0.135, 0, 0, 0, 0, 0.16, 0.06, 0.16);
  for (let i = 0; i < 22; i++) {
    const a = rnd(0, 6.28), r = rnd(0, 0.16);
    put(g, G.sphLo, M.sesame, Math.cos(a) * r, 0.18 - r * 0.30, Math.sin(a) * r, 0, 0, 0, 0.014, 0.009, 0.014);
  }
  for (let i = 0; i < 7; i++) {
    const a = rnd(0, 6.28), r = rnd(0, 0.13);
    put(g, G.sphLo, M.nemDark, Math.cos(a) * r, 0.19 - r * 0.3, Math.sin(a) * r, 0, 0, 0, 0.010, 0.007, 0.010);
  }
  return g;
}

function cuKieu() {
  const g = new THREE.Group();
  bowl(g, 0.22, M.ceramic);
  put(g, G.cyl, M.brothPale, 0, 0.118, 0, 0, 0, 0, 0.195, 0.008, 0.195);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.28, r = i < 3 ? 0.055 : 0.115;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.135 + (i % 3) * 0.028;
    put(g, G.sph, M.onion, x, y, z, 0, 0, 0, 0.042, 0.036, 0.042);
    put(g, G.cone, M.scallion, x, y + 0.048, z, 0, 0, 0, 0.013, 0.045, 0.013);
  }
  for (let i = 0; i < 3; i++) {
    const a = rnd(0, 6.28);
    put(g, G.box, M.carrot, Math.cos(a) * 0.10, 0.125, Math.sin(a) * 0.10, 0, rnd(0, 3), 0, 0.05, 0.006, 0.012);
  }
  return g;
}

/* --- món mâm 3 --- */
function xoiGac() {
  const g = new THREE.Group();
  plate(g, 0.28);
  // lá chuối lót đĩa
  put(g, G.sph, M.leafDark, 0, 0.042, 0, 0, 0.3, 0, 0.235, 0.012, 0.235);
  // mô xôi gấc: vòm dẹt + mấy gờ xới nhẹ, màu đỏ cam (không đỏ tươi)
  const gac = lam(0xd85234, 0x1a0300);
  put(g, G.sph, gac, 0, 0.075, 0, 0, 0, 0, 0.205, 0.078, 0.205);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * 6.28;
    put(g, G.sph, gac, Math.cos(a) * 0.075, 0.125, Math.sin(a) * 0.075, 0, a, 0, 0.085, 0.030, 0.055);
  }
  // hạt gấc nâu sẫm vài hạt
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * 6.28, r = 0.155;
    put(g, G.sphLo, M.seed, Math.cos(a) * r, 0.098, Math.sin(a) * r, 0, a, 0, 0.012, 0.009, 0.012);
  }
  // lá chuối cài + ớt đỏ tỉa hoa
  put(g, G.cone, M.leaf, 0.05, 0.15, 0.05, 0.5, 0.6, 0.9, 0.04, 0.13, 0.016);
  put(g, G.sphLo, M.candyA, 0.0, 0.158, 0.0, 0.4, 0.3, 0, 0.016, 0.008, 0.024);
  return g;
}

function mamNguQua() {
  const g = new THREE.Group();
  // mâm đồng nhỏ, đĩa phẳng có chân
  put(g, G.cyl, M.brassDark, 0, 0.018, 0, 0, 0, 0, 0.115, 0.036, 0.115);
  put(g, G.cyl, M.brass, 0, 0.062, 0, 0, 0, 0, 0.29, 0.052, 0.29);
  put(g, G.ring, M.brassDark, 0, 0.089, 0, -Math.PI / 2, 0, 0, 0.29, 0.29, 1);
  // bưởi giữa + lá
  put(g, G.sph, M.pomelo, 0, 0.195, 0, 0, 0, 0, 0.092, 0.082, 0.092);
  put(g, G.sphLo, M.fruitLeaf, 0, 0.28, 0.01, 0.2, 0.5, 0, 0.045, 0.012, 0.026);
  // chuối: 3 quả cong úp cạnh nhau (nải)
  for (let i = 0; i < 3; i++) {
    put(g, G.banana, M.banana, -0.13 + i * 0.012, 0.115 + i * 0.026, 0.03 - i * 0.012,
      0, 0.55, 0.06 + i * 0.05);
    put(g, G.sphLo, M.nemDark, -0.13 + i * 0.012, 0.108 + i * 0.026, 0.062 - i * 0.012, 0, 0, 0, 0.012, 0.010, 0.012);
  }
  // cam, táo, xoài, quất
  put(g, G.sph, M.orange, 0.135, 0.135, 0.08, 0, 0, 0, 0.058, 0.055, 0.058);
  put(g, G.sph, M.apple, 0.075, 0.13, -0.13, 0, 0, 0, 0.054, 0.048, 0.054);
  put(g, G.sph, M.mango, -0.10, 0.13, -0.14, 0.35, 0.7, 0, 0.055, 0.040, 0.072);
  put(g, G.sph, M.orange, 0.01, 0.155, 0.14, 0, 0, 0, 0.036, 0.036, 0.036);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * 6.28;
    put(g, G.sphLo, M.fruitLeaf, Math.cos(a) * 0.10, 0.155, Math.sin(a) * 0.10, 0, a, 0, 0.026, 0.006, 0.016);
  }
  return g;
}

function gioCha() {
  const g = new THREE.Group();
  plate(g, 0.30);
  for (let i = 0; i < 4; i++) {
    put(g, G.cyl, M.gio, -0.10 + i * 0.065, 0.09, -0.02 + i * 0.01, 0, 0, 0.35, 0.10, 0.075, 0.10);
    put(g, G.cyl, M.gioRim, -0.10 + i * 0.065, 0.09, -0.02 + i * 0.01, Math.PI / 2, 0, 0.35, 0.102, 0.006, 0.102);
  }
  for (let i = 0; i < 3; i++) {
    put(g, G.box, M.cha, 0.10, 0.075, 0.10 - i * 0.085, 0, -0.3, 0, 0.10, 0.075, 0.10);
    put(g, G.box, M.gioRim, 0.10, 0.113, 0.10 - i * 0.085, 0, -0.3, 0, 0.10, 0.006, 0.10);
  }
  sprig(g, -0.16, 0.14, 0.05, 0.9);
  return g;
}

function ruouNep() {
  const g = new THREE.Group();
  plate(g, 0.26);
  // chum rượu (thấp, miệng loe) đặt lệch sau
  put(g, G.jar, M.ceramic, 0, 0.03, -0.06, 0, 0, 0, 0.36, 0.32, 0.36);
  put(g, G.cyl, M.sand, 0, 0.195, -0.06, 0, 0, 0, 0.092, 0.008, 0.092);
  put(g, G.sphLo, M.ceramicBlue, 0, 0.21, -0.06, 0, 0, 0, 0.05, 0.022, 0.05);
  // 3 chén nhỏ (trụ rỗng đơn giản, không lỗi lathe)
  const chumMat = lam(0xf6f2e6);
  const spots = [[-0.115, 0.10], [0, 0.135], [0.115, 0.10]];
  for (let i = 0; i < 3; i++) {
    const x = spots[i][0], z = spots[i][1];
    put(g, G.cyl, chumMat, x, 0.036, z, 0, 0, 0, 0.058, 0.030, 0.058);
    put(g, G.cyl, M.wine, x, 0.0525, z, 0, 0, 0, 0.048, 0.003, 0.048);
  }
  // nhãn chữ Phúc trên chum
  put(g, G.box, M.candyA, 0, 0.11, 0.05, 0.20, 0, 0, 0.075, 0.075, 0.006);
  put(g, G.box, M.gold, 0, 0.11, 0.057, 0.20, 0, 0, 0.026, 0.026, 0.005);
  // nút lá chuối buộc miệng chum
  put(g, G.sph, M.leaf, 0, 0.205, -0.06, 0, 0, 0, 0.055, 0.018, 0.055);
  return g;
}

function huongDen() {
  const g = new THREE.Group();
  plate(g, 0.22);
  // bát hương
  put(g, G.jar, M.brass, 0, 0.03, -0.03, 0, 0, 0, 0.30, 0.26, 0.30);
  put(g, G.cyl, M.sand, 0, 0.155, -0.03, 0, 0, 0, 0.115, 0.008, 0.115);
  // 3 nén nhang chụm
  for (let i = -1; i <= 1; i++) {
    put(g, G.cyl, M.incense, i * 0.028, 0.245, -0.03 + Math.abs(i) * 0.012, i * 0.10, 0, i * -0.09, 0.0055, 0.16, 0.0055);
    put(g, G.sphLo, M.incenseTip, i * 0.042, 0.327, -0.03 + Math.abs(i) * 0.012, 0, 0, 0, 0.010, 0.010, 0.010);
  }
  // 2 đèn nến
  for (let s = -1; s <= 1; s += 2) {
    put(g, G.cyl, M.candle, s * 0.14, 0.07, 0.09, 0, 0, 0, 0.035, 0.09, 0.035);
    put(g, G.cone, M.flame, s * 0.14, 0.14, 0.09, 0, 0, 0, 0.018, 0.055, 0.018);
    put(g, G.sphLo, M.flame, s * 0.14, 0.122, 0.09, 0, 0, 0, 0.022, 0.016, 0.022);
  }
  return g;
}

function banhKeo() {
  const g = new THREE.Group();
  // khay nhôm chữ nhật + viền
  put(g, G.box, M.plate2, 0, 0.02, 0, 0, 0, 0, 0.40, 0.035, 0.30);
  put(g, G.box, M.brass, 0, 0.042, 0.145, 0, 0, 0, 0.42, 0.045, 0.011);
  put(g, G.box, M.brass, 0, 0.042, -0.145, 0, 0, 0, 0.42, 0.045, 0.011);
  put(g, G.box, M.brass, 0.20, 0.042, 0, 0, 0, 0, 0.011, 0.045, 0.30);
  put(g, G.box, M.brass, -0.20, 0.042, 0, 0, 0, 0, 0.011, 0.045, 0.30);
  // kẹo gói xoắn 2 đầu
  const cols = [M.candyA, M.candyB, M.candyC, M.candyD];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.28, r = i < 4 ? 0.035 : 0.11;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.7;
    const rw = new THREE.Group(); rw.position.set(x, 0.068, z); rw.rotation.y = rnd(0, 3); rw.rotation.z = rnd(-0.2, 0.2);
    g.add(rw);
    put(rw, G.box, cols[i % 4], 0, 0, 0, 0, 0, 0, 0.08, 0.045, 0.045);
    for (let s = -1; s <= 1; s += 2) put(rw, G.cone, cols[i % 4], s * 0.05, 0, 0, 0, 0, s * Math.PI / 2, 0.020, 0.036, 0.020);
  }
  // mứt bí/quất + hạt dưa
  put(g, G.sph, M.orange, 0.15, 0.082, 0.09, 0, 0, 0, 0.040, 0.035, 0.040);
  put(g, G.sphLo, M.fruitLeaf, 0.15, 0.118, 0.09, 0, 0, 0, 0.026, 0.007, 0.017);
  for (let i = 0; i < 14; i++) {
    put(g, G.sphLo, M.seed, -0.12 + rnd(-0.05, 0.05), 0.050, 0.07 + rnd(-0.04, 0.04), 0, 0, 0, 0.011, 0.006, 0.007);
  }
  return g;
}

/* ------------------------------- bảng món ------------------------------- */
const DISH = {
  'banh-chung': banhChung, 'ga-luoc': gaLuoc, 'gio-lua': gioLua, 'thit-dong': thitDong,
  'nem-ran': nemRan, 'canh-mang': canhMang, 'xoi-gap': xoiGap, 'dua-hanh': duaHanh, 'hanh-muoi': hanhMuoi,
  'banh-tet': banhTet, 'thit-kho-trung': thitKhoTrung, 'dua-gia': duaGia, 'canh-bi': canhBi,
  'cha-gio': chaGio, 'xoi-vo': xoiVo, 'cu-kieu': cuKieu,
  'ga-cung': gaCung, 'xoi-gac': xoiGac, 'mam-ngu-qua': mamNguQua, 'gio-cha': gioCha,
  'ruou-nep': ruouNep, 'huong-den': huongDen, 'banh-keo': banhKeo,
};

/* ------------------------------- 3 mâm ------------------------------- */
export const TRAYS = [
  {
    id: 'tray-1', name: 'Mâm Tất Niên miền Bắc', kind: 'ceramic',
    story: 'Bánh chưng vuông, gà luộc, giò lụa — mâm cỗ đêm 30 của bà Tư.',
    dishes: [
      { id: 'banh-chung', name: 'Bánh chưng', cost: 40 }, { id: 'ga-luoc', name: 'Gà luộc', cost: 35 },
      { id: 'gio-lua', name: 'Giò lụa', cost: 25 }, { id: 'thit-dong', name: 'Thịt đông', cost: 25 },
      { id: 'nem-ran', name: 'Nem rán', cost: 20 }, { id: 'canh-mang', name: 'Canh măng', cost: 20 },
      { id: 'xoi-gap', name: 'Xôi gấp', cost: 15 }, { id: 'dua-hanh', name: 'Dưa hành', cost: 10 },
      { id: 'hanh-muoi', name: 'Hành muối', cost: 10 },
    ],
  },
  {
    id: 'tray-2', name: 'Mâm Đoàn Viên', kind: 'lacquer',
    story: 'Bánh tét, thịt kho trứng — cả nhà quây quần đêm 30 miền Nam.',
    dishes: [
      { id: 'banh-tet', name: 'Bánh tét', cost: 35 }, { id: 'thit-kho-trung', name: 'Thịt kho trứng', cost: 35 },
      { id: 'ga-luoc', name: 'Gà luộc', cost: 35 }, { id: 'dua-gia', name: 'Dưa giá', cost: 15 },
      { id: 'canh-bi', name: 'Canh bí', cost: 15 }, { id: 'cha-gio', name: 'Chả giò', cost: 20 },
      { id: 'xoi-vo', name: 'Xôi vò', cost: 20 }, { id: 'cu-kieu', name: 'Củ kiệu', cost: 15 },
      { id: 'dua-hanh', name: 'Dưa hành', cost: 10 },
    ],
  },
  {
    id: 'tray-3', name: 'Mâm Cúng Ông Bà', kind: 'brass',
    story: 'Mâm ngũ quả, hương đèn, rượu nếp — tưởng nhớ tổ tiên ngày Tết.',
    dishes: [
      { id: 'banh-chung', name: 'Bánh chưng', cost: 40 }, { id: 'ga-cung', name: 'Gà cúng', cost: 40 },
      { id: 'xoi-gac', name: 'Xôi gấc', cost: 25 }, { id: 'mam-ngu-qua', name: 'Mâm ngũ quả', cost: 30 },
      { id: 'gio-cha', name: 'Giò chả', cost: 25 }, { id: 'ruou-nep', name: 'Rượu nếp', cost: 20 },
      { id: 'huong-den', name: 'Hương đèn', cost: 10 }, { id: 'banh-keo', name: 'Bánh kẹo', cost: 10 },
    ],
  },
];
export const TRAY_IDS = TRAYS.map(function (t) { return t.id; });
export const trayMeta = function (id) {
  for (let i = 0; i < TRAYS.length; i++) if (TRAYS[i].id === id) return TRAYS[i];
  return null;
};

/* gộp mesh tĩnh theo material (toạ độ LOCAL của root) → vài chục draw call thay vì ~640 */
function mergeByMaterial(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m4 = new THREE.Matrix4();
  const groups = {}, kill = [];
  root.traverse(function (o) {
    if (!o.isMesh || o.isInstancedMesh) return;
    const m = o.material;
    if (!m || Array.isArray(m) || m.transparent) return;
    const g = o.geometry;
    if (!g.attributes || !g.attributes.position || !g.attributes.normal) return;
    const gg = g.clone();
    gg.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
    const p = gg.attributes.position.array, n = gg.attributes.normal.array;
    const grp = groups[m.uuid] || (groups[m.uuid] = { mat: m, pos: [], nor: [], idx: [], base: 0 });
    const base = grp.base, nv = p.length / 3;
    for (let i = 0; i < p.length; i++) { grp.pos.push(p[i]); grp.nor.push(n[i]); }
    if (gg.index) {
      const ia = gg.index.array;
      for (let i = 0; i < ia.length; i++) grp.idx.push(ia[i] + base);
    } else {
      for (let i = 0; i < nv; i++) grp.idx.push(base + i);
    }
    grp.base += nv;
    gg.dispose();
    kill.push(o);
  });
  for (let i = 0; i < kill.length; i++) kill[i].parent.remove(kill[i]);
  Object.keys(groups).forEach(function (k) {
    const grp = groups[k];
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(grp.pos, 3));
    g2.setAttribute('normal', new THREE.Float32BufferAttribute(grp.nor, 3));
    g2.setIndex(grp.idx);
    g2.computeBoundingSphere();
    root.add(new THREE.Mesh(g2, grp.mat));
  });
}

export function renderTray(scene, trayId) {
  const meta = trayMeta(trayId);
  if (!meta) return null;
  const root = new THREE.Group();
  root.name = meta.id;
  const base = trayBase(meta.kind);
  mergeByMaterial(base);
  root.add(base);
  const fx = [];
  // vòng 8 món quanh mép + 1 giữa — vừa mâm tròn, không tràn mép
  const n = meta.dishes.length;
  const slots = [];
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i + 0.5) * Math.PI / 4;
    slots.push([Math.cos(a) * 0.74, Math.sin(a) * 0.74, a]);
  }
  slots.push([0, 0, 0]);
  meta.dishes.forEach(function (d, i) {
    const fn = DISH[d.id];
    if (!fn) return;
    const sl = slots[i] || [0, 0, 0];
    const g = fn(fx);
    g.position.set(sl[0], 0.125, sl[1]);
    g.scale.setScalar(i === 8 ? 1.18 : 1.10);
    g.rotation.y = -sl[2] * 0.35 + (i % 2 ? 0.05 : -0.05);
    g.name = d.id;
    mergeByMaterial(g); // gộp trong từng món, giữ nhóm-món để app bật/tắt khi user mua
    root.add(g);
  });
  if (n < 9) { // đĩa hoa giữa mâm
    const c = new THREE.Group();
    plate(c, 0.20, M.plate2);
    put(c, G.cyl, M.lacquer, 0, 0.05, 0, 0, 0, 0, 0.055, 0.10, 0.055);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 6.2832;
      put(c, G.sph, M.candyA, Math.cos(a) * 0.055, 0.135, Math.sin(a) * 0.055, 0, 0, 0, 0.035, 0.022, 0.035);
      put(c, G.sphLo, M.candyB, Math.cos(a) * 0.028, 0.14, Math.sin(a) * 0.028, 0, 0, 0, 0.012, 0.01, 0.012);
    }
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * 6.2832;
      put(c, G.cone, M.fruitLeaf, Math.cos(a) * 0.07, 0.11, Math.sin(a) * 0.07, Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1, 0.03, 0.11, 0.015);
    }
    c.position.set(0, 0.135, 0);
    c.name = 'center-flower';
    mergeByMaterial(c);
    root.add(c);
  }
  // đèn ấm riêng cho mâm (đi cùng group)
  const l = new THREE.PointLight(0xffb066, 5, 6.5, 2); l.position.set(0, 1.7, 0.5); root.add(l);
  const l2 = new THREE.PointLight(0xff8a4a, 2, 5, 2); l2.position.set(-0.9, 0.9, -1.0); root.add(l2);
  root.userData.update = function (t) { for (let i = 0; i < fx.length; i++) fx[i](t); l.intensity = 5 + Math.sin(t * 3.1) * 0.4; };
  if (scene) scene.add(root);
  return root;
}

export function disposeTray(root) {
  if (!root) return;
  root.traverse(function (o) {
    if (o.geometry) o.geometry.dispose();
    const m = o.material;
    if (m) (Array.isArray(m) ? m : [m]).forEach(function (x) { if (x.map) x.map.dispose(); x.dispose(); });
    if (o.isLight && o.dispose) o.dispose();
  });
}
