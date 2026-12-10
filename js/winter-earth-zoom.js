// Mở màn "zoom từ Trái Đất" — chép logic từ docs/winter-intro-satellite.html:480-545
// (applyT(t)) nhưng gọn: quả cầu thật (DEM + texture) → zoom liên tục tới toạ độ vùng
// → gọi onDone() để cảnh vùng tiếp quản. Không cắt cảnh.
//
// Dùng: const ez = await mountEarthZoom(host, { lat, lon, texBase, onDone });
//   ez.skip()  → nhảy tới cuối
import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function dirFromLatLon(lat, lon) {
  const p = lat * Math.PI / 180, l = lon * Math.PI / 180;
  return new THREE.Vector3(Math.cos(p) * Math.cos(l), Math.sin(p), -Math.cos(p) * Math.sin(l)).normalize();
}

export async function mountEarthZoom(host, opts) {
  const O = opts || {};
  const texBase = O.texBase || 'tex/';
  const lat = +O.lat || 0, lon = +O.lon || 0;
  const DUR = O.dur || 6.5;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(host.clientWidth || innerWidth, host.clientHeight || innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.005, 60);

  /* trời sao đơn giản (cảnh vùng sẽ thay thế) */
  const starGeo = new THREE.BufferGeometry();
  {
    const n = 2200, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().multiplyScalar(14);
      p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  }
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 0.045, sizeAttenuation: true })));

  /* quả cầu */
  const EARTH = await fetch(texBase + 'earth_dem.json').then((r) => {
    if (!r.ok) throw new Error('earth_dem ' + r.status);
    return r.json();
  });
  const EW = EARTH.w || EARTH.N, EH = EARTH.h || EARTH.NH;
  const EB = Uint8Array.from(atob(EARTH.b64), (c) => c.charCodeAt(0));
  const EH16 = new Int16Array(EB.buffer, 0, EW * EH);
  const demAt = (lo, la) => {
    const fx = ((lo + 180) / 360) * EW - 0.5;
    const fy = ((90 - la) / 180) * EH - 0.5;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = (x) => ((x % EW) + EW) % EW;
    const sy = (y) => clamp(y, 0, EH - 1);
    const s = (x, y) => EH16[sy(y) * EW + sx(x)];
    return (s(x0, y0) * (1 - tx) + s(x0 + 1, y0) * tx) * (1 - ty)
         + (s(x0, y0 + 1) * (1 - tx) + s(x0 + 1, y0 + 1) * tx) * ty;
  };
  const H_EXAG = 1.7e-6;
  const R = 1;
  const gGeo = new THREE.SphereGeometry(R, 160, 80);
  {
    const gp = gGeo.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i);
      const la = Math.asin(clamp(y / R, -1, 1)) * 180 / Math.PI;
      const lo = -Math.atan2(z, x) * 180 / Math.PI;
      const h = Math.max(0, demAt(lo, la));
      const polar = smoothstep(74, 89, Math.abs(la));
      const r = R * (1 + h * H_EXAG * (1 - polar));
      gp.setXYZ(i, x / R * r, y / R * r, z / R * r);
    }
    gGeo.computeVertexNormals();
  }
  const load = (f) => new THREE.TextureLoader().loadAsync(texBase + f);
  const [colTex, cloudTex] = await Promise.all([load('earth_color.jpg'), load('earth_clouds.png')]);
  colTex.colorSpace = THREE.SRGBColorSpace;
  cloudTex.colorSpace = THREE.SRGBColorSpace;

  const gMat = new THREE.MeshStandardMaterial({ map: colTex, roughness: 0.92, metalness: 0, transparent: true });
  const globe = new THREE.Mesh(gGeo, gMat);
  scene.add(globe);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.004, 96, 48), new THREE.MeshStandardMaterial({
    map: cloudTex, alphaMap: cloudTex, transparent: true, opacity: 0.62, depthWrite: false, roughness: 1,
  }));
  scene.add(clouds);

  scene.add(new THREE.HemisphereLight(0xa8c4e0, 0x0a1622, 1.35));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.9);
  scene.add(sun);

  /* ---------- quỹ đạo zoom ---------- */
  const A = dirFromLatLon(lat, lon);                                   // pháp tuyến vùng
  const F = new THREE.Vector3().crossVectors(A, new THREE.Vector3(0, 0, 1)).normalize();
  const START = dirFromLatLon(clamp(lat + 16, -70, 74), lon - 96);      // nhìn nghiêng để thấy cầu
  // Nắng phải chiếu vào ĐÚNG nửa cầu đang nhìn, nếu không cả màn hình là mặt tối của
  // Trái Đất (đen thui). Bài học từ winter-intro-satellite.html:168 — trộn hướng vùng
  // với hướng mở màn và hướng phải màn hình, không đặt nắng tuỳ ý.
  {
    const RIG = new THREE.Vector3().crossVectors(F, A).normalize();
    const dir = A.clone().multiplyScalar(0.85)
      .addScaledVector(START, 0.55)
      .addScaledVector(RIG, 0.85).normalize();
    sun.position.copy(dir.multiplyScalar(6));
  }
  const UP0 = new THREE.Vector3(0, 1, 0);
  const S0 = START.clone().multiplyScalar(4.2);
  const P1 = A.clone().addScaledVector(F, -0.16).multiplyScalar(2.05);
  const P2 = A.clone().addScaledVector(F, -0.030).multiplyScalar(1.075);
  const P3 = A.clone().addScaledVector(F, -0.0022).multiplyScalar(1.004);
  const L0 = new THREE.Vector3(0, 0, 0);
  const L1 = A.clone().multiplyScalar(0.35);
  const L2 = A.clone().addScaledVector(F, 0.02);

  const _p = new THREE.Vector3(), _l = new THREE.Vector3();
  let t = 0, done = false;

  function apply(tRaw) {
    const tt = clamp(tRaw, 0, 1);
    const k1 = smoothstep(0.00, 0.42, tt);
    const k2 = smoothstep(0.42, 0.74, tt);
    const k3 = smoothstep(0.74, 1.00, tt);
    _p.copy(S0).lerp(P1, k1).lerp(P2, k2).lerp(P3, k3);
    _l.copy(L0).lerp(L1, k1).lerp(L2, k2).lerp(A, k3);
    if (_p.length() < R * 1.002) _p.setLength(R * 1.002);
    camera.position.copy(_p);
    camera.up.copy(UP0).lerp(A, k2).normalize();
    camera.lookAt(_l);
    camera.fov = tt > 0.8 ? 52 : 44;
    camera.updateProjectionMatrix();
    const gOp = 1 - smoothstep(0.80, 0.94, tt);
    gMat.opacity = gOp; globe.visible = gOp > 0.004;
    const cOp = (1 - smoothstep(0.74, 0.90, tt)) * 0.62;
    clouds.material.opacity = cOp; clouds.visible = cOp > 0.004;
    if (tt >= 1 && !done) { done = true; if (O.onDone) O.onDone(); }
  }

  function resize() {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight;
    if (!w || !h) return;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(host);

  const clock = new THREE.Clock();
  let raf = 0, running = true;
  apply(0);
  function tick() {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!reduced && t < 1) {
      t = Math.min(1, t + dt / DUR);
      apply(t);
    }
    clouds.rotation.y += dt * 0.008;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(tick);
  if (reduced) { t = 1; apply(1); }

  return {
    duration: DUR,
    skip() { t = 1; apply(1); },
    hold(v) {
      t = clamp(v, 0, 1); apply(t);
      running = false; cancelAnimationFrame(raf);
      renderer.render(scene, camera);        // dừng loop thì phải tự vẽ 1 frame, không thì màn hình trống
    },
    dispose() {
      running = false; cancelAnimationFrame(raf);
      try { ro.disconnect(); } catch (e) { /* cũ */ }
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const m = o.material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { if (x.map) x.map.dispose(); x.dispose(); });
      });
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    },
  };
}
