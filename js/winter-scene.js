// Cảnh 4 vùng winter — chuẩn chất lượng = docs/winter-kailash-dem.html
// (DEM thật + micro-relief + normal/bump map + Ngân Hà + cực quang + instancing).
// Viết lại thành module để 4 vùng dùng chung, KHÔNG copy 4 bản.
//
// Dùng: const scene = await mountScene(host, { region: 'kailash', texBase: 'tex/' });
//   scene.ready   → promise xong (hoặc await mountScene)
//   scene.flyTo(n)→ bay tới mốc đêm n (1..12)
//   scene.setAuto(on) → bật/tắt camera tự bay
//   scene.dispose()   → nhả GPU khi đóng overlay
import * as THREE from 'three';

/* ---------- bảng vùng: DEM + palette + tuyết + chi tiết ---------- */
// lat/lon lấy từ metadata DEM khi có; Kailash/Baikal lấy toạ độ đỉnh thật.
const REGIONS = {
  alaska: {
    dem: 'lituya_dem.json', lat: 58.6355, lon: -137.5733,
    vert: 1.25, exposure: 1.15, sun: 0xffe7c8, sunI: 2.4, hemi: 0x9fc0e8, hemiI: 1.15,
    sky: [0x050a18, 0x0c2136, 0x2a5f7a], fog: 0x1d4a63, fogD: 0.55,
    rock: 0x4a4a52, rockHi: 0x6d675c, rockDark: 0x22262e,
    snow: 0xf2f8ff, snowShade: 0x9db4d4, valley: 0x8d9aa4,
    snowPx: { line: 260, soft: 150, slope: 0.48, minAmt: 0.05 },
    aurora: true, pines: 300, shards: 0, ice: 0, water: { color: 0x123c52 }, camH: 0.78, camD: 0.64, lookY: 0.72,
  },
  kailash: {
    dem: 'kailash_range_dem.json', lat: 31.0667, lon: 81.3167,
    vert: 1.45, exposure: 0.92, sun: 0xffe8cf, sunI: 2.1, hemi: 0xa9b4e0, hemiI: 0.90,
    sky: [0x03060f, 0x1e2447, 0x3a4362], fog: 0x3a4362, fogD: 0.016 * 25.2,
    rock: 0x6b6154, rockHi: 0x93877a, rockDark: 0x2a241d,
    snow: 0xfbfdff, snowShade: 0x8fa4cc, valley: 0x7d7565,
    snowPx: { line: 5750, soft: 240, slope: 0.46, minAmt: 0.0 },
    aurora: false, pines: 0, shards: 0, ice: 0, flags: true, lakes: true, clouds: true, camH: 0.75, camD: 0.62,
  },
  baikal: {
    dem: 'baikal_dem.json', lat: 53.5587, lon: 108.1650,
    vert: 1.8, exposure: 1.00, sun: 0xe8f2ff, sunI: 2.0, hemi: 0x9dc4e8, hemiI: 0.50, moon: true,
    sky: [0x04070f, 0x0a1426, 0x1d3550], fog: 0x142a44, fogD: 0.55,
    rock: 0x76889a, rockHi: 0xa8bcc9, rockDark: 0x2b3944,
    snow: 0xeef4f8, snowShade: 0x9cbfd8, valley: 0x9db3bd,
    snowPx: { line: 540, soft: 170, slope: 0.52, minAmt: 0.10 },
    iceColor: 0x1d6fae, bump: 0.06, nrmS: 0.14, sunPos: [0.40, 0.33, 0.68], mist: 0.95,
    // Camera RIÊNG cho Baikal: hồ nằm nửa trái-dem, nên vòng bay chung (quay quanh tâm)
    // chỉ thấy băng ở góc khung. Hạ mắt xuống sát mặt hồ, nhìn chéo qua băng về phía bờ
    // → băng chiếm nửa TRƯỚC khung, tuyết bờ chỉ ở nền xa (sếp yêu cầu 2026-12-11).
    orbit: [[-0.36, 0.10, -0.42], [-0.22, 0.06, -0.24], [-0.08, 0.09, -0.10], [-0.26, 0.14, 0.02]],
    target: [0.10, 0.50, 0.22],
    aurora: false, pines: 2200, shards: 0, ice: 0, iceSheet: true, camH: 0.78, camD: 0.64, lookY: 0.72,
  },
  mauson: {
    dem: 'mauson_dem.json', lat: 21.8441, lon: 106.9801,
    vert: 1.9, exposure: 1.05, sun: 0xfff0da, sunI: 2.2, hemi: 0xa8c4e0, hemiI: 1.10,
    sky: [0x060b16, 0x122334, 0x37566a], fog: 0x27455c, fogD: 0.55,
    rock: 0x5a5a5e, rockHi: 0x8b8578, rockDark: 0x272a2c,
    snow: 0xf4fbff, snowShade: 0xa3bcd6, valley: 0x3b4a3c,
    snowPx: { line: 1250, soft: 160, slope: 0.44, minAmt: 0.0 },
    aurora: false, pines: 3200, shards: 0, ice: 0, temple: true, mist: 3.2, camH: 0.45, camD: 0.68,
  },
};

const KM = 1 / 1000;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function hash2(x, y) {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}
function fbm(x, y, oct) {
  let s = 0, amp = 0.5, f = 1;
  for (let k = 0; k < (oct || 4); k++) { s += amp * vnoise(x * f, y * f); f *= 2.03; amp *= 0.5; }
  return s;
}

export async function mountScene(host, opts) {
  const O = opts || {};
  const key = String(O.region || 'alaska');
  const R = REGIONS[key] || REGIONS.alaska;
  const texBase = O.texBase || 'tex/';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- DEM ---------- */
  const DEM = await fetch(texBase + R.dem).then((r) => {
    if (!r.ok) throw new Error('DEM ' + r.status);
    return r.json();
  });
  const N = DEM.N;
  const buf = Uint8Array.from(atob(DEM.b64), (c) => c.charCodeAt(0));
  const H16 = new Int16Array(buf.buffer, 0, N * N);
  const H = (i, j) => H16[j * N + i];
  let hMin = Infinity, hMax = -Infinity;
  for (let k = 0; k < N * N; k++) { const v = H16[k]; if (v < hMin) hMin = v; if (v > hMax) hMax = v; }

  const SIZE = ((N - 1) * (DEM.cell || 20)) * KM;          // cạnh vùng, km
  const yOf = (m) => (m - hMin) * KM * R.vert;

  /* ---------- renderer / scene ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    // Trần 1.5 chứ không 2: ở 1440×900 Retina, bản 2× render 2880×1800 mà mắt gần như
  // không phân biệt được với 1.5×, trong khi p95 khung giảm hẳn. Đo 2026-12-11.
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.setSize(host.clientWidth || innerWidth, host.clientHeight || innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = R.exposure;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
    // Sương phải theo TỶ LỆ cạnh vùng: hằng số tuyệt đối thì Alaska (7.6 km) không che
  // nổi mép lưới, còn Kailash (25 km) thì xoá sạch núi. 2.0/SIZE cho mép lưới ~95% sương
  // và núi gần chỉ ~9% — đúng tỷ lệ của winter-kailash-dem.html.
  scene.fog = new THREE.FogExp2(R.fog, (R.mist || 1.6) / SIZE);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.01, SIZE * 40);

  scene.add(new THREE.HemisphereLight(R.hemi, 0x2a2a26, R.hemiI));
  // hướng nguồn sáng chính. Baikal đặt trăng ở phía trước khung (camera nhìn +z) để
  // trăng HIỆN TRONG ẢNH và bóng đổ ra xa — sếp đòi "nguồn sáng chính rõ" 2026-12-11.
  const sunDir = R.sunPos || [3.15, 2.15, -1.45];
  const sun = new THREE.DirectionalLight(R.sun, R.sunI);
  sun.position.set(sunDir[0], sunDir[1], sunDir[2]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -SIZE * 0.12; sc.right = SIZE * 0.12;
  sc.top = SIZE * 0.12; sc.bottom = -SIZE * 0.12;
  sc.near = 0.1; sc.far = SIZE * 2;
  // bias âm nhỏ + ortho box lớn = sọc acne trên vách gần đứng (thấy ở Mẫu Sơn).
  // normalBias đẩy mẫu theo pháp tuyến, hết sọc mà không mất bóng rời.
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = SIZE * 0.004;
  scene.add(sun);
  // Baikal: trăng sáng là nguồn chính → đổ bóng mềm trên tuyết, tách sáng/tối.
  let moonDisc = null;
  const _msp = R.sunPos || [3.15, 2.15, -1.45];
  const moonDir = new THREE.Vector3(_msp[0], _msp[1], _msp[2]).normalize();
  if (R.moon) {
    moonDisc = new THREE.Sprite(new THREE.SpriteMaterial({
      map: (() => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 128;
        const cx2 = cv.getContext('2d');
        const gr = cx2.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,245,1)');
        gr.addColorStop(0.32, 'rgba(240,248,255,.95)');
        gr.addColorStop(0.42, 'rgba(200,225,255,.30)');
        gr.addColorStop(1, 'rgba(160,200,255,0)');
        cx2.fillStyle = gr; cx2.fillRect(0, 0, 128, 128);
        const t2 = new THREE.CanvasTexture(cv); t2.colorSpace = THREE.SRGBColorSpace;
        return t2;
      })(),
      transparent: true, depthWrite: false, fog: false,
    }));
    // trăng đặt CÙNG HƯỚNG với nguồn sáng chính → đĩa trăng nằm trong khung và bóng
    // tuyết đổ ra xa trăng, đúng vật lý. Toạ độ cố định nên đặt theo sunPos đã chuẩn hoá.
    moonDisc.scale.setScalar(SIZE * 0.085);
    moonDisc.position.set(moonDir.x * SIZE * 1.5, moonDir.y * SIZE * 1.5, moonDir.z * SIZE * 1.5);
    scene.add(moonDisc);
  }
  const rim = new THREE.DirectionalLight(0xa9b4e0, 0.70);
  rim.position.set(2.4, 0.9, -2.2);
  scene.add(rim);
  const bounce = new THREE.DirectionalLight(0x8fa6d8, R.iceSheet ? 0.45 : 0.55);
  bounce.position.set(-0.6, -1.0, -1.6);
  scene.add(bounce);
  // đèn phụ hắt vào vách tối (bay vòng qua nhiều hướng → phải sáng cả 4 phía)
  const fill = new THREE.DirectionalLight(0x9fb0cc, 0.30);
  fill.position.set(-2.6, 1.2, 2.0);
  scene.add(fill);

  /* ---------- trời: gradient + Ngân Hà + sao (+ cực quang tuỳ vùng) ---------- */
  const SKY_R = SIZE * 5;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_R, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      a: { value: new THREE.Color(R.sky[0]) },
      b: { value: new THREE.Color(R.sky[1]) },
      c: { value: new THREE.Color(R.sky[2]) },
      mw: { value: R.aurora ? 0.75 : 1.0 },
      aur: { value: R.aurora ? 1.0 : 0.0 },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      varying vec3 vP; uniform vec3 a,b,c; uniform float mw, aur;
      float hash(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
      float hash2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n3(vec3 p){
        vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        float n = 0.0;
        for(int z=0;z<2;z++)for(int y=0;y<2;y++)for(int x=0;x<2;x++){
          vec3 o = vec3(float(x),float(y),float(z));
          n += (1.0-abs(o.x-f.x))*(1.0-abs(o.y-f.y))*(1.0-abs(o.z-f.z))*hash(i+o);
        }
        return n;
      }
      float fbm3(vec3 p){ float s=0.0,am=0.5; for(int k=0;k<5;k++){ s+=am*n3(p); p*=2.03; am*=0.5; } return s; }
      void main(){
        vec3 dir = normalize(vP);
        float h = dir.y*0.5+0.5;
        vec3 col = mix(c, b, smoothstep(0.50,0.74,h));
        col = mix(col, a, smoothstep(0.70,0.99,h));
        col = mix(c, col, smoothstep(0.40,0.56,h));

        vec3 bandN = normalize(vec3(0.62, 0.58, 0.0));
        float dist = dot(dir, bandN);
        float band = exp(-pow(dist * 4.2, 2.0));
        float halo = exp(-pow(dist * 1.9, 2.0)) * 0.26;
        float dust = smoothstep(0.012, 0.055, abs(dist)) * 0.50;
        float cloud = fbm3(dir * 9.0) * 0.60 + fbm3(dir * 26.0) * 0.40;
        cloud = smoothstep(0.38, 0.72, cloud);
        float bandMask = (band + halo) * (1.0 - dust * 0.55);
        vec3 mwCol = mix(vec3(0.34,0.44,0.72), vec3(0.92,0.86,0.74), band);
        col += mwCol * bandMask * cloud * 0.22 * mw;
        float dense = hash(floor(dir * 1500.0));
        col += vec3(0.90,0.92,1.0) * bandMask * smoothstep(0.982, 1.0, dense) * 0.55 * mw;
        float grain = hash2(floor(dir.xz * 900.0) + floor(dir.y * 900.0));
        col += vec3(0.85,0.88,1.0) * bandMask * smoothstep(0.9950, 1.0, grain) * 0.20 * mw;

        float stars = 0.0;
        for (int layer = 0; layer < 3; layer++) {
          float scale  = layer == 0 ? 150.0 : (layer == 1 ? 300.0 : 620.0);
          float thresh = layer == 0 ? 0.55   : (layer == 1 ? 0.42   : 0.30);
          float radius = layer == 0 ? 0.085  : (layer == 1 ? 0.070  : 0.055);
          float power  = layer == 0 ? 0.95   : (layer == 1 ? 0.50   : 0.22);
          vec3 cell = floor(dir * scale), f = fract(dir * scale);
          vec3 rnd  = vec3(hash(cell), hash(cell + 17.0), hash(cell + 43.0));
          stars += smoothstep(radius, 0.0, length(f - rnd)) * step(thresh, hash(cell + 91.0)) * power;
        }
        stars *= smoothstep(0.47, 0.62, h) * (0.85 + 0.35 * (1.0 - abs(dist)));
        col += vec3(0.88, 0.92, 1.0) * stars;
        {
          vec3 cell = floor(dir * 70.0), f = fract(dir * 70.0);
          vec3 rnd  = vec3(hash(cell + 3.0), hash(cell + 29.0), hash(cell + 61.0));
          float d   = length(f - rnd);
          float present = step(0.55, hash(cell + 131.0));
          col += vec3(0.95, 0.96, 1.0) * (smoothstep(0.075, 0.0, d) + smoothstep(0.20, 0.0, d) * 0.10) * present * smoothstep(0.50, 0.66, h);
        }

        /* cực quang: dải dọc theo phương bắc, chỉ bật cho Alaska (aur=1) */
        if (aur > 0.5) {
          float az = atan(dir.x, -dir.z);
          float arc = exp(-pow((az - 0.15) * 1.5, 2.0)) * smoothstep(0.48, 0.70, h) * (1.0 - smoothstep(0.86, 0.99, h));
          float wav = 0.55 + 0.45 * sin(dir.x * 9.0 + dir.y * 7.0 + fbm3(dir * 5.0) * 6.0);
          float streak = smoothstep(0.34, 0.80, fbm3(vec3(dir.x * 14.0, dir.y * 3.0, dir.z * 14.0)));
          col += mix(vec3(0.10,0.95,0.62), vec3(0.35,0.42,0.98), smoothstep(0.70,0.95,h)) * arc * wav * streak * 0.85;
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1;
  scene.add(sky);

  /* ---------- texture đá CC0 ---------- */
  const TEX = {
    nrm: new THREE.TextureLoader().load(texBase + 'rock030_normal.jpg'),
    rgh: new THREE.TextureLoader().load(texBase + 'rock030_rough.jpg'),
  };
  {
    // anisotropic: vách dốc đứng nén UV theo một trục, thiếu nó thì texture kéo thành
    // tia dọc (Mẫu Sơn). Đây là 1 dòng và xoá hẳn hiện tượng đó.
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    for (const k in TEX) {
      TEX[k].wrapS = TEX[k].wrapT = THREE.RepeatWrapping;
      TEX[k].repeat.set(1, 1);
      TEX[k].anisotropy = aniso;
    }
  }

  /* ---------- lưới địa hình ---------- */
  const SEG = N - 1;
  // Lưới RỘNG hơn vùng DEM 30%: phần thừa là vành đất hạ dần chìm vào sương, nhờ vậy
  // mép plane không bao giờ lộ thành hình vuông (Alaska hay lộ nhất vì địa hình thấp).
  const EXT = 1.42;
  // Số ô = SEG (giữ NGUYÊN số đỉnh = mật độ như DEM gốc), chỉ mở rộng cạnh lưới.
  // Nhân cả số ô theo EXT thì vành 1.75× làm số tam giác tăng 3× → fps rơi 75→55.
  const geo = new THREE.PlaneGeometry(SIZE * EXT, SIZE * EXT, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const GS = SEG;                                       // số ô mỗi cạnh (giữ nguyên số đỉnh)
  const inner = new Float32Array(pos.count);
  const rimY = yOf(hMin) - SIZE * 0.30;   // vành chìm sâu dưới tầm mắt, không lộ cạnh
  const demAtUV = (x, z) => {
    // Nội suy SONG TUYẾN trên DEM — lấy mẫu nearest làm lưới thành bậc thang
    // (thấy rõ ở Alaska khi lưới hiển thị mịn hơn bước DEM 20 m).
    const fx = clamp((x / SIZE + 0.5) * (N - 1), 0, N - 1);
    const fz = clamp((z / SIZE + 0.5) * (N - 1), 0, N - 1);
    const i0 = Math.floor(fx), j0 = Math.floor(fz);
    const i1 = Math.min(N - 1, i0 + 1), j1 = Math.min(N - 1, j0 + 1);
    const tx = fx - i0, tz = fz - j0;
    return (H(i0, j0) * (1 - tx) + H(i1, j0) * tx) * (1 - tz)
         + (H(i0, j1) * (1 - tx) + H(i1, j1) * tx) * tz;
  };
  const TAPER_AT = 0.94;   // giữ địa hình THẬT tới sát mép DEM (r=1 = mép thật), rồi mới hạ
  for (let j = 0; j <= GS; j++) {
    for (let i = 0; i <= GS; i++) {
      const vi = j * (GS + 1) + i;
      const r = Math.max(Math.abs(pos.getX(vi)), Math.abs(pos.getZ(vi))) / (SIZE * 0.5);
      const k = clamp((1 - r) / (1 - TAPER_AT), 0, 1);
      inner[vi] = k;
      const s = k * k * (3 - 2 * k);
      // Vành ngoài KHÔNG hạ về mặt phẳng: hạ về một dải đồi gợn thấp. Vành phẳng
      // tuyệt đối hiện ra thành "tấm bàn xám" có cạnh rõ ở góc khung (coordinator bắt
      // được 2026-12-11). Đồi gợn + sương đọc ra thành dãy núi xa.
      const far = 1 - s;
      const ridgeFar = (fbm(pos.getX(vi) * 1.1 / Math.max(1, SIZE), pos.getZ(vi) * 1.1 / Math.max(1, SIZE), 4) - 0.5) * SIZE * 0.16 * far;
      pos.setY(vi, yOf(demAtUV(pos.getX(vi), pos.getZ(vi))) * s + (rimY + ridgeFar) * (1 - s));
    }
  }
  /* micro-relief: thêm gờ đá để ánh sáng bắt khối. Biên độ theo bước lưới. */
  {
    const cellM = DEM.cell || 20;
    const microAmp = Math.min(60, cellM * 0.85) * KM * R.vert;
    const lakeRef = DEM.lake || (hMin + 20);
    const onLake = (x, z) => {
      const i = clamp(Math.round((x / SIZE + 0.5) * (N - 1)), 0, N - 1);
      const j = clamp(Math.round((z / SIZE + 0.5) * (N - 1)), 0, N - 1);
      return H(i, j) < lakeRef + 6;
    };
    for (let j = 0; j <= GS; j++) {
      for (let i = 0; i <= GS; i++) {
        const vi = j * (GS + 1) + i;
        if (inner[vi] <= 0.02) continue;
        const x = pos.getX(vi), z = pos.getZ(vi);
        const f = 1.9 / Math.max(1, SIZE);                   // bước sóng ~ SIZE/1.9, an toàn với lưới 20–65 m
        const n1 = (fbm(x * f * 1.8, z * f * 1.8, 4) - 0.5) * 2;
        const n2 = (fbm(x * f * 4.2 + 31, z * f * 4.2 - 17, 3) - 0.5) * 2;
        const rough = 0.35 + 0.65 * Math.min(1, Math.abs(n1) * 1.6);
        // TRÊN MẶT BĂNG: gờ đá với biên độ ~nửa chiều cao camera → đọc thành "tuyết
        // lốm đốm trắng", không phải băng. Mặt hồ đông phải phẳng gần tuyệt đối.
        const iceF = R.iceSheet && onLake(x, z) ? 0.06 : 1;
        pos.setY(vi, pos.getY(vi) + (n1 * 0.7 + n2 * 0.3) * microAmp * rough * inner[vi] * iceF);
        // vành ngoài: vành phẳng tuyệt đối hiện ra thành "dải xám có hoa văn lưới" ở góc
        // khung (coordinator bắt được 2026-12-11). Thêm đồi gợn để nó đọc thành địa hình
        // xa chìm trong sương, không phải tấm phẳng.
        if (inner[vi] < 0.55) {
          const far = 1 - inner[vi];
          const ridge = (fbm(x * 0.85 / Math.max(1, SIZE), z * 0.85 / Math.max(1, SIZE), 4) - 0.5) * 2;
          pos.setY(vi, pos.getY(vi) + ridge * SIZE * 0.035 * far * far);
        }
      }
    }
  }
  geo.computeVertexNormals();
  {
    // Chiếu PLANAR từ trên xuống: trước đây cộng thêm y * 0.22 nên vách dốc đứng kéo
    // texture thành tia dọc (mip-stretch, thấy rõ ở Mẫu Sơn). Bỏ y đi, vách dốc sẽ
    // nhoè nhẹ đúng kiểu đá phủ tuyết — chấp nhận được, đổi lấy không còn tia.
    const uv = geo.attributes.uv;
    const sc = 1 / 0.32;                 // 1 tile texture ≈ 320 m — độc lập với cỡ vùng
    for (let vi = 0; vi < uv.count; vi++) {
      const x = pos.getX(vi), y = pos.getY(vi), z = pos.getZ(vi);
      // Chiếu phẳng CHỈ theo x/z thì vách dốc đứng có UV đứng yên theo phương dọc → texture
      // kéo thành sọc dọc. Cộng y vào cả hai trục để UV biến thiên theo chiều cao,
      // gần đúng triplanar mà không phải sửa shader.
      uv.setXY(vi, (x + y * 0.55) * sc, (z - y * 0.55) * sc);
    }
    uv.needsUpdate = true;
  }

  /* bump lớp 2 */
  let BTEX = null;
  {
    const BS = 256, data = new Uint8Array(BS * BS * 4);
    for (let y = 0; y < BS; y++) for (let x = 0; x < BS; x++) {
      let v = fbm(x / BS * 9, y / BS * 9, 5) * 0.62 + fbm(x / BS * 27 + 11, y / BS * 27 + 5, 3) * 0.38;
      v = clamp((v - 0.22) * 2.1, 0, 1);
      const o = (y * BS + x) * 4;
      data[o] = data[o + 1] = data[o + 2] = v * 255; data[o + 3] = 255;
    }
    const bt = new THREE.DataTexture(data, BS, BS, THREE.RGBAFormat);
    bt.wrapS = bt.wrapT = THREE.RepeatWrapping;
    bt.repeat.set(5, 5);
    bt.needsUpdate = true;
    BTEX = bt;
  }

  /* màu: đá + tuyết theo cao độ thật + độ dốc */
  /* Ô này có phải mặt băng hồ không (dùng cho MASK vật liệu và cho scatter cây).
     Một hàm duy nhất để cây không bao giờ mọc trên băng — lỗi sếp bắt 2026-12-11. */
  const lakeM = DEM.lake || (hMin + 20);
  function iceAt(i, j) {
    if (!R.iceSheet) return 0;
    // CHỈ theo cao độ. Trước đây còn đòi độ dốc ~0 → đáy hồ nhấp nhô để lại lỗ trắng
    // (tuyết lọt qua) giữa mặt băng, mắt đọc thành "băng lấm chấm" (sếp bắt 2026-12-11).
    return 1 - smoothstep(1, 6, H(i, j) - lakeM);
  }
  // Nội suy song tuyến iceAt theo toạ độ thế giới: màu băng và điều kiện trồng cây PHẢI
  // đọc CÙNG một mask. Trước đây màu dùng độ dốc pháp tuyến của lưới (đã làm mượt) còn
  // cây dùng độ dốc DEM thô → cây đứng giữa vùng tô xanh (sếp bắt 2026-12-11).
  function iceAtUV(x, z) {
    const fx = clamp((x / SIZE + 0.5) * (N - 1), 0, N - 1);
    const fz = clamp((z / SIZE + 0.5) * (N - 1), 0, N - 1);
    const i0 = Math.floor(fx), j0 = Math.floor(fz);
    const i1 = Math.min(N - 1, i0 + 1), j1 = Math.min(N - 1, j0 + 1);
    const tx = fx - i0, tz = fz - j0;
    return (iceAt(i0, j0) * (1 - tx) + iceAt(i1, j0) * tx) * (1 - tz)
         + (iceAt(i0, j1) * (1 - tx) + iceAt(i1, j1) * tx) * tz;
  }

  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const cRock = new THREE.Color(R.rock), cRockHi = new THREE.Color(R.rockHi);
  const cRockDark = new THREE.Color(R.rockDark), cSnow = new THREE.Color(R.snow);
  const cSnowShade = new THREE.Color(R.snowShade), cValley = new THREE.Color(R.valley);
  const cRim = new THREE.Color(R.fog);
  const cIce = new THREE.Color(R.iceColor || 0x2a86c9);
  const cShore = new THREE.Color(0x5c4b3d);   // đá ướt ven bờ
  const tmp = new THREE.Color();
  const colorAttr = new THREE.BufferAttribute(colors, 3);
  geo.setAttribute('color', colorAttr);
  const SNOW = R.snowPx;
  const relief = Math.max(1, hMax - hMin);
  for (let vi = 0; vi < pos.count; vi++) {
    const h = demAtUV(pos.getX(vi), pos.getZ(vi));
    const slope = 1 - Math.abs(nrm.getY(vi));
    tmp.copy(cValley).lerp(cRock, clamp((h - hMin) / (relief * 0.55), 0, 1));
    if (slope > 0.30) tmp.lerp(cRockDark, clamp((slope - 0.30) / 0.42, 0, 1) * 0.8);
    if (slope < 0.20) tmp.lerp(cRockHi, 0.42);
    const snowT = clamp((h - SNOW.line) / SNOW.soft, 0, 1);
    if (snowT > 0) {
      const flat = clamp((SNOW.slope - slope) / (SNOW.slope - 0.10), 0, 1);
      const amt = Math.min(1, snowT * (SNOW.minAmt + (1 - SNOW.minAmt) * flat));
      tmp.lerp(cSnowShade, Math.min(1, amt * 1.4) * 0.55);
      tmp.lerp(cSnow, amt);
    }
    // BAIKAL: dải thấp + phẳng = mặt hồ đóng băng, tô băng ngọc. Tô ở vertex color
    // thay vì đặt một tấm plane: plane khổng lồ cắt ngang đảo DEM thành "đảo bay"
    // (đã thấy trong ảnh kiểm 2026-12-11).
    if (R.iceSheet) {
      const wx = pos.getX(vi), wz = pos.getZ(vi);
      const iceT = iceAtUV(wx, wz);
      const dh = h - lakeM;
      // viền bờ: dải đá ướt nâu-xám ngay trên mặt hồ. Không có dải này, xanh chạm
      // trắng trực tiếp → mắt đọc thành một khối (sếp bắt 2026-12-11).
      const shoreT = smoothstep(1, 5, dh) * (1 - smoothstep(12, 24, dh));
      if (iceT > 0) tmp.lerp(cIce, Math.min(1, iceT * 3.0));
      // Vân nứt KHÔNG tô bằng vertex color: lưới 32 m/ô, vết nứt thật mảnh hơn một ô
      // nên mỗi đỉnh thành chấm ngẫu nhiên → mipmap gộp lại thi gan trắng lốm đốm
      // (ảnh kiểm 2026-12-11). Vết nứt rời rạc dùng tấm plane instanced bên dưới.
      if (shoreT > 0) tmp.lerp(cShore, shoreT * 0.8 * (1 - iceT));
    }
    if (inner[vi] < 1) tmp.lerp(cRim, Math.pow(1 - inner[vi], 1.6) * 0.95);
    colors[vi * 3] = tmp.r; colors[vi * 3 + 1] = tmp.g; colors[vi * 3 + 2] = tmp.b;
  }
  colorAttr.needsUpdate = true;

  /* Mask độ bóng: băng hồ BÓNG (ướt, phản chiếu trời), tuyết bờ MỜ (khô). three đọc
     roughnessMap.G + metalnessMap.B → đóng gói cả hai vào 1 texture N×N. Không có mask
     thì cả lưới chung roughness 0.95 → băng và tuyết cùng một vẻ (sếp chê 2026-12-11). */
  let iceMask = null;
  if (R.iceSheet) {
    const md = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const ice = iceAt(i, j);
      const o = (j * N + i) * 4;
      md[o] = 255;
      md[o + 1] = Math.round(255 - ice * 30);         // roughness: băng 0.88, tuyết 1.0

      md[o + 2] = 0;                                   // metalness 0: băng đêm là sương
      // giá, KHÔNG phải gương. metal>0 + trăng thẳng trục nhìn = vệt lóa cháy trắng
      // cả dải giữa khung, mất hẳn màu ngọc (ảnh kiểm 2026-12-11).
      md[o + 3] = 255;
    }
    iceMask = new THREE.DataTexture(md, N, N, THREE.RGBAFormat);
    iceMask.needsUpdate = true;
  }

  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, normalMap: TEX.nrm,
    roughnessMap: iceMask || TEX.rgh,
    metalnessMap: iceMask || null,
    bumpMap: BTEX, bumpScale: R.bump || 0.35,
    normalScale: new THREE.Vector2(R.nrmS || 0.62, R.nrmS || 0.62),
    roughness: iceMask ? 1.0 : 0.95, metalness: iceMask ? 1.0 : 0.02,
  }));
  terrain.receiveShadow = true; terrain.castShadow = true;
  scene.add(terrain);

  const groundY = (x, z) => {
    const i = clamp(Math.round((x / SIZE + 0.5) * (N - 1)), 0, N - 1);
    const j = clamp(Math.round((z / SIZE + 0.5) * (N - 1)), 0, N - 1);
    return yOf(H(i, j));
  };

  /* ---------- instancing: thông, đá, mảnh băng ---------- */
  const props = [];
  const dummy = new THREE.Object3D();

  function pineGeo() {
    const g = new THREE.Group();
    const trunk = new THREE.CylinderGeometry(0.012, 0.018, 0.10, 5);
    trunk.translate(0, 0.05, 0);
    const a = new THREE.ConeGeometry(0.058, 0.16, 7); a.translate(0, 0.16, 0);
    const b = new THREE.ConeGeometry(0.044, 0.13, 7); b.translate(0, 0.27, 0);
    const c = new THREE.ConeGeometry(0.030, 0.11, 7); c.translate(0, 0.37, 0);
    // gộp thành 1 buffer để 1 draw call
    const geos = [trunk, a, b, c];
    let total = 0;
    geos.forEach((x) => (total += x.attributes.position.count));
    const P = new Float32Array(total * 3), Nn = new Float32Array(total * 3);
    const idx = [];
    let off = 0;
    geos.forEach((x) => {
      const xp = x.attributes.position, xn = x.attributes.normal;
      for (let k = 0; k < xp.count; k++) {
        P[(off + k) * 3] = xp.getX(k); P[(off + k) * 3 + 1] = xp.getY(k); P[(off + k) * 3 + 2] = xp.getZ(k);
        Nn[(off + k) * 3] = xn.getX(k); Nn[(off + k) * 3 + 1] = xn.getY(k); Nn[(off + k) * 3 + 2] = xn.getZ(k);
      }
      const xi = x.index;
      if (xi) for (let k = 0; k < xi.count; k++) idx.push(xi.getX(k) + off);
      else for (let k = 0; k < xp.count; k++) idx.push(k + off);
      off += xp.count;
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(P, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
    out.setIndex(idx);
    out.computeBoundingSphere();
    return out;
  }

  function scatterProps(count, geometry, material, minS, maxS, maxSlope, yBias) {
    if (!count) return;
    const inst = new THREE.InstancedMesh(geometry, material, count);
    // castShadow=false: 1400 instance × shadow pass kéo p95 từ 15 lên 27 ms.
    // Bóng của cây ở tỷ lệ này gần như không thấy; địa hình vẫn tự đổ bóng.
    inst.castShadow = false;
    let placed = 0;
    for (let guard = 0; placed < count && guard < count * 8; guard++) {
      const x = (Math.random() - 0.5) * SIZE * 0.82;
      const z = (Math.random() - 0.5) * SIZE * 0.82;
      const i = clamp(Math.round((x / SIZE + 0.5) * (N - 1)), 0, N - 1);
      const j = clamp(Math.round((z / SIZE + 0.5) * (N - 1)), 0, N - 1);
      // độ dốc lấy từ DEM (lưới hiển thị đã mở rộng, chỉ số không còn trùng)
      const hx = H(clamp(i + 1, 0, N - 1), j) - H(clamp(i - 1, 0, N - 1), j);
      const hz = H(i, clamp(j + 1, 0, N - 1)) - H(i, clamp(j - 1, 0, N - 1));
      const cell = DEM.cell || 20;
      const slope = Math.min(1, Math.hypot(hx, hz) / (2 * cell) * 0.9);
      if (slope > maxSlope) continue;
      // Biên loại trừ rộng hơn mask (0.005) — mask mượt nên ngưỡng 0.04 vẫn để cây lọt ven băng.
      if (iceAt(i, j) > 0.005) continue;
      const s = minS + Math.random() * (maxS - minS);
      dummy.position.set(x, groundY(x, z) + (yBias || 0) * s, z);
      dummy.rotation.set(0, Math.random() * 6.28, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      inst.setMatrixAt(placed++, dummy.matrix);
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
    props.push(inst);
  }

  if (R.pines) {
    scatterProps(R.pines, pineGeo(), new THREE.MeshStandardMaterial({
      color: 0x1d3a2a, roughness: 0.92, flatShading: true,
    }), SIZE * 0.007, SIZE * 0.017, 0.55, -0.02);
  }
  if (R.shards) {
    const rg = new THREE.DodecahedronGeometry(1, 0);
    scatterProps(R.shards, rg, new THREE.MeshStandardMaterial({
      color: 0x515661, roughness: 0.9, flatShading: true,
    }), SIZE * 0.0007, SIZE * 0.0018, 0.85, -0.62);
  }
  /* Alaska = VỊNH: mặt nước lớn ở cao độ thấp của vùng (mực nước = hMin + 8 m).
     Không có mặt nước thì Alaska chỉ là "đồi tuyết", không đọc ra vịnh hẹp. */
  if (R.water) {
    const wy = yOf(hMin + 8);
    const wmat = new THREE.MeshStandardMaterial({
      color: R.water.color, roughness: 0.08, metalness: 0.45,
      emissive: 0x0a2333, emissiveIntensity: 0.7, transparent: true, opacity: 0.96,
    });
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 1.35, SIZE * 1.35), wmat);
    wm.rotation.x = -Math.PI / 2;
    wm.position.set(0, wy, 0);
    scene.add(wm);
    props.push(wm);
    // vệt sóng bạc
    const striping = new THREE.PlaneGeometry(SIZE * 0.06, SIZE * 0.0035);
    const smat = new THREE.MeshBasicMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.32, depthWrite: false });
    const foams = new THREE.InstancedMesh(striping, smat, 70);
    let pn = 0;
    for (let k = 0; k < 500 && pn < 70; k++) {
      const x = (Math.random() - 0.5) * SIZE * 1.2;
      const z = (Math.random() - 0.5) * SIZE * 1.2;
      if (groundY(x, z) > wy - 1) continue;              // chỉ trên mặt nước
      dummy.position.set(x, wy + 0.02, z);
      dummy.rotation.set(-Math.PI / 2, Math.random() * 6.28, 0);
      const sc = 0.5 + Math.random();
      dummy.scale.set(sc, sc, 1);
      dummy.updateMatrix();
      foams.setMatrixAt(pn++, dummy.matrix);
    }
    foams.count = pn;
    foams.instanceMatrix.needsUpdate = true;
    scene.add(foams);
    props.push(foams);
  }

  /* Baikal: vết nứt trắng trên mặt băng — chỉ đặt trên ô PHẲNG ở đúng mực hồ,
     và xoay bằng quaternion (Euler (-90, yaw, 0) làm vết nứt dựng đứng). */
  if (R.iceSheet) {
    const lakeM = DEM.lake || (hMin + 20);
    const cell = DEM.cell || 20;
    const crackGeo2 = new THREE.PlaneGeometry(1, 0.035);
    const crackMat2 = new THREE.MeshBasicMaterial({ color: 0xeafaff, transparent: true, opacity: 0.62, depthWrite: false });
    const cracks2 = new THREE.InstancedMesh(crackGeo2, crackMat2, 90);
    const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const qYaw = new THREE.Quaternion();
    let cn = 0;
    for (let k = 0; k < 3000 && cn < 90; k++) {
      const x = (Math.random() - 0.5) * SIZE * 0.9;
      const z = (Math.random() - 0.5) * SIZE * 0.9;
      const i = clamp(Math.round((x / SIZE + 0.5) * (N - 1)), 0, N - 1);
      const j = clamp(Math.round((z / SIZE + 0.5) * (N - 1)), 0, N - 1);
      if (Math.abs(H(i, j) - lakeM) > 3) continue;
      if (iceAt(i, j) < 0.5) continue;          // cùng mask với màu băng
      const hx = H(clamp(i + 1, 0, N - 1), j) - H(clamp(i - 1, 0, N - 1), j);
      const hz = H(i, clamp(j + 1, 0, N - 1)) - H(i, clamp(j - 1, 0, N - 1));
      if (Math.hypot(hx, hz) / (2 * cell) > 0.03) continue;
      qYaw.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.28);
      dummy.position.set(x, yOf(lakeM) + 0.02, z);
      dummy.quaternion.copy(qYaw).multiply(qFlat);
      const sc = SIZE * (0.05 + Math.random() * 0.20);
      dummy.scale.set(sc, sc, 1);
      dummy.updateMatrix();
      cracks2.setMatrixAt(cn++, dummy.matrix);
    }
    cracks2.count = cn;
    cracks2.instanceMatrix.needsUpdate = true;
    scene.add(cracks2);
    props.push(cracks2);
  }

  if (R.ice) {
    const ig = new THREE.PlaneGeometry(1, 0.12);
    const inst = new THREE.InstancedMesh(ig, new THREE.MeshStandardMaterial({
      color: 0xcdeaff, emissive: 0x5c9dc0, emissiveIntensity: 0.6,
      roughness: 0.25, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
    }), R.ice);
    let placed = 0;
    // Mặt hồ Baikal phẳng ở DEM.lake (456 m): chỉ rải vết nứt trên dải cao độ hẹp đó.
    // Trước đây rải theo "thấp hơn 22% chênh cao" → dính cả sườn dốc, vết nứt nằm ngang
    // hở khỏi mặt đất thành thanh dựng đứng (thấy trong ảnh kiểm 2026-12-11).
    const lakeY = DEM.lake || (hMin + 20);
    const cell = DEM.cell || 20;
    for (let k = 0; k < R.ice * 10 && placed < R.ice; k++) {
      const x = (Math.random() - 0.5) * SIZE * 0.8;
      const z = (Math.random() - 0.5) * SIZE * 0.8;
      const i = clamp(Math.round((x / SIZE + 0.5) * (N - 1)), 0, N - 1);
      const j = clamp(Math.round((z / SIZE + 0.5) * (N - 1)), 0, N - 1);
      const h = H(i, j);
      if (Math.abs(h - lakeY) > 6) continue;               // chỉ trên mặt hồ
      const hx = H(clamp(i + 1, 0, N - 1), j) - H(clamp(i - 1, 0, N - 1), j);
      const hz = H(i, clamp(j + 1, 0, N - 1)) - H(i, clamp(j - 1, 0, N - 1));
      if (Math.hypot(hx, hz) / (2 * cell) > 0.05) continue; // và chỉ chỗ phẳng
      const s = SIZE * (0.004 + Math.random() * 0.010);
      dummy.position.set(x, groundY(x, z) + 0.004, z);
      // xoay phẳng: -90° quanh X rồi quay quanh Y (đảo thứ tự thì vết nứt dựng đứng)
      dummy.rotation.set(-Math.PI / 2, Math.random() * 6.28, 0);
      dummy.scale.set(s, s, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(placed++, dummy.matrix);
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
    props.push(inst);
  }

  /* ---------- chi tiết văn hoá ---------- */
  if (R.flags) addPrayerFlags();
  if (R.lakes) addLakes();
  if (R.temple) addTemple();
  if (R.clouds) addLowClouds();

  function addPrayerFlags() {
    const COLS = [0x2f6fd0, 0xe0b32a, 0xd2452f, 0x2f9a52, 0xe8e8e8];
    const fg = new THREE.PlaneGeometry(SIZE * 0.0016, SIZE * 0.0020);
    const mats = COLS.map((c) => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.8 }));
    function line(ax, az, bx, bz, n, sag) {
      const grp = new THREE.Group();
      const ay = groundY(ax, az), by = groundY(bx, bz);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        const y = ay + (by - ay) * t + SIZE * 0.012 - Math.sin(t * Math.PI) * sag;
        const f = new THREE.Mesh(fg, mats[i % mats.length]);
        f.position.set(x, y, z);
        f.rotation.y = Math.random() * 0.5 - 0.25;
        f.userData.ph = Math.random() * 6.28;
        grp.add(f);
      }
      // cột gỗ hai đầu
      for (const [px, pz] of [[ax, az], [bx, bz]]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(SIZE * 0.0008, SIZE * 0.0010, SIZE * 0.026, 6),
          new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.95, flatShading: true }));
        pole.position.set(px, groundY(px, pz) + SIZE * 0.013, pz);
        pole.castShadow = true;
        grp.add(pole);
      }
      scene.add(grp);
      props.push(grp);
      return grp;
    }
    const c = SIZE * 0.06;
    line(-c * 1.3, c * 1.9, c * 1.1, c * 1.9, 15, SIZE * 0.004);
    line(-c * 0.7, c * 1.2, c * 1.5, c * 1.2, 13, SIZE * 0.0035);
    line(-c * 1.1, c * 0.5, c * 0.9, c * 0.5, 11, SIZE * 0.003);
  }

  function addLakes() {
    const manas = new THREE.Mesh(
      new THREE.CircleGeometry(SIZE * 0.022, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x14495c, roughness: 0.10, metalness: 0.06, emissive: 0x0a2432, emissiveIntensity: 0.55 }));
    const mx = -SIZE * 0.13, mz = -SIZE * 0.13;
    manas.position.set(mx, groundY(mx, mz) - SIZE * 0.004, mz);
    scene.add(manas);
    props.push(manas);

    const R2 = SIZE * 0.028, pts = [], STEPS = 64;
    for (let i = 0; i <= STEPS; i++) {
      const a = -1.05 + (i / STEPS) * 2.35;
      const thick = Math.sin((i / STEPS) * Math.PI) * 0.42 + 0.06;
      pts.push([Math.cos(a) * R2 * (1 - thick * 0.5), Math.sin(a) * R2 * (1 - thick * 0.5)]);
    }
    for (let i = STEPS; i >= 0; i--) {
      const a = -1.05 + (i / STEPS) * 2.35;
      const thick = Math.sin((i / STEPS) * Math.PI) * 0.42 + 0.06;
      pts.push([Math.cos(a) * R2 * (1 + thick * 0.5), Math.sin(a) * R2 * (1 + thick * 0.5)]);
    }
    const sh = new THREE.Shape();
    pts.forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z)));
    sh.closePath();
    const raksha = new THREE.Mesh(new THREE.ShapeGeometry(sh, 36).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x2c3a4c, roughness: 0.16, metalness: 0.08, emissive: 0x1a2430, emissiveIntensity: 0.5, side: THREE.DoubleSide }));
    const rx = SIZE * 0.06, rz = -SIZE * 0.024;
    raksha.position.set(rx, groundY(rx, rz) - SIZE * 0.0036, rz);
    raksha.rotation.y = 0.55;
    scene.add(raksha);
    props.push(raksha);
  }

  /* chùa Mẫu Sơn: thân + 2 mái + cổng, đủ nhận ra, rẻ */
  function addTemple() {
    const grp = new THREE.Group();
    const s = SIZE * 0.010;
    const body = new THREE.Mesh(new THREE.BoxGeometry(s * 1.6, s * 1.1, s * 1.2),
      new THREE.MeshStandardMaterial({ color: 0x6b4a34, roughness: 0.9, flatShading: true }));
    body.position.y = s * 0.55;
    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(s * 1.6, s * 0.7, 4),
      new THREE.MeshStandardMaterial({ color: 0x7a2b22, roughness: 0.75, flatShading: true }));
    roof1.position.y = s * 1.45; roof1.rotation.y = Math.PI / 4;
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(s * 1.2, s * 0.55, 4),
      new THREE.MeshStandardMaterial({ color: 0x7a2b22, roughness: 0.75, flatShading: true }));
    roof2.position.y = s * 1.95; roof2.rotation.y = Math.PI / 4;
    grp.add(body, roof1, roof2);
    grp.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    const tx = SIZE * 0.05, tz = SIZE * 0.04;
    grp.position.set(tx, groundY(tx, tz), tz);
    scene.add(grp);
    props.push(grp);
  }

  function addLowClouds() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g2 = c.getContext('2d');
    const grd = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,.5)');
    grd.addColorStop(0.42, 'rgba(255,255,255,.18)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = grd; g2.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    for (let i = 0; i < 26; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xb4b0d4, transparent: true, opacity: 0.20, depthWrite: false }));
      sp.scale.set(SIZE * (0.10 + Math.random() * 0.14), SIZE * (0.018 + Math.random() * 0.014), 1);
      sp.position.set((Math.random() - 0.5) * SIZE * 0.5, SIZE * 0.045 + Math.random() * SIZE * 0.03, -SIZE * (0.06 + Math.random() * 0.09));
      scene.add(sp);
      props.push(sp);
    }
  }

  /* ---------- tuyết bay ---------- */
  const snowLayers = [];
  {
    const mk = (n, size, speed) => {
      const g = new THREE.BufferGeometry();
      const p = new Float32Array(n * 3), ph = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        p[i * 3] = (Math.random() - 0.5) * SIZE * 0.28;
        p[i * 3 + 1] = Math.random() * SIZE * 0.12;
        p[i * 3 + 2] = (Math.random() - 0.5) * SIZE * 0.28;
        ph[i] = Math.random() * 6.28;
      }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const cv = document.createElement('canvas'); cv.width = cv.height = 32;
      const cx = cv.getContext('2d');
      const gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const pts = new THREE.Points(g, new THREE.PointsMaterial({
        size: size * SIZE, map: tx, transparent: true, opacity: 0.5, depthWrite: false, alphaTest: 0.01 }));
      scene.add(pts);
      props.push(pts);
      snowLayers.push({ pts, speed: speed * SIZE, ph });
    };
    mk(600, 0.0012, 0.0009);
    mk(320, 0.0020, 0.0016);
  }

  /* ---------- camera: đường bay nướng sẵn (CatmullRom kín) ----------
     Quỹ đạo QUANH khối núi, không men mặt đất: địa hình 4 vùng chênh cao 0.4–1.8 km,
     bay sát đất thì mất toàn cảnh (Kailash nhìn thấy toàn vách đen). */
  const FLY_N = 720;
  const flyPos = new Float32Array(FLY_N * 3);
  const flyLook = new Float32Array(FLY_N * 3);
  const RELIEF = (hMax - hMin) * KM * R.vert;          // đơn vị scene
  const BASE = yOf(hMin);
  // Mốc chung cho MỌI vùng: camera nổi trên mặt đất theo cả bề ngang (SIZE) lẫn chênh cao
  // (RELIEF) — chỉ dùng một trong hai thì vùng phẳng (Alaska) bị cắt cụt, vùng cao
  // (Kailash) thì lơ lửng. Nhìn vào tâm vùng ở ~1/4 chênh cao, bán kính vòng = 0.62 cạnh vùng.
  // Bố cục theo draft (winter-region-view.html SHOTS[0]): mắt cao 0.72×RELIEF, cách tâm
  // 0.58×SPAN, nhìn vào tầm 0.50×RELIEF, FOV 52 — khung NGANG rộng, chân trời thấp.
  // Trước đây tôi đặt mắt cao 0.55×RELIEF + 0.13×SIZE và nhìn xuống → núi chiếm kín khung.
  const eyeBase = BASE + RELIEF * (R.camH || 0.72);
  const lookY = BASE + RELIEF * (R.lookY || 0.50);
  {
    const S = SIZE * (R.camD || 0.58) * 0.5;
    const pts = R.orbit
      // Vùng có orbit riêng: toạ độ theo tỷ lệ cạnh vùng (x,z) + phần chênh cao (y).
      ? R.orbit.map(([x, y, z]) => [SIZE * x, y, SIZE * z])
      : [
      [-S * 1.75, 0.04, S * 1.30],
      [-S * 0.80, 0.12, S * 1.20],
      [S * 0.50, 0.02, S * 1.62],
      [S * 1.80, 0.10, S * 0.42],
      [S * 1.45, 0.16, -S * 1.32],
      [-S * 0.60, 0.06, -S * 1.72],
    ];
    const ring = R.orbit
      // orbit riêng: y là tỷ lệ chênh cao TÍNH TỪ ĐÁY (mặt hồ), không cộng camH
      ? pts.map(([x, y, z]) => new THREE.Vector3(x, BASE + RELIEF * y, z))
      : pts.map(([x, dy, z]) => new THREE.Vector3(x, eyeBase + RELIEF * dy, z));
    const curve = new THREE.CatmullRomCurve3(ring, true, 'catmullrom', 0.5);
    const p = new THREE.Vector3(), l = new THREE.Vector3();
    const tx = R.target ? SIZE * R.target[0] : null;
    for (let i = 0; i < FLY_N; i++) {
      const u = i / FLY_N;
      curve.getPoint(u, p);
      // không chui vào đất
      const y = Math.max(p.y, groundY(p.x, p.z) + SIZE * 0.02);
      flyPos[i * 3] = p.x; flyPos[i * 3 + 1] = y; flyPos[i * 3 + 2] = p.z;
      // nhìn vào tâm vùng, hơi lệch theo hướng bay để khung không chết
      if (tx !== null) l.set(tx, BASE + RELIEF * R.target[1], SIZE * R.target[2]);
      else l.set(p.x * 0.16, lookY + RELIEF * 0.10, p.z * 0.16);
      flyLook[i * 3] = l.x; flyLook[i * 3 + 1] = l.y; flyLook[i * 3 + 2] = l.z;
    }
  }
  let flyU = 0, flyTarget = 0, flyAuto = !reduced, flyRamp = 0;
  const FLY_SECONDS = 42;
  const _fp = new THREE.Vector3(), _fl = new THREE.Vector3();

  function applyFly(dt) {
    if (dt && flyAuto) flyU = (flyU + (dt / FLY_SECONDS) * 0.35 * (flyRamp * flyRamp * (3 - 2 * flyRamp))) % 1;
    if (dt) flyRamp = Math.min(1, flyRamp + dt / 2);
    // bay tới mốc chỉ định (khi bấm đêm): trượt mượt về đích
    if (flyTarget !== null) {
      const d = flyTarget - flyU;
      const wrapped = d - Math.round(d);                      // đường kín: đi vòng ngắn nhất
      if (Math.abs(wrapped) < 0.0008) { flyU = flyTarget; flyTarget = null; }
      else flyU = (flyU + wrapped * Math.min(1, (dt || 0) * 2.2)) % 1;
      if (flyU < 0) flyU += 1;
    }
    const f = flyU * FLY_N;
    const i0 = Math.floor(f) % FLY_N, i1 = (i0 + 1) % FLY_N;
    const t = f - Math.floor(f);
    const a = i0 * 3, b = i1 * 3;
    _fp.set(flyPos[a] + (flyPos[b] - flyPos[a]) * t,
      flyPos[a + 1] + (flyPos[b + 1] - flyPos[a + 1]) * t,
      flyPos[a + 2] + (flyPos[b + 2] - flyPos[a + 2]) * t);
    _fl.set(flyLook[a] + (flyLook[b] - flyLook[a]) * t,
      flyLook[a + 1] + (flyLook[b + 1] - flyLook[a + 1]) * t,
      flyLook[a + 2] + (flyLook[b + 2] - flyLook[a + 2]) * t);
    camera.position.copy(_fp);
    camera.fov = camera.aspect < 1 ? 66 : 52;
    camera.updateProjectionMatrix();
    camera.lookAt(_fl);
    sky.position.copy(camera.position);
    // trăng bám camera (như bầu trời): xa vô cực thì không được trôi khỏi khung khi bay
    if (moonDisc) moonDisc.position.copy(camera.position).addScaledVector(moonDir, SIZE * 1.8);
  }

  function resize() {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  /* ---------- vòng lặp ---------- */
  const clock = new THREE.Clock();
  let elapsed = 0, running = true, raf = 0;
  function tick() {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    if (dt) applyFly(dt);
    for (const s of snowLayers) {
      const arr = s.pts.geometry.attributes.position;
      for (let i = 0; i < arr.count; i++) {
        let y = arr.getY(i) - dt * s.speed;
        if (y < -SIZE * 0.01) y = SIZE * 0.12;
        arr.setY(i, y);
        arr.setX(i, arr.getX(i) + Math.sin(elapsed * 0.4 + s.ph[i]) * dt * SIZE * 0.002);
      }
      arr.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }
  applyFly(0);
  raf = requestAnimationFrame(tick);

  /* ---------- API ---------- */
  return {
    scene, camera, renderer,
    region: key,
    lat: R.lat, lon: R.lon,
    flyTo(n) {                              // đêm 1..12 → mốc tương ứng trên vòng
      const u = ((clamp(n, 1, 12) - 0.5) / 12);
      flyAuto = false;
      flyTarget = u;
    },
    setAuto(on) { flyAuto = !!on; if (on) flyTarget = null; },
    pause() { running = false; cancelAnimationFrame(raf); },
    resume() { if (!running) { running = true; clock.getDelta(); raf = requestAnimationFrame(tick); } },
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

export const WINTER_REGION_KEYS = Object.keys(REGIONS);
