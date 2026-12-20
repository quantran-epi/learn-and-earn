import { getStageConfig } from './stages';
import type { StageConfig } from './types';

export interface RenderState {
  stageId: 1 | 2 | 3 | 4;
  mode: 'title' | 'playing' | 'paused' | 'gameover';
  time: number;
  /** Tiến trình chèo thuyền trên bến hiện tại (nội suy mượt 0..totalSteps) */
  boatProgress: number;
  totalSteps: number;
  /** Khoảng cuộn cảnh song song theo số nhịp chèo */
  scrollDist: number;
  /** Pha chèo mái chèo 0..1 */
  oarPhase: number;
  /** Tốc độ lướt nhẹ thêm khi vừa khua chèo */
  surgeBoost: number;
  /** Độ rung camera nhẹ khi sai (va bèo/sương) */
  shakeTrauma: number;
  /** Ánh vàng nhẹ khi trả lời đúng */
  goldFlash: number;
  /** Sương xám đỏ nhẹ khi trả lời sai */
  wrongFlash: number;
  combo: number;
  /** Độ phóng đại camera focus vào thuyền khi đang lướt nước */
  focusZoom: number;
  victoryAura: number;
}

interface Particle {
  active: boolean;
  kind: 'petal' | 'droplet' | 'spark' | 'smoke' | 'mist';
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

interface Ripple {
  active: boolean;
  x: number;
  y: number;
  rx: number;
  ry: number;
  maxRx: number;
  life: number;
  maxLife: number;
  color: string;
}

const MAX_PARTICLES = 180;
const MAX_RIPPLES = 16;

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Renderer 2D Canvas phong cách Tranh Lụa Xuân / Màu Nước Hàng Trống (bright daylight silk-watercolor).
 * Khác biệt hoàn toàn với nền sơn mài tối của Đền Hùng:
 * - Bầu trời lụa ngọc trai & đĩa mặt trời đỏ son nhẹ
 * - Núi đá vôi karst đơn điệu (monotonic X, không tự cắt nét) soi bóng đúng tại đường chân nước hY
 * - Hai con đò (1 thuyền xa mờ trong sương + 1 thuyền nan tiền cảnh có cô lái đò khua mái chèo)
 * - Cây hoa gạo tán chùm tự nhiên trên bờ rêu đá, thắng cảnh rõ nét
 */
export class ChuaHuongRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;

  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private bgCacheKey = '';

  private particles: Particle[] = [];
  private particleCursor = 0;
  private ripples: Ripple[] = [];
  private rippleCursor = 0;

  private petalSpawnAcc = 0;
  private wakeSpawnAcc = 0;
  private smokeSpawnAcc = 0;
  private reducedMotion = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not acquire 2D context');
    this.ctx = ctx;

    this.bgCanvas = document.createElement('canvas');
    const bCtx = this.bgCanvas.getContext('2d');
    if (!bCtx) throw new Error('Could not acquire offscreen 2D context');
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
        color: '#cf3e2f',
        alpha: 1,
      });
    }

    for (let i = 0; i < MAX_RIPPLES; i++) {
      this.ripples.push({
        active: false,
        x: 0,
        y: 0,
        rx: 6,
        ry: 2,
        maxRx: 60,
        life: 0,
        maxLife: 1,
        color: 'rgba(255,253,245,0.6)',
      });
    }

    this.resize(window.innerWidth, window.innerHeight);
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

  private getHorizonY(mode: RenderState['mode']): number {
    if (mode === 'title') {
      return this.height * (this.width < 640 ? 0.54 : 0.58);
    }
    return this.height * (this.width < 640 ? 0.42 : 0.51);
  }

  getBoatAnchor(state: RenderState): { x: number; y: number; scale: number } {
    const isMobile = this.width < 640;
    const hY = this.getHorizonY(state.mode);
    const t = state.totalSteps > 0 ? Math.min(1, state.boatProgress / state.totalSteps) : 0;

    if (state.mode === 'title') {
      const x = isMobile ? this.width * 0.52 : this.width * 0.7;
      const y = hY + (this.height - hY) * (isMobile ? 0.42 : 0.44);
      return { x, y, scale: isMobile ? 0.92 : 1.12 };
    }

    const xStart = this.width * (isMobile ? 0.34 : 0.28);
    const xEnd = this.width * (isMobile ? 0.6 : 0.58);
    const x = xStart + (xEnd - xStart) * t;
    const y = hY + (this.height - hY) * (isMobile ? 0.26 : 0.28);
    return { x, y, scale: isMobile ? 0.86 : 1.05 };
  }

  triggerOarStroke(state: RenderState) {
    const stage = getStageConfig(state.stageId);
    const boat = this.getBoatAnchor(state);
    const s = boat.scale;

    this.spawnRipple(boat.x - 16 * s, boat.y + 10 * s, 96 * s, 'rgba(255, 253, 245, 0.86)');
    this.spawnRipple(boat.x + 8 * s, boat.y + 12 * s, 72 * s, stage.palette.rippleColor);

    const dropCount = Math.min(22, 12 + state.combo * 2);
    for (let i = 0; i < dropCount; i++) {
      const side = Math.random() < 0.7 ? -1 : 1;
      this.spawnParticle({
        kind: i % 4 === 0 ? 'petal' : 'droplet',
        x: boat.x - 18 * s + (Math.random() - 0.5) * 26 * s,
        y: boat.y + 8 * s,
        vx: side * (35 + Math.random() * 85),
        vy: -35 - Math.random() * 80,
        size: i % 4 === 0 ? 4.4 + Math.random() * 3.4 : 2.4 + Math.random() * 2.8,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 6,
        maxLife: 0.65 + Math.random() * 0.45,
        color: i % 4 === 0 ? stage.palette.kapokRed : '#ffffff',
        alpha: 0.92,
      });
    }
  }

  triggerStageVictory(state: RenderState) {
    const stage = getStageConfig(state.stageId);
    const boat = this.getBoatAnchor(state);
    this.spawnRipple(boat.x, boat.y + 10, 180, stage.palette.kapokRed);
    for (let i = 0; i < 36; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 165;
      this.spawnParticle({
        kind: i % 2 === 0 ? 'petal' : 'spark',
        x: boat.x + 12,
        y: boat.y - 24,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 70,
        size: 4 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 7,
        maxLife: 1.1 + Math.random() * 0.9,
        color: i % 3 === 0 ? stage.palette.kapokRed : i % 3 === 1 ? '#e8a256' : '#fff9ee',
        alpha: 0.95,
      });
    }
  }

  triggerWrongRipple(state: RenderState) {
    const boat = this.getBoatAnchor(state);
    this.spawnRipple(boat.x + 28 * boat.scale, boat.y + 10 * boat.scale, 64, 'rgba(196, 74, 62, 0.7)');
    for (let i = 0; i < 8; i++) {
      this.spawnParticle({
        kind: 'mist',
        x: boat.x + 24 * boat.scale + (Math.random() - 0.5) * 32,
        y: boat.y - 4,
        vx: (Math.random() - 0.5) * 28,
        vy: -16 - Math.random() * 20,
        size: 10 + Math.random() * 12,
        rot: 0,
        vRot: 0,
        maxLife: 0.75 + Math.random() * 0.35,
        color: 'rgba(215, 224, 222, 0.72)',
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

  private spawnRipple(x: number, y: number, maxRx: number, color: string) {
    const r = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % MAX_RIPPLES;
    r.active = true;
    r.x = x;
    r.y = y;
    r.rx = 10;
    r.ry = 3;
    r.maxRx = maxRx;
    r.life = 0;
    r.maxLife = 1.25;
    r.color = color;
  }

  update(dt: number, state: RenderState) {
    const stage = getStageConfig(state.stageId);
    const motion = this.reducedMotion ? 0.25 : 1;

    this.petalSpawnAcc += dt * (state.stageId === 1 ? 5.8 : 3.8) * motion;
    while (this.petalSpawnAcc >= 1) {
      this.petalSpawnAcc -= 1;
      const colors = stage.palette.petalColors;
      this.spawnParticle({
        kind: 'petal',
        x: Math.random() * (this.width + 120) - 40,
        y: -12,
        vx: -14 - Math.random() * 20 - state.surgeBoost * 35,
        vy: 16 + Math.random() * 20,
        size: 3.6 + Math.random() * 3.8,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 2.5,
        maxLife: 6.5 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 0.65 + Math.random() * 0.3,
      });
    }

    const wakeRate = (state.surgeBoost > 0.15 ? 5.4 : 1.5) * motion;
    this.wakeSpawnAcc += dt * wakeRate;
    if (this.wakeSpawnAcc >= 1) {
      this.wakeSpawnAcc -= 1;
      const boat = this.getBoatAnchor(state);
      this.spawnRipple(
        boat.x - 42 * boat.scale,
        boat.y + 11 * boat.scale,
        (46 + state.surgeBoost * 48) * boat.scale,
        stage.palette.rippleColor,
      );
    }

    if (state.stageId >= 3) {
      this.smokeSpawnAcc += dt * 2.4 * motion;
      if (this.smokeSpawnAcc >= 1) {
        this.smokeSpawnAcc -= 1;
        const hY = this.getHorizonY(state.mode);
        const lmX = this.getLandmarkX(state);
        this.spawnParticle({
          kind: 'smoke',
          x: lmX + (Math.random() - 0.5) * 14,
          y: hY - (state.stageId === 3 ? 68 : 48),
          vx: -7 + (Math.random() - 0.5) * 8,
          vy: -15 - Math.random() * 14,
          size: 6 + Math.random() * 8,
          rot: 0,
          vRot: 0,
          maxLife: 2.8 + Math.random() * 1.4,
          color: 'rgba(255, 252, 245, 0.45)',
          alpha: 0.42,
        });
      }
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      if (p.kind === 'petal') {
        p.x += (p.vx + Math.sin(state.time * 1.7 + p.rot) * 18) * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
      } else if (p.kind === 'droplet' || p.kind === 'spark') {
        p.vy += 210 * dt;
        p.vx *= 0.985;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'smoke' || p.kind === 'mist') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.size += 8 * dt;
      }
    }

    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = this.ripples[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        continue;
      }
      const ease = 1 - Math.pow(1 - r.life / r.maxLife, 2.5);
      r.rx = 10 + (r.maxRx - 10) * ease;
      r.ry = r.rx * 0.22;
      r.x -= (18 + state.surgeBoost * 46) * dt;
    }
  }

  private getLandmarkX(state: RenderState): number {
    const t = state.totalSteps > 0 ? Math.min(1, state.boatProgress / state.totalSteps) : 0;
    const isMobile = this.width < 640;
    if (state.mode === 'title') {
      return this.width * (isMobile ? 0.52 : 0.72);
    }
    return this.width * (isMobile ? 0.79 : 0.85 - t * 0.14);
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
    const hY = this.getHorizonY(mode);
    const p = stage.palette;

    // 1. Bầu trời lụa xuân sáng & thoáng
    const sky = ctx.createLinearGradient(0, 0, 0, hY);
    sky.addColorStop(0, p.skyTop);
    sky.addColorStop(0.55, p.skyMid);
    sky.addColorStop(1, p.skyHorizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, hY + 2);

    // 2. Dải vân mây lụa mỏng ngang trời (tinh thần tranh lụa Hàng Trống)
    ctx.save();
    ctx.fillStyle = 'rgba(255, 253, 246, 0.52)';
    const cloudY = [hY * 0.24, hY * 0.38];
    cloudY.forEach((cy, idx) => {
      const cx = w * (idx === 0 ? 0.28 : 0.76);
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.16, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + w * 0.08, cy + 4, w * 0.1, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // 3. Đĩa mặt trời đỏ son/hồng đào phong cách tranh khắc gỗ (khác hẳn quả cầu mờ Đền Hùng)
    const sunShift = mode === 'title' && w >= 640 ? w * 0.21 : w * 0.07;
    const sunX = w * 0.5 + sunShift;
    const sunY = hY * 0.34;
    const sunR = Math.min(w, h) * 0.068;

    const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.6, sunX, sunY, sunR * 2.8);
    halo.addColorStop(0, p.sunGlow);
    halo.addColorStop(1, 'rgba(255, 245, 232, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = p.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Dãy núi đá vôi karst Hương Sơn 3 lớp (hàm heightmap đơn điệu X → tuyệt đối không tự cắt nét)
    this.drawKarstSilhouette(ctx, w, hY, 0.46, p.farKarst, stage.id * 5.7 + 1.1, 5, 0.68, p.mistColor);
    this.drawMistBand(ctx, w, hY - 46, 58, p.mistColor, 0.62);
    this.drawKarstSilhouette(ctx, w, hY, 0.32, p.midKarst, stage.id * 3.9 + 2.7, 4, 0.86, p.mistColor);
    this.drawMistBand(ctx, w, hY - 30, 42, p.mistColor, 0.72);
    this.drawKarstSilhouette(ctx, w, hY, 0.16, p.nearBank, stage.id * 2.1 + 5.4, 4, 0.65, p.mistColor);

    // 5. Mặt nước suối Yến xanh ngọc bích sáng
    const water = ctx.createLinearGradient(0, hY, 0, h);
    water.addColorStop(0, p.waterTop);
    water.addColorStop(0.38, p.waterMid);
    water.addColorStop(1, p.waterDeep);
    ctx.fillStyle = water;
    ctx.fillRect(0, hY, w, h - hY);

    // 6. Bóng núi đá vôi soi gương CHUẨN tại đường chân nước y = hY
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, hY, w, h - hY);
    ctx.clip();
    ctx.translate(0, hY);
    ctx.scale(1, -0.44);
    ctx.translate(0, -hY);
    ctx.globalAlpha = 0.24;
    this.drawKarstSilhouette(ctx, w, hY, 0.32, p.midKarst, stage.id * 3.9 + 2.7, 4, 0.86, p.waterTop);
    ctx.globalAlpha = 0.16;
    this.drawKarstSilhouette(ctx, w, hY, 0.46, p.farKarst, stage.id * 5.7 + 1.1, 5, 0.68, p.waterTop);
    ctx.restore();

    // 7. Vệt bóng mặt trời ấm mờ trên mặt nước
    const refGrad = ctx.createLinearGradient(sunX, hY, sunX, hY + (h - hY) * 0.45);
    refGrad.addColorStop(0, p.sunGlow);
    refGrad.addColorStop(1, 'rgba(255, 240, 210, 0)');
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = refGrad;
    ctx.beginPath();
    ctx.ellipse(sunX, hY + 26, sunR * 1.4, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 8. Sương ngọc trai nhẹ nhàng vắt ngang chân núi
    this.drawMistBand(ctx, w, hY - 14, 30, p.mistColor, 0.82);

    // 9. Chất giấy lụa mịn cực nhẹ (vân ngang mảnh như giấy dó)
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 252, 242, 0.08)';
    ctx.lineWidth = 1;
    for (let y = 8; y < h; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMistBand(
    ctx: CanvasRenderingContext2D,
    w: number,
    y: number,
    height: number,
    color: string,
    alpha: number,
  ) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const grad = ctx.createLinearGradient(0, y, 0, y + height);
    grad.addColorStop(0, 'rgba(255,252,245,0)');
    grad.addColorStop(0.5, color);
    grad.addColorStop(1, 'rgba(255,252,245,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, w, height);
    ctx.restore();
  }

  /** Vẽ núi đá vôi karst bằng tổng hợp sóng Gaussian → 100% đơn điệu theo X, không bao giờ tự cắt nét */
  private drawKarstSilhouette(
    ctx: CanvasRenderingContext2D,
    w: number,
    horizonY: number,
    heightRatio: number,
    color: string,
    seed: number,
    peakCount: number,
    alpha: number,
    fadeBottomColor: string,
  ) {
    const peaks: Array<{ cx: number; h: number; sigma: number; skew: number }> = [];
    for (let i = 0; i < peakCount; i++) {
      const r1 = seededRand(seed + i * 4.13);
      const r2 = seededRand(seed + i * 9.27);
      const r3 = seededRand(seed + i * 13.5);
      const cx = w * ((i + 0.25 + r1 * 0.5) / peakCount);
      const h = horizonY * heightRatio * (0.48 + r2 * 0.56);
      const sigma = (w / peakCount) * (0.28 + r3 * 0.16);
      const skew = (r1 - 0.5) * 0.2;
      peaks.push({ cx, h, sigma, skew });
    }

    const steps = 96;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 1);
    for (let s = 0; s <= steps; s++) {
      const x = (s / steps) * w;
      let maxH = 0;
      for (let i = 0; i < peaks.length; i++) {
        const pk = peaks[i];
        const dx = (x - pk.cx) / pk.sigma;
        const skewed = dx < 0 ? dx * (1 - pk.skew) : dx * (1 + pk.skew);
        // Dáng tháp đá vôi karst hơi dẹt chóp mềm tự nhiên (exp(-(d^2)^1.18))
        const val = pk.h * Math.exp(-Math.pow(skewed * skewed, 1.18));
        if (val > maxH) maxH = val;
      }
      // Nhấn nhẹ gờ đá tự nhiên ở sống núi
      const detail = Math.sin(x * 0.032 + seed) * 2.5 + Math.cos(x * 0.07 + seed * 2) * 1.2;
      ctx.lineTo(x, horizonY - Math.max(0, maxH + (maxH > 10 ? detail : 0)));
    }
    ctx.lineTo(w, horizonY + 1);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, horizonY * (1 - heightRatio), 0, horizonY);
    grad.addColorStop(0, color);
    grad.addColorStop(0.76, color);
    grad.addColorStop(1, fadeBottomColor);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  /** Vẽ những cánh én xuân thanh thoát bay trên nền trời lụa */
  private drawSpringSwallows(ctx: CanvasRenderingContext2D, state: RenderState) {
    const hY = this.getHorizonY(state.mode);
    const w = this.width;
    const birds = [
      { ox: 0.22, oy: 0.3, s: 1.0, sp: 14 },
      { ox: 0.27, oy: 0.27, s: 0.82, sp: 16 },
      { ox: 0.62, oy: 0.24, s: 0.72, sp: 11 },
    ];
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 56, 58, 0.5)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.4;
    birds.forEach((b, idx) => {
      const drift = this.reducedMotion ? 0 : state.time * b.sp;
      const x = ((b.ox * w + drift) % (w + 100)) - 50;
      const y = hY * b.oy + (this.reducedMotion ? 0 : Math.sin(state.time * 2.2 + idx * 1.9) * 4);
      const wing = this.reducedMotion ? 2 : Math.sin(state.time * 5.2 + idx * 2.4) * 3.8;
      const sz = 7 * b.s;
      ctx.beginPath();
      ctx.moveTo(x - sz, y + wing * 0.5);
      ctx.quadraticCurveTo(x - sz * 0.35, y - sz * 0.45 - wing * 0.35, x, y);
      ctx.quadraticCurveTo(x + sz * 0.35, y - sz * 0.45 - wing * 0.35, x + sz, y + wing * 0.5);
      ctx.stroke();
    });
    ctx.restore();
  }

  /** Vẽ gợn ánh nước ngang lấp lánh trên suối Yến */
  private drawWaterShimmers(ctx: CanvasRenderingContext2D, state: RenderState, stage: StageConfig) {
    const hY = this.getHorizonY(state.mode);
    const w = this.width;
    const h = this.height;
    const rows = 14;

    ctx.save();
    ctx.strokeStyle = stage.palette.rippleColor;
    ctx.lineCap = 'round';
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) / rows;
      const y = hY + Math.pow(t, 1.35) * (h - hY);
      const shift = this.reducedMotion
        ? 0
        : (state.scrollDist * (0.6 + t * 1.6) + state.time * (14 + t * 24)) % (w + 180);
      const segLen = 36 + t * 88;
      const x1 = (((i * 197 - shift) % (w + 180)) + (w + 180)) % (w + 180) - 90;
      const x2 = (((i * 313 + 380 - shift) % (w + 180)) + (w + 180)) % (w + 180) - 90;

      ctx.globalAlpha = 0.22 + (1 - Math.abs(t - 0.35)) * 0.22;
      ctx.lineWidth = 1.1 + t * 1.5;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x1 + segLen, y);
      ctx.moveTo(x2, y + 3);
      ctx.lineTo(x2 + segLen * 0.65, y + 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Thuyền nan thứ hai mờ xa trong sương tạo không khí trẩy hội Suối Yến */
  private drawDistantFerry(ctx: CanvasRenderingContext2D, state: RenderState, stage: StageConfig) {
    const hY = this.getHorizonY(state.mode);
    const w = this.width;
    const drift = this.reducedMotion ? 0 : state.time * 7;
    const fx = ((w * 0.42 + drift) % (w + 140)) - 70;
    const fy = hY + (this.height - hY) * 0.08;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = stage.palette.nearBank;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.quadraticCurveTo(0, 6, 22, -2);
    ctx.quadraticCurveTo(0, 1, -22, 0);
    ctx.closePath();
    ctx.fill();
    // Hai chiếc nón lá nhỏ xíu
    ctx.fillStyle = '#faf3e3';
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.lineTo(-6, -10);
    ctx.lineTo(-1, -3);
    ctx.moveTo(2, -3);
    ctx.lineTo(7, -9);
    ctx.lineTo(12, -3);
    ctx.fill();
    ctx.restore();
  }

  /** Vẽ mô đất đá phủ rêu xanh ven bờ để gốc cây hoa gạo bám chắc vào mặt nước */
  private drawShoreBank(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rx: number,
    ry: number,
    stage: StageConfig,
  ) {
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = stage.palette.nearBank;
    ctx.beginPath();
    ctx.ellipse(x, y + 4, rx * 0.96, ry * 0.5, 0, 0, Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = stage.palette.nearBank;
    ctx.beginPath();
    ctx.moveTo(x - rx, y + 2);
    ctx.quadraticCurveTo(x - rx * 0.52, y - ry * 1.35, x - rx * 0.08, y - ry * 1.05);
    ctx.quadraticCurveTo(x + rx * 0.48, y - ry * 1.45, x + rx, y + 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(202, 228, 198, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.85, y - ry * 0.2);
    ctx.quadraticCurveTo(x, y - ry * 1.3, x + rx * 0.82, y - ry * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  /** Vẽ cây hoa gạo cổ thụ dáng nghiêng ven bờ với cành mảnh và cụm hoa gạo xếp lớp màu nước */
  private drawKapokTree(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    flip: 1 | -1,
    stage: StageConfig,
    time: number,
  ) {
    const p = stage.palette;
    const sway = this.reducedMotion ? 0 : Math.sin(time * 0.78 + x * 0.012) * 2.4 * scale;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip * scale, scale);

    ctx.fillStyle = '#3d2a22';
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.quadraticCurveTo(0, -40, 14 + sway * 0.5, -86);
    ctx.quadraticCurveTo(22 + sway * 0.7, -104, 28 + sway, -118);
    ctx.lineTo(35 + sway, -116);
    ctx.quadraticCurveTo(29 + sway * 0.7, -96, 22 + sway * 0.4, -76);
    ctx.quadraticCurveTo(10, -34, 8, 4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#3d2a22';
    ctx.lineCap = 'round';
    const branches: Array<[number, number, number, number, number, number, number]> = [
      [19 + sway * 0.4, -74, 54 + sway * 0.7, -90, 92 + sway, -82, 5.0],
      [22 + sway * 0.6, -92, 58 + sway * 0.8, -112, 84 + sway, -110, 3.6],
      [20 + sway * 0.5, -84, -8 + sway * 0.8, -106, -34 + sway, -96, 4.2],
      [29 + sway * 0.9, -112, 16 + sway, -134, 4 + sway, -138, 2.8],
      [56 + sway * 0.75, -86, 76 + sway * 0.9, -70, 102 + sway, -68, 2.6],
    ];
    branches.forEach(([x0, y0, cx, cy, x1, y1, lw]) => {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    });

    const tufts: Array<[number, number, number]> = [
      [4 + sway, -138, 1.0],
      [28 + sway, -124, 1.15],
      [56 + sway, -114, 0.95],
      [84 + sway, -110, 1.0],
      [62 + sway, -88, 1.12],
      [92 + sway, -82, 1.05],
      [104 + sway, -68, 0.8],
      [-10 + sway, -104, 1.0],
      [-34 + sway, -96, 0.92],
      [18 + sway, -94, 0.88],
      [40 + sway, -100, 0.82],
    ];

    tufts.forEach(([tx, ty, ts], ti) => {
      const count = 9;
      for (let j = 0; j < count; j++) {
        const a = (j / count) * Math.PI * 2 + ti * 0.7;
        const dist = (4 + seededRand(ti * 13 + j * 5.7) * 14) * ts;
        const bx = tx + Math.cos(a) * dist;
        const by = ty + Math.sin(a) * dist * 0.65;
        const br = (3.4 + seededRand(ti * 7 + j * 3.1) * 3.2) * ts;

        ctx.fillStyle = j % 3 === 0 ? p.kapokDark : j % 3 === 1 ? p.kapokRed : '#ee6b55';
        ctx.globalAlpha = 0.88 + seededRand(j + ti) * 0.1;
        ctx.beginPath();
        ctx.ellipse(bx, by, br, br * 0.68, a * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = '#ffdfd0';
      ctx.beginPath();
      ctx.arc(tx - 2 * ts, ty - 2 * ts, 2.2 * ts, 0, Math.PI * 2);
      ctx.arc(tx + 5 * ts, ty - 1 * ts, 1.7 * ts, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /** Vẽ 4 thắng cảnh riêng biệt bên bờ suối Yến ở hậu cảnh */
  private drawLandmark(ctx: CanvasRenderingContext2D, stage: StageConfig, state: RenderState) {
    const hY = this.getHorizonY(state.mode);
    const isMobile = this.width < 640;
    const lx = this.getLandmarkX(state);
    const scale = isMobile ? 0.72 : 1.06;
    const p = stage.palette;

    ctx.save();
    ctx.translate(lx, hY);
    ctx.scale(scale, scale);

    if (p.landmark === 'ben_duc') {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#3a4f4a';
      ctx.fillRect(-52, 8, 104, 34);
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#4f382d';
      ctx.fillRect(-68, 0, 136, 9);
      [-52, -26, 26, 52].forEach((px) => ctx.fillRect(px - 3, 2, 6, 22));
      ctx.fillStyle = '#6c5243';
      ctx.fillRect(-20, 6, 40, 6);
      ctx.fillRect(-24, 12, 48, 5);

      ctx.fillStyle = p.templeWall;
      ctx.fillRect(-44, -44, 88, 44);
      ctx.fillStyle = '#8b2f22';
      [-36, -18, 18, 36].forEach((cx) => ctx.fillRect(cx - 2.5, -44, 5, 44));
      ctx.fillStyle = '#3f221b';
      ctx.fillRect(-13, -30, 26, 30);
      ctx.fillStyle = '#a62c1e';
      ctx.fillRect(-18, -39, 36, 8);
      ctx.strokeStyle = p.accentGold;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-18, -39, 36, 8);
      this.drawCurvedRoof(ctx, 0, -44, 62, 22, p.templeRoof, p.accentGold);
      this.drawCurvedRoof(ctx, 0, -64, 38, 16, p.templeRoof, p.accentGold);

      [-30, 30].forEach((dx) => {
        ctx.fillStyle = '#d44232';
        ctx.beginPath();
        ctx.ellipse(dx, -32, 3.8, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe599';
        ctx.beginPath();
        ctx.arc(dx, -32, 1.5, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (p.landmark === 'cau_hoi') {
      this.drawShoreBank(ctx, -112, 6, 46, 16, stage);
      this.drawShoreBank(ctx, 112, 6, 46, 16, stage);

      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#2d4740';
      ctx.beginPath();
      ctx.moveTo(-102, 10);
      ctx.quadraticCurveTo(0, 62, 102, 10);
      ctx.lineTo(102, 18);
      ctx.quadraticCurveTo(0, 22, -102, 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#5c4638';
      ctx.fillRect(-76, -8, 14, 24);
      ctx.fillRect(62, -8, 14, 24);

      ctx.fillStyle = '#755844';
      ctx.beginPath();
      ctx.moveTo(-116, 4);
      ctx.quadraticCurveTo(0, -52, 116, 4);
      ctx.lineTo(116, 15);
      ctx.quadraticCurveTo(0, -24, -116, 15);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = p.templeRoof;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-110, -8);
      ctx.quadraticCurveTo(0, -64, 110, -8);
      ctx.stroke();

      ctx.strokeStyle = '#997050';
      ctx.lineWidth = 1.6;
      for (let i = -4; i <= 4; i++) {
        const rx = i * 22;
        const archT = 1 - Math.pow(rx / 112, 2);
        const yBot = 2 - archT * 26;
        const yTop = yBot - 14;
        ctx.beginPath();
        ctx.moveTo(rx, yBot);
        ctx.lineTo(rx, yTop);
        ctx.stroke();
      }

      [-92, 92].forEach((px) => {
        ctx.fillStyle = '#473024';
        ctx.fillRect(px - 2.5, -30, 5, 32);
        ctx.fillStyle = '#d44232';
        ctx.beginPath();
        ctx.ellipse(px, -31, 5, 6.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath();
        ctx.arc(px, -31, 2, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (p.landmark === 'thien_tru') {
      ctx.fillStyle = p.nearBank;
      ctx.beginPath();
      ctx.ellipse(0, 6, 128, 30, 0, Math.PI, 0);
      ctx.fill();

      ctx.globalAlpha = 0.16;
      ctx.fillStyle = p.templeRoof;
      ctx.fillRect(-52, 8, 104, 34);
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#8b806d';
      ctx.fillRect(-62, -6, 124, 9);
      ctx.fillStyle = '#6e6352';
      ctx.fillRect(-18, 2, 36, 6);

      ctx.fillStyle = p.templeWall;
      ctx.fillRect(-52, -48, 104, 42);
      ctx.fillStyle = '#8d2f22';
      [-42, -16, 16, 42].forEach((cx) => ctx.fillRect(cx - 3, -48, 6, 42));
      ctx.fillStyle = '#edc16e';
      ctx.globalAlpha = 0.7;
      ctx.fillRect(-11, -30, 22, 24);
      ctx.globalAlpha = 1;
      this.drawCurvedRoof(ctx, 0, -48, 72, 22, p.templeRoof, p.accentGold);

      ctx.fillStyle = p.templeWall;
      ctx.fillRect(-30, -70, 60, 22);
      this.drawCurvedRoof(ctx, 0, -70, 48, 18, p.templeRoof, p.accentGold);
      ctx.fillStyle = p.accentGold;
      ctx.beginPath();
      ctx.arc(0, -90, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#25434f';
      ctx.beginPath();
      ctx.moveTo(-132, 8);
      ctx.quadraticCurveTo(-116, -78, -56, -110);
      ctx.quadraticCurveTo(-12, -124, 34, -108);
      ctx.quadraticCurveTo(106, -86, 128, 8);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(202, 228, 232, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-98, -22);
      ctx.quadraticCurveTo(-36, -98, 42, -92);
      ctx.stroke();

      const caveGlow = ctx.createRadialGradient(0, -24, 4, 0, -24, 72);
      caveGlow.addColorStop(0, '#fff0bc');
      caveGlow.addColorStop(0.45, 'rgba(244, 178, 86, 0.62)');
      caveGlow.addColorStop(1, 'rgba(37, 67, 79, 0)');
      ctx.fillStyle = caveGlow;
      ctx.beginPath();
      ctx.ellipse(0, -6, 62, 52, 0, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = '#3b5864';
      ctx.fillRect(-34, -2, 68, 6);
      ctx.fillRect(-28, -8, 56, 6);

      ctx.fillStyle = '#8b2f22';
      ctx.fillRect(-28, -76, 56, 13);
      ctx.strokeStyle = '#f2c86a';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-28, -76, 56, 13);

      [-36, 0, 36].forEach((lx2, i) => {
        const ly = i === 1 ? -54 : -44;
        ctx.fillStyle = '#f7ca5a';
        ctx.beginPath();
        ctx.arc(lx2, ly, 4.2, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = 'rgba(42, 82, 72, 0.85)';
      ctx.lineWidth = 1.8;
      [-58, -42, 46, 64].forEach((vx, idx) => {
        ctx.beginPath();
        ctx.moveTo(vx, -82);
        ctx.quadraticCurveTo(vx + (idx % 2 === 0 ? 6 : -6), -58, vx + (idx % 2 === 0 ? 2 : -4), -40);
        ctx.stroke();
      });
    }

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
    ctx.moveTo(-halfW - 9, -5);
    ctx.quadraticCurveTo(-halfW * 0.45, 2, -halfW * 0.25, -height);
    ctx.lineTo(halfW * 0.25, -height);
    ctx.quadraticCurveTo(halfW * 0.45, 2, halfW + 9, -5);
    ctx.quadraticCurveTo(0, 6, -halfW - 9, -5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-halfW - 9, -5);
    ctx.quadraticCurveTo(0, 5, halfW + 9, -5);
    ctx.stroke();
    ctx.restore();
  }

  private drawLotusPads(ctx: CanvasRenderingContext2D, state: RenderState) {
    const hY = this.getHorizonY(state.mode);
    const w = this.width;
    const h = this.height;
    const pads = [
      [0.14, 0.36, 19, true],
      [0.24, 0.58, 22, false],
      [0.72, 0.62, 21, true],
      [0.86, 0.42, 17, false],
    ] as const;

    for (let i = 0; i < pads.length; i++) {
      const [bx, byT, r, hasFlower] = pads[i];
      const parallax = 0.7 + byT * 0.8;
      const x = (((bx * w - state.scrollDist * parallax * 0.5) % (w + 160)) + (w + 160)) % (w + 160) - 80;
      const y = hY + byT * (h - hY) * 0.85 + Math.sin(state.time * 1.6 + i * 2) * 2.5;

      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#3c7a57';
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.34, 0, 0.2, Math.PI * 1.92);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#92c7a4';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (hasFlower) {
        ctx.fillStyle = '#eb8ea5';
        ctx.beginPath();
        ctx.ellipse(-4, -5, 5.2, 3.2, -0.4, 0, Math.PI * 2);
        ctx.ellipse(4, -5, 5.2, 3.2, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff0f5';
        ctx.beginPath();
        ctx.ellipse(0, -6.5, 4.2, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawRowboat(ctx: CanvasRenderingContext2D, state: RenderState, stage: StageConfig) {
    const boat = this.getBoatAnchor(state);
    const s = boat.scale;
    const waveBob = this.reducedMotion ? 0 : Math.sin(state.time * 2.2) * 3.0 * s;
    const pitch = this.reducedMotion ? 0 : Math.sin(state.time * 1.7 + 0.5) * 0.022 - state.surgeBoost * 0.036;

    const strokeSin = Math.sin(state.oarPhase * Math.PI);
    const oarAngle =
      state.oarPhase > 0
        ? -0.55 + Math.cos(state.oarPhase * Math.PI) * 0.95
        : this.reducedMotion
          ? 0.28
          : 0.28 + Math.sin(state.time * 1.2) * 0.08;

    ctx.save();
    ctx.translate(boat.x, boat.y + waveBob);
    ctx.rotate(pitch);

    // Vệt sóng rẽ nước trắng ngà rõ nét trên nền nước ngọc
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 253, 245, 0.68)';
    ctx.lineWidth = (1.6 + state.surgeBoost * 1.2) * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(56 * s, 9 * s);
    ctx.quadraticCurveTo(0, 18 * s, (-96 - state.surgeBoost * 36) * s, 14 * s);
    ctx.moveTo(-48 * s, 12 * s);
    ctx.quadraticCurveTo(-78 * s, 18 * s, (-114 - state.surgeBoost * 38) * s, 21 * s);
    ctx.stroke();
    ctx.restore();

    // Bóng thuyền in mờ xuống mặt nước xanh ngọc
    ctx.save();
    ctx.translate(0, 17 * s);
    ctx.scale(1, -0.45);
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#1f3632';
    ctx.beginPath();
    ctx.moveTo(-66 * s, -4 * s);
    ctx.quadraticCurveTo(0, 20 * s, 70 * s, -8 * s);
    ctx.quadraticCurveTo(0, 4 * s, -66 * s, -4 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Cô lái đò (áo chàm thẫm + khăn nâu + nón lá)
    ctx.save();
    ctx.translate(-26 * s, -8 * s);
    ctx.rotate(state.oarPhase > 0 ? -0.1 + strokeSin * 0.22 : 0);
    ctx.fillStyle = '#1f4259';
    ctx.beginPath();
    ctx.moveTo(-9 * s, 8 * s);
    ctx.quadraticCurveTo(-7 * s, -14 * s, -3 * s, -22 * s);
    ctx.lineTo(5 * s, -22 * s);
    ctx.quadraticCurveTo(9 * s, -12 * s, 9 * s, 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c89b6e';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(-4 * s, -20 * s);
    ctx.lineTo(6 * s, -15 * s);
    ctx.stroke();
    this.drawConicalHat(ctx, 1 * s, -22 * s, 15.5 * s, 12.5 * s);
    ctx.restore();

    // Khách du xuân (áo dài đỏ son + cành hoa gạo + nón lá)
    ctx.save();
    ctx.translate(16 * s, -6 * s);
    ctx.fillStyle = '#b93629';
    ctx.beginPath();
    ctx.moveTo(-8 * s, 8 * s);
    ctx.quadraticCurveTo(-6 * s, -12 * s, -2 * s, -19 * s);
    ctx.lineTo(4 * s, -19 * s);
    ctx.quadraticCurveTo(8 * s, -10 * s, 8 * s, 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5c3c28';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(4 * s, -8 * s);
    ctx.lineTo(16 * s, -22 * s);
    ctx.stroke();
    ctx.fillStyle = stage.palette.kapokRed;
    ctx.beginPath();
    ctx.arc(16 * s, -23 * s, 3.6 * s, 0, Math.PI * 2);
    ctx.arc(12 * s, -19 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
    this.drawConicalHat(ctx, 1 * s, -19 * s, 13 * s, 10.5 * s);
    ctx.restore();

    // Lẵng hoa gạo nhỏ mũi thuyền
    ctx.fillStyle = '#8b633c';
    ctx.fillRect(31 * s, -4 * s, 9 * s, 4 * s);
    ctx.fillStyle = stage.palette.kapokRed;
    ctx.beginPath();
    ctx.arc(34 * s, -6 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.arc(38 * s, -5 * s, 2.4 * s, 0, Math.PI * 2);
    ctx.fill();

    // Thân thuyền nan cong vút
    const hullGrad = ctx.createLinearGradient(0, -8 * s, 0, 15 * s);
    hullGrad.addColorStop(0, '#784f34');
    hullGrad.addColorStop(0.55, '#543521');
    hullGrad.addColorStop(1, '#311f13');
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(-66 * s, -5 * s);
    ctx.quadraticCurveTo(-48 * s, 14 * s, 0, 14 * s);
    ctx.quadraticCurveTo(48 * s, 14 * s, 70 * s, -10 * s);
    ctx.quadraticCurveTo(50 * s, -1 * s, 0, -1 * s);
    ctx.quadraticCurveTo(-48 * s, -1 * s, -66 * s, -5 * s);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#dfb577';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(-65 * s, -4 * s);
    ctx.quadraticCurveTo(0, 1.5 * s, 68 * s, -9 * s);
    ctx.stroke();

    // Đèn lồng đỏ nhỏ mũi thuyền
    ctx.fillStyle = '#cf3e2f';
    ctx.beginPath();
    ctx.ellipse(54 * s, -10 * s, 4 * s, 5.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0b3';
    ctx.beginPath();
    ctx.arc(54 * s, -10 * s, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();

    // Mái chèo tre dài
    ctx.save();
    ctx.translate(-16 * s, 1 * s);
    ctx.rotate(oarAngle);
    ctx.strokeStyle = '#9b7045';
    ctx.lineWidth = 3 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12 * s, -28 * s);
    ctx.lineTo(14 * s, 26 * s);
    ctx.stroke();
    ctx.fillStyle = '#734f2e';
    ctx.beginPath();
    ctx.ellipse(16 * s, 28 * s, 4.6 * s, 11.5 * s, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  private drawConicalHat(
    ctx: CanvasRenderingContext2D,
    cx: number,
    brimY: number,
    halfW: number,
    height: number,
  ) {
    const hatGrad = ctx.createLinearGradient(cx - halfW, brimY, cx + halfW, brimY);
    hatGrad.addColorStop(0, '#ebd4a2');
    hatGrad.addColorStop(0.55, '#fff5da');
    hatGrad.addColorStop(1, '#dfc085');
    ctx.fillStyle = hatGrad;
    ctx.beginPath();
    ctx.moveTo(cx - halfW, brimY);
    ctx.lineTo(cx, brimY - height);
    ctx.lineTo(cx + halfW, brimY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b48b4e';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  private drawForegroundReeds(ctx: CanvasRenderingContext2D, state: RenderState, stage: StageConfig) {
    const w = this.width;
    const h = this.height;
    const clusters = [0.03, 0.075, 0.91, 0.955];
    ctx.save();
    ctx.strokeStyle = stage.palette.reedColor;
    ctx.lineCap = 'round';

    clusters.forEach((xr, idx) => {
      const bx = xr * w;
      const dir = xr < 0.5 ? 1 : -1;
      for (let j = 0; j < 4; j++) {
        const sway = this.reducedMotion ? 0 : Math.sin(state.time * 1.1 + idx + j * 0.8) * 10;
        const height = 82 + ((idx + j) % 3) * 28;
        ctx.lineWidth = 2.4 - j * 0.4;
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.moveTo(bx + j * 7 * dir, h + 6);
        ctx.quadraticCurveTo(
          bx + (j * 8 + 18) * dir + sway * 0.4,
          h - height * 0.55,
          bx + (j * 10 + 34) * dir + sway,
          h - height,
        );
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  private drawRipples(ctx: CanvasRenderingContext2D) {
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = this.ripples[i];
      if (!r.active) continue;
      const alpha = (1 - r.life / r.maxLife) * 0.72;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const t = p.life / p.maxLife;
      const fade = p.kind === 'petal' ? Math.sin(t * Math.PI) * p.alpha : (1 - t) * p.alpha;

      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.kind === 'petal') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'smoke' || p.kind === 'mist') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1 - t * 0.35), 0, Math.PI * 2);
        ctx.fill();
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
    const hY = this.getHorizonY(state.mode);
    const isMobile = w < 640;

    ctx.save();

    const easeFocus = state.focusZoom * state.focusZoom * (3 - 2 * state.focusZoom);
    if (easeFocus > 0.005 && !this.reducedMotion) {
      const boat = this.getBoatAnchor(state);
      const scale = 1 + easeFocus * 0.25;
      const targetX = w * 0.52;
      const targetY = h * 0.48;
      const rawTx = targetX - boat.x * scale;
      const rawTy = targetY - (boat.y - 12 * boat.scale) * scale;
      const tx = Math.max(w - w * scale, Math.min(0, rawTx));
      const ty = Math.max(h - h * scale, Math.min(0, rawTy));
      ctx.translate(tx, ty);
      ctx.scale(scale, scale);
    }

    if (state.shakeTrauma > 0.005 && !this.reducedMotion) {
      const amt = state.shakeTrauma * state.shakeTrauma * 9;
      ctx.translate(Math.sin(state.time * 52) * amt, Math.cos(state.time * 39) * amt * 0.6);
    }

    // 1. Nền tranh lụa xuân, núi karst đơn điệu & phản chiếu đúng tại đường chân nước
    ctx.drawImage(this.bgCanvas, 0, 0, w, h);

    // 2. Cánh én xuân lướt nhẹ trên nền sương
    this.drawSpringSwallows(ctx, state);

    // 3. Thuyền xa mờ trong sương tạo không khí trẩy hội
    this.drawDistantFerry(ctx, state, stage);

    // 4. Gợn nước lấp lánh
    this.drawWaterShimmers(ctx, state, stage);

    // 5. Cây hoa gạo đặt gọn trên mô đất rêu ven bờ
    if (state.mode === 'title') {
      const rightTreeX = w * (isMobile ? 0.94 : 0.92);
      this.drawShoreBank(ctx, rightTreeX, hY + 4, isMobile ? 56 : 86, 18, stage);
      this.drawKapokTree(ctx, rightTreeX, hY + 2, isMobile ? 0.64 : 1.05, -1, stage, state.time);
    } else {
      const leftTreeX = w * (isMobile ? 0.14 : 0.1);
      this.drawShoreBank(ctx, leftTreeX, hY + 4, isMobile ? 58 : 92, 18, stage);
      this.drawKapokTree(ctx, leftTreeX, hY + 2, isMobile ? 0.72 : 1.06, 1, stage, state.time);
    }

    // 6. Thắng cảnh riêng theo chặng (vẽ SAU cây để luôn trọn vẹn)
    this.drawLandmark(ctx, stage, state);

    // 7. Lá sen non & hoa sen trôi dọc dòng suối
    this.drawLotusPads(ctx, state);

    // 8. Vòng sóng rẽ nước dưới mặt suối
    this.drawRipples(ctx);

    // 9. Thuyền nan Suối Yến (nhân vật trung tâm)
    this.drawRowboat(ctx, state, stage);

    // 10. Cánh hoa gạo rơi, bọt nước & khói hương
    this.drawParticles(ctx);

    // 11. Cỏ lau ven bờ tiền cảnh nhẹ nhàng
    this.drawForegroundReeds(ctx, state, stage);

    // 12. Vignette nhẹ như mép lụa
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.44,
      Math.min(w, h) * 0.34,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.8,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, stage.palette.vignetteTint);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    if (state.goldFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 240, 200, ${state.goldFlash * 0.22})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (state.wrongFlash > 0.01) {
      ctx.fillStyle = `rgba(198, 72, 58, ${state.wrongFlash * 0.16})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }
}
