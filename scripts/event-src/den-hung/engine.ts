import { sound } from './audio';
import { DenHungRenderer } from './renderer';
import { isFestivalMainDay, scoreForCorrectAnswer } from './rules';
import { EVENT_META, getStageConfig } from './stages';
import type { AnswerFeedback, EventQuestion, GameMode, HudSnapshot, TurnEndPayload } from './types';

export interface EngineCallbacks {
  onHud: (snapshot: HudSnapshot) => void;
  onTurnEnd: (payload: TurnEndPayload) => void;
  onLanternLost?: () => void;
}

const FEEDBACK_HOLD_SECONDS = 2.75;
const WRONG_HOLD_SECONDS = 1.75;
const CLIMB_TAKEOFF_DELAY = 0.24;

/**
 * Engine mô phỏng 60fps tách biệt khỏi React:
 * - Quản lý vòng lặp requestAnimationFrame, dt clamp <= 0.05s
 * - Điều phối animation leo bậc đá, rung camera, sóng trống đồng, đếm ngược
 * - Chỉ đẩy snapshot HUD sang React khi có thay đổi rời rạc (giây nguyên / câu mới / phản hồi)
 */
export class DenHungEngine {
  private renderer: DenHungRenderer;
  private callbacks: EngineCallbacks;
  private rafId: number | null = null;
  private resizeObs: ResizeObserver | null = null;
  private lastTs = 0;

  private mode: GameMode = 'title';
  private stageId: 1 | 2 | 3 | 4 = 1;
  private questions: EventQuestion[] = [];
  private questionIndex = 0;
  private answers: Record<string, number> = {};
  private lanterns: number = EVENT_META.maxLanterns;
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

  // Animation state
  private simTime = 0;
  private climbPos = 0;
  private targetClimbPos = 0;
  private hopPhase = 0;
  private hopDelayTimer = 0;
  private pendingClimbStep: number | null = null;
  private focusZoom = 0;
  private shakeTrauma = 0;
  private goldFlash = 0;
  private wrongFlash = 0;
  private victoryAura = 0;
  private isMainDay = isFestivalMainDay();

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.renderer = new DenHungRenderer(canvas);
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
      this.climbPos = 1;
      this.targetClimbPos = 1;
      this.emitHud();
    }
  }

  setModeTitle() {
    this.mode = 'title';
    this.feedback = null;
    this.pendingEnd = false;
    this.victoryAura = 0;
    this.climbPos = 1;
    this.targetClimbPos = 1;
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
    this.lanterns = EVENT_META.maxLanterns;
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
    this.climbPos = 0;
    this.targetClimbPos = 0;
    this.hopPhase = 0;
    this.hopDelayTimer = 0;
    this.pendingClimbStep = null;
    this.focusZoom = 0;
    this.shakeTrauma = 0;
    this.goldFlash = 0;
    this.wrongFlash = 0;
    this.victoryAura = 0;
    this.isMainDay = isFestivalMainDay();
    this.mode = 'playing';

    sound.playBronzeDrum(0.65);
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
      this.pendingClimbStep = Math.min(this.questions.length, this.questionIndex + 1);
      this.hopDelayTimer = CLIMB_TAKEOFF_DELAY;
      this.goldFlash = Math.min(1, 0.45 + this.combo * 0.1);
      this.shakeTrauma = Math.min(0.28, 0.12 + this.combo * 0.03);
      sound.playCorrect(this.combo);
    } else {
      this.combo = 0;
      this.lanterns = Math.max(0, this.lanterns - 1);
      this.wrongFlash = 0.85;
      this.shakeTrauma = 0.62;
      sound.playWrong();
      this.renderer.triggerWrongPuff(this.climbPos, this.questions.length);
      this.callbacks.onLanternLost?.();
    }

    this.feedback = {
      selectedIndex: optionIndex,
      correctIndex: current.answer,
      isCorrect,
      explain: current.explain || '',
      comboAfter: this.combo,
      pointsDelta,
    };
    this.feedbackTimer = isCorrect ? FEEDBACK_HOLD_SECONDS : WRONG_HOLD_SECONDS;
    this.emitHud();
  }

  /** Cho phép người chơi bấm “Câu tiếp” để bỏ qua phần chờ giải thích */
  advanceEarly() {
    if (this.mode !== 'playing' || this.feedback === null) return;
    this.finishFeedbackStep();
  }

  private finishFeedbackStep() {
    const outOfLanterns = this.lanterns <= 0;
    const reachedEnd = this.questionIndex >= this.questions.length - 1;
    // Đảm bảo nhân vật đứng đúng bậc mới nếu người chơi bấm "Câu tiếp" sớm
    if (this.pendingClimbStep !== null) {
      this.targetClimbPos = this.pendingClimbStep;
      this.climbPos = this.pendingClimbStep;
      this.pendingClimbStep = null;
      this.hopDelayTimer = 0;
      this.hopPhase = 0;
    }
    this.feedback = null;
    this.feedbackTimer = 0;

    if (outOfLanterns || reachedEnd) {
      this.completeTurn(false, outOfLanterns);
      return;
    }

    this.questionIndex += 1;
    this.emitHud();
  }

  private completeTurn(finishedByTime: boolean, finishedByLanterns: boolean) {
    if (this.pendingEnd) return;
    this.pendingEnd = true;
    const cfg = getStageConfig(this.stageId);
    const passed = !finishedByLanterns && this.correctCount >= cfg.passCount;
    this.mode = 'gameover';

    if (passed) {
      this.targetClimbPos = this.questions.length;
      this.victoryAura = 1;
      this.goldFlash = 0.9;
      this.renderer.triggerStageVictory(this.stageId);
    }

    const payload: TurnEndPayload & { answers: Record<string, number> } = {
      answers: { ...this.answers },
      stageId: this.stageId,
      finishedByTime,
      finishedByLanterns,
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
      lanterns: this.lanterns,
      maxLanterns: EVENT_META.maxLanterns,
      timeLeft: Math.max(0, Math.ceil(this.timeLeft)),
      maxTime: this.maxTime,
      correctCount: this.correctCount,
      combo: this.combo,
      bestCombo: this.bestCombo,
      runScore: this.runScore,
      progressRatio: total > 0 ? this.climbPos / total : 0,
      feedback: this.feedback,
      focusClimb: this.mode === 'playing' && Boolean(this.feedback?.isCorrect),
      isMainDay: this.isMainDay,
    });
  }

  private tick = (ts: number) => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.mode !== 'paused') {
      this.simTime += dt;
    }

    // Damping hiệu ứng hình ảnh
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    this.goldFlash = Math.max(0, this.goldFlash - dt * 2.1);
    this.wrongFlash = Math.max(0, this.wrongFlash - dt * 2.2);
    if (this.mode !== 'gameover') {
      this.victoryAura = Math.max(0, this.victoryAura - dt * 1.4);
    }

    // Mục tiêu focus camera: zoom nhẹ khi đang ở khoảnh khắc nhảy bậc thang (để 0.45s cuối trả về góc rộng)
    const shouldFocus =
      this.mode === 'playing' &&
      Boolean(this.feedback?.isCorrect) &&
      this.feedbackTimer > 0.42;
    const targetZoom = shouldFocus ? 1 : 0;
    const zoomRate = shouldFocus ? 4.2 : 3.4;
    this.focusZoom += (targetZoom - this.focusZoom) * Math.min(1, dt * zoomRate);

    // Kích hoạt cú nhảy sau nhịp lấy đà ngắn để thẻ câu hỏi kịp lùi xuống
    if (this.mode !== 'paused' && this.pendingClimbStep !== null) {
      this.hopDelayTimer -= dt;
      if (this.hopDelayTimer <= 0) {
        this.targetClimbPos = this.pendingClimbStep;
        this.pendingClimbStep = null;
        this.hopPhase = 0.01;
      }
    }

    // Nội suy bước leo chậm rãi hơn để người chơi thưởng thức rõ quỹ đạo nhảy bậc
    const diff = this.targetClimbPos - this.climbPos;
    this.climbPos += diff * Math.min(1, dt * 3.8);
    if (this.hopPhase > 0) {
      this.hopPhase = Math.min(1, this.hopPhase + dt * 1.18);
      if (this.hopPhase >= 1) {
        this.hopPhase = 0;
        // Đáp xuống bậc mới: sóng trống đồng + tia sáng vàng + rung nhẹ
        this.goldFlash = Math.min(1, 0.42 + this.combo * 0.08);
        this.shakeTrauma = Math.min(0.32, 0.16 + this.combo * 0.03);
        this.renderer.triggerCorrectBurst(
          this.stageId,
          this.targetClimbPos,
          Math.max(1, this.questions.length),
          this.combo,
        );
      }
    }

    // Logic đồng hồ & chuyển câu khi đang chơi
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

    const totalSteps =
      this.mode === 'title' ? getStageConfig(this.stageId).questionCount : Math.max(1, this.questions.length);

    this.renderer.update(dt, {
      stageId: this.stageId,
      mode: this.mode,
      time: this.simTime,
      climbPos: this.climbPos,
      totalSteps,
      hopPhase: this.hopPhase,
      shakeTrauma: this.shakeTrauma,
      goldFlash: this.goldFlash,
      wrongFlash: this.wrongFlash,
      combo: this.combo,
      victoryAura: this.victoryAura,
      focusZoom: this.focusZoom,
    });

    this.renderer.render({
      stageId: this.stageId,
      mode: this.mode,
      time: this.simTime,
      climbPos: this.climbPos,
      totalSteps,
      hopPhase: this.hopPhase,
      shakeTrauma: this.shakeTrauma,
      goldFlash: this.goldFlash,
      wrongFlash: this.wrongFlash,
      combo: this.combo,
      victoryAura: this.victoryAura,
      focusZoom: this.focusZoom,
    });

    this.rafId = requestAnimationFrame(this.tick);
  };
}
