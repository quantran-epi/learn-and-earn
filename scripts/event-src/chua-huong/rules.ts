import { chuaHuongSet } from '../../../js/chua-huong-data.js';
import { EVENT_META, STAGES, getStageConfig } from './stages';
import type { EventProgress, EventQuestion } from './types';

export const STORAGE_KEY = 'le_chua_huong_2027_v1';

export const BASE_QUESTION_SCORE = 10;
export const MAX_COMBO_MULTIPLIER = 4;

export function createDefaultProgress(): EventProgress {
  return {
    done: {},
    tryCount: {},
    bestCombo: 0,
    totalPoints: 0,
    finalBonusClaimed: false,
    muted: false,
    rulesSeen: false,
  };
}

/** Kiểm tra đúng ngày Rằm tháng Giêng Đinh Mùi 2027 (Thứ Bảy, 20/02/2027) */
export function isFestivalMainDay(date: Date = new Date()): boolean {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}` === EVENT_META.mainDayDate;
}

export function getEventMultiplier(date: Date = new Date()): number {
  return isFestivalMainDay(date) ? 2 : 1;
}

export function isStageUnlocked(stageId: number, done: EventProgress['done']): boolean {
  if (stageId <= 1) return true;
  if (stageId > STAGES.length) return false;
  return Boolean(done[stageId - 1]);
}

export function nextStageToPlay(done: EventProgress['done']): 1 | 2 | 3 | 4 {
  for (const s of STAGES) {
    if (!done[s.id]) return s.id;
  }
  return 4;
}

/** Chọn đề tất định theo bến & số lần thử lại */
export function buildStageQuiz(stageId: number, tryIndex = 0, _pool?: EventQuestion[]): EventQuestion[] {
  return chuaHuongSet(stageId, tryIndex) as EventQuestion[];
}

export function scoreForCorrectAnswer(comboAfter: number): number {
  const mult = Math.min(MAX_COMBO_MULTIPLIER, Math.max(1, Math.floor(comboAfter)));
  return BASE_QUESTION_SCORE * mult;
}

export interface TurnEvaluation {
  passed: boolean;
  newlyCleared: boolean;
  gainedEventPoints: number;
  finalBonusPoints: number;
  multiplier: number;
}

export function evaluateStageTurn(params: {
  stageId: 1 | 2 | 3 | 4;
  correctCount: number;
  finishedByBlossoms: boolean;
  done: EventProgress['done'];
  finalBonusClaimed: boolean;
  date?: Date;
}): TurnEvaluation {
  const cfg = getStageConfig(params.stageId);
  const passed = !params.finishedByBlossoms && params.correctCount >= cfg.passCount;
  const alreadyDone = Boolean(params.done[params.stageId]);
  const newlyCleared = passed && !alreadyDone;
  const multiplier = getEventMultiplier(params.date);

  const baseReward = newlyCleared ? cfg.rewardPoints * multiplier : 0;

  let clearedCountAfter = STAGES.filter((s) => Boolean(params.done[s.id])).length;
  if (newlyCleared) clearedCountAfter += 1;

  const earnsFinalBonus =
    passed && !params.finalBonusClaimed && clearedCountAfter >= STAGES.length;
  const finalBonusPoints = earnsFinalBonus ? EVENT_META.finalBonusPoints * multiplier : 0;

  return {
    passed,
    newlyCleared,
    gainedEventPoints: baseReward,
    finalBonusPoints,
    multiplier,
  };
}

export function loadProgress(): EventProgress {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultProgress();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<EventProgress>;
    return {
      ...createDefaultProgress(),
      ...parsed,
      done: parsed.done && typeof parsed.done === 'object' ? parsed.done : {},
      tryCount: parsed.tryCount && typeof parsed.tryCount === 'object' ? parsed.tryCount : {},
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: EventProgress): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}
