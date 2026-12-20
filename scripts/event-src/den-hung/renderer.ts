import { getStageConfig } from './stages';
import type { StageConfig } from './types';

/**
 * Tham số trạng thái truyền từ Engine sang Renderer mỗi frame.
 * Thiết kế tách biệt hoàn toàn khỏi React để chạy ổn định 60fps & dễ copy vào Learn & Earn.
 */
export interface RenderState {
  stageId: 1 | 2 | 3 | 4;
  mode: 'title' | 'playing' | 'paused' | 'gameover';
  time: number;
  /** Tiến trình bước hiện tại của người hành hương (nội suy mượt 0..totalSteps) */
  climbPos: number;
  totalSteps: number;
  /** Nhảy / squash-stretch khi vừa leo bậc */
  hopPhase: number;
  /** Độ rung camera 0..1 */
  shakeTrauma: number;
  /** Loé sáng vàng trên màn khi đúng / combo */
  goldFlash: number;
  /** Loé đỏ xám nhẹ khi trả lời sai */
  wrongFlash: number;
  /** Combo hiện tại để điều chỉnh cường độ hào quang trống đồng */
  combo: number;
  /** Độ mờ nhẹ khi mở màn victory */
  victoryAura: number;
  /** Độ phóng đại & focus camera vào người hành hương khi vừa trả lời đúng (0..1) */
  focusZoom: number;
}

interface Particle {
  active: boolean;
  kind: 'petal' | 'spark' | 'smoke' | 'dust' | 'confetti';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
}

interface Shockwave {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  isDrum: boolean;
}

interface BambooStalk {
  side: -1 | 1;
  xRatio: number;
  width: number;
  heightRatio: number;
  lean: number;
  phase: number;
  segments: number;
  depth: 0 | 1; // 0 = xa, 1 = gần
}

interface StairPoint {
  x: number;
  y: number;
  scale: number;
}

const MAX_PARTICLES = 180;
const MAX_SHOCKWAVES = 8;

const FIVE_COLOR_FLAGS = ['#b92820', '#eab63e', '#2f6c4f', '#255c82', '#f7f1e3'];

/**
 * Renderer 2D Canvas thuần (zero external images) cho sự kiện Giỗ Tổ Hùng Vương.
 * Đã tích hợp offscreen caching, pooled ring buffer zero-GC, DPR scaling, và hỗ trợ reduced-motion.
 */
export class DenHungRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;

  // Offscreen cache cho bầu trời và dãy núi nhiều lớp
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private bgCacheKey = '';

  // Object pools (không tạo garbage trong rAF)
  private particles: Particle[] = [];
  private particleCursor = 0;
  private shockwaves: Shockwave[] = [];
  private shockCursor = 0;

  private bamboo: BambooStalk[] = [];
  private ambientSpawnAcc = 0;
  private smokeSpawnAcc = 0;
  private reducedMotion = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.bgCanvas = document.createElement('canvas');
    const bCtx = this.bgCanvas.getContext('2d');
    if (!bCtx) {
      throw new Error('Could not acquire offscreen 2D context');
    }
    this.bgCtx = bCtx;

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        kind: 'petal',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        rot: 0,
        vRot: 0,
        life: 0,
        maxLife: 1,
        color: '#ffe49e',
        alpha: 1,
      });
    }
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      this.shockwaves.push({
        active: false,
        x: 0,
        y: 0,
        radius: 0,
        maxRadius: 120,
        life: 0,
        maxLife: 0.7,
        color: '#f7c954',
        isDrum: true,
      });
    }

    this.initBamboo();
    this.resize(window.innerWidth, window.innerHeight);
  }

  private initBamboo() {
    const stalks: BambooStalk[] = [];
    const specs: Array<[side: -1 | 1, x: number, w: number, h: number, lean: number, d: 0 | 1]> = [
      [-1, 0.025, 13, 0.96, 0.05, 1],
      [-1, 0.068, 9, 0.84, 0.08, 0],
      [-1, 0.115, 7, 0.72, 0.11, 0],
      [-1, 0.165, 5.5, 0.6, 0.07, 0],
      [-1, 0.215, 5, 0.49, 0.12, 0],
      [1, 0.022, 14, 0.98, -0.05, 1],
      [1, 0.065, 10, 0.86, -0.09, 0],
      [1, 0.11, 7.5, 0.74, -0.1, 0],
      [1, 0.162, 6, 0.61, -0.06, 0],
      [1, 0.22, 4.8, 0.52, -0.11, 0],
    ];
    specs.forEach(([side, xRatio, width, heightRatio, lean, depth], idx) => {
      stalks.push({
        side,
        xRatio,
        width,
        heightRatio,
        lean,
        phase: idx * 1.17 + 0.4,
        segments: 7 + (idx % 3),
        depth,
      });
    });
    this.bamboo = stalks;
  }

  resize(width: number, height: number) {
    this.width = Math.max(320, Math.round(width));
    this.height = Math.max(420, Math.round(height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.bgCacheKey = '';
  }

  getSize() {
    return { width: this.width, height: this.height };
  }

  /** Tính toạ độ tâm các bậc đá uốn lượn từ chân núi lên ngôi đền trên đỉnh */
  getStairPoint(stepIdx: number, totalSteps: number, mode: RenderState['mode']): StairPoint {
    const t = totalSteps > 0 ? Math.max(0, Math.min(1, stepIdx / totalSteps)) : 0;
    const isMobile = this.width < 640;
    const isTitle = mode === 'title';

    // Khi ở title: cầu thang hơi lệch phải trên desktop để dành khoảng thoáng bên trái cho tiêu đề
    const centerShift = isTitle && !isMobile ? this.width * 0.19 : 0;
    const cx = this.width * 0.5 + centerShift;

    const startY = mode === 'playing' || mode === 'paused'
      ? this.height * (isMobile ? 0.555 : 0.625)
      : this.height * (isMobile ? 0.78 : 0.92);
    const endY = mode === 'playing' || mode === 'paused'
      ? this.height * (isMobile ? 0.255 : 0.29)
      : this.height * (isMobile ? 0.34 : 0.38);

    // Đường cong phối cảnh (gần chân núi trải rộng hơn, càng lên cao càng hội tụ)
    const easeT = 1 - Math.pow(1 - t, 1.48);
    const y = startY + (endY - startY) * easeT;

    // Uốn lượn hình chữ S nhẹ nhàng kiểu bậc đá sườn núi Nghĩa Lĩnh
    const swayAmp = (isMobile ? 0.08 : 0.068) * this.width * (1 - t * 0.55);
    const x = cx + Math.sin(t * Math.PI * 1.65 - 0.35) * swayAmp;
    const scale = 1.0 - t * 0.54;

    return { x, y, scale };
  }

  /** Kích hoạt sóng trống đồng Đông Sơn + tia sáng vàng khi trả lời đúng */
  triggerCorrectBurst(stageId: 1 | 2 | 3 | 4, climbPos: number, totalSteps: number, combo: number) {
    const stage = getStageConfig(stageId);
    const pt = this.getStairPoint(climbPos, totalSteps, 'playing');

    this.spawnShockwave(pt.x, pt.y - 18 * pt.scale, 130 + Math.min(combo, 4) * 26, stage.palette.drumGold, true);

    const count = Math.min(34, 16 + combo * 4);
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const spd = 45 + Math.random() * 145;
      this.spawnParticle({
        kind: i % 3 === 0 ? 'petal' : 'spark',
        x: pt.x,
        y: pt.y - 16 * pt.scale,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 36,
        size: i % 3 === 0 ? 4 + Math.random() * 4 : 2.5 + Math.random() * 3,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 6,
        maxLife: 0.55 + Math.random() * 0.55,
        color: i % 2 === 0 ? stage.palette.drumGold : '#fff7dc',
        alpha: 1,
      });
    }
  }

  /** Kích hoạt hiệu ứng ăn mừng khi hoàn thành chặng */
  triggerStageVictory(stageId: 1 | 2 | 3 | 4) {
    const stage = getStageConfig(stageId);
    const shrinePt = this.getStairPoint(1, 1, 'gameover');
    this.spawnShockwave(shrinePt.x, shrinePt.y - 28, Math.min(this.width, this.height) * 0.42, stage.palette.drumGold, true);
    for (let i = 0; i < 42; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      this.spawnParticle({
        kind: 'confetti',
        x: shrinePt.x,
        y: shrinePt.y - 24,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        size: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8,
        maxLife: 1.1 + Math.random() * 0.8,
        color: i % 3 === 0 ? stage.palette.drumGold : i % 3 === 1 ? '#d9483b' : '#fff5d1',
        alpha: 1,
      });
    }
  }

  /** Kích hoạt khói nhẹ khi trả lời sai */
  triggerWrongPuff(climbPos: number, totalSteps: number) {
    const pt = this.getStairPoint(climbPos, totalSteps, 'playing');
    this.spawnShockwave(pt.x, pt.y - 16 * pt.scale, 68, 'rgba(220, 120, 110, 0.7)', false);
    for (let i = 0; i < 10; i++) {
      const ang = Math.random() * Math.PI * 2;
      this.spawnParticle({
        kind: 'smoke',
        x: pt.x,
        y: pt.y - 18 * pt.scale,
        vx: Math.cos(ang) * 28,
        vy: -28 - Math.random() * 30,
        size: 7 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vRot: 0.4,
        maxLife: 0.55 + Math.random() * 0.35,
        color: 'rgba(225, 204, 196, 0.75)',
        alpha: 0.65,
      });
    }
  }

  private spawnParticle(cfg: Omit<Particle, 'active' | 'life'>) {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.life = 0;
    p.kind = cfg.kind;
    p.x = cfg.x;
    p.y = cfg.y;
    p.vx = cfg.vx;
    p.vy = cfg.vy;
    p.size = cfg.size;
    p.rot = cfg.rot;
    p.vRot = cfg.vRot;
    p.maxLife = cfg.maxLife;
    p.color = cfg.color;
    p.alpha = cfg.alpha;
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string, isDrum: boolean) {
    const sw = this.shockwaves[this.shockCursor];
    this.shockCursor = (this.shockCursor + 1) % MAX_SHOCKWAVES;
    sw.active = true;
    sw.x = x;
    sw.y = y;
    sw.radius = 12;
    sw.maxRadius = maxRadius;
    sw.life = 0;
    sw.maxLife = isDrum ? 0.78 : 0.45;
    sw.color = color;
    sw.isDrum = isDrum;
  }

  update(dt: number, state: RenderState) {
    const stage = getStageConfig(state.stageId);
    const motionFactor = this.reducedMotion ? 0.25 : 1;

    // Sinh lá trúc / hoa đại / bụi vàng bay lơ lửng
    this.ambientSpawnAcc += dt * (state.stageId === 4 ? 7.5 : 5.5) * motionFactor;
    while (this.ambientSpawnAcc >= 1) {
      this.ambientSpawnAcc -= 1;
      const fromTop = Math.random() < 0.6;
      const colors = stage.palette.petalColors;
      this.spawnParticle({
        kind: state.stageId === 4 && Math.random() < 0.45 ? 'dust' : 'petal',
        x: fromTop ? Math.random() * this.width : -16,
        y: fromTop ? -12 : Math.random() * this.height * 0.62,
        vx: 16 + Math.random() * 24,
        vy: 14 + Math.random() * 22,
        size: state.stageId === 4 ? 2.5 + Math.random() * 3.5 : 4 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 2.2,
        maxLife: 6 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 0.45 + Math.random() * 0.4,
      });
    }

    // Sinh khói hương bốc nhẹ ở đỉnh đền
    this.smokeSpawnAcc += dt * (state.stageId === 4 ? 5.5 : 2.6) * motionFactor;
    if (this.smokeSpawnAcc >= 1) {
      this.smokeSpawnAcc -= 1;
      const topPt = this.getStairPoint(state.totalSteps, state.totalSteps, state.mode);
      this.spawnParticle({
        kind: 'smoke',
        x: topPt.x + (Math.random() - 0.5) * 18,
        y: topPt.y - 26 * topPt.scale,
        vx: 6 + (Math.random() - 0.5) * 8,
        vy: -18 - Math.random() * 14,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vRot: 0.25,
        maxLife: 2.6 + Math.random() * 1.4,
        color: state.stageId === 4 ? 'rgba(255, 240, 200, 0.38)' : 'rgba(245, 239, 224, 0.3)',
        alpha: 0.42,
      });
    }

    // Dải bụi vàng theo đèn hoa đăng khi người hành hương đang nhảy bậc
    if (state.hopPhase > 0.04 && state.hopPhase < 0.96 && !this.reducedMotion) {
      const pPt = this.getStairPoint(state.climbPos, state.totalSteps, state.mode);
      const s = pPt.scale * (this.width < 640 ? 1.05 : 1.18);
      const hopArc = Math.sin(state.hopPhase * Math.PI);
      const jumpY = hopArc * (26 + state.focusZoom * 18) * s;
      if (Math.random() < 0.72) {
        this.spawnParticle({
          kind: 'spark',
          x: pPt.x + (Math.random() - 0.5) * 12,
          y: pPt.y - jumpY - 12 * s,
          vx: (Math.random() - 0.5) * 32,
          vy: -18 - Math.random() * 24,
          size: 2.2 + Math.random() * 2.8,
          rot: 0,
          vRot: 0,
          maxLife: 0.45 + Math.random() * 0.3,
          color: Math.random() < 0.5 ? '#ffe58f' : '#fff7dc',
          alpha: 0.95,
        });
      }
    }

    // Cập nhật particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      if (p.kind === 'petal') {
        p.x += (p.vx + Math.sin(state.time * 1.8 + p.rot) * 16) * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
      } else if (p.kind === 'spark' || p.kind === 'confetti') {
        p.vy += 200 * dt;
        p.vx *= 0.985;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
      } else if (p.kind === 'smoke') {
        p.x += (p.vx + Math.sin(state.time * 1.4 + p.y * 0.02) * 8) * dt;
        p.y += p.vy * dt;
        p.size += 8.5 * dt;
      } else {
        p.x += p.vx * 0.45 * dt;
        p.y += (p.vy - 8) * 0.3 * dt;
      }
    }

    // Cập nhật sóng trống đồng
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        sw.active = false;
        continue;
      }
      const prog = 1 - Math.pow(1 - sw.life / sw.maxLife, 3);
      sw.radius = 12 + (sw.maxRadius - 12) * prog;
    }
  }

  private ensureBackgroundCache(stage: StageConfig, mode: RenderState['mode']) {
    const key = `${stage.id}_${this.width}_${this.height}_${this.dpr}_${mode === 'title' ? 't' : 'p'}`;
    if (this.bgCacheKey === key) return;
    this.bgCacheKey = key;

    this.bgCanvas.width = Math.round(this.width * this.dpr);
    this.bgCanvas.height = Math.round(this.height * this.dpr);
    const ctx = this.bgCtx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const w = this.width;
    const h = this.height;
    const p = stage.palette;

    // 1. Bầu trời bình minh chuyển sắc
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
    sky.addColorStop(0, p.skyTop);
    sky.addColorStop(0.46, p.skyMid);
    sky.addColorStop(1, p.skyHorizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Vầng dương trên đỉnh Nghĩa Lĩnh
    const isMobile = w < 640;
    const sunShift = mode === 'title' && !isMobile ? w * 0.19 : 0;
    const sunX = w * 0.5 + sunShift;
    const sunY = h * (mode === 'playing' || mode === 'paused' ? 0.25 : 0.34);
    const sunR = Math.min(w, h) * (stage.id === 4 ? 0.44 : 0.36);

    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.05, sunX, sunY, sunR);
    glow.addColorStop(0, p.sunCore);
    glow.addColorStop(0.24, p.sunGlow);
    glow.addColorStop(1, 'rgba(255,215,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // 3. Ba lớp núi trùng điệp vùng đất tổ Phú Thọ
    this.drawMountainLayer(ctx, w, h, 0.46, 0.09, p.farMountain, stage.id * 1.7 + 0.5, 1.0);
    // Dải sương mờ giữa lớp núi xa và trung
    const mist1 = ctx.createLinearGradient(0, h * 0.38, 0, h * 0.56);
    mist1.addColorStop(0, 'rgba(255,244,218,0)');
    mist1.addColorStop(0.55, p.mistColor);
    mist1.addColorStop(1, 'rgba(255,244,218,0)');
    ctx.fillStyle = mist1;
    ctx.fillRect(0, h * 0.36, w, h * 0.24);

    this.drawMountainLayer(ctx, w, h, 0.54, 0.1, p.midMountain, stage.id * 2.9 + 1.1, 1.6);

    // Sương mù mỏng sát sườn núi
    const mist2 = ctx.createLinearGradient(0, h * 0.48, 0, h * 0.68);
    mist2.addColorStop(0, 'rgba(255,244,218,0)');
    mist2.addColorStop(0.5, p.mistColor);
    mist2.addColorStop(1, 'rgba(255,244,218,0)');
    ctx.fillStyle = mist2;
    ctx.fillRect(0, h * 0.48, w, h * 0.22);

    // Đồi gần hai bên tạo chiều sâu dẫn mắt về bậc thang trung tâm
    this.drawNearHill(ctx, w, h, p.nearHill, sunX);
  }

  private drawMountainLayer(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    baseYRatio: number,
    ampRatio: number,
    color: string,
    seed: number,
    freq: number,
  ) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    const steps = 42;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * w;
      const ridge =
        Math.sin(u * Math.PI * 2 * freq + seed) * 0.55 +
        Math.sin(u * Math.PI * 4.2 * freq + seed * 1.9) * 0.28 +
        Math.cos(u * Math.PI * 1.1 - seed * 0.6) * 0.35;
      const y = h * baseYRatio - ridge * h * ampRatio;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  private drawNearHill(ctx: CanvasRenderingContext2D, w: number, h: number, color: string, centerX: number) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.56);
    ctx.quadraticCurveTo(centerX * 0.45, h * 0.58, centerX, h * 0.52);
    ctx.quadraticCurveTo(centerX + (w - centerX) * 0.55, h * 0.58, w, h * 0.54);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Tán cây cổ thụ / bụi rậm mềm dọc sườn đồi tạo chiều sâu hội hoạ
    const shrubs = [0.08, 0.16, 0.24, 0.74, 0.83, 0.92];
    shrubs.forEach((rx, i) => {
      const sx = rx * w;
      const distFactor = Math.abs(sx - centerX) / Math.max(1, w * 0.5);
      const sy = h * (0.535 + distFactor * 0.042);
      const r = (24 + (i % 3) * 14) * (w < 640 ? 0.65 : 1);
      ctx.beginPath();
      ctx.arc(sx, sy + r * 0.35, r, Math.PI, 0, false);
      ctx.fill();
    });
  }

  /** Vẽ hoạ tiết trống đồng Đông Sơn (tâm mặt trời + vòng chim Lạc) */
  private drawDongSonMandala(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    rot: number,
    color: string,
    alpha: number,
    birdCount: number,
  ) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;

    // Các vòng đồng tâm đặc trưng mặt trống Ngọc Lũ
    const rings = [0.22, 0.38, 0.52, 0.72, 0.88, 1.0];
    rings.forEach((r, idx) => {
      ctx.lineWidth = idx === 4 || idx === 5 ? 2 : 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, radius * r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Ngôi sao mặt trời trung tâm (12 cánh)
    const starPoints = 12;
    ctx.beginPath();
    for (let i = 0; i < starPoints * 2; i++) {
      const ang = (Math.PI * i) / starPoints;
      const r = i % 2 === 0 ? radius * 0.21 : radius * 0.085;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Vành răng cưa / tam giác Đông Sơn
    const ticks = 36;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < ticks; i++) {
      const ang = (Math.PI * 2 * i) / ticks;
      const r1 = radius * 0.395;
      const r2 = radius * 0.49;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      ctx.lineTo(Math.cos(ang + 0.06) * r2, Math.sin(ang + 0.06) * r2);
      ctx.lineTo(Math.cos(ang + 0.12) * r1, Math.sin(ang + 0.12) * r1);
      ctx.stroke();
    }

    // Vành chim Lạc bay ngược chiều kim đồng hồ
    for (let i = 0; i < birdCount; i++) {
      const ang = (Math.PI * 2 * i) / birdCount;
      ctx.save();
      ctx.rotate(ang);
      ctx.translate(0, -radius * 0.62);
      ctx.beginPath();
      // Thân & mỏ dài đặc trưng chim Lạc
      ctx.moveTo(-14, 2);
      ctx.quadraticCurveTo(-4, -5, 10, -2);
      ctx.lineTo(22, -4); // mỏ
      ctx.lineTo(10, 2);
      // Cánh vươn cao
      ctx.lineTo(3, -11);
      ctx.lineTo(-4, 0);
      // Đuôi xoè
      ctx.lineTo(-18, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Vành chấm tròn nối tiếp
    const dots = 24;
    for (let i = 0; i < dots; i++) {
      const ang = (Math.PI * 2 * i) / dots;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * radius * 0.94, Math.sin(ang) * radius * 0.94, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawGodRays(ctx: CanvasRenderingContext2D, stage: StageConfig, state: RenderState, sunX: number, sunY: number) {
    const rayCount = stage.id === 4 ? 7 : 5;
    ctx.save();
    ctx.translate(sunX, sunY);
    for (let i = 0; i < rayCount; i++) {
      const baseAng = -Math.PI * 0.82 + (i / (rayCount - 1)) * Math.PI * 0.64;
      const sway = this.reducedMotion ? 0 : Math.sin(state.time * 0.25 + i * 1.3) * 0.035;
      const ang = baseAng + sway + Math.PI;
      const len = Math.min(this.width, this.height) * 0.92;
      const spread = 0.068 + (i % 2) * 0.025;

      ctx.save();
      ctx.rotate(ang);
      // Lớp hào quang ngoài mềm (tránh cạnh tam giác sắc gắt)
      const haloGrad = ctx.createLinearGradient(0, 0, 0, len);
      haloGrad.addColorStop(0, stage.palette.rayColor);
      haloGrad.addColorStop(0.55, 'rgba(255, 232, 178, 0.04)');
      haloGrad.addColorStop(1, 'rgba(255, 232, 178, 0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-Math.tan(spread * 1.65) * len, len);
      ctx.lineTo(Math.tan(spread * 1.65) * len, len);
      ctx.closePath();
      ctx.fill();

      // Lõi tia nắng nhẹ ở tâm
      const coreGrad = ctx.createLinearGradient(0, 0, 0, len * 0.82);
      coreGrad.addColorStop(0, stage.palette.rayColor);
      coreGrad.addColorStop(0.6, 'rgba(255, 238, 194, 0.03)');
      coreGrad.addColorStop(1, 'rgba(255, 238, 194, 0)');
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-Math.tan(spread * 0.62) * len * 0.82, len * 0.82);
      ctx.lineTo(Math.tan(spread * 0.62) * len * 0.82, len * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /** Vẽ mái đền cổ Việt Nam với đầu đao cong ở đỉnh mỗi chặng */
  private drawTempleShrine(
    ctx: CanvasRenderingContext2D,
    stage: StageConfig,
    cx: number,
    cy: number,
    scale: number,
    time: number,
  ) {
    const p = stage.palette;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Nền sân đá
    ctx.fillStyle = p.stairSide;
    ctx.fillRect(-84, 0, 168, 12);
    ctx.fillStyle = p.stairTop;
    ctx.fillRect(-78, -5, 156, 7);

    // Cổng tam quan (chặng 1) hoặc Ngôi đền (chặng 2–4)
    if (stage.id === 1) {
      // Thân cổng 3 vòm
      ctx.fillStyle = p.templeWall;
      ctx.fillRect(-62, -52, 124, 48);
      ctx.fillStyle = '#4c261f';
      // 3 lối đi vòm
      [-36, 0, 36].forEach((ox, i) => {
        const aw = i === 1 ? 26 : 16;
        const ah = i === 1 ? 34 : 26;
        ctx.beginPath();
        ctx.moveTo(ox - aw / 2, -4);
        ctx.lineTo(ox - aw / 2, -4 - ah + aw / 2);
        ctx.arc(ox, -4 - ah + aw / 2, aw / 2, Math.PI, 0, false);
        ctx.lineTo(ox + aw / 2, -4);
        ctx.closePath();
        ctx.fill();
      });
      this.drawCurvedRoof(ctx, 0, -50, 74, 24, p.roofCrimson, p.roofTrim);
      this.drawCurvedRoof(ctx, 0, -70, 44, 18, p.roofCrimson, p.roofTrim);
    } else {
      // Tường & cột gỗ son
      ctx.fillStyle = p.templeWall;
      ctx.fillRect(-54, -46, 108, 42);
      ctx.fillStyle = p.roofCrimson;
      [-48, -22, 22, 48].forEach((px) => {
        ctx.fillRect(px - 3.5, -46, 7, 42);
      });
      // Cửa bức bàn tối ấm ở giữa
      ctx.fillStyle = '#431f16';
      ctx.fillRect(-16, -34, 32, 30);
      // Đèn lồng đỏ treo 2 bên hiên
      [-35, 35].forEach((lx) => {
        const swing = this.reducedMotion ? 0 : Math.sin(time * 2.2 + lx) * 1.5;
        ctx.fillStyle = '#d9483b';
        ctx.beginPath();
        ctx.ellipse(lx + swing, -36, 5, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 224, 128, 0.8)';
        ctx.beginPath();
        ctx.arc(lx + swing, -36, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Mái chồng diêm (chặng 4 có thêm mái thượng lầu trang nghiêm)
      this.drawCurvedRoof(ctx, 0, -45, 78, 24, p.roofCrimson, p.roofTrim);
      if (stage.id >= 3) {
        ctx.fillStyle = p.templeWall;
        ctx.fillRect(-34, -64, 68, 18);
        this.drawCurvedRoof(ctx, 0, -64, 52, 20, p.roofCrimson, p.roofTrim);
      }
      if (stage.id === 4) {
        // Bầu hồ lô / mặt trời đồng trên đỉnh Đền Thượng
        ctx.fillStyle = p.drumGold;
        ctx.beginPath();
        ctx.arc(0, -90, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Lư hương đồng đặt trước thềm đền
    ctx.fillStyle = '#6c4d2d';
    ctx.fillRect(-10, -14, 20, 9);
    ctx.fillStyle = p.drumGold;
    ctx.beginPath();
    ctx.ellipse(0, -14, 12, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // 3 nén hương đỏ sáng nhẹ
    [-4, 0, 4].forEach((ix) => {
      ctx.strokeStyle = '#d9534f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ix, -14);
      ctx.lineTo(ix * 1.3, -24);
      ctx.stroke();
      ctx.fillStyle = '#ffdf7e';
      ctx.beginPath();
      ctx.arc(ix * 1.3, -24, 1.8 + Math.sin(time * 6 + ix) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  private drawCurvedRoof(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    halfW: number,
    height: number,
    roofColor: string,
    trimColor: string,
  ) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(-halfW - 10, -6); // đầu đao trái vút lên
    ctx.quadraticCurveTo(-halfW * 0.45, 2, -halfW * 0.25, -height);
    ctx.lineTo(halfW * 0.25, -height);
    ctx.quadraticCurveTo(halfW * 0.45, 2, halfW + 10, -6); // đầu đao phải vút lên
    ctx.quadraticCurveTo(0, 6, -halfW - 10, -6);
    ctx.closePath();
    ctx.fill();

    // Viền bờ nóc ánh vàng đồng
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-halfW - 10, -6);
    ctx.quadraticCurveTo(0, 5, halfW + 10, -6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.27, -height);
    ctx.lineTo(halfW * 0.27, -height);
    ctx.stroke();
    ctx.restore();
  }

  /** Vẽ bậc đá Nghĩa Lĩnh liền mạch có lan can đá hai bên + cờ hội ngũ sắc + đèn đá */
  private drawStaircase(ctx: CanvasRenderingContext2D, state: RenderState, stage: StageConfig) {
    const p = stage.palette;
    const total = Math.max(1, state.totalSteps);

    // Thân cầu thang đá liền khối bên dưới (tránh cảm giác các bậc rời lơ lửng)
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= total; i++) {
      const pt = this.getStairPoint(i, total, state.mode);
      const hw = 56 * pt.scale;
      if (i === 0) ctx.moveTo(pt.x - hw, pt.y + 18);
      else ctx.lineTo(pt.x - hw, pt.y + 8 * pt.scale);
    }
    for (let i = total; i >= 0; i--) {
      const pt = this.getStairPoint(i, total, state.mode);
      const hw = 56 * pt.scale;
      ctx.lineTo(pt.x + hw, pt.y + 8 * pt.scale);
    }
    ctx.closePath();
    ctx.fillStyle = '#3f382e';
    ctx.fill();

    // Lan can đá hai bên viền bậc thang
    const drawBalustrade = (side: -1 | 1) => {
      ctx.beginPath();
      for (let i = 0; i <= total; i++) {
        const pt = this.getStairPoint(i, total, state.mode);
        const bx = pt.x + side * (56 * pt.scale);
        const by = pt.y - 10 * pt.scale;
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      for (let i = total; i >= 0; i--) {
        const pt = this.getStairPoint(i, total, state.mode);
        const bx = pt.x + side * (56 * pt.scale);
        const by = pt.y + 6 * pt.scale;
        ctx.lineTo(bx, by);
      }
      ctx.closePath();
      ctx.fillStyle = '#5c5243';
      ctx.fill();

      // Đường gờ sáng trên tay vịn lan can đá
      ctx.beginPath();
      for (let i = 0; i <= total; i++) {
        const pt = this.getStairPoint(i, total, state.mode);
        const bx = pt.x + side * (56 * pt.scale);
        const by = pt.y - 10 * pt.scale;
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.strokeStyle = p.stairTop;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    };

    drawBalustrade(-1);
    drawBalustrade(1);
    ctx.restore();

    // Vẽ từng bậc đá từ trên xuống dưới kèm mặt riser nối liền bậc kế tiếp
    for (let i = total; i >= 0; i--) {
      const pt = this.getStairPoint(i, total, state.mode);
      const nextPt = i > 0 ? this.getStairPoint(i - 1, total, state.mode) : null;
      const stepW = 98 * pt.scale;
      const stepH = Math.max(7, 15 * pt.scale);
      const cleared = i <= Math.floor(state.climbPos + 0.05);

      // Cờ hội ngũ sắc dọc 2 bên bậc chẵn
      if (i > 0 && i < total && i % 2 === 0) {
        const flagSide = i % 4 === 0 ? -1 : 1;
        this.drawFestivalFlag(
          ctx,
          pt.x + flagSide * (stepW * 0.56 + 10 * pt.scale),
          pt.y - 4 * pt.scale,
          pt.scale,
          state.time,
          i,
        );
      }

      // Đèn đá ven bậc
      if (i === 1 || i === Math.floor(total / 2) || i === total - 1) {
        this.drawStoneLantern(ctx, pt.x - (stepW * 0.62 + 8 * pt.scale), pt.y - 3 * pt.scale, pt.scale, state.time + i);
      }

      // Cổ bậc đá (riser) nối xuống bậc phía dưới giúp cầu thang liền khối
      if (nextPt) {
        const nextW = 98 * nextPt.scale;
        ctx.fillStyle = cleared ? '#7c663e' : '#534b3d';
        ctx.beginPath();
        ctx.moveTo(pt.x - stepW * 0.49, pt.y + stepH * 0.25);
        ctx.lineTo(pt.x + stepW * 0.49, pt.y + stepH * 0.25);
        ctx.lineTo(nextPt.x + nextW * 0.49, nextPt.y - stepH * 0.2);
        ctx.lineTo(nextPt.x - nextW * 0.49, nextPt.y - stepH * 0.2);
        ctx.closePath();
        ctx.fill();
      }

      // Mặt trước bậc đá
      ctx.fillStyle = cleared ? '#a3895a' : p.stairSide;
      ctx.beginPath();
      ctx.roundRect(pt.x - stepW / 2, pt.y, stepW, stepH, 3 * pt.scale);
      ctx.fill();

      // Mặt trên bậc đá
      ctx.fillStyle = cleared ? p.drumGold : p.stairTop;
      ctx.beginPath();
      ctx.roundRect(pt.x - stepW * 0.51, pt.y - stepH * 0.44, stepW * 1.02, stepH * 0.66, 3 * pt.scale);
      ctx.fill();

      // Highlight nhẹ mép bậc đá
      ctx.fillStyle = cleared ? '#fff5d1' : p.stairHighlight;
      ctx.globalAlpha = cleared ? 0.85 : 0.42;
      ctx.fillRect(pt.x - stepW * 0.45, pt.y - stepH * 0.38, stepW * 0.9, Math.max(1.5, 2.2 * pt.scale));
      ctx.globalAlpha = 1;
    }
  }

  private drawFestivalFlag(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    time: number,
    seed: number,
  ) {
    const poleH = 62 * scale;
    const wave = this.reducedMotion ? 0 : Math.sin(time * 3.1 + seed * 0.8) * 6 * scale;
    ctx.save();
    ctx.translate(x, y);

    // Cán cờ tre
    ctx.strokeStyle = '#6f5130';
    ctx.lineWidth = Math.max(1.4, 2.6 * scale);
    ctx.beginPath();
    ctx.moveTo(0, 6 * scale);
    ctx.lineTo(0, -poleH);
    ctx.stroke();

    // Lá cờ ngũ sắc vuông lượn sóng
    const fw = 26 * scale;
    const fh = 26 * scale;
    const flagColor = FIVE_COLOR_FLAGS[seed % FIVE_COLOR_FLAGS.length];
    ctx.fillStyle = flagColor;
    ctx.beginPath();
    ctx.moveTo(0, -poleH + 3 * scale);
    ctx.quadraticCurveTo(fw * 0.5, -poleH + 3 * scale + wave * 0.5, fw, -poleH + 6 * scale + wave);
    ctx.lineTo(fw - 3 * scale, -poleH + fh + wave);
    ctx.quadraticCurveTo(fw * 0.5, -poleH + fh + wave * 0.5, 0, -poleH + fh + 2 * scale);
    ctx.closePath();
    ctx.fill();

    // Viền vàng cờ hội
    ctx.strokeStyle = '#f6c858';
    ctx.lineWidth = Math.max(1, 1.8 * scale);
    ctx.strokeRect(fw * 0.16, -poleH + 7 * scale + wave * 0.25, fw * 0.55, fh * 0.55);
    ctx.restore();
  }

  private drawStoneLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    t: number,
  ) {
    const pulse = 0.72 + Math.sin(t * 2.8) * 0.2;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Quầng sáng ấm của đèn đá
    const glow = ctx.createRadialGradient(0, -24, 2, 0, -24, 30);
    glow.addColorStop(0, `rgba(255, 224, 130, ${0.52 * pulse})`);
    glow.addColorStop(1, 'rgba(255, 200, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -24, 30, 0, Math.PI * 2);
    ctx.fill();

    // Thân đèn đá
    ctx.fillStyle = '#5a584d';
    ctx.fillRect(-5, -18, 10, 20);
    ctx.fillRect(-9, 0, 18, 5);
    // Lồng đèn sáng vàng
    ctx.fillStyle = '#ffd978';
    ctx.fillRect(-5, -28, 10, 10);
    // Mái đèn đá
    ctx.fillStyle = '#47453c';
    ctx.beginPath();
    ctx.moveTo(-12, -28);
    ctx.lineTo(0, -37);
    ctx.lineTo(12, -28);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /** Vẽ nhân vật người hành hương đội nón lá cầm đèn sen vàng */
  private drawPilgrim(ctx: CanvasRenderingContext2D, state: RenderState, stage: StageConfig) {
    const pt = this.getStairPoint(state.climbPos, state.totalSteps, state.mode);
    const s = pt.scale * (this.width < 640 ? 1.05 : 1.18);
    const hopArc = Math.sin(state.hopPhase * Math.PI);
    const jumpY = hopArc * (26 + state.focusZoom * 18) * s;
    const bob = this.reducedMotion ? 0 : Math.sin(state.time * 3.2) * 2.2 * s;
    const squashX = 1 - hopArc * 0.14 + (state.hopPhase > 0.82 ? 0.12 : 0);
    const squashY = 1 + hopArc * 0.2 - (state.hopPhase > 0.82 ? 0.11 : 0);

    ctx.save();
    ctx.translate(pt.x, pt.y - 4 * s);

    // Bóng tròn trên bậc đá
    ctx.fillStyle = 'rgba(20, 16, 12, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 16 * s * (1 - hopArc * 0.25), 5.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Quầng sáng đèn sen chiếu xuống bậc đá
    const floorGlow = ctx.createRadialGradient(14 * s, -4 * s, 2, 14 * s, -4 * s, 36 * s);
    floorGlow.addColorStop(0, 'rgba(255, 224, 132, 0.42)');
    floorGlow.addColorStop(1, 'rgba(255, 210, 100, 0)');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.arc(14 * s, -4 * s, 36 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -jumpY + bob);
    ctx.scale(squashX, squashY);

    // Áo choàng hành hương đỏ son – viền vàng
    ctx.fillStyle = '#a6261d';
    ctx.beginPath();
    ctx.moveTo(-12 * s, 0);
    ctx.quadraticCurveTo(-9 * s, -22 * s, -5 * s, -30 * s);
    ctx.lineTo(5 * s, -30 * s);
    ctx.quadraticCurveTo(9 * s, -22 * s, 12 * s, 0);
    ctx.closePath();
    ctx.fill();

    // Khăn choàng vàng đồng bay nhẹ
    const sashWave = this.reducedMotion ? 0 : Math.sin(state.time * 4.5) * 4 * s;
    ctx.strokeStyle = stage.palette.drumGold;
    ctx.lineWidth = 3 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -28 * s);
    ctx.quadraticCurveTo(-12 * s, -22 * s + sashWave, -17 * s, -11 * s + sashWave);
    ctx.stroke();

    // Nón lá Việt Nam đặc trưng
    ctx.fillStyle = '#f4dfb0';
    ctx.beginPath();
    ctx.moveTo(-17 * s, -32 * s);
    ctx.lineTo(0, -45 * s);
    ctx.lineTo(17 * s, -32 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c59d5f';
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();

    // Gậy trúc cầm đèn hoa sen vàng
    ctx.strokeStyle = '#6f5130';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(8 * s, -14 * s);
    ctx.lineTo(22 * s, -24 * s);
    ctx.stroke();

    // Đèn hoa đăng sen toả sáng
    const lg = ctx.createRadialGradient(22 * s, -20 * s, 1, 22 * s, -20 * s, 18 * s);
    lg.addColorStop(0, '#fff9de');
    lg.addColorStop(0.4, 'rgba(255, 206, 86, 0.72)');
    lg.addColorStop(1, 'rgba(255, 190, 70, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(22 * s, -20 * s, 18 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffe28a';
    ctx.beginPath();
    ctx.arc(22 * s, -20 * s, 4.8 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** Vẽ rừng trúc Việt Nam hai bên màn hình đung đưa trong gió */
  private drawBambooLayer(ctx: CanvasRenderingContext2D, stage: StageConfig, time: number, depth: 0 | 1) {
    const p = stage.palette;
    const isMobile = this.width < 640;
    const w = this.width;
    const h = this.height;

    for (const s of this.bamboo) {
      if (s.depth !== depth) continue;
      if (isMobile && s.xRatio > 0.12) continue;

      const baseX = s.side === -1 ? s.xRatio * w : w - s.xRatio * w;
      const sway = this.reducedMotion ? 0 : Math.sin(time * 0.9 + s.phase) * (depth === 1 ? 14 : 8);
      const topX = baseX + s.lean * w * 0.45 + sway;
      const topY = h * (1 - s.heightRatio);
      const segH = (h - topY) / s.segments;

      ctx.strokeStyle = depth === 1 ? p.bambooDark : p.bambooLight;
      ctx.globalAlpha = depth === 1 ? 0.94 : 0.62;
      ctx.lineWidth = s.width * (isMobile ? 0.72 : 1);
      ctx.lineCap = 'butt';

      for (let i = 0; i < s.segments; i++) {
        const t0 = i / s.segments;
        const t1 = (i + 1) / s.segments;
        const x0 = baseX + (topX - baseX) * t0;
        const y0 = h - i * segH;
        const x1 = baseX + (topX - baseX) * t1;
        const y1 = h - (i + 1) * segH;

        // Thân trúc thuôn dần từ gốc lên ngọn
        ctx.lineWidth = s.width * (isMobile ? 0.72 : 1) * (1 - t0 * 0.42);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1 + 1.5);
        ctx.stroke();

        // Đốt trúc & chùm lá dày dặn ở nửa trên
        if (i >= 1 && (i + Math.round(s.phase)) % 2 === 0) {
          this.drawBambooLeaves(
            ctx,
            x1,
            y1,
            s.side * -1,
            24 + (i % 3) * 8,
            depth === 1 ? p.bambooDark : p.bambooLight,
          );
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawBambooLeaves(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    dir: number,
    len: number,
    color: string,
  ) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    const angles = [dir * 0.35, dir * 0.85, dir * 1.25];
    angles.forEach((ang, i) => {
      const l = len * (i === 1 ? 1.15 : 0.88);
      ctx.save();
      ctx.rotate(ang + Math.PI * 0.12 * dir);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dir * l * 0.45, -4, dir * l, 2);
      ctx.quadraticCurveTo(dir * l * 0.45, 5, 0, 0);
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const t = p.life / p.maxLife;
      const fade = p.kind === 'petal' || p.kind === 'dust'
        ? Math.sin(t * Math.PI) * p.alpha
        : (1 - t) * p.alpha;

      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.kind === 'petal') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
      } else if (p.kind === 'smoke') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D) {
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      const t = sw.life / sw.maxLife;
      const alpha = (1 - t) * 0.8;
      ctx.save();
      ctx.translate(sw.x, sw.y);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.isDrum ? 3.5 * (1 - t * 0.5) : 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (sw.isDrum) {
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, sw.radius * 0.76, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  render(state: RenderState) {
    const stage = getStageConfig(state.stageId);
    this.ensureBackgroundCache(stage, state.mode);

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();
    // Focus zoom & pan nhẹ về phía người hành hương khi đang nhảy bậc thang
    // Clamp tx/ty để viền trời và núi luôn phủ kín 100% màn hình khi zoom
    const easeFocus = state.focusZoom * state.focusZoom * (3 - 2 * state.focusZoom);
    if (easeFocus > 0.005 && !this.reducedMotion) {
      const anchor = this.getStairPoint(state.climbPos, state.totalSteps, state.mode);
      const scale = 1 + easeFocus * 0.26;
      const targetScreenX = w * 0.5;
      const targetScreenY = h * 0.52;
      const rawTx = targetScreenX - anchor.x * scale;
      const rawTy = targetScreenY - (anchor.y - 26 * anchor.scale) * scale;
      const tx = Math.max(w - w * scale, Math.min(0, rawTx));
      const ty = Math.max(h - h * scale, Math.min(0, rawTy));
      ctx.translate(tx, ty);
      ctx.scale(scale, scale);
    }

    // Rung camera theo trauma^2 khi sai hoặc trống đồng vang mạnh
    if (state.shakeTrauma > 0.005 && !this.reducedMotion) {
      const amt = state.shakeTrauma * state.shakeTrauma * 10;
      const ox = (Math.sin(state.time * 57) * amt);
      const oy = (Math.cos(state.time * 43) * amt * 0.7);
      ctx.translate(ox, oy);
    }

    // 1. Nền trời & núi cached offscreen
    ctx.drawImage(this.bgCanvas, 0, 0, w, h);

    // 2. Tâm vầng dương & Trống đồng Đông Sơn xoay chậm
    const isMobile = w < 640;
    const sunShift = state.mode === 'title' && !isMobile ? w * 0.19 : 0;
    const sunX = w * 0.5 + sunShift;
    const sunY = h * (state.mode === 'playing' || state.mode === 'paused' ? 0.25 : 0.34);
    const drumRadius = Math.min(w, h) * (state.stageId === 4 ? 0.27 : 0.21);
    const drumAlpha =
      (state.stageId === 4 ? 0.34 : 0.16) +
      Math.min(0.22, state.combo * 0.04) +
      state.goldFlash * 0.25 +
      state.victoryAura * 0.25;

    this.drawGodRays(ctx, stage, state, sunX, sunY);
    this.drawDongSonMandala(
      ctx,
      sunX,
      sunY,
      drumRadius,
      this.reducedMotion ? 0 : state.time * (state.stageId === 4 ? 0.08 : 0.04),
      stage.palette.drumGold,
      Math.min(0.65, drumAlpha),
      state.stageId === 4 ? 12 : 8,
    );

    // 3. Rừng trúc xa
    this.drawBambooLayer(ctx, stage, state.time, 0);

    // 4. Đền thiêng ở đỉnh bậc đá
    const summitPt = this.getStairPoint(state.totalSteps, state.totalSteps, state.mode);
    const shrineScale = (isMobile ? 0.78 : 1.05) * (state.mode === 'title' ? 1.12 : 0.94);
    this.drawTempleShrine(ctx, stage, summitPt.x, summitPt.y - 4, shrineScale, state.time);

    // 5. Bậc đá uốn lượn + cờ hội ngũ sắc + đèn đá
    this.drawStaircase(ctx, state, stage);

    // 6. Người hành hương đang leo đền (khi ở Title đứng ở bậc khởi đầu)
    this.drawPilgrim(ctx, state, stage);

    // 7. Sóng trống đồng & hạt bay (lá trúc, hoa đại, khói hương, tia vàng)
    this.drawShockwaves(ctx);
    this.drawParticles(ctx);

    // 8. Rừng trúc tiền cảnh hai mép
    this.drawBambooLayer(ctx, stage, state.time, 1);

    // 9. Vignette ấm dịu bảo đảm độ tương phản chữ & thẻ câu hỏi
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.42,
      Math.min(w, h) * 0.28,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.75,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, stage.palette.vignetteTint);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // 10. Scrim tối nhẹ phần đáy ở màn playing giúp thẻ câu hỏi đọc sắc nét mà không cần backdrop-blur
    // Tự nhạt dần khi focusClimb để thấy trọn vẹn sườn núi & bậc thang
    if (state.mode === 'playing' || state.mode === 'paused') {
      const scrimAlpha = 0.72 * (1 - easeFocus * 0.72);
      const bottomScrim = ctx.createLinearGradient(0, h * 0.54, 0, h);
      bottomScrim.addColorStop(0, 'rgba(18, 12, 10, 0)');
      bottomScrim.addColorStop(1, `rgba(18, 12, 10, ${scrimAlpha.toFixed(3)})`);
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(0, h * 0.54, w, h * 0.46);
    }

    // 11. Flash phản hồi nhẹ khi đúng / sai
    if (state.goldFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 224, 130, ${state.goldFlash * 0.22})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (state.wrongFlash > 0.01) {
      ctx.fillStyle = `rgba(185, 48, 38, ${state.wrongFlash * 0.24})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }
}
