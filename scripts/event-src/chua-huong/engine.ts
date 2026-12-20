import { sound } from './audio';
import { ChuaHuongRenderer } from './renderer';
import { isFestivalMainDay, scoreForCorrectAnswer } from './rules';
import { EVENT_META, getStageConfig } from './stages';
import type { AnswerFeedback, EventQuestion, GameMode, HudSnapshot, TurnEndPayload } from './types';

export interface EngineCallbacks {
  onHud: (snapshot: HudSnapshot) => void;
  onTurnEnd: (payload: TurnEndPayload) => void;
  onBlossomLost?: () => void;
}

const FOCUS_ROWING_SECONDS = 2.65;
const WRONG_HOLD_SECONDS = 1.75;
const STROKE_START_DELAY = 0.2;

/**
 * Engine 60fps cho sự kiện Chèo Đò Suối Yến — tách hoàn toàn khỏi React.
 * Tích hợp sẵn nhịp focus chèo đò 2.65s sau mỗi câu trả lời đúng:
 * thẻ câu hỏi thu gọn, camera zoom & tracking nhẹ, mái chèo khua nước rẽ sóng rồi trả về câu tiếp theo.
 */
export class ChuaHuongEngine {
  private renderer: ChuaHuongRenderer;
  private callbacks: EngineCallbacks;
  private rafId: number | null = null;
  private resizeObs: ResizeObserver | null = null;
  private lastTs = 0;

  private mode: GameMode = 'title';
  private stageId: 1 | 2 | 3 | 4 = 1;
  private questions: EventQuestion[] = [];
  private questionIndex = 0;
  private answers: Record<string, number> = {};
  private blossoms: number = EVENT_META.maxBlossoms;
  private maxTime = 75;
  private timeLeft = 75;
  private lastReportedSecond = 75;
  private correctCount = 0;
  private combo = 0;
  private bestCombo = 0;
  private runScore = 0;
  private feedback: AnswerFeedback | null = null;
  private feedbackTimer = 0;
  private pendingEnd = false;

  // Animation states
  private simTime = 0;
  private boatProgress = 0;
  private targetProgress = 0;
  private scrollDist = 0;
  private oarPhase = 0;
  private oarDelayTimer = 0;
  private pendingStep: number | null = null;
  private surgeBoost = 0;
  private focusZoom = 0;
  private shakeTrauma = 0;
  private goldFlash = 0;
  private wrongFlash = 0;
  private victoryAura = 0;
  private splashPlayedForStroke = false;
  private isMainDay = isFestivalMainDay();

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.renderer = new ChuaHuongRenderer(canvas);
    this.callbacks = callbacks;

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObs = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        this.renderer.resize(entry.contentRect.width, entry.contentRect.height);
      });
      this.resizeObs.observe(canvas);
    }

    this.lastTs = performance.now();
    this.tick(this.lastTs);
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObs?.disconnect();
    this.resizeObs = null;
  }

  setPreviewStage(stageId: 1 | 2 | 3 | 4) {
    this.stageId = stageId;
    if (this.mode === 'title') {
      this.boatProgress = 0;
      this.targetProgress = 0;
      this.emitHud();
    }
  }

  setModeTitle() {
    this.mode = 'title';
    this.feedback = null;
    this.pendingEnd = false;
    this.victoryAura = 0;
    this.focusZoom = 0;
    this.boatProgress = 0;
    this.targetProgress = 0;
    this.emitHud();
  }

  setPaused(paused: boolean) {
    if (paused && this.mode === 'playing') {
      this.mode = 'paused';
      this.emitHud();
    } else if (!paused && this.mode === 'paused') {
      this.mode = 'playing';
      this.emitHud();
    }
  }

  startStage(stageId: 1 | 2 | 3 | 4, quiz: EventQuestion[]) {
    const cfg = getStageConfig(stageId);
    this.stageId = stageId;
    this.questions = quiz;
    this.questionIndex = 0;
    this.answers = {};
    this.blossoms = EVENT_META.maxBlossoms;
    this.maxTime = cfg.seconds;
    this.timeLeft = cfg.seconds;
    this.lastReportedSecond = cfg.seconds;
    this.correctCount = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.runScore = 0;
    this.feedback = null;
    this.feedbackTimer = 0;
    this.pendingEnd = false;
    this.boatProgress = 0;
    this.targetProgress = 0;
    this.oarPhase = 0;
    this.oarDelayTimer = 0;
    this.pendingStep = null;
    this.surgeBoost = 0;
    this.focusZoom = 0;
    this.shakeTrauma = 0;
    this.goldFlash = 0;
    this.wrongFlash = 0;
    this.victoryAura = 0;
    this.splashPlayedForStroke = false;
    this.isMainDay = isFestivalMainDay();
    this.mode = 'playing';

    sound.playTempleBell(392, 0.08);
    this.emitHud();
  }

  submitAnswer(optionIndex: number) {
    if (this.mode !== 'playing' || this.feedback !== null || this.pendingEnd) return;
    const current = this.questions[this.questionIndex];
    if (!current) return;

    this.answers[current.id] = optionIndex;
    const isCorrect = optionIndex === current.answer;
    let pointsDelta = 0;

    if (isCorrect) {
      this.correctCount += 1;
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      pointsDelta = scoreForCorrectAnswer(this.combo);
      this.runScore += pointsDelta;
      this.pendingStep = Math.min(this.questions.length, this.questionIndex + 1);
      this.oarDelayTimer = STROKE_START_DELAY;
      this.splashPlayedForStroke = false;
      this.goldFlash = Math.min(1, 0.42 + this.combo * 0.1);
      sound.playCorrect(this.combo);
    } else {
      this.combo = 0;
      this.blossoms = Math.max(0, this.blossoms - 1);
      this.wrongFlash = 0.8;
      this.shakeTrauma = 0.55;
      sound.playWrong();
      this.renderer.triggerWrongRipple(this.buildRenderState());
      this.callbacks.onBlossomLost?.();
    }

    this.feedback = {
      selectedIndex: optionIndex,
      correctIndex: current.answer,
      isCorrect,
      explain: current.explain || '',
      comboAfter: this.combo,
      pointsDelta,
    };
    this.feedbackTimer = isCorrect ? FOCUS_ROWING_SECONDS : WRONG_HOLD_SECONDS;
    this.emitHud();
  }

  advanceEarly() {
    if (this.mode !== 'playing' || this.feedback === null) return;
    this.finishFeedbackStep();
  }

  private finishFeedbackStep() {
    const outOfBlossoms = this.blossoms <= 0;
    const reachedEnd = this.questionIndex >= this.questions.length - 1;
    if (this.pendingStep !== null) {
      this.targetProgress = this.pendingStep;
      this.boatProgress = this.pendingStep;
      this.pendingStep = null;
      this.oarDelayTimer = 0;
      this.oarPhase = 0;
    }
    this.feedback = null;
    this.feedbackTimer = 0;

    if (outOfBlossoms || reachedEnd) {
      this.completeTurn(false, outOfBlossoms);
      return;
    }

    this.questionIndex += 1;
    this.emitHud();
  }

  private completeTurn(finishedByTime: boolean, finishedByBlossoms: boolean) {
    if (this.pendingEnd) return;
    this.pendingEnd = true;
    const cfg = getStageConfig(this.stageId);
    const passed = !finishedByBlossoms && this.correctCount >= cfg.passCount;
    this.mode = 'gameover';

    if (passed) {
      this.targetProgress = this.questions.length;
      this.victoryAura = 1;
      this.goldFlash = 0.75;
      this.renderer.triggerStageVictory(this.buildRenderState());
    }

    const payload: TurnEndPayload & { answers: Record<string, number> } = {
      answers: { ...this.answers },
      stageId: this.stageId,
      finishedByTime,
      finishedByBlossoms,
      answeredCount: Math.min(this.questions.length, this.questionIndex + (this.feedback ? 1 : 0)),
      correctCount: this.correctCount,
      totalQuestions: this.questions.length,
      bestCombo: this.bestCombo,
      runScore: this.runScore,
      timeLeft: Math.max(0, Math.ceil(this.timeLeft)),
    };
    this.emitHud();
    this.callbacks.onTurnEnd(payload);
  }

  private emitHud() {
    const total = this.questions.length || getStageConfig(this.stageId).questionCount;
    const question =
      this.mode === 'playing' || this.mode === 'paused'
        ? this.questions[this.questionIndex] || null
        : null;

    this.callbacks.onHud({
      mode: this.mode,
      stageId: this.stageId,
      questionIndex: this.questionIndex,
      totalQuestions: total,
      question,
      blossoms: this.blossoms,
      maxBlossoms: EVENT_META.maxBlossoms,
      timeLeft: Math.max(0, Math.ceil(this.timeLeft)),
      maxTime: this.maxTime,
      correctCount: this.correctCount,
      combo: this.combo,
      bestCombo: this.bestCombo,
      runScore: this.runScore,
      progressRatio: total > 0 ? this.boatProgress / total : 0,
      feedback: this.feedback,
      focusRowing: this.mode === 'playing' && Boolean(this.feedback?.isCorrect),
      isMainDay: this.isMainDay,
    });
  }

  private buildRenderState() {
    const totalSteps =
      this.mode === 'title' ? getStageConfig(this.stageId).questionCount : Math.max(1, this.questions.length);
    return {
      stageId: this.stageId,
      mode: this.mode,
      time: this.simTime,
      boatProgress: this.boatProgress,
      totalSteps,
      scrollDist: this.scrollDist,
      oarPhase: this.oarPhase,
      surgeBoost: this.surgeBoost,
      shakeTrauma: this.shakeTrauma,
      goldFlash: this.goldFlash,
      wrongFlash: this.wrongFlash,
      combo: this.combo,
      focusZoom: this.focusZoom,
      victoryAura: this.victoryAura,
    };
  }

  private tick = (ts: number) => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.mode !== 'paused') {
      this.simTime += dt;
      this.scrollDist += (10 + this.surgeBoost * 68) * dt;
    }

    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    this.goldFlash = Math.max(0, this.goldFlash - dt * 1.8);
    this.wrongFlash = Math.max(0, this.wrongFlash - dt * 2.1);
    this.surgeBoost = Math.max(0, this.surgeBoost - dt * 0.8);

    const shouldFocus =
      this.mode === 'playing' &&
      Boolean(this.feedback?.isCorrect) &&
      this.feedbackTimer > 0.42;
    const targetZoom = shouldFocus ? 1 : 0;
    this.focusZoom += (targetZoom - this.focusZoom) * Math.min(1, dt * (shouldFocus ? 4.0 : 3.2));

    if (this.mode !== 'paused' && this.pendingStep !== null) {
      this.oarDelayTimer -= dt;
      if (this.oarDelayTimer <= 0) {
        this.targetProgress = this.pendingStep;
        this.pendingStep = null;
        this.oarPhase = 0.01;
        this.surgeBoost = 1;
      }
    }

    const diff = this.targetProgress - this.boatProgress;
    this.boatProgress += diff * Math.min(1, dt * 3.1);

    if (this.oarPhase > 0) {
      this.oarPhase = Math.min(1, this.oarPhase + dt * 1.05);
      // Kích hoạt sóng nước đúng lúc mái chèo nhúng xuống suối
      if (!this.splashPlayedForStroke && this.oarPhase >= 0.36) {
        this.splashPlayedForStroke = true;
        this.renderer.triggerOarStroke(this.buildRenderState());
      }
      if (this.oarPhase >= 1) {
        this.oarPhase = 0;
      }
    }

    if (this.mode === 'playing') {
      if (this.feedback !== null) {
        this.feedbackTimer -= dt;
        if (this.feedbackTimer <= 0) {
          this.finishFeedbackStep();
        }
      } else {
        this.timeLeft -= dt;
        const wholeSec = Math.max(0, Math.ceil(this.timeLeft));
        if (wholeSec !== this.lastReportedSecond) {
          this.lastReportedSecond = wholeSec;
          this.emitHud();
        }
        if (this.timeLeft <= 0) {
          this.timeLeft = 0;
          this.completeTurn(true, false);
        }
      }
    }

    const state = this.buildRenderState();
    this.renderer.update(dt, state);
    this.renderer.render(state);

    this.rafId = requestAnimationFrame(this.tick);
  };
}
