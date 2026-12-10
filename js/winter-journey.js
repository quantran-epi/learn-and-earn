// Cảnh 3D hành trình 12 đêm — khối nhỏ gắn trên đầu danh sách đêm.
// Camera BAY mượt dọc đường giữa 12 mốc (không nhảy bước), nên phải nướng sẵn đường đi.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}
const fbm2 = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.03 + 5.1, y * 2.03 - 3.7) * 0.28
  + vnoise(x * 4.11 - 9.3, y * 4.11 + 7.9) * 0.17;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const REGIONS = [
  { zenith: 0x040a16, mid: 0x0e2c3e, horizon: 0x2a5a6a, base: 0x8fb6cc, rock: 0x39495c, snow: 0xeaf6ff, accent: 0x8fe8ff, fogD: 0.0115, snowAmt: 1.0 },
  { zenith: 0x06051a, mid: 0x1c1a44, horizon: 0x3a3566, base: 0x7c76a8, rock: 0x3c3760, snow: 0xe8e6ff, accent: 0xffd27a, fogD: 0.0095, snowAmt: 0.7 },
  { zenith: 0x050b18, mid: 0x1a3550, horizon: 0x4a7290, base: 0x86aec8, rock: 0x2f4a5e, snow: 0xd8f0ff, accent: 0xbfeaff, fogD: 0.0125, snowAmt: 1.0 },
  { zenith: 0x030d0c, mid: 0x0e2a26, horizon: 0x2a5550, base: 0x3f6656, rock: 0x1e362e, snow: 0xbcd8cc, accent: 0x9fe8b0, fogD: 0.014, snowAmt: 0.35 },
].map((r) => {
  const o = {};
  for (const [k, v] of Object.entries(r)) o[k] = k === 'fogD' || k === 'snowAmt' ? v : new THREE.Color(v);
  return o;
});

export function mountJourney(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = false;              // khối nhỏ: bỏ shadow cho nhẹ, không giật
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // Chặn zoom trên canvas (helper phòng khi host không chặn được).
  renderer.domElement.style.touchAction = 'pan-y';
  renderer.domElement.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  renderer.domElement.addEventListener('gesturestart', (e) => e.preventDefault());
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x2a5a6a, 0.011);
  scene.background = new THREE.Color(0x2a5a6a);
  const camera = new THREE.PerspectiveCamera(55, 2, 0.1, 900);

  scene.add(new THREE.HemisphereLight(0xbcd4f0, 0x3c4858, 1.05));
  const sun = new THREE.DirectionalLight(0xeaf2ff, 2.2);
  scene.add(sun); scene.add(sun.target);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(0x040814) }, b: { value: new THREE.Color(0x0f2a3e) },
      c: { value: new THREE.Color(0x2a5a6a) }, d: { value: new THREE.Color(0x2a5a6a) } },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 a,b,c,d;
      float hash(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
      void main(){
        float h = normalize(vP).y*0.5+0.5;
        vec3 col = mix(c, b, smoothstep(0.50,0.72,h));
        col = mix(col, a, smoothstep(0.70,0.99,h));
        col = mix(d, col, smoothstep(0.40,0.56,h));
        vec3 dir = normalize(vP);
        col += vec3(0.85,0.88,1.0)*smoothstep(0.9982,1.0,hash(floor(dir*400.0)))*smoothstep(0.60,0.95,h);
        col += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0;
        gl_FragColor = vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);

  /* ---------- đường + địa hình (3 đoạn biển nối vùng) ---------- */
  const Z_START = 10, Z_END = -310, ROAD_LEN = Z_START - Z_END;
  const BOUNDS = [0.25, 0.5, 0.75];
  const SEA_Y = -3.2;
  const zAt = (t) => Z_START - t * ROAD_LEN;
  const roadX = (z) => Math.sin(z * 0.020) * 7 + Math.sin(z * 0.0075 + 1.2) * 13;

  function terrainY(x, z) {
    const t = clamp((Z_START - z) / ROAD_LEN, 0, 1);
    let amp = 1;
    for (const b of BOUNDS) amp *= 1 - 0.72 * Math.exp(-Math.pow((t - b) / 0.055, 2));
    const base = (fbm2(x * 0.018, z * 0.018) - 0.5) * 10 + (fbm2(x * 0.055 + 13, z * 0.055 - 7) - 0.5) * 2.2;
    const d = Math.abs(x - roadX(z));
    const flat = smoothstep(2.6, 15, d);
    const far = smoothstep(25, 110, d);
    const ridge = (fbm2(x * 0.012 + 7, z * 0.012 + 3) - 0.42) * 26;
    const y = base * (0.06 + 0.94 * flat) * amp + far * ridge * amp;
    let m = 0;
    for (const b of BOUNDS) m = Math.max(m, Math.exp(-Math.pow((t - b) / 0.045, 2)));
    const seaBed = SEA_Y - 5 - fbm2(x * 0.03, z * 0.03) * 3;
    return lerp(Math.max(y, SEA_Y + 0.8), seaBed, clamp(m * 1.8, 0, 1) * smoothstep(2.8, 11, d));
  }

  function ribbon(points, halfW, yOff, cols = 8) {
    const pos = [], idx = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
      const tx = next.x - prev.x, tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len, nz = tx / len;
      for (let c = 0; c <= cols; c++) {
        const s = (c / cols) * 2 - 1;
        const px = p.x + nx * halfW * s, pz = p.z + nz * halfW * s;
        pos.push(px, terrainY(px, pz) + yOff + (1 - s * s) * 0.05, pz);
      }
      if (i < points.length - 1) for (let c = 0; c < cols; c++) {
        const a = i * (cols + 1) + c, b = a + cols + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  const ROAD_PTS = [];
  for (let i = 0; i <= 200; i++) { const t = i / 200, z = zAt(t); ROAD_PTS.push(new THREE.Vector3(roadX(z), 0, z)); }

  let roadMat, glowMat;
  {
    const base = new THREE.Mesh(ribbon(ROAD_PTS, 2.4, 0.09, 8), roadMat = new THREE.MeshStandardMaterial({
      color: 0xc2d4e2, roughness: 0.72, metalness: 0.02,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    scene.add(base);
    scene.add(new THREE.Mesh(ribbon(ROAD_PTS, 0.10, 0.135, 2), glowMat = new THREE.MeshBasicMaterial({
      color: 0xa8e8ff, transparent: true, opacity: 0.5, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })));
  }

  const TW = 280, TL = 520;
  const terrGeo = new THREE.PlaneGeometry(TW, TL, 140, 220);
  terrGeo.rotateX(-Math.PI / 2);
  terrGeo.translate(0, 0, -185);
  const terrPos = terrGeo.attributes.position;
  for (let i = 0; i < terrPos.count; i++) terrPos.setY(i, terrainY(terrPos.getX(i), terrPos.getZ(i)));
  terrGeo.computeVertexNormals();
  const terrNrm = terrGeo.attributes.normal;
  const terrColors = new Float32Array(terrPos.count * 3);
  const terrColorAttr = new THREE.BufferAttribute(terrColors, 3);
  terrGeo.setAttribute('color', terrColorAttr);
  const terrVari = new Float32Array(terrPos.count);
  for (let i = 0; i < terrPos.count; i++) terrVari[i] = fbm2(terrPos.getX(i) * 0.3, terrPos.getZ(i) * 0.3);
  scene.add(new THREE.Mesh(terrGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.0 })));

  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2a5566, roughness: 0.22, metalness: 0.05,
    emissive: 0x14313c, emissiveIntensity: 0.6, transparent: true, opacity: 0.94, depthWrite: false });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(TW * 0.97, TL * 0.97, 1, 1), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, SEA_Y, -185);
  scene.add(water);

  /* ---------- cảnh chuyển biển: băng trôi + sóng bạc ở 3 đoạn biển ----------
     Trước đây đoạn biển chỉ là "hạ địa hình xuống dưới mặt nước" nên trông như
     một dải xám trống. Thêm 3 cụm: tảng băng trôi, vệt bọt sóng, và ánh sáng lạnh
     hắt lên từ mặt nước — đủ để 3 đoạn biển đọc ra là "đang vượt biển". */
  const seaLife = [];
  {
    const seaZ = BOUNDS.map((b) => zAt(b));
    const floeGeo = new THREE.DodecahedronGeometry(1, 0);
    const floeMat = new THREE.MeshStandardMaterial({ color: 0xdff2ff, roughness: 0.55, flatShading: true });
    const floes = [];
    for (let i = 0; i < 64; i++) {
      const band = i % 3;
      const z = seaZ[band] + (Math.random() - 0.5) * 26;
      const x = roadX(z) + (Math.random() - 0.5) * 120;
      const s = 0.6 + Math.random() * 2.4;
      const m = new THREE.Mesh(floeGeo, floeMat);
      m.position.set(x, SEA_Y + 0.12 * s, z);
      m.scale.set(s, s * 0.28, s * (0.7 + Math.random() * 0.6));
      m.rotation.y = Math.random() * 6.28;
      m.userData = { x, z, s, ph: Math.random() * 6.28 };
      scene.add(m);
      floes.push(m);
    }
    seaLife.push({ kind: 'floe', items: floes });

    const foamGeo = new THREE.PlaneGeometry(1, 0.10);
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xbfe4f5, transparent: true, opacity: 0.5, depthWrite: false });
    const foams = [];
    for (let i = 0; i < 90; i++) {
      const band = i % 3;
      const z = seaZ[band] + (Math.random() - 0.5) * 34;
      const x = roadX(z) + (Math.random() - 0.5) * 150;
      const m = new THREE.Mesh(foamGeo, foamMat);
      const s = 3 + Math.random() * 9;
      m.rotation.x = -Math.PI / 2;
      m.scale.set(s, s, 1);
      m.position.set(x, SEA_Y + 0.05, z);
      m.userData = { ph: Math.random() * 6.28 };
      scene.add(m);
      foams.push(m);
    }
    seaLife.push({ kind: 'foam', items: foams });

    // ánh sáng lạnh hắt từ mặt biển lên (chỉ 3 chỗ, đèn điểm rẻ)
    for (const z of seaZ) {
      const l = new THREE.PointLight(0x7fd0e8, 12, 80, 2);
      l.position.set(roadX(z), SEA_Y + 6, z);
      scene.add(l);
      seaLife.push({ kind: 'light', items: [l] });
    }
  }

  const PAL = { zenith: new THREE.Color(), mid: new THREE.Color(), horizon: new THREE.Color(),
    base: new THREE.Color(), rock: new THREE.Color(), snow: new THREE.Color(), accent: new THREE.Color(),
    fogD: 0, snowAmt: 0 };
  function paletteAt(t) {
    const band = 0.06;
    let i = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, other = i, a = 0;
    for (let k = 0; k < BOUNDS.length; k++) {
      const dd = t - BOUNDS[k];
      if (Math.abs(dd) < band) {
        if (dd < 0) { i = k; other = k + 1; a = (dd + band) / (2 * band); }
        else { i = k + 1; other = k; a = (band - dd) / (2 * band); }
      }
    }
    const A = REGIONS[i], B = REGIONS[other];
    for (const k of ['zenith', 'mid', 'horizon', 'base', 'rock', 'snow', 'accent']) PAL[k].copy(A[k]).lerp(B[k], a);
    PAL.fogD = lerp(A.fogD, B.fogD, a);
    PAL.snowAmt = lerp(A.snowAmt, B.snowAmt, a);
    return PAL;
  }
  const _c = new THREE.Color();
  let lastColorT = -1;
  function updateTerrainColors() {
    for (let i = 0; i < terrPos.count; i++) {
      const y = terrPos.getY(i);
      const slope = 1 - Math.abs(terrNrm.getY(i));
      const c = _c.copy(PAL.base);
      c.lerp(PAL.rock, smoothstep(0.22, 0.6, slope) * 0.85);
      const snowT = clamp((y - 3) / 18, 0, 1) * PAL.snowAmt;
      c.lerp(PAL.snow, Math.min(1, snowT * 1.25) * (1 - smoothstep(0.4, 0.78, slope)));
      const v = 0.82 + terrVari[i] * 0.32;
      terrColors[i * 3] = c.r * v; terrColors[i * 3 + 1] = c.g * v; terrColors[i * 3 + 2] = c.b * v;
    }
    terrColorAttr.needsUpdate = true;
  }

  /* ---------- 12 mốc ---------- */
  const GLOW = glowTexture();
  const beacons = [];
  {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 3.2, 8);
    const ringGeo = new THREE.TorusGeometry(0.55, 0.055, 8, 24);
    for (let i = 0; i < 12; i++) {
      const t = (i + 0.5) / 12;
      const z = zAt(t), x = roadX(z) + (i % 2 ? 1 : -1) * 3.4;
      const reg = REGIONS[Math.min(3, Math.floor(t * 4))];
      const g = new THREE.Group();
      g.position.set(x, terrainY(x, z), z);
      const pole = new THREE.Mesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0x2a3646, roughness: 0.55, metalness: 0.25 }));
      pole.position.y = 1.6; g.add(pole);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({
        color: reg.accent, emissive: reg.accent, emissiveIntensity: 1.1, roughness: 0.35 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 2.55; g.add(ring);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: GLOW, color: reg.accent, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
      halo.scale.setScalar(2.8); halo.position.y = 2.55; g.add(halo);
      scene.add(g);
      beacons.push({ ring, halo, phase: i * 0.7 });
    }
  }

  /* ---------- tuyết 2 tầng (khối nhỏ, giữ nhẹ) ---------- */
  const snowLayers = [];
  [[260, 0.20, 1.1, 0.5], [140, 0.34, 2.2, 0.7]].forEach(([n, size, speed, op]) => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (Math.random() - 0.5) * 90;
      p[i * 3 + 1] = Math.random() * 30 - 5;
      p[i * 3 + 2] = (Math.random() - 0.5) * 90;
      ph[i] = Math.random() * 6.28;
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({
      size, map: GLOW, transparent: true, opacity: op, depthWrite: false, alphaTest: 0.01 }));
    scene.add(pts);
    snowLayers.push({ pts, speed, ph });
  });

  /* ---------- đường bay nướng sẵn: 12 mốc + điểm giữa, CatmullRom kín ---------- */
  const roadPoint = (t) => { const z = zAt(clamp(t, 0, 1)), x = roadX(z); return new THREE.Vector3(x, terrainY(x, z), z); };
  const tOfNight = (n) => (n <= 0 ? 0.005 : (Math.min(12, n) - 0.5) / 12);
  const FLY_N = 384;                      // mẫu nướng sẵn → phát lại không tính toán mỗi frame
  const flyPos = new Float32Array(FLY_N * 3);
  const flyLook = new Float32Array(FLY_N * 3);
  {
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: 12 }, (_, i) => roadPoint(tOfNight(i + 1))), true, 'catmullrom', 0.5);
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _l = new THREE.Vector3();
    for (let i = 0; i < FLY_N; i++) {
      const u = i / FLY_N;
      curve.getPoint(u, _a);
      curve.getPoint((u + 0.004) % 1, _b);
      _d.copy(_b).sub(_a).normalize();
      const cx = _a.x - _d.x * 8.5, cz = _a.z - _d.z * 8.5;
      const cy = Math.max(_a.y + 3.3, terrainY(cx, cz) + 1.5);   // camera KHÔNG được chui đất
      flyPos[i * 3] = cx; flyPos[i * 3 + 1] = cy; flyPos[i * 3 + 2] = cz;
      _l.copy(_a).addScaledVector(_d, 16);
      flyLook[i * 3] = _l.x; flyLook[i * 3 + 1] = _a.y + 1.6; flyLook[i * 3 + 2] = _l.z;
    }
  }
  const _fp = new THREE.Vector3(), _fl = new THREE.Vector3();

  let flyU = 0;
  let flyTarget = 0;
  let moving = true;
  const FLY_PER_NIGHT = 1 / 12;

  function applyFly(progress) {
    const f = (progress % 1) * FLY_N;
    const i0 = Math.floor(f) % FLY_N, i1 = (i0 + 1) % FLY_N, tt = f - Math.floor(f);
    _fp.set(
      flyPos[i0 * 3] + (flyPos[i1 * 3] - flyPos[i0 * 3]) * tt,
      flyPos[i0 * 3 + 1] + (flyPos[i1 * 3 + 1] - flyPos[i0 * 3 + 1]) * tt,
      flyPos[i0 * 3 + 2] + (flyPos[i1 * 3 + 2] - flyPos[i0 * 3 + 2]) * tt);
    _fl.set(
      flyLook[i0 * 3] + (flyLook[i1 * 3] - flyLook[i0 * 3]) * tt,
      flyLook[i0 * 3 + 1] + (flyLook[i1 * 3 + 1] - flyLook[i0 * 3 + 1]) * tt,
      flyLook[i0 * 3 + 2] + (flyLook[i1 * 3 + 2] - flyLook[i0 * 3 + 2]) * tt);
    camera.position.copy(_fp);
    camera.lookAt(_fl);

    const pal = paletteAt(progress);
    sky.position.copy(camera.position);
    sky.material.uniforms.a.value.copy(pal.zenith);
    sky.material.uniforms.b.value.copy(pal.mid);
    sky.material.uniforms.c.value.copy(pal.horizon);
    sky.material.uniforms.d.value.copy(pal.horizon);
    scene.fog.color.copy(pal.horizon);
    scene.fog.density = pal.fogD;
    scene.background.copy(pal.horizon);
    roadMat.color.copy(pal.snow).lerp(pal.base, 0.4);
    glowMat.color.copy(pal.accent);
    waterMat.color.copy(pal.horizon).lerp(pal.mid, 0.35);
    if (Math.abs(progress - lastColorT) > 0.004) { updateTerrainColors(); lastColorT = progress; }
    sun.position.set(camera.position.x - 22, camera.position.y + 26, camera.position.z + 14);
    sun.target.position.copy(_fl);
  }

  const clock = new THREE.Clock();
  let acc = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (moving) {
      const d = flyTarget - flyU;
      if (Math.abs(d) < 0.0015) { flyU = flyTarget; }
      else flyU += d * Math.min(1, dt * 2.2);
    }
    applyFly(flyU + acc);
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (const { pts, speed, ph } of snowLayers) {
      const a = pts.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        let x = a.getX(i) + Math.sin(performance.now() * 0.0004 + ph[i]) * dt * 0.6;
        let y = a.getY(i) - dt * speed;
        let z = a.getZ(i);
        if (x - cx > 45) x -= 90; else if (x - cx < -45) x += 90;
        if (z - cz > 45) z -= 90; else if (z - cz < -45) z += 90;
        if (y < cy - 6) y = cy + 22;
        a.setXYZ(i, x, y, z);
      }
      a.needsUpdate = true;
    }
    for (const b of beacons) {
      b.halo.material.opacity = 0.62 + 0.22 * Math.sin(performance.now() * 0.0018 + b.phase);
      b.ring.rotation.z += 0.004;
    }
    // cảnh biển sống: băng trôi dập dềnh, bọt sóng nhấp nháy
    for (const group of seaLife) {
      if (group.kind === 'floe') {
        for (const m of group.items) {
          m.position.y = SEA_Y + 0.12 * m.userData.s + Math.sin(performance.now() * 0.0012 + m.userData.ph) * 0.10;
          m.rotation.y += dt * 0.05;
        }
      } else if (group.kind === 'foam') {
        for (const m of group.items) {
          m.material.opacity = 0.28 + 0.26 * (0.5 + 0.5 * Math.sin(performance.now() * 0.0016 + m.userData.ph));
        }
      }
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  function resize() {
    const w = host.clientWidth || 600, h = host.clientHeight || 170;
    camera.aspect = w / h;
    camera.fov = w / h < 1.2 ? 70 : 55;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  resize();
  addEventListener('resize', resize);
  requestAnimationFrame(frame);

  return {
    // Đi tới mốc của đêm n (1..12): bay có ease, không nhảy.
    setNight(n) {
      flyTarget = tOfNight(n);
      // đang ở 0 với đích xa → đặt luôn để không bay vòng qua nửa hành trình
      if (Math.abs(flyTarget - flyU) > 0.5) flyU = flyTarget;
      moving = true;
    },
    dispose() { renderer.dispose(); host.innerHTML = ''; },
  };
}
