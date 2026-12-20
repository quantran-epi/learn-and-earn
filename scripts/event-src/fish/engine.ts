import { sound } from './audio';
import { BIOMES, type BiomeId } from './biomes';
import type { QuizQuestion } from './questions';
import {
  createOptionFish,
  createSceneDecor,
  drawBackdrop,
  drawEffects,
  drawOptionFish,
  drawPlayerFish,
  drawShark,
  drawTapRipple,
  type FloatingText,
  type OptionFishEntity,
  type Particle,
  type PlayerEntity,
  type SceneDecor,
  type SharkEntity,
  type ShockRing,
} from './renderer';
import {
  GAME_SECONDS,
  HEARTS,
  clampDt,
  computeOptionRadius,
  computePlayerRadius,
  fishZone,
  isSharkDangerous,
  keepEntityInside,
} from './rules';

export type GameMode = 'title' | 'countdown' | 'playing' | 'paused' | 'gameover';

export interface HudSnapshot {
  mode: GameMode;
  zone: number;
  questionIndex: number;
  totalQuestions: number;
  question: QuizQuestion | null;
  hearts: number;
  timeLeft: number;
  correctCount: number;
  combo: number;
  bestCombo: number;
  countdownText: string;
  feedback: { ok: boolean; text: string; correctOption?: string } | null;
  playerSizePct: number;
}

export interface TurnEndPayload {
  finished: boolean;
  answers: Record<string, number>;
  answeredCount: number;
  correctCount: number;
  totalQuestions: number;
  bestCombo: number;
  timeLeft: number;
}

export interface EngineCallbacks {
  onHud: (snapshot: HudSnapshot) => void;
  onTurnEnd: (payload: TurnEndPayload) => void;
  onHeartLost: () => void;
}

const PARTICLE_POOL_SIZE = 160;
const RING_POOL_SIZE = 16;
const TEXT_POOL_SIZE = 12;

export class FishGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private width = 1000;
  private height = 600;
  private dpr = 1;
  private rafId = 0;
  private lastTs = 0;
  private resizeObserver: ResizeObserver | null = null;

  private mode: GameMode = 'title';
  private zone = 1;
  private biomeId: BiomeId = 'lagoon';
  private decor: SceneDecor = createSceneDecor('lagoon');

  private quiz: QuizQuestion[] = [];
  private qi = 0;
  private hearts = HEARTS;
  private timeLeft = GAME_SECONDS;
  private correctCount = 0;
  private answeredCount = 0;
  private answers: Record<string, number> = {};
  private combo = 0;
  private bestCombo = 0;
  private questionLock = false;
  private feedback: HudSnapshot['feedback'] = null;
  private countdownTimer = 0;
  private countdownStep = 0;
  private nextQuestionTimer = 0;
  private endBeatTimer = 0;
  private pendingTurnEnd: TurnEndPayload | null = null;

  private hitstop = 0;
  private trauma = 0;
  private lastHudTimerSec = GAME_SECONDS;

  private player: PlayerEntity;
  private options: OptionFishEntity[] = [];
  private sharks: SharkEntity[] = [];
  private titleFish: OptionFishEntity[] = [];
  private target: { x: number; y: number } | null = null;
  private cursorHint = { x: 0.5, y: 0.5 };
  private keys = new Set<string>();
  private pointerDown = false;

  // Pooled zero-GC VFX arrays
  private particles: Particle[] = [];
  private particleCursor = 0;
  private rings: ShockRing[] = [];
  private ringCursor = 0;
  private texts: FloatingText[] = [];
  private textCursor = 0;
  private wakeSampleTimer = 0;

  // Bound event listeners
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerUpBound: () => void;
  private handleBlurBound: () => void;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.callbacks = callbacks;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false, kind: 'bubble', x: 0, y: 0, vx: 0, vy: 0,
        size: 3, life: 0, maxLife: 1, color: '#fff', rot: 0, vRot: 0,
      });
    }
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      this.rings.push({
        active: false, x: 0, y: 0, r: 0, maxR: 60, life: 0, maxLife: 0.5, color: '#fff', lineWidth: 3,
      });
    }
    for (let i = 0; i < TEXT_POOL_SIZE; i++) {
      this.texts.push({
        active: false, x: 0, y: 0, vy: -40, text: '', color: '#fff', size: 22, life: 0, maxLife: 1,
      });
    }

    this.player = this.makePlayer(0);
    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);
    this.handleBlurBound = this.onBlur.bind(this);

    this.resize();
    this.seedTitleFish();
    this.attachEvents();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    document.removeEventListener('visibilitychange', this.handleBlurBound);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    window.removeEventListener('pointercancel', this.handlePointerUpBound);
  }

  private attachEvents(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    }
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    document.addEventListener('visibilitychange', this.handleBlurBound);
    this.canvas.addEventListener('pointerdown', this.handlePointerDownBound);
    window.addEventListener('pointermove', this.handlePointerMoveBound);
    window.addEventListener('pointerup', this.handlePointerUpBound);
    window.addEventListener('pointercancel', this.handlePointerUpBound);
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(300, rect.width || window.innerWidth || 800);
    this.height = Math.max(320, rect.height || window.innerHeight || 600);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const topPad = this.getTopSafePad();
    const botPad = this.getBottomSafePad();
    keepEntityInside(this.player, this.width, this.height, topPad, botPad);
    for (const f of this.options) keepEntityInside(f, this.width, this.height, topPad, botPad);
    for (const s of this.sharks) keepEntityInside(s, this.width, this.height, topPad, botPad);
  }

  private getTopSafePad(): number {
    return this.width < 640 ? 128 : 118;
  }

  private getBottomSafePad(): number {
    return Math.max(118, Math.round(this.height * 0.155));
  }

  private makePlayer(correctCount: number): PlayerEntity {
    const r = computePlayerRadius(correctCount);
    return {
      kind: 'you',
      r,
      targetR: r,
      x: this.width * 0.5,
      y: this.height * 0.72,
      vx: 0,
      vy: 0,
      angle: 0,
      facing: 1,
      swimPhase: 0,
      mouthOpen: 0,
      squashX: 1,
      squashY: 1,
      invuln: 0,
      hitFlash: 0,
      dashStamina: 1,
      dashTimer: 0,
      growGlow: 0,
      wake: [],
    };
  }

  private seedTitleFish(): void {
    const sampleWords = ['ocean', 'wonder', 'bright', 'stream'];
    const spots = [
      [0.14, 0.28],
      [0.2, 0.68],
      [0.84, 0.26],
      [0.82, 0.66],
    ];
    this.titleFish = sampleWords.map((word, i) => {
      const r = computeOptionRadius(word);
      const [fx, fy] = spots[i];
      const x = this.width * fx;
      const y = this.height * fy;
      return createOptionFish(i, word, r, x, y, (i % 2 === 0 ? 1 : -1) * 24, (i % 2 === 0 ? 1 : -1) * 6);
    });
  }

  public setPreviewZone(zone: number): void {
    const cfg = fishZone(zone) || fishZone(1)!;
    this.zone = cfg.n;
    if (this.biomeId !== cfg.biome) {
      this.biomeId = cfg.biome;
      this.decor = createSceneDecor(cfg.biome);
    }
    if (this.mode === 'title') {
      this.spawnSharks(cfg.sharks, cfg.speed, true);
    }
  }

  public setModeTitle(): void {
    this.mode = 'title';
    this.keys.clear();
    this.pointerDown = false;
    this.target = null;
    this.pendingTurnEnd = null;
    this.feedback = null;
    this.options = [];
    this.setPreviewZone(this.zone);
    this.seedTitleFish();
    this.emitHud();
  }

  public startTurn(zone: number, quiz: QuizQuestion[], skipCountdown = false): void {
    const cfg = fishZone(zone) || fishZone(1)!;
    this.zone = cfg.n;
    this.biomeId = cfg.biome;
    this.decor = createSceneDecor(cfg.biome);
    this.quiz = quiz.slice();
    this.qi = 0;
    this.hearts = HEARTS;
    this.timeLeft = GAME_SECONDS;
    this.lastHudTimerSec = GAME_SECONDS;
    this.correctCount = 0;
    this.answeredCount = 0;
    this.answers = {};
    this.combo = 0;
    this.bestCombo = 0;
    this.questionLock = false;
    this.feedback = null;
    this.pendingTurnEnd = null;
    this.endBeatTimer = 0;
    this.nextQuestionTimer = 0;
    this.hitstop = 0;
    this.trauma = 0;
    this.keys.clear();
    this.pointerDown = false;
    this.target = null;
    this.options = [];
    this.sharks = [];
    this.clearEffects();

    this.player = this.makePlayer(0);
    this.player.x = this.width * 0.5;
    this.player.y = this.height * 0.74;

    if (skipCountdown) {
      this.mode = 'playing';
      this.countdownTimer = 0;
      this.countdownStep = 0;
      this.spawnQuestion();
      return;
    }

    this.mode = 'countdown';
    this.countdownTimer = 0.96;
    this.countdownStep = 3;
    sound.unlock();
    sound.playCountdown(false);
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (paused && this.mode === 'playing') {
      this.mode = 'paused';
      this.keys.clear();
      this.pointerDown = false;
      this.emitHud();
    } else if (!paused && this.mode === 'paused') {
      this.mode = 'playing';
      this.keys.clear();
      this.lastTs = 0;
      this.emitHud();
    }
  }

  private clearEffects(): void {
    for (const p of this.particles) p.active = false;
    for (const r of this.rings) r.active = false;
    for (const t of this.texts) t.active = false;
  }

  private spawnSharks(count: number, speedMult: number, ambient = false): void {
    this.sharks = [];
    const topPad = this.getTopSafePad();
    const botPad = this.getBottomSafePad();
    for (let i = 0; i < count; i++) {
      const r = 28 + Math.random() * 11;
      const sx = ambient
        ? this.width * (0.2 + i * 0.3)
        : this.width * (i % 2 === 0 ? 0.16 : 0.84);
      const sy = topPad + 65 + Math.random() * Math.max(80, this.height - topPad - botPad - 170);
      this.sharks.push({
        kind: 'shark',
        r,
        x: sx,
        y: sy,
        vx: (i % 2 === 0 ? 1 : -1) * (28 + Math.random() * 18) * speedMult,
        vy: (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 14) * speedMult,
        angle: 0,
        facing: i % 2 === 0 ? 1 : -1,
        swimPhase: Math.random() * Math.PI * 2,
        phase: Math.random() * Math.PI * 2,
        jawOpen: 0,
        aiState: 'patrol',
        aiTimer: 2.2 + Math.random() * 2.5,
        lungeDirX: 1,
        lungeDirY: 0,
        dead: false,
        dying: false,
        dieTimer: 0,
      });
    }
  }

  private spawnQuestion(): void {
    const q = this.quiz[this.qi];
    if (!q) return;
    const cfg = fishZone(this.zone)!;
    const topPad = this.getTopSafePad();
    const botPad = this.getBottomSafePad();
    const availH = Math.max(180, this.height - topPad - botPad);

    const opts = q.options.slice(0, 4);
    const n = opts.length;
    const mobileScale = this.width < 520 ? Math.max(0.68, this.width / 540) : 1;
    this.options = opts.map((text, i) => {
      const r = Math.max(30, Math.round(computeOptionRadius(text) * mobileScale));
      const padX = r + 14;
      const usableW = Math.max(120, this.width - padX * 2);
      const colFrac = n === 1 ? 0.5 : (i % 2 === 0 ? 0.25 : 0.75);
      const x =
        this.width < 520
          ? padX + usableW * (n <= 2 ? (i + 0.5) / n : colFrac)
          : Math.max(padX, Math.min(this.width - padX, this.width * ((i + 0.65) / (n + 0.3))));
      const rowFrac =
        this.width < 520
          ? Math.floor(i / 2) === 0
            ? 0.22
            : 0.58
          : n === 3
            ? i === 1
              ? 0.28
              : 0.54
            : i % 2 === 0
              ? 0.26
              : 0.56;
      const y = topPad + availH * rowFrac;
      const vx = (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 18) * cfg.speed;
      const vy = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 12) * cfg.speed;
      return createOptionFish(i, text, r, x, y, vx, vy);
    });

    this.spawnSharks(cfg.sharks, cfg.speed, false);
    this.player.targetR = computePlayerRadius(this.correctCount);
    this.player.x = this.width * 0.5;
    this.player.y = this.height - botPad - this.player.r - 12;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.invuln = 0;
    this.target = null;
    this.questionLock = false;
    this.feedback = null;
    this.emitHud();
  }

  private emitHud(): void {
    const countdownText =
      this.mode === 'countdown'
        ? this.countdownStep > 0
          ? String(this.countdownStep)
          : 'BƠI!'
        : '';
    this.callbacks.onHud({
      mode: this.mode,
      zone: this.zone,
      questionIndex: this.qi,
      totalQuestions: this.quiz.length,
      question: this.quiz[this.qi] || null,
      hearts: this.hearts,
      timeLeft: this.timeLeft,
      correctCount: this.correctCount,
      combo: this.combo,
      bestCombo: this.bestCombo,
      countdownText,
      feedback: this.feedback,
      playerSizePct: Math.round(((this.player.targetR - 18) / 13) * 100),
    });
  }

  // ---- Input handlers ----
  private screenToCanvas(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  private onPointerDown(e: PointerEvent): void {
    sound.unlock();
    const pos = this.screenToCanvas(e.clientX, e.clientY);
    this.cursorHint = {
      x: pos.x / Math.max(1, this.width),
      y: pos.y / Math.max(1, this.height),
    };
    if (this.mode !== 'playing' || this.questionLock) return;
    this.pointerDown = true;
    this.target = pos;
    sound.playTap();
    this.spawnRing(pos.x, pos.y, 26, BIOMES[this.biomeId].accent, 2.2, 0.35);
  }

  private onPointerMove(e: PointerEvent): void {
    const pos = this.screenToCanvas(e.clientX, e.clientY);
    this.cursorHint = {
      x: Math.max(0, Math.min(1, pos.x / Math.max(1, this.width))),
      y: Math.max(0, Math.min(1, pos.y / Math.max(1, this.height))),
    };
    if (!this.pointerDown || this.mode !== 'playing' || this.questionLock) return;
    this.target = pos;
  }

  private onPointerUp(): void {
    this.pointerDown = false;
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      if (this.mode === 'playing') e.preventDefault();
    }
    this.keys.add(e.key.toLowerCase());
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.key.toLowerCase());
  }

  private onBlur(): void {
    this.keys.clear();
    this.pointerDown = false;
  }

  // ---- Pooled VFX helpers ----
  private spawnParticle(
    kind: Particle['kind'],
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = 0;
    p.maxLife = maxLife;
    p.color = color;
    p.rot = Math.random() * Math.PI * 2;
    p.vRot = (Math.random() - 0.5) * 8;
  }

  private spawnRing(x: number, y: number, maxR: number, color: string, lineWidth = 3.5, maxLife = 0.45): void {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % RING_POOL_SIZE;
    r.active = true;
    r.x = x;
    r.y = y;
    r.r = 8;
    r.maxR = maxR;
    r.life = 0;
    r.maxLife = maxLife;
    r.color = color;
    r.lineWidth = lineWidth;
  }

  private spawnText(x: number, y: number, text: string, color: string, size = 24, maxLife = 0.95): void {
    const ft = this.texts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % TEXT_POOL_SIZE;
    ft.active = true;
    ft.x = Math.max(70, Math.min(this.width - 70, x));
    ft.y = Math.max(this.getTopSafePad() + 24, y);
    ft.vy = -52;
    ft.text = text;
    ft.color = color;
    ft.size = size;
    ft.life = 0;
    ft.maxLife = maxLife;
  }

  private emitBurst(x: number, y: number, color: string, count: number, kind: Particle['kind'] = 'scale'): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 65 + Math.random() * 190;
      this.spawnParticle(
        i % 3 === 0 ? 'bubble' : kind,
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 15,
        3.2 + Math.random() * 4.5,
        0.45 + Math.random() * 0.42,
        i % 3 === 0 ? '#e6fbff' : color,
      );
    }
  }

  // ---- Main Loop ----
  private loop = (ts: number): void => {
    if (!this.lastTs) this.lastTs = ts;
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = clampDt(rawDt);

    this.update(dt, ts);
    this.render(ts);

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number, ts: number): void {
    const timeSec = ts * 0.001;
    const topPad = this.getTopSafePad();
    const botPad = this.getBottomSafePad();

    // Update effects always (even during hitstop for crisp juice)
    this.updateEffects(dt);
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 2.4);

    if (this.mode === 'title') {
      // Gentle living figure-8 choreography staying slightly below the title lockup
      const tx = this.width * 0.5 + Math.sin(timeSec * 0.55) * this.width * 0.26 + (this.cursorHint.x - 0.5) * 80;
      const ty = this.height * 0.68 + Math.sin(timeSec * 1.1) * Math.min(44, this.height * 0.08) + (this.cursorHint.y - 0.5) * 30;
      const dx = tx - this.player.x;
      const dy = ty - this.player.y;
      this.player.vx += (dx * 2.8 - this.player.vx) * Math.min(1, dt * 6);
      this.player.vy += (dy * 2.8 - this.player.vy) * Math.min(1, dt * 6);
      this.player.x += this.player.vx * dt;
      this.player.y += this.player.vy * dt;
      const spd = Math.hypot(this.player.vx, this.player.vy);
      this.player.swimPhase += dt * (4 + spd * 0.028);
      if (Math.abs(this.player.vx) > 6) {
        this.player.facing = this.player.vx < 0 ? -1 : 1;
        this.player.angle = Math.atan2(this.player.vy, this.player.vx);
      }
      this.updateWake(dt);

      for (const f of this.titleFish) {
        f.x += f.vx * dt;
        f.y += f.vy * dt + Math.sin(timeSec * 1.2 + f.phase) * 14 * dt;
        f.swimPhase += dt * 4.5;
        if (Math.abs(f.vx) > 4) f.facing = f.vx < 0 ? -1 : 1;
        keepEntityInside(f, this.width, this.height, 84, 148);
      }
      for (const s of this.sharks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.swimPhase += dt * 5;
        if (Math.abs(s.vx) > 4) s.facing = s.vx < 0 ? -1 : 1;
        keepEntityInside(s, this.width, this.height, 92, 148);
      }
      return;
    }

    if (this.mode === 'paused' || this.mode === 'gameover') {
      return;
    }

    if (this.mode === 'countdown') {
      this.countdownTimer -= dt;
      const nextStep = Math.ceil(this.countdownTimer / 0.32);
      if (nextStep !== this.countdownStep) {
        this.countdownStep = Math.max(0, nextStep);
        if (this.countdownStep > 0) sound.playCountdown(false);
        this.emitHud();
      }
      this.player.swimPhase += dt * 5;
      if (this.countdownTimer <= 0) {
        this.mode = 'playing';
        sound.playCountdown(true);
        this.spawnQuestion();
      }
      return;
    }

    // Brief end-of-turn beat before showing final modal
    if (this.pendingTurnEnd) {
      this.endBeatTimer -= dt;
      if (this.endBeatTimer <= 0) {
        const payload = this.pendingTurnEnd;
        this.pendingTurnEnd = null;
        this.mode = 'gameover';
        this.callbacks.onTurnEnd(payload);
        this.emitHud();
      }
      return;
    }

    // Hitstop freeze frame for crunchy eat/bite impact
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      return;
    }

    // Timer ticks while playing (pauses during brief answer explanation beat)
    if (!this.questionLock) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      const secInt = Math.ceil(this.timeLeft);
      if (secInt !== this.lastHudTimerSec) {
        this.lastHudTimerSec = secInt;
        this.emitHud();
      }
      if (this.timeLeft <= 0) {
        this.queueTurnEnd(false);
        return;
      }
    }

    // Handle transition to next question after answer feedback
    if (this.nextQuestionTimer > 0) {
      this.nextQuestionTimer -= dt;
      if (this.nextQuestionTimer <= 0) {
        this.qi++;
        if (this.qi >= this.quiz.length) {
          this.queueTurnEnd(true);
        } else {
          this.spawnQuestion();
        }
        return;
      }
    }

    // ---- Player smooth movement physics (faithful speed, silky fluid feel) ----
    const p = this.player;
    p.r += (p.targetR - p.r) * Math.min(1, dt * 8);
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 11);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 11);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.growGlow > 0) p.growGlow = Math.max(0, p.growGlow - dt * 1.4);

    let ax = 0;
    let ay = 0;
    let kbX = 0;
    let kbY = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) kbX -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) kbX += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) kbY -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) kbY += 1;

    if (!this.questionLock) {
      if (kbX !== 0 || kbY !== 0) {
        this.target = null;
        const len = Math.hypot(kbX, kbY);
        ax = kbX / len;
        ay = kbY / len;
      } else if (this.target) {
        const dx = this.target.x - p.x;
        const dy = this.target.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 10) {
          this.target = null;
        } else {
          const damp = Math.min(1, d / 36);
          ax = (dx / d) * damp;
          ay = (dy / d) * damp;
        }
      }
    }

    const maxSpeed = 315;
    const accel = 1320;
    p.vx += ax * accel * dt;
    p.vy += ay * accel * dt;
    const drag = Math.exp(-4.3 * dt);
    p.vx *= drag;
    p.vy *= drag;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > maxSpeed) {
      p.vx = (p.vx / speed) * maxSpeed;
      p.vy = (p.vy / speed) * maxSpeed;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    keepEntityInside(p, this.width, this.height, topPad, botPad);

    if (Math.abs(p.vx) > 8) {
      const wantFace = p.vx < 0 ? -1 : 1;
      p.facing += (wantFace - p.facing) * Math.min(1, dt * 11);
    }
    if (speed > 18) {
      p.angle = Math.atan2(p.vy, p.vx);
    } else {
      p.angle *= Math.exp(-6 * dt);
    }
    p.swimPhase += dt * (4.5 + speed * 0.036);
    this.updateWake(dt);

    // Open mouth excitedly when near an option fish
    let closestOpt = 9999;
    for (const f of this.options) {
      if (f.dead || f.dying) continue;
      const d = Math.hypot(f.x - p.x, f.y - p.y) - (f.r + p.r);
      if (d < closestOpt) closestOpt = d;
    }
    const wantMouth = closestOpt < 58 ? Math.max(0, 1 - closestOpt / 58) : 0;
    p.mouthOpen += (wantMouth - p.mouthOpen) * Math.min(1, dt * 12);

    // ---- Update option fish ----
    for (const f of this.options) {
      if (f.dead) continue;
      if (f.dying) {
        f.dieTimer += dt;
        // Pull smoothly toward hero fish jaws
        f.x += (p.x - f.x) * Math.min(1, dt * 16);
        f.y += (p.y - f.y) * Math.min(1, dt * 16);
        if (f.dieTimer >= 0.28) f.dead = true;
        continue;
      }
      f.scalePulse = Math.max(0, f.scalePulse - dt * 3);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += Math.sin(timeSec * 1.3 + f.phase) * 14 * dt;
      keepEntityInside(f, this.width, this.height, topPad, botPad);
      // Soft mutual separation so option fish labels never stack on top of each other
      for (const other of this.options) {
        if (other === f || other.dead || other.dying) continue;
        const dx = f.x - other.x;
        const dy = f.y - other.y;
        const minSep = f.r + other.r + 22;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < minSep * minSep) {
          const d = Math.sqrt(d2);
          const push = (minSep - d) * 1.6 * dt;
          f.vx += (dx / d) * push * 26;
          f.vy += (dy / d) * push * 26;
        }
      }
      const sp = Math.hypot(f.vx, f.vy);
      if (Math.abs(f.vx) > 4) {
        const wf = f.vx < 0 ? -1 : 1;
        f.facing += (wf - f.facing) * Math.min(1, dt * 8);
      }
      f.swimPhase += dt * (4.2 + sp * 0.045);
    }

    // ---- Update sharks (faithful gentle patrol + smooth swimming motion) ----
    for (const s of this.sharks) {
      if (s.dead) continue;
      if (s.dying) {
        s.dieTimer += dt;
        if (s.dieTimer >= 0.35) s.dead = true;
        continue;
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt + Math.sin(timeSec * 1.1 + s.phase) * 14 * dt;
      s.jawOpen = 0.08 + Math.max(0, Math.sin(timeSec * 2.2 + s.phase)) * 0.14;
      keepEntityInside(s, this.width, this.height, topPad, botPad);

      const sp = Math.hypot(s.vx, s.vy);
      if (Math.abs(s.vx) > 4) {
        const ws = s.vx < 0 ? -1 : 1;
        s.facing += (ws - s.facing) * Math.min(1, dt * 7);
        s.angle = Math.atan2(s.vy, s.vx);
      }
      s.swimPhase += dt * (4.4 + sp * 0.04);
    }

    // ---- Collisions ----
    if (!this.questionLock) {
      // Check shark bites first
      for (const s of this.sharks) {
        if (s.dead || s.dying) continue;
        const dx = s.x - p.x;
        const dy = s.y - p.y;
        const hitR = (p.r + s.r) * 0.72;
        if (dx * dx + dy * dy <= hitR * hitR && isSharkDangerous(s.r, p.r) && p.invuln <= 0) {
          s.dying = true;
          s.dieTimer = 0;
          this.handleSharkHit(s);
          return;
        }
      }

      // Check option fish eating
      const q = this.quiz[this.qi];
      if (!q) return;
      for (const f of this.options) {
        if (f.dead || f.dying) continue;
        const dx = f.x - p.x;
        const dy = f.y - p.y;
        const hitR = (p.r + f.r) * 0.8;
        if (dx * dx + dy * dy <= hitR * hitR) {
          this.handleOptionEat(f, q);
          return;
        }
      }
    }
  }

  private updateWake(dt: number): void {
    const p = this.player;
    this.wakeSampleTimer += dt;
    if (this.wakeSampleTimer >= 0.028) {
      this.wakeSampleTimer = 0;
      p.wake.push({ x: p.x - p.facing * p.r * 0.5, y: p.y, life: 0.4 });
      if (p.wake.length > 14) p.wake.shift();
    }
    for (let i = p.wake.length - 1; i >= 0; i--) {
      p.wake[i].life -= dt;
      if (p.wake[i].life <= 0) p.wake.splice(i, 1);
    }
  }

  private updateEffects(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-3 * dt);
      pt.vy *= Math.exp(-2.4 * dt);
      if (pt.kind === 'bubble') pt.vy -= 90 * dt;
      else pt.vy += 40 * dt;
      pt.rot += pt.vRot * dt;
    }

    for (const ring of this.rings) {
      if (!ring.active) continue;
      ring.life += dt;
      if (ring.life >= ring.maxLife) {
        ring.active = false;
        continue;
      }
      const p = 1 - Math.pow(1 - ring.life / ring.maxLife, 3);
      ring.r = 8 + (ring.maxR - 8) * p;
    }

    for (const ft of this.texts) {
      if (!ft.active) continue;
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.exp(-2.8 * dt);
    }
  }

  private handleOptionEat(f: OptionFishEntity, q: QuizQuestion): void {
    const p = this.player;
    this.questionLock = true;
    this.answeredCount++;
    this.answers[q.id] = f.idx;
    this.target = null;
    f.dying = true;
    f.dieTimer = 0;

    const correct = f.idx === q.answer;
    if (correct) {
      this.correctCount++;
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      p.targetR = computePlayerRadius(this.correctCount);
      p.squashX = 1.24;
      p.squashY = 0.8;
      p.growGlow = 1;
      this.hitstop = 0.045;
      this.trauma = 0.25;

      sound.playCorrect(this.combo);
      this.emitBurst(f.x, f.y, '#ffd166', 18, 'spark');
      this.emitBurst(f.x, f.y, f.species.bodyMid, 10, 'scale');
      this.spawnRing(p.x, p.y, p.r * 3.1, '#ffe082', 4, 0.52);
      const label = this.combo >= 3 ? `CHUẨN! x${this.combo}` : '+1';
      this.spawnText(f.x, f.y - 16, label, '#7ef59e', this.combo >= 3 ? 28 : 26, 0.85);

      this.feedback = {
        ok: true,
        text: q.why || 'Đáp án chính xác!',
      };
      this.nextQuestionTimer = 0.65;
    } else {
      this.combo = 0;
      p.hitFlash = 0.22;
      p.squashX = 0.82;
      p.squashY = 1.2;
      this.hitstop = 0.055;
      this.trauma = 0.45;
      this.hearts = Math.max(0, this.hearts - 1);
      this.callbacks.onHeartLost();

      sound.playWrong();
      this.emitBurst(f.x, f.y, '#ff7b8b', 16, 'scale');
      this.spawnRing(p.x, p.y, p.r * 2.5, '#ff7b8b', 3.5, 0.44);
      this.spawnText(f.x, f.y - 14, '−1 TIM', '#ff949e', 25, 0.9);

      this.feedback = {
        ok: false,
        text: q.why || 'Thử đọc kỹ câu hỏi ở câu kế nhé!',
        correctOption: q.options[q.answer],
      };

      if (this.hearts <= 0) {
        this.queueTurnEnd(false);
        return;
      }
      this.nextQuestionTimer = 1.35;
    }

    this.emitHud();
  }

  private handleSharkHit(s: SharkEntity): void {
    const p = this.player;
    this.combo = 0;
    this.hearts = Math.max(0, this.hearts - 1);
    p.hitFlash = 0.26;
    p.invuln = 1.3;
    this.hitstop = 0.06;
    this.trauma = 0.65;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    p.vx = (dx / d) * 320;
    p.vy = (dy / d) * 320;

    sound.playSharkBite();
    this.callbacks.onHeartLost();
    this.emitBurst(p.x, p.y, '#c084fc', 20, 'scale');
    this.spawnRing(p.x, p.y, p.r * 2.9, '#ff6b81', 4.5, 0.46);
    this.spawnText(p.x, p.y - 24, 'CÁ MẬP CẮN!', '#ff8fa3', 24, 0.95);

    if (this.hearts <= 0) {
      this.queueTurnEnd(false);
    }
    this.emitHud();
  }

  public forceEnd(): void {
    if (this.mode !== 'playing' && this.mode !== 'countdown') return;
    this.queueTurnEnd(false);
  }

  private queueTurnEnd(finished: boolean): void {
    this.questionLock = true;
    this.pendingTurnEnd = {
      finished,
      answers: { ...this.answers },
      answeredCount: this.answeredCount,
      correctCount: this.correctCount,
      totalQuestions: this.quiz.length,
      bestCombo: this.bestCombo,
      timeLeft: Math.round(this.timeLeft),
    };
    this.endBeatTimer = 0.52;
  }

  private render(ts: number): void {
    const ctx = this.ctx;
    const theme = BIOMES[this.biomeId];
    ctx.save();

    if (this.trauma > 0.01) {
      const mag = this.trauma * this.trauma * 13;
      const ox = (Math.random() - 0.5) * 2 * mag;
      const oy = (Math.random() - 0.5) * 2 * mag;
      ctx.translate(ox, oy);
    }

    drawBackdrop(ctx, this.width, this.height, ts, theme, this.decor);

    if (this.mode === 'title') {
      for (const f of this.titleFish) drawOptionFish(ctx, f, this.player, ts);
      for (const s of this.sharks) drawShark(ctx, s, this.player, ts);
      drawPlayerFish(ctx, this.player, ts);
      drawEffects(ctx, this.particles, this.rings, this.texts);
      ctx.restore();
      return;
    }

    drawTapRipple(ctx, this.target, ts, theme.accent);

    for (const f of this.options) {
      if (!f.dead) drawOptionFish(ctx, f, this.player, ts);
    }
    for (const s of this.sharks) {
      if (!s.dead) drawShark(ctx, s, this.player, ts);
    }

    drawPlayerFish(ctx, this.player, ts);
    drawEffects(ctx, this.particles, this.rings, this.texts);

    ctx.restore();
  }
}
