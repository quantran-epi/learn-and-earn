import { FISH_POOL, type QuizQuestion } from './questions';
import type { BiomeId } from './biomes';

export const FISH_PASS = 7;
export const FISH_QUESTIONS = 10;
export const FISH_PIECE = 15;
export const FISH_FINAL = 100;
export const GAME_SECONDS = 75;
export const HEARTS = 3;
export const PROGRESS_KEY = 'fish-event-redesign:v1';

export interface ZoneConfig {
  n: number;
  name: string;
  biome: BiomeId;
  sharks: number;
  speed: number;
  pts: number;
}

export const FISH_ZONES: ZoneConfig[] = [
  { n: 1, name: 'Đầm Nông', biome: 'lagoon', sharks: 0, speed: 1.0, pts: FISH_PIECE },
  { n: 2, name: 'Vịnh Cạn', biome: 'bay', sharks: 1, speed: 1.25, pts: FISH_PIECE },
  { n: 3, name: 'Eo Xoáy', biome: 'strait', sharks: 2, speed: 1.5, pts: FISH_PIECE },
  { n: 4, name: 'Đáy Vực', biome: 'trench', sharks: 3, speed: 1.8, pts: FISH_PIECE },
];

export const TOTAL_POSSIBLE_POINTS =
  FISH_ZONES.reduce((sum, z) => sum + z.pts, 0) + FISH_FINAL;

export function fishZone(n: number): ZoneConfig | null {
  return FISH_ZONES[(Math.floor(Number(n)) || 0) - 1] || null;
}

export function fishPoolSize(): number {
  return FISH_POOL.length;
}

/**
 * Matches learn-and-earn/js/fish-data.js rotation seed:
 * ((z - 1) * 11 + t * 47) % n
 */
export function fishSet(zone: number, tries: number): QuizQuestion[] {
  const n = FISH_POOL.length;
  if (!n) return [];
  const z = Math.max(1, Math.floor(Number(zone) || 1));
  const t = Math.max(0, Math.floor(Number(tries) || 0));
  const start = ((z - 1) * 11 + t * 47) % n;
  if (FISH_QUESTIONS <= n) {
    return Array.from({ length: FISH_QUESTIONS }, (_, k) => FISH_POOL[(start + k) % n]);
  }
  return FISH_POOL.slice();
}

export interface ZoneDoneRecord {
  right: number;
  total: number;
  bestCombo: number;
  timeLeft: number;
  at: number;
}

export interface FishProgress {
  done: Record<number, ZoneDoneRecord>;
  tryCount: Record<number, number>;
  bestCombo: number;
  muted: boolean;
  rulesSeen: boolean;
}

export function emptyProgress(): FishProgress {
  return {
    done: {},
    tryCount: {},
    bestCombo: 0,
    muted: false,
    rulesSeen: false,
  };
}

export function isZoneUnlocked(zone: number, done: Record<number, ZoneDoneRecord>): boolean {
  if (zone < 1 || zone > FISH_ZONES.length) return false;
  if (done[zone]) return true;
  for (let i = 1; i < zone; i++) {
    if (!done[i]) return false;
  }
  return true;
}

export function nextZoneToPlay(done: Record<number, ZoneDoneRecord>): number {
  for (const z of FISH_ZONES) {
    if (!done[z.n]) return z.n;
  }
  return 0;
}

export function totalPointsEarned(done: Record<number, ZoneDoneRecord>): number {
  let pts = 0;
  let cleared = 0;
  for (const z of FISH_ZONES) {
    if (done[z.n]) {
      pts += z.pts;
      cleared++;
    }
  }
  if (cleared === FISH_ZONES.length) pts += FISH_FINAL;
  return pts;
}

export function evaluateTurn(
  finished: boolean,
  answeredCount: number,
  correctCount: number,
  totalQuestions: number,
  zone: number,
  alreadyDone: boolean,
): { passed: boolean; gained: number; bonusGained: number } {
  const passed = finished && answeredCount === totalQuestions && correctCount >= FISH_PASS;
  if (!passed) return { passed: false, gained: 0, bonusGained: 0 };
  const cfg = fishZone(zone);
  const gained = alreadyDone ? 0 : cfg?.pts ?? FISH_PIECE;
  return { passed: true, gained, bonusGained: 0 };
}

export function isSharkDangerous(sharkRadius: number, playerRadius: number): boolean {
  return sharkRadius > playerRadius;
}

export function computePlayerRadius(correctCount: number): number {
  return 18 + Math.min(13, correctCount * 1.4);
}

export function computeOptionRadius(text: string): number {
  const len = String(text).length;
  return Math.max(38, Math.min(62, 31 + len * 2.8));
}

export function wrapFishText(text: string, maxCharsPerLine = 9): string[] {
  const trimmed = text.trim();
  const words = trimmed.split(/\s+/);
  if (trimmed.length <= maxCharsPerLine || words.length <= 1) {
    return [trimmed];
  }
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    if (line && `${line} ${w}`.length > maxCharsPerLine) {
      lines.push(line);
      line = w;
    } else {
      line = line ? `${line} ${w}` : w;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

export interface BoundedBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export function keepEntityInside(
  body: BoundedBody,
  width: number,
  height: number,
  topPad = 0,
  bottomPad = 0,
): void {
  const minX = body.r;
  const maxX = Math.max(minX, width - body.r);
  const minY = topPad + body.r;
  const maxY = Math.max(minY, height - bottomPad - body.r);

  if (body.x < minX) {
    body.x = minX;
    body.vx = Math.abs(body.vx);
  } else if (body.x > maxX) {
    body.x = maxX;
    body.vx = -Math.abs(body.vx);
  }
  if (body.y < minY) {
    body.y = minY;
    body.vy = Math.abs(body.vy);
  } else if (body.y > maxY) {
    body.y = maxY;
    body.vy = -Math.abs(body.vy);
  }
}

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt < 0) return 0;
  return Math.min(0.05, rawDt);
}

export function loadProgress(): FishProgress {
  if (typeof localStorage === 'undefined') return emptyProgress();
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw) as Partial<FishProgress>;
    return {
      done: parsed.done && typeof parsed.done === 'object' ? parsed.done : {},
      tryCount: parsed.tryCount && typeof parsed.tryCount === 'object' ? parsed.tryCount : {},
      bestCombo: typeof parsed.bestCombo === 'number' ? parsed.bestCombo : 0,
      muted: Boolean(parsed.muted),
      rulesSeen: Boolean(parsed.rulesSeen),
    };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress: FishProgress): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}
