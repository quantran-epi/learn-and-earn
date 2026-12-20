import { BIOMES, OPTION_SPECIES, type BiomeId, type BiomeTheme, type FishSpeciesPalette } from './biomes';
import { isSharkDangerous, wrapFishText } from './rules';

export interface WakePoint {
  x: number;
  y: number;
  life: number;
}

export interface OptionFishEntity {
  kind: 'opt';
  idx: number;
  text: string;
  lines: string[];
  species: FishSpeciesPalette;
  r: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  facing: number; // smoothly interpolates between -1 and 1
  swimPhase: number;
  phase: number;
  scalePulse: number;
  dying: boolean;
  dieTimer: number;
  eatenByX: number;
  eatenByY: number;
  eatOutcome: 'correct' | 'wrong' | null;
  dead: boolean;
}

export interface SharkEntity {
  kind: 'shark';
  r: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  facing: number;
  swimPhase: number;
  phase: number;
  jawOpen: number;
  aiState: 'patrol' | 'windup' | 'lunge' | 'recover';
  aiTimer: number;
  lungeDirX: number;
  lungeDirY: number;
  dead: boolean;
  dying: boolean;
  dieTimer: number;
}

export interface PlayerEntity {
  kind: 'you';
  r: number;
  targetR: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  facing: number;
  swimPhase: number;
  mouthOpen: number;
  squashX: number;
  squashY: number;
  invuln: number;
  hitFlash: number;
  dashStamina: number; // 0..1
  dashTimer: number;
  growGlow: number;
  wake: WakePoint[];
}

export interface AmbientFish {
  x: number;
  y: number;
  speed: number;
  dir: number;
  size: number;
  phase: number;
  depth: number; // 0..1 (far..near)
  schoolY: number;
}

export interface CoralProp {
  nx: number; // normalized 0..1 across width
  height: number;
  width: number;
  kind: 'kelp' | 'fan' | 'branch' | 'vent' | 'anemone';
  colorIdx: number;
  phase: number;
  blades: number;
}

export interface Particle {
  active: boolean;
  kind: 'bubble' | 'scale' | 'spark' | 'glow' | 'dust';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rot: number;
  vRot: number;
}

export interface ShockRing {
  active: boolean;
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface JellyProp {
  nx: number;
  yFrac: number;
  size: number;
  phase: number;
  speed: number;
  hue: string;
}

export interface SceneDecor {
  biomeId: BiomeId;
  props: CoralProp[];
  ambientFish: AmbientFish[];
  jellies: JellyProp[];
  bubbles: { nx: number; y: number; speed: number; r: number; wobble: number }[];
  snow: { x: number; y: number; vx: number; vy: number; r: number; alpha: number }[];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createSceneDecor(biomeId: BiomeId): SceneDecor {
  const seedMap: Record<BiomeId, number> = {
    lagoon: 101,
    bay: 202,
    strait: 303,
    trench: 404,
  };
  const rnd = seededRand(seedMap[biomeId]);
  const props: CoralProp[] = [];

  const kelpCount = biomeId === 'bay' ? 14 : biomeId === 'lagoon' ? 10 : biomeId === 'strait' ? 8 : 5;
  for (let i = 0; i < kelpCount; i++) {
    props.push({
      nx: 0.03 + rnd() * 0.94,
      height: 55 + rnd() * (biomeId === 'bay' ? 95 : 68),
      width: 10 + rnd() * 12,
      kind: 'kelp',
      colorIdx: i % 2,
      phase: rnd() * Math.PI * 2,
      blades: 2 + Math.floor(rnd() * 3),
    });
  }

  const coralCount = biomeId === 'lagoon' ? 11 : biomeId === 'bay' ? 8 : 7;
  for (let i = 0; i < coralCount; i++) {
    const r = rnd();
    let kind: CoralProp['kind'] = 'branch';
    if (biomeId === 'trench' && i < 3) kind = 'vent';
    else if (r < 0.35) kind = 'fan';
    else if (r < 0.65) kind = 'branch';
    else kind = 'anemone';

    props.push({
      nx: 0.05 + (i / coralCount) * 0.9 + (rnd() - 0.5) * 0.06,
      height: 36 + rnd() * 48,
      width: 24 + rnd() * 34,
      kind,
      colorIdx: Math.floor(rnd() * 4),
      phase: rnd() * Math.PI * 2,
      blades: 4 + Math.floor(rnd() * 4),
    });
  }

  const ambientFish: AmbientFish[] = [];
  const schoolCount = 3;
  for (let s = 0; s < schoolCount; s++) {
    const dir = s % 2 === 0 ? 1 : -1;
    const baseY = 0.24 + s * 0.23;
    const depth = 0.25 + (s / schoolCount) * 0.55;
    const members = 5 + (s % 2) * 2;
    for (let m = 0; m < members; m++) {
      ambientFish.push({
        x: rnd(),
        y: baseY + (rnd() - 0.5) * 0.1,
        speed: (0.018 + depth * 0.025) * (0.9 + rnd() * 0.2),
        dir,
        size: 5 + depth * 6 + rnd() * 2,
        phase: rnd() * Math.PI * 2,
        depth,
        schoolY: baseY,
      });
    }
  }

  const jellies: JellyProp[] = [];
  if (biomeId === 'strait' || biomeId === 'trench') {
    const count = biomeId === 'trench' ? 4 : 2;
    for (let j = 0; j < count; j++) {
      jellies.push({
        nx: 0.14 + j * (0.72 / Math.max(1, count - 1)) + (rnd() - 0.5) * 0.08,
        yFrac: 0.22 + rnd() * 0.48,
        size: 14 + rnd() * 14,
        phase: rnd() * Math.PI * 2,
        speed: 0.7 + rnd() * 0.6,
        hue: j % 2 === 0 ? 'rgba(130, 232, 255, 0.34)' : 'rgba(198, 148, 255, 0.34)',
      });
    }
  }

  const bubbles = Array.from({ length: 24 }, () => ({
    nx: rnd(),
    y: rnd(),
    speed: 0.03 + rnd() * 0.07,
    r: 1.8 + rnd() * 4.2,
    wobble: rnd() * Math.PI * 2,
  }));

  const snow = Array.from({ length: 34 }, () => ({
    x: rnd(),
    y: rnd(),
    vx: 0.008 + rnd() * 0.018,
    vy: -0.004 + rnd() * 0.01,
    r: 1 + rnd() * 2.2,
    alpha: 0.18 + rnd() * 0.45,
  }));

  return { biomeId, props, ambientFish, jellies, bubbles, snow };
}

function sandYAt(x: number, w: number, h: number, seed: number): number {
  const nx = x / Math.max(1, w);
  return (
    h * 0.885 +
    Math.sin(nx * Math.PI * 2.2 + seed) * Math.min(26, h * 0.032) +
    Math.sin(nx * Math.PI * 5.4 + seed * 1.7) * Math.min(10, h * 0.012)
  );
}

let bgCacheCanvas: HTMLCanvasElement | null = null;
let bgCacheKey = '';
let sandCacheCanvas: HTMLCanvasElement | null = null;
let sandCacheKey = '';

function ensureBgCache(w: number, h: number, theme: BiomeTheme): HTMLCanvasElement {
  const key = `${theme.id}:${w}:${h}`;
  if (bgCacheCanvas && bgCacheKey === key) return bgCacheCanvas;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;

  // 1. Deep water vertical gradient
  const waterGrad = g.createLinearGradient(0, 0, 0, h);
  waterGrad.addColorStop(0, theme.waterTop);
  waterGrad.addColorStop(0.38, theme.waterMid);
  waterGrad.addColorStop(0.76, theme.waterDeep);
  waterGrad.addColorStop(1, theme.waterFloor);
  g.fillStyle = waterGrad;
  g.fillRect(0, 0, w, h);

  // 2. Soft surface overhead illumination
  const topGlow = g.createRadialGradient(w * 0.46, -h * 0.1, h * 0.05, w * 0.46, h * 0.05, Math.max(w, h) * 0.72);
  topGlow.addColorStop(0, theme.surfaceGlow);
  topGlow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = topGlow;
  g.fillRect(0, 0, w, h * 0.75);

  // 3. Far ridge silhouette
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 28) {
    const y = h * 0.76 + Math.sin(x * 0.0042 + theme.zone * 1.3) * 34 + Math.cos(x * 0.011 + theme.zone) * 16;
    g.lineTo(x, y);
  }
  g.lineTo(w, h);
  g.closePath();
  g.fillStyle = theme.farHill;
  g.fill();

  // 4. Midground ridge silhouette (drawn full height so zero clip seam ever appears)
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    const y = h * 0.832 + Math.sin(x * 0.0068 + theme.zone * 2.4) * 26 + Math.cos(x * 0.015 + theme.zone * 0.7) * 11;
    g.lineTo(x, y);
  }
  g.lineTo(w, h);
  g.closePath();
  g.fillStyle = theme.midHill;
  g.fill();

  bgCacheCanvas = c;
  bgCacheKey = key;
  return c;
}

function ensureSandCache(w: number, h: number, theme: BiomeTheme): HTMLCanvasElement {
  const key = `${theme.id}:${w}:${h}`;
  if (sandCacheCanvas && sandCacheKey === key) return sandCacheCanvas;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;

  // Foreground sand / basalt ridge (transparent above crest)
  const sandGrad = g.createLinearGradient(0, h * 0.84, 0, h);
  sandGrad.addColorStop(0, theme.nearSandTop);
  sandGrad.addColorStop(1, theme.nearSandBot);
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 18) {
    g.lineTo(x, sandYAt(x, w, h, theme.zone));
  }
  g.lineTo(w, h);
  g.closePath();
  g.fillStyle = sandGrad;
  g.fill();

  // Soft pebbles, shells & rocks resting along the dunes
  const rnd = seededRand(theme.zone * 913 + 7);
  for (let i = 0; i < 12; i++) {
    const px = w * (0.06 + i * 0.08 + (rnd() - 0.5) * 0.04);
    const py = sandYAt(px, w, h, theme.zone) + 12 + rnd() * 28;
    const rw = 8 + rnd() * 14;
    const rh = 3.5 + rnd() * 5;
    g.fillStyle = 'rgba(0, 0, 0, 0.16)';
    g.beginPath();
    g.ellipse(px, py + 2, rw, rh * 0.8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = theme.id === 'trench' ? '#1c2c4d' : theme.id === 'strait' ? '#244575' : '#3d868d';
    g.beginPath();
    g.ellipse(px, py, rw * 0.86, rh, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Warm sea stars tucked on Lagoon & Bay dunes
  if (theme.id === 'lagoon' || theme.id === 'bay') {
    const starSpots = [0.18, 0.56, 0.82];
    starSpots.forEach((nx, i) => {
      const sx = w * nx;
      const sy = sandYAt(sx, w, h, theme.zone) + 18 + (i % 2) * 14;
      g.save();
      g.translate(sx, sy);
      g.rotate(i * 0.6 - 0.3);
      g.scale(1, 0.52);
      g.fillStyle = i % 2 === 0 ? '#ff9468' : '#ffd166';
      g.beginPath();
      for (let p = 0; p < 10; p++) {
        const rad = p % 2 === 0 ? 11 : 4.5;
        const a = (p * Math.PI) / 5;
        if (p === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      g.closePath();
      g.fill();
      g.restore();
    });
  }

  sandCacheCanvas = c;
  sandCacheKey = key;
  return c;
}

export function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  theme: BiomeTheme,
  decor: SceneDecor,
): void {
  const timeSec = t * 0.001;

  // 1. Cached deep water gradient, surface glow, and far ridge
  const bg = ensureBgCache(w, h, theme);
  ctx.drawImage(bg, 0, 0);

  // 2. Soft feathered volumetric sun god rays (wide outer halo + soft core)
  ctx.save();
  const baseRayGrad = ctx.createLinearGradient(0, 0, 0, h * 0.88);
  baseRayGrad.addColorStop(0, theme.rayColor);
  baseRayGrad.addColorStop(0.55, theme.rayColor.replace(', 1)', ', 0.32)'));
  baseRayGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = baseRayGrad;
  for (let i = 0; i < 6; i++) {
    const baseFrac = 0.07 + i * 0.165;
    const sway = Math.sin(timeSec * 0.35 + i * 1.3) * 0.032;
    const x0 = w * (baseFrac + sway);
    const widthTop = w * (0.048 + (i % 3) * 0.022);
    const widthBot = widthTop * 2.25;
    const dx = h * theme.rayTilt;
    const baseAlpha = theme.rayOpacity * (0.65 + Math.sin(timeSec * 0.55 + i * 2.1) * 0.32);

    // Wide feathered halo
    ctx.globalAlpha = baseAlpha * 0.42;
    ctx.beginPath();
    ctx.moveTo(x0 - widthTop * 0.9, 0);
    ctx.lineTo(x0 + widthTop * 0.9, 0);
    ctx.lineTo(x0 + dx + widthBot * 0.86, h * 0.92);
    ctx.lineTo(x0 + dx - widthBot * 0.86, h * 0.92);
    ctx.closePath();
    ctx.fill();

    // Inner bright shaft
    ctx.globalAlpha = baseAlpha * 0.58;
    ctx.beginPath();
    ctx.moveTo(x0 - widthTop * 0.42, 0);
    ctx.lineTo(x0 + widthTop * 0.42, 0);
    ctx.lineTo(x0 + dx + widthBot * 0.4, h * 0.88);
    ctx.lineTo(x0 + dx - widthBot * 0.4, h * 0.88);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 3. Horizontal current ribbons in faster biomes
  if (theme.currentStrength > 0.3) {
    ctx.save();
    ctx.strokeStyle = theme.particleColor;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const y = h * (0.2 + i * 0.13) + Math.sin(timeSec * 0.7 + i) * 14;
      const offset = ((timeSec * 90 * theme.currentStrength + i * 230) % (w + 340)) - 170;
      ctx.globalAlpha = 0.09 + (i % 2) * 0.04;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(offset - 120, y);
      ctx.quadraticCurveTo(offset - 40, y + Math.sin(timeSec * 1.4 + i) * 10, offset + 40, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Undulating surface meniscus highlight
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  const surfBase = 10;
  for (let x = 0; x <= w; x += 28) {
    const wy = surfBase + Math.sin(x * 0.014 + timeSec * 1.4) * 3.5 + Math.cos(x * 0.029 - timeSec * 0.9) * 2;
    ctx.lineTo(x, wy);
  }
  ctx.lineTo(w, 0);
  ctx.closePath();
  ctx.fillStyle = theme.surfaceGlow;
  ctx.globalAlpha = 0.34;
  ctx.fill();
  ctx.restore();

  // 5. Background jellyfish (Twilight Strait / Abyssal Trench)
  for (const j of decor.jellies) {
    const jx = j.nx * w + Math.sin(timeSec * 0.45 + j.phase) * 18;
    const pulse = Math.sin(timeSec * 2.1 * j.speed + j.phase);
    const jy = j.yFrac * h + Math.cos(timeSec * 0.55 + j.phase) * 20 - pulse * 5;
    drawJelly(ctx, jx, jy, j.size, pulse, j.hue, timeSec + j.phase);
  }

  // 6. Ambient background shoaling fish
  for (const af of decor.ambientFish) {
    const fx = ((af.x + timeSec * af.speed * af.dir) % 1.16 + 1.16) % 1.16 - 0.08;
    const px = fx * w;
    const py = af.y * h + Math.sin(timeSec * 2.2 + af.phase) * 8;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(af.dir, 1);
    ctx.globalAlpha = 0.14 + af.depth * 0.2;
    ctx.fillStyle = theme.id === 'trench' ? '#70c4ff' : '#d6fbff';
    const wag = Math.sin(timeSec * 7 + af.phase) * af.size * 0.28;
    ctx.beginPath();
    ctx.ellipse(0, 0, af.size * 1.15, af.size * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-af.size * 0.9, 0);
    ctx.lineTo(-af.size * 1.7, -af.size * 0.42 + wag);
    ctx.lineTo(-af.size * 1.7, af.size * 0.42 + wag);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 7. Swaying corals & kelp anchored behind sand crest
  for (const prop of decor.props) {
    const px = prop.nx * w;
    const baseY = sandYAt(px, w, h, theme.zone) + 6;
    if (prop.kind === 'kelp') {
      drawKelp(ctx, px, baseY, prop, theme, timeSec);
    } else if (prop.kind === 'vent') {
      drawHydroVent(ctx, px, baseY, prop, theme, timeSec);
    } else {
      drawCoral(ctx, px, baseY, prop, theme, timeSec);
    }
  }

  // 8. Foreground sand crest overlaying coral roots (clean transparent alpha, zero clip seam!)
  ctx.drawImage(ensureSandCache(w, h, theme), 0, 0);

  // 10. Animated caustic light ripple along sand crest
  ctx.save();
  ctx.strokeStyle = theme.causticColor;
  ctx.lineWidth = 3;
  ctx.globalAlpha = theme.causticOpacity * 1.4;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 16) {
    const y = sandYAt(x, w, h, theme.zone) + 2 + Math.sin(x * 0.045 + timeSec * 2.1) * 1.8;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Secondary caustic dappled arcs
  ctx.globalAlpha = theme.causticOpacity * 0.75;
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const cx = ((i * w) / 8 + Math.sin(timeSec * 0.7 + i) * 32 + w) % w;
    const cy = sandYAt(cx, w, h, theme.zone) + 12 + (i % 3) * 11;
    const rw = 26 + Math.sin(timeSec * 1.6 + i * 1.4) * 10;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 13. Drifting marine snow / plankton
  ctx.save();
  ctx.fillStyle = theme.particleColor;
  for (const s of decor.snow) {
    const sx = ((s.x + timeSec * s.vx * (0.4 + theme.currentStrength)) % 1 + 1) % 1 * w;
    const sy = ((s.y + timeSec * s.vy + Math.sin(timeSec * 0.6 + s.x * 12) * 0.015) % 1 + 1) % 1 * h;
    const twinkle = theme.glowFlora ? 0.55 + Math.sin(timeSec * 2.5 + s.x * 30) * 0.45 : 1;
    ctx.globalAlpha = s.alpha * twinkle;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 14. Rising ambient bubbles
  ctx.save();
  for (const b of decor.bubbles) {
    const by = (1 - ((b.y + timeSec * b.speed) % 1)) * h;
    const bx = b.nx * w + Math.sin(timeSec * 1.8 + b.wobble) * 10;
    ctx.strokeStyle = theme.bubbleTint;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.34;
    ctx.beginPath();
    ctx.arc(bx, by, b.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(bx - b.r * 0.3, by - b.r * 0.3, Math.max(0.7, b.r * 0.28), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawJelly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  pulse: number,
  color: string,
  t: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  const rx = size * (1 + pulse * 0.14);
  const ry = size * (0.72 - pulse * 0.09);

  // Tentacles
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    const tx = i * (rx * 0.28);
    ctx.beginPath();
    ctx.moveTo(tx, ry * 0.1);
    ctx.quadraticCurveTo(
      tx + Math.sin(t * 2 + i) * 7,
      size * 1.1,
      tx + Math.cos(t * 1.6 + i) * 10,
      size * 2.1,
    );
    ctx.stroke();
  }

  // Bell
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, rx, Math.PI, 0, false);
  ctx.quadraticCurveTo(rx * 0.6, ry * 0.4, 0, ry * 0.28);
  ctx.quadraticCurveTo(-rx * 0.6, ry * 0.4, -rx, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawKelp(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  prop: CoralProp,
  theme: BiomeTheme,
  timeSec: number,
): void {
  const color = theme.kelpColors[prop.colorIdx % theme.kelpColors.length];
  ctx.save();
  for (let b = 0; b < prop.blades; b++) {
    const offsetX = (b - (prop.blades - 1) / 2) * 9;
    const h = prop.height * (0.72 + (b % 2) * 0.28);
    const sway = Math.sin(timeSec * 1.45 + prop.phase + b * 0.8) * (10 + theme.currentStrength * 12);
    const sway2 = Math.cos(timeSec * 1.1 + prop.phase + b) * 7;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.5 - (b % 2);
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.68 - (b % 2) * 0.12;
    ctx.beginPath();
    ctx.moveTo(x + offsetX, baseY);
    ctx.bezierCurveTo(
      x + offsetX + sway2,
      baseY - h * 0.35,
      x + offsetX + sway,
      baseY - h * 0.72,
      x + offsetX + sway * 1.15,
      baseY - h,
    );
    ctx.stroke();

    // Small leaf nodes
    ctx.fillStyle = color;
    for (let s = 1; s <= 3; s++) {
      const f = s / 4;
      const lx = x + offsetX + sway * f;
      const ly = baseY - h * f;
      const dir = s % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.ellipse(lx + dir * 6, ly, 7, 3, dir * -0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCoral(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  prop: CoralProp,
  theme: BiomeTheme,
  timeSec: number,
): void {
  const color = theme.coralColors[prop.colorIdx % theme.coralColors.length];
  const sway = Math.sin(timeSec * 1.2 + prop.phase) * 3;
  ctx.save();
  ctx.translate(x, baseY);
  ctx.globalAlpha = theme.glowFlora ? 0.76 : 0.62;

  if (prop.kind === 'fan') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      const ang = -Math.PI / 2 + i * 0.24;
      const len = prop.height * (0.72 + (1 - Math.abs(i) / 4) * 0.32);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(
        Math.cos(ang) * len * 0.55 + sway,
        Math.sin(ang) * len * 0.55,
        Math.cos(ang) * len + sway,
        Math.sin(ang) * len,
      );
      ctx.stroke();
    }
  } else if (prop.kind === 'branch') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-prop.width * 0.25, -prop.height * 0.65);
    ctx.moveTo(-prop.width * 0.14, -prop.height * 0.34);
    ctx.lineTo(-prop.width * 0.5, -prop.height * 0.55);
    ctx.moveTo(0, 0);
    ctx.lineTo(prop.width * 0.18, -prop.height * 0.85);
    ctx.moveTo(prop.width * 0.1, -prop.height * 0.48);
    ctx.lineTo(prop.width * 0.48, -prop.height * 0.68);
    ctx.stroke();
  } else {
    // Anemone cluster
    ctx.fillStyle = color;
    for (let i = -2; i <= 2; i++) {
      const tx = i * 6;
      const th = prop.height * (0.45 + (i === 0 ? 0.25 : 0.08));
      const tipX = tx + Math.sin(timeSec * 2 + prop.phase + i) * 5;
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.quadraticCurveTo(tx, -th * 0.5, tipX, -th);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tipX, -th, theme.glowFlora ? 3.5 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawHydroVent(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  prop: CoralProp,
  _theme: BiomeTheme,
  timeSec: number,
): void {
  ctx.save();
  ctx.translate(x, baseY);
  // Subtle mineral plume
  for (let i = 0; i < 3; i++) {
    const progress = (timeSec * 0.35 + prop.phase + i * 0.33) % 1;
    ctx.fillStyle = 'rgba(110, 212, 255, 0.14)';
    ctx.globalAlpha = (1 - progress) * 0.5;
    ctx.beginPath();
    ctx.arc(Math.sin(progress * 6 + i) * 8, -prop.height - progress * 68, 8 + progress * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rock chimney
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0d182e';
  ctx.beginPath();
  ctx.moveTo(-prop.width * 0.7, 10);
  ctx.lineTo(-prop.width * 0.28, -prop.height);
  ctx.lineTo(prop.width * 0.28, -prop.height);
  ctx.lineTo(prop.width * 0.7, 10);
  ctx.closePath();
  ctx.fill();
  // Inner glow rim
  ctx.fillStyle = 'rgba(84, 224, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, -prop.height, prop.width * 0.22, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawTapRipple(
  ctx: CanvasRenderingContext2D,
  target: { x: number; y: number } | null,
  t: number,
  accent: string,
): void {
  if (!target) return;
  const pulse = (t * 0.0024) % 1;
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.globalAlpha = (1 - pulse) * 0.7;
  ctx.beginPath();
  ctx.arc(target.x, target.y, 6 + pulse * 18, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.85;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(target.x, target.y, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawOptionFish(
  ctx: CanvasRenderingContext2D,
  f: OptionFishEntity,
  player: PlayerEntity | null,
  t: number,
): void {
  const timeSec = t * 0.001;
  const sp = f.species;
  const r = f.r;
  const wag = Math.sin(f.swimPhase) * 0.26;
  const dieScale = f.dying ? Math.max(0.05, 1 - f.dieTimer / 0.28) : 1;
  const scale = dieScale * (1 + f.scalePulse * 0.12);

  // Subtle proximity affordance glow when player swims close
  const near =
    player && !f.dying
      ? Math.hypot(player.x - f.x, player.y - f.y) < player.r + f.r + 58
      : false;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(scale, scale);

  if (near) {
    ctx.save();
    ctx.strokeStyle = sp.finEdge;
    ctx.globalAlpha = 0.35 + Math.sin(timeSec * 8) * 0.14;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.28, r * 0.88, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Smooth turn keeping silhouette plump on every frame
  const absFlip = Math.max(0.76, Math.abs(f.facing));
  const flipSign = f.facing < 0 ? -1 : 1;
  const tilt = Math.max(-0.22, Math.min(0.22, f.vy * 0.0028)) * flipSign;

  ctx.save();
  ctx.scale(flipSign * absFlip, 1);
  ctx.rotate(tilt + Math.sin(timeSec * 2.2 + f.phase) * 0.04);

  // Body dimensions vary slightly by species
  const rx = r * (sp.shape === 'tang' ? 1.18 : sp.shape === 'angel' ? 1.02 : 1.16);
  const ry = r * (sp.shape === 'angel' ? 0.84 : sp.shape === 'butterfly' ? 0.79 : 0.72);

  // 1. Tail fin (animated articulated wag)
  ctx.save();
  ctx.translate(-rx * 0.84, 0);
  ctx.rotate(wag);
  const tailGrad = ctx.createLinearGradient(0, 0, -r * 0.72, 0);
  tailGrad.addColorStop(0, sp.bodyMid);
  tailGrad.addColorStop(1, sp.finEdge);
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(4, -ry * 0.24);
  if (sp.shape === 'angel' || sp.shape === 'butterfly') {
    ctx.quadraticCurveTo(-r * 0.45, -ry * 0.85, -r * 0.78, -ry * 0.72);
    ctx.quadraticCurveTo(-r * 0.46, 0, -r * 0.78, ry * 0.72);
    ctx.quadraticCurveTo(-r * 0.45, ry * 0.85, 4, ry * 0.24);
  } else {
    ctx.quadraticCurveTo(-r * 0.4, -ry * 0.65, -r * 0.72, -ry * 0.56);
    ctx.lineTo(-r * 0.42, 0);
    ctx.lineTo(-r * 0.72, ry * 0.56);
    ctx.quadraticCurveTo(-r * 0.4, ry * 0.65, 4, ry * 0.24);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = sp.finEdge;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.75;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();

  // 2. Dorsal & ventral fins
  ctx.fillStyle = sp.fin;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  if (sp.shape === 'angel') {
    ctx.moveTo(-rx * 0.45, -ry * 0.72);
    ctx.quadraticCurveTo(-rx * 0.1, -ry * 1.38, rx * 0.28, -ry * 0.84);
  } else {
    ctx.moveTo(-rx * 0.52, -ry * 0.62);
    ctx.quadraticCurveTo(-rx * 0.05, -ry * 1.18, rx * 0.4, -ry * 0.78);
  }
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-rx * 0.42, ry * 0.66);
  ctx.quadraticCurveTo(-rx * 0.1, ry * 1.1, rx * 0.18, ry * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // 3. Main plump body silhouette
  ctx.beginPath();
  ctx.moveTo(rx * 1.04, 0);
  ctx.bezierCurveTo(rx * 0.88, -ry * 0.96, -rx * 0.45, -ry * 1.05, -rx * 0.96, -ry * 0.22);
  ctx.quadraticCurveTo(-rx * 1.06, 0, -rx * 0.96, ry * 0.22);
  ctx.bezierCurveTo(-rx * 0.45, ry * 1.05, rx * 0.88, ry * 0.96, rx * 1.04, 0);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, -ry, 0, ry);
  bodyGrad.addColorStop(0, sp.bodyTop);
  bodyGrad.addColorStop(0.55, sp.bodyMid);
  bodyGrad.addColorStop(1, sp.bodyBot);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Soft dorsal highlight rim
  ctx.lineWidth = 2;
  ctx.strokeStyle = sp.finEdge;
  ctx.globalAlpha = 0.7;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Clipped decorative fish stripes / sheen
  ctx.save();
  ctx.clip();
  ctx.fillStyle = sp.stripe;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.22, -ry * 0.3, rx * 0.22, ry * 1.15, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(rx * 0.28, -ry * 0.3, rx * 0.14, ry * 1.1, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Top glossy sheen highlight
  const sheen = ctx.createLinearGradient(0, -ry, 0, -ry * 0.1);
  sheen.addColorStop(0, 'rgba(255,255,255,0.42)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.ellipse(rx * 0.08, -ry * 0.52, rx * 0.78, ry * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Curved gill line
  ctx.strokeStyle = 'rgba(10, 26, 40, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(rx * 0.44, 0, ry * 0.38, Math.PI * 0.74, Math.PI * 1.26);
  ctx.stroke();

  // 5. Fluttering side pectoral fin
  ctx.save();
  ctx.translate(rx * 0.28, ry * 0.16);
  ctx.rotate(Math.sin(f.swimPhase * 1.1 + 1.2) * 0.22 - 0.18);
  ctx.fillStyle = sp.finEdge;
  ctx.globalAlpha = 0.52;
  ctx.beginPath();
  ctx.ellipse(-r * 0.18, r * 0.08, r * 0.24, r * 0.13, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. Expressive eye tracking slightly toward player
  const eyeX = rx * 0.66;
  const eyeY = -ry * 0.2;
  const eyeR = Math.max(4.5, r * 0.145);
  ctx.fillStyle = '#f8fdff';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 22, 34, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  let pupilOX = eyeR * 0.18;
  let pupilOY = 0;
  if (player) {
    const dx = (player.x - f.x) * flipSign;
    const dy = player.y - f.y;
    const ang = Math.atan2(dy, dx);
    pupilOX = Math.cos(ang) * eyeR * 0.26;
    pupilOY = Math.sin(ang) * eyeR * 0.26;
  }
  ctx.fillStyle = '#071b2b';
  ctx.beginPath();
  ctx.arc(eyeX + pupilOX, eyeY + pupilOY, eyeR * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX + pupilOX - eyeR * 0.18, eyeY + pupilOY - eyeR * 0.2, eyeR * 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Cute tiny smile curve
  ctx.strokeStyle = 'rgba(10, 28, 42, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(rx * 0.9, ry * 0.12, r * 0.09, Math.PI * 0.45, Math.PI * 0.95);
  ctx.stroke();

  ctx.restore(); // unflip

  // 7. Ultra-crisp upright answer label resting on the fish's flank (keeps eye 100% visible)
  const isTwoLine = f.lines.length > 1;
  let fs = f.r >= 50 ? (isTwoLine ? 13 : 15) : f.r >= 42 ? (isTwoLine ? 11.5 : 13.5) : isTwoLine ? 10 : 12;
  ctx.font = `700 ${fs}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const maxAllowedW = r * 1.32;
  let maxTextW = Math.max(...f.lines.map((ln) => ctx.measureText(ln).width));
  if (maxTextW > maxAllowedW - 10) {
    fs = Math.max(9.5, fs * ((maxAllowedW - 10) / maxTextW));
    ctx.font = `700 ${fs}px "Be Vietnam Pro", system-ui, sans-serif`;
    maxTextW = Math.max(...f.lines.map((ln) => ctx.measureText(ln).width));
  }
  const lineH = fs + 2;
  const boxW = Math.max(36, Math.min(maxAllowedW, maxTextW + 12));
  const boxH = f.lines.length * lineH + 7;
  const boxX = -flipSign * r * 0.19 - boxW / 2;
  const boxY = -boxH / 2 + 2;

  ctx.fillStyle = sp.badgeBg;
  ctx.strokeStyle = sp.badgeBorder;
  ctx.lineWidth = 1.6;
  roundRect(ctx, boxX, boxY, boxW, boxH, Math.min(9, boxH / 2));
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = sp.textColor;
  f.lines.forEach((ln, i) => {
    const ty = boxY + boxH / 2 + (i - (f.lines.length - 1) / 2) * lineH + 0.5;
    ctx.fillText(ln, boxX + boxW / 2, ty);
  });

  ctx.restore();
}

export function drawPlayerFish(
  ctx: CanvasRenderingContext2D,
  p: PlayerEntity,
  t: number,
): void {
  const timeSec = t * 0.001;

  // 1. Soft flowing wake trail
  if (p.wake.length > 2) {
    ctx.save();
    for (let i = 1; i < p.wake.length; i++) {
      const a = p.wake[i - 1];
      const b = p.wake[i];
      const frac = i / p.wake.length;
      ctx.strokeStyle = `rgba(255, 232, 150, ${(frac * 0.24).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, p.r * 0.55 * frac);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Blink gently during invulnerability grace frames
  const blinkAlpha = p.invuln > 0 ? 0.55 + Math.sin(timeSec * 28) * 0.35 : 1;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalAlpha = blinkAlpha;

  // Radiant growth glow halo
  if (p.growGlow > 0.01) {
    const g = ctx.createRadialGradient(0, 0, p.r * 0.4, 0, 0, p.r * 2.3);
    g.addColorStop(0, `rgba(255, 230, 128, ${(p.growGlow * 0.65).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255, 210, 80, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const flipSign = p.facing < 0 ? -1 : 1;
  const absFlip = Math.max(0.78, Math.abs(p.facing));
  ctx.scale(flipSign * absFlip * p.squashX, p.squashY);
  const clampedAngle = Math.max(-0.4, Math.min(0.4, p.angle * flipSign));
  ctx.rotate(clampedAngle);

  const r = p.r;
  const rx = r * 1.24;
  const ry = r * 0.78;
  const wag = Math.sin(p.swimPhase) * 0.3;

  // Flowing golden silk tail fin
  ctx.save();
  ctx.translate(-rx * 0.76, 0);
  ctx.rotate(wag);
  const tailGrad = ctx.createLinearGradient(0, 0, -r * 1.15, 0);
  tailGrad.addColorStop(0, '#ff9d2e');
  tailGrad.addColorStop(0.55, '#ffd966');
  tailGrad.addColorStop(1, 'rgba(255, 250, 215, 0.85)');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(4, -ry * 0.22);
  ctx.bezierCurveTo(-r * 0.42, -ry * 0.85, -r * 0.9, -ry * 1.05, -r * 1.12, -ry * 0.65);
  ctx.quadraticCurveTo(-r * 0.62, 0, -r * 1.12, ry * 0.65);
  ctx.bezierCurveTo(-r * 0.9, ry * 1.05, -r * 0.42, ry * 0.85, 4, ry * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Flowing dorsal ribbon fin
  ctx.fillStyle = 'rgba(255, 232, 130, 0.9)';
  ctx.beginPath();
  ctx.moveTo(-rx * 0.45, -ry * 0.66);
  ctx.quadraticCurveTo(-rx * 0.05, -ry * 1.32, rx * 0.35, -ry * 0.78);
  ctx.closePath();
  ctx.fill();

  // Lower ventral fin
  ctx.fillStyle = 'rgba(255, 186, 73, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-rx * 0.38, ry * 0.68);
  ctx.quadraticCurveTo(-rx * 0.05, ry * 1.16, rx * 0.22, ry * 0.74);
  ctx.closePath();
  ctx.fill();

  // Hero body with open-mouth gulp animation
  const jawGap = p.mouthOpen * 0.28;
  ctx.beginPath();
  ctx.moveTo(rx * 1.04, -ry * jawGap * 0.8);
  ctx.bezierCurveTo(rx * 0.85, -ry * 0.98, -rx * 0.45, -ry * 1.06, -rx * 0.96, -ry * 0.24);
  ctx.quadraticCurveTo(-rx * 1.08, 0, -rx * 0.96, ry * 0.24);
  ctx.bezierCurveTo(-rx * 0.45, ry * 1.06, rx * 0.85, ry * 0.98, rx * 1.0, ry * jawGap * 0.9);
  if (jawGap > 0.03) {
    ctx.lineTo(rx * 0.52, ry * 0.06);
  }
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, -ry, 0, ry);
  if (p.hitFlash > 0) {
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(1, '#ff9aa2');
  } else {
    bodyGrad.addColorStop(0, '#ff8e3c');
    bodyGrad.addColorStop(0.45, '#ffd15c');
    bodyGrad.addColorStop(1, '#fff5d1');
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = p.hitFlash > 0 ? '#ffffff' : '#fff3bd';
  ctx.stroke();

  // Golden Koi decorative patches
  if (p.hitFlash <= 0) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(242, 87, 56, 0.58)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.25, -ry * 0.35, rx * 0.26, ry * 0.38, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(rx * 0.32, -ry * 0.42, rx * 0.22, ry * 0.26, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Bright top specular curve
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(rx * 0.05, -ry * 0.52, rx * 0.72, ry * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Wing-like pectoral fin
  ctx.save();
  ctx.translate(rx * 0.14, ry * 0.22);
  ctx.rotate(Math.sin(p.swimPhase * 1.15) * 0.25 - 0.15);
  ctx.fillStyle = 'rgba(255, 248, 210, 0.8)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.24, r * 0.14, r * 0.36, r * 0.18, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bright expressive eye
  const eyeX = rx * 0.6;
  const eyeY = -ry * 0.22;
  const eyeR = Math.max(4.5, r * 0.21);
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1629';
  ctx.beginPath();
  ctx.arc(eyeX + eyeR * 0.18, eyeY, eyeR * 0.56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY - eyeR * 0.22, eyeR * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Soft tiny crown crest dot when player has grown large
  if (p.r >= 24) {
    ctx.fillStyle = '#fff4a3';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rx * 0.12, -ry * 0.94);
    ctx.lineTo(rx * 0.24, -ry * 1.28);
    ctx.lineTo(rx * 0.34, -ry * 0.98);
    ctx.lineTo(rx * 0.44, -ry * 1.26);
    ctx.lineTo(rx * 0.52, -ry * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawShark(
  ctx: CanvasRenderingContext2D,
  s: SharkEntity,
  player: PlayerEntity | null,
  t: number,
): void {
  const timeSec = t * 0.001;
  const dangerous = player ? isSharkDangerous(s.r, player.r) : true;
  const dieAlpha = s.dying ? Math.max(0, 1 - s.dieTimer / 0.35) : 1;

  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.globalAlpha = dieAlpha;

  // Soft visual danger aura when shark is larger than the player (pure visual clarity, no attack arrow)
  if (dangerous && !s.dying) {
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.8 + s.phase);
    ctx.save();
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.22 + pulse * 0.16;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, s.r * 1.52 + pulse * 5, s.r * 0.92 + pulse * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const flipSign = s.facing < 0 ? -1 : 1;
  const absFlip = Math.max(0.28, Math.abs(s.facing));
  ctx.scale(flipSign * absFlip, 1);
  const clampedAngle = Math.max(-0.38, Math.min(0.38, s.angle * flipSign));
  ctx.rotate(clampedAngle);

  const r = s.r;
  const wag = Math.sin(s.swimPhase) * 0.25;

  // 1. Crescent predator tail fin
  ctx.save();
  ctx.translate(-r * 1.15, 0);
  ctx.rotate(wag);
  ctx.fillStyle = '#5629a6';
  ctx.beginPath();
  ctx.moveTo(6, -r * 0.22);
  ctx.quadraticCurveTo(-r * 0.45, -r * 0.92, -r * 0.92, -r * 0.88);
  ctx.quadraticCurveTo(-r * 0.35, -r * 0.1, -r * 0.56, r * 0.52);
  ctx.quadraticCurveTo(-r * 0.24, r * 0.26, 6, r * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. Tall jagged dorsal fin
  ctx.fillStyle = '#4c2294';
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, -r * 0.45);
  ctx.quadraticCurveTo(-r * 0.05, -r * 1.28, r * 0.18, -r * 1.2);
  ctx.quadraticCurveTo(r * 0.18, -r * 0.65, r * 0.36, -r * 0.48);
  ctx.closePath();
  ctx.fill();

  // Secondary rear dorsal fin
  ctx.beginPath();
  ctx.moveTo(-r * 0.92, -r * 0.2);
  ctx.lineTo(-r * 0.72, -r * 0.52);
  ctx.lineTo(-r * 0.54, -r * 0.28);
  ctx.closePath();
  ctx.fill();

  // 3. Swept shark body with sleek snout
  const bodyGrad = ctx.createLinearGradient(0, -r * 0.62, 0, r * 0.62);
  bodyGrad.addColorStop(0, '#5a2da8');
  bodyGrad.addColorStop(0.55, '#7e48d4');
  bodyGrad.addColorStop(1, '#e6d7ff');

  ctx.beginPath();
  ctx.moveTo(r * 1.48, -r * 0.02); // razor snout
  ctx.bezierCurveTo(r * 1.05, -r * 0.56, -r * 0.45, -r * 0.72, -r * 1.22, -r * 0.16);
  ctx.lineTo(-r * 1.22, r * 0.16);
  ctx.bezierCurveTo(-r * 0.55, r * 0.62, r * 0.38, r * 0.58, r * 0.92, r * 0.38);
  // Jaw cutout
  const open = s.jawOpen * 0.24;
  ctx.lineTo(r * 0.65, r * (0.16 + open));
  ctx.lineTo(r * 1.25, r * 0.06);
  ctx.closePath();
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = dangerous ? '#d8b4fe' : '#94a3b8';
  ctx.stroke();

  // Teeth when jaws open or dangerous
  ctx.fillStyle = '#fff9f2';
  for (let i = 0; i < 4; i++) {
    const tx = r * (0.76 + i * 0.11);
    const ty = r * (0.12 - i * 0.015);
    ctx.beginPath();
    ctx.moveTo(tx - 3, ty);
    ctx.lineTo(tx, ty + 5 + open * 8);
    ctx.lineTo(tx + 3, ty);
    ctx.closePath();
    ctx.fill();
  }

  // Gill slits
  ctx.strokeStyle = 'rgba(20, 6, 42, 0.55)';
  ctx.lineWidth = 2;
  for (let g = 0; g < 3; g++) {
    const gx = r * (0.28 - g * 0.12);
    ctx.beginPath();
    ctx.arc(gx + 5, 0, r * 0.24, Math.PI * 0.78, Math.PI * 1.22);
    ctx.stroke();
  }

  // Pectoral wing fin
  ctx.fillStyle = '#4c2294';
  ctx.beginPath();
  ctx.moveTo(r * 0.16, r * 0.26);
  ctx.quadraticCurveTo(-r * 0.2, r * 0.92, -r * 0.52, r * 0.85);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.5, -r * 0.18, r * 0.26);
  ctx.closePath();
  ctx.fill();

  // Fierce predator eye + angry brow ridge
  const eyeX = r * 0.82;
  const eyeY = -r * 0.16;
  ctx.fillStyle = dangerous ? '#ffb703' : '#e2e8f0';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, Math.max(4, r * 0.11), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#180529';
  ctx.beginPath();
  ctx.ellipse(eyeX + 1.2, eyeY, Math.max(1.8, r * 0.045), Math.max(3, r * 0.08), 0, 0, Math.PI * 2);
  ctx.fill();

  // Brow slant
  ctx.strokeStyle = '#2d1157';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(eyeX - r * 0.16, eyeY - r * 0.14);
  ctx.lineTo(eyeX + r * 0.14, eyeY - r * 0.04);
  ctx.stroke();

  ctx.restore();
}

export function drawEffects(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  rings: ShockRing[],
  texts: FloatingText[],
): void {
  // Shockwave rings
  for (const ring of rings) {
    if (!ring.active) continue;
    const p = ring.life / ring.maxLife;
    ctx.save();
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = Math.max(1, ring.lineWidth * (1 - p));
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Particles
  for (const pt of particles) {
    if (!pt.active) continue;
    const p = pt.life / pt.maxLife;
    const alpha = Math.max(0, 1 - p);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    if (pt.kind === 'bubble') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-pt.size * 0.3, -pt.size * 0.3, Math.max(0.8, pt.size * 0.25), 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'scale') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size * 1.15, pt.size * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'spark') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(0, -pt.size * 1.4);
      ctx.lineTo(pt.size * 0.45, -pt.size * 0.45);
      ctx.lineTo(pt.size * 1.4, 0);
      ctx.lineTo(pt.size * 0.45, pt.size * 0.45);
      ctx.lineTo(0, pt.size * 1.4);
      ctx.lineTo(-pt.size * 0.45, pt.size * 0.45);
      ctx.lineTo(-pt.size * 1.4, 0);
      ctx.lineTo(-pt.size * 0.45, -pt.size * 0.45);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Floating popups
  for (const ft of texts) {
    if (!ft.active) continue;
    const p = ft.life / ft.maxLife;
    const alpha = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8);
    const scale = p < 0.16 ? 0.75 + (p / 0.16) * 0.35 : 1.05 - p * 0.1;
    ctx.save();
    ctx.translate(ft.x, ft.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${ft.size}px "Bricolage Grotesque", "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(3, 14, 28, 0.88)';
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }
}

export function createOptionFish(
  idx: number,
  text: string,
  r: number,
  x: number,
  y: number,
  vx: number,
  vy: number,
): OptionFishEntity {
  const species = OPTION_SPECIES[idx % OPTION_SPECIES.length];
  return {
    kind: 'opt',
    idx,
    text,
    lines: wrapFishText(text, 9),
    species,
    r,
    x,
    y,
    vx,
    vy,
    angle: 0,
    facing: vx < 0 ? -1 : 1,
    swimPhase: Math.random() * Math.PI * 2,
    phase: Math.random() * Math.PI * 2,
    scalePulse: 0,
    dying: false,
    dieTimer: 0,
    eatenByX: x,
    eatenByY: y,
    eatOutcome: null,
    dead: false,
  };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export { BIOMES };
