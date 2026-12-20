/**
 * Kiểu dữ liệu chuẩn cho sự kiện Giỗ Tổ Hùng Vương — "Hành Trình Lên Đền Thượng".
 * Dev của Learn & Earn có thể tái sử dụng trực tiếp file này khi nối API/JSON câu hỏi thật.
 */

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';

export interface EventQuestion {
  /** Mã định danh duy nhất của câu hỏi (phục vụ tracking / chống lặp) */
  id: string;
  /** Nội dung câu hỏi ngắn gọn */
  q: string;
  /** Mảng 3–4 phương án trả lời */
  options: string[];
  /** Chỉ số phương án đúng (0-based) */
  answer: number;
  /** Giải thích ngắn 1 câu hiển thị sau khi người chơi chọn */
  explain?: string;
  /** Độ khó 1..4 (tương ứng 4 chặng đền) */
  difficulty?: 1 | 2 | 3 | 4;
  /** Nhãn chủ đề tuỳ chọn (vd: "Truyền thuyết", "Lịch sử", "Tiếng Anh") */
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

export interface OfferingReward {
  id: 'banh_chung' | 'banh_giay' | 'trau_cau' | 'trong_dong';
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
  farMountain: string;
  midMountain: string;
  nearHill: string;
  bambooDark: string;
  bambooLight: string;
  stairTop: string;
  stairSide: string;
  stairHighlight: string;
  roofCrimson: string;
  roofTrim: string;
  templeWall: string;
  drumGold: string;
  drumGlow: string;
  petalColors: string[];
  rayColor: string;
  vignetteTint: string;
  atmosphereType: 'dawn_mist' | 'bamboo_grove' | 'cloud_ridge' | 'sacred_summit';
}

export interface StageConfig {
  /** Thứ tự chặng 1..4 */
  id: 1 | 2 | 3 | 4;
  slug: 'cong_den' | 'den_ha' | 'den_trung' | 'den_thuong';
  name: string;
  shortName: string;
  subtitle: string;
  /** Độ cao mô phỏng trên núi Nghĩa Lĩnh (để hiển thị thông tin hành trình) */
  elevationM: number;
  /** Số câu hỏi trong chặng */
  questionCount: number;
  /** Số câu đúng tối thiểu để qua chặng */
  passCount: number;
  /** Thời gian giới hạn (giây) */
  seconds: number;
  /** Điểm cơ bản khi lần đầu vượt qua chặng */
  rewardPoints: number;
  /** Lễ vật nhận được khi vượt qua chặng */
  offering: OfferingReward;
  /** Mẩu chuyện truyền thuyết mở khoá sau khi vượt đền */
  legendTitle: string;
  legendText: string;
  /** Bảng màu & khí quyển riêng của từng chặng */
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
  /** Map stageId (1..4) -> thành tích cao nhất */
  done: Record<number, StageClearRecord>;
  /** Số lần thử thất bại ở mỗi chặng (dùng để đổi bộ đề khi chơi lại) */
  tryCount: Record<number, number>;
  /** Chuỗi trả lời đúng cao nhất toàn sự kiện */
  bestCombo: number;
  /** Tổng điểm sự kiện đã ghi nhận */
  totalPoints: number;
  /** Đã thưởng mốc hoàn thành cả 4 đền chưa */
  finalBonusClaimed: boolean;
  /** Tắt tiếng */
  muted: boolean;
  /** Đã xem luật chơi */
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
  lanterns: number;
  maxLanterns: number;
  timeLeft: number;
  maxTime: number;
  correctCount: number;
  combo: number;
  bestCombo: number;
  runScore: number;
  progressRatio: number;
  feedback: AnswerFeedback | null;
  /** True khi vừa trả lời đúng để thu gọn thẻ câu hỏi, nhường màn hình cho cảnh nhảy bậc */
  focusClimb: boolean;
  isMainDay: boolean;
}

export interface TurnEndPayload {
  stageId: 1 | 2 | 3 | 4;
  finishedByTime: boolean;
  finishedByLanterns: boolean;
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
  finishedByLanterns: boolean;
}
