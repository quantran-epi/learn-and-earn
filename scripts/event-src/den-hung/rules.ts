import { denHungSet } from '../../../js/den-hung-data.js';
import { EVENT_META, STAGES, getStageConfig } from './stages';
import type { EventProgress, EventQuestion } from './types';

export const STORAGE_KEY = 'le_hung_vuong_2027_v1';

/** Điểm cộng mỗi câu đúng trước khi nhân hệ số combo */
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

/**
 * Kiểm tra xem có phải ngày chính lễ Giỗ Tổ Hùng Vương 2027 (16/04/2027 — 10/3 Âm lịch) hay không.
 * Hỗ trợ truyền Date tuỳ chỉnh để unit test hoặc dev preview.
 */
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

/**
 * Hàm chọn bộ câu hỏi tất định (deterministic) theo chặng & số lần thử lại,
 * giúp đồng bộ với phong cách seed của Learn & Earn (`fishSet`).
 */
export function buildStageQuiz(stageId: number, tryIndex = 0, _pool?: EventQuestion[]): EventQuestion[] {
  return denHungSet(stageId, tryIndex) as EventQuestion[];
}

/** Tính điểm cho một lần trả lời đúng theo chuỗi combo hiện tại */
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

/**
 * Đánh giá kết thúc một chặng leo đền:
 * - Qua màn khi đạt `correctCount >= stage.passCount` VÀ không hết đèn sinh lực trước khi chạm ngưỡng đạt.
 * - Thưởng điểm chặng chỉ cộng lần đầu vượt chặng (tránh farm điểm).
 * - Hoàn thành cả 4 chặng được cộng mốc thưởng lớn `EVENT_META.finalBonusPoints`.
 * - Đúng ngày 16/04/2027 (10/3 Âm) nhân đôi điểm thưởng sự kiện.
 */
export function evaluateStageTurn(params: {
  stageId: 1 | 2 | 3 | 4;
  correctCount: number;
  finishedByLanterns: boolean;
  done: EventProgress['done'];
  finalBonusClaimed: boolean;
  date?: Date;
}): TurnEvaluation {
  const cfg = getStageConfig(params.stageId);
  const passed = !params.finishedByLanterns && params.correctCount >= cfg.passCount;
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
