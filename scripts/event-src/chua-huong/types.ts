/**
 * Kiểu dữ liệu chuẩn cho sự kiện Du Xuân tháng Giêng 2027 — "Chèo Đò Suối Yến — Trẩy Hội Chùa Hương".
 * Độc lập hoàn toàn khỏi React để dev dễ tích hợp thẳng vào Learn & Earn.
 */

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';

export interface EventQuestion {
  id: string;
  q: string;
  options: string[];
  answer: number;
  explain?: string;
  difficulty?: 1 | 2 | 3 | 4;
  topic?: string;
}

export interface RawExternalQuestion {
  id?: string | number;
  q?: string;
  question?: string;
  options?: string[];
  choices?: string[];
  a?: number;
  answer?: number;
  correctIndex?: number;
  explain?: string;
  explanation?: string;
  topic?: string;
}

export interface KeepsakeReward {
  id: 'hoa_gao' | 'la_sen' | 'nhanh_truc' | 'chuong_ngoc';
  name: string;
  subtitle: string;
}

export interface StagePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunCore: string;
  sunGlow: string;
  mistColor: string;
  farKarst: string;
  midKarst: string;
  nearBank: string;
  waterTop: string;
  waterMid: string;
  waterDeep: string;
  rippleColor: string;
  kapokRed: string;
  kapokDark: string;
  reedColor: string;
  accentGold: string;
  templeRoof: string;
  templeWall: string;
  petalColors: string[];
  vignetteTint: string;
  landmark: 'ben_duc' | 'cau_hoi' | 'thien_tru' | 'huong_tich';
}

export interface StageConfig {
  id: 1 | 2 | 3 | 4;
  slug: 'ben_duc' | 'cau_hoi' | 'thien_tru' | 'huong_tich';
  name: string;
  shortName: string;
  subtitle: string;
  /** Khoảng cách chèo trên suối Yến (km) để hiển thị không khí hành trình */
  distanceKm: number;
  questionCount: number;
  passCount: number;
  seconds: number;
  rewardPoints: number;
  keepsake: KeepsakeReward;
  storyTitle: string;
  storyText: string;
  palette: StagePalette;
}

export interface StageClearRecord {
  right: number;
  total: number;
  bestCombo: number;
  timeLeft: number;
  score: number;
  at: number;
}

export interface EventProgress {
  done: Record<number, StageClearRecord>;
  tryCount: Record<number, number>;
  bestCombo: number;
  totalPoints: number;
  finalBonusClaimed: boolean;
  muted: boolean;
  rulesSeen: boolean;
}

export interface AnswerFeedback {
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explain: string;
  comboAfter: number;
  pointsDelta: number;
}

export interface HudSnapshot {
  mode: GameMode;
  stageId: 1 | 2 | 3 | 4;
  questionIndex: number;
  totalQuestions: number;
  question: EventQuestion | null;
  blossoms: number;
  maxBlossoms: number;
  timeLeft: number;
  maxTime: number;
  correctCount: number;
  combo: number;
  bestCombo: number;
  runScore: number;
  progressRatio: number;
  feedback: AnswerFeedback | null;
  /** True khi vừa trả lời đúng để thu gọn thẻ câu hỏi, tập trung vào cảnh chèo đò rẽ sóng */
  focusRowing: boolean;
  isMainDay: boolean;
}

export interface TurnEndPayload {
  stageId: 1 | 2 | 3 | 4;
  finishedByTime: boolean;
  finishedByBlossoms: boolean;
  answeredCount: number;
  correctCount: number;
  totalQuestions: number;
  bestCombo: number;
  runScore: number;
  timeLeft: number;
}

export interface ResultData {
  stageId: 1 | 2 | 3 | 4;
  passed: boolean;
  allCleared: boolean;
  newlyCleared: boolean;
  correctCount: number;
  totalQuestions: number;
  bestCombo: number;
  timeLeft: number;
  runScore: number;
  gainedEventPoints: number;
  finalBonusPoints: number;
  multiplier: number;
  nextStageId: 1 | 2 | 3 | 4;
  finishedByTime: boolean;
  finishedByBlossoms: boolean;
}
