// Sự kiện "Chèo Đò Suối Yến — Trẩy Hội Chùa Hương" — luật + chọn đề dùng CHUNG cho server chấm (scripts/local-state.mjs)
// và trang chơi. Nguồn câu là kho học THẬT của app (STEPS trong js/content.js), KHÔNG nhúng kho riêng.
import { STEPS } from './content.js';
import { EVENT_META, STAGES, getStageConfig } from './chua-huong-stages.js';

export { EVENT_META, STAGES, getStageConfig };
export const CHUA_HUONG_META = EVENT_META;
export const CHUA_HUONG_STAGES = STAGES;

// 4 chặng/bến theo boss (DEV_NOTE): 8/8/10/10 câu, đạt 6/6/7/7, 75/75/90/90 giây, thưởng 20/20/25/35 + 100 cuối.
export const PASS_LIST = STAGES.map((s) => s.passCount);
export const QUESTION_LIST = STAGES.map((s) => s.questionCount);
export const REWARD_LIST = STAGES.map((s) => s.rewardPoints);
export const FINAL_BONUS = EVENT_META.finalBonusPoints;
export const MAX_HEARTS = EVENT_META.maxBlossoms;
export const MAIN_DAY = EVENT_META.mainDayDate;

// Kho câu: lấy từ STEPS (Toán + Vật lý + Tiếng Anh), lọc câu 4 đáp án phân biệt, mỗi đáp án <= 28 ký tự
// (vừa nút 4 phương án trên màn 390px), có why, answer hợp lệ. Id trùng loại.
export const CHUA_HUONG_POOL = (() => {
  const out = [];
  const seen = new Set();
  for (const subj of ['math', 'physics', 'english']) {
    for (const step of STEPS[subj] || []) {
      for (const q of step.questions || []) {
        const key = subj + ':' + q.id;
        if (seen.has(key)) continue;
        const opts = Array.isArray(q.options) ? q.options : [];
        if (opts.length !== 4) continue;
        if (new Set(opts.map(String)).size !== 4) continue;
        if (opts.some((o) => String(o).length > 28)) continue;
        if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= 4) continue;
        if (!q.why) continue;
        seen.add(key);
        out.push({ id: key, q: q.q, options: opts.map(String), answer: q.answer, why: q.why });
      }
    }
  }
  return out;
})();
export const chuaHuongPoolSize = () => CHUA_HUONG_POOL.length;

// Chọn đề tất định theo chặng + số lần thử (cùng tinh thần fishSet: seed theo chặng/lượt, không theo user).
export function chuaHuongSet(stageId, tries) {
  const n = CHUA_HUONG_POOL.length;
  if (!n) return [];
  const s = Math.max(1, Math.floor(Number(stageId) || 1));
  const t = Math.max(0, Math.floor(Number(tries) || 0));
  const cfg = getStageConfig(s);
  const start = ((s - 1) * 13 + t * 29) % n;
  const stride = n % 3 === 0 ? 7 : 5;
  const picked = [];
  const used = new Set();
  for (let g = 0; g < n * 3 && picked.length < cfg.questionCount; g++) {
    const q = CHUA_HUONG_POOL[(start + g * stride) % n];
    if (!used.has(q.id)) { used.add(q.id); picked.push(q); }
  }
  return picked;
}
export const chuaHuongQuiz = (stageId, tries) =>
  chuaHuongSet(stageId, tries).map((q) => ({ id: q.id, q: q.q, options: q.options, answer: q.answer, why: q.why }));

export const chuaHuongStage = getStageConfig;
export const CHUA_HUONG_FINAL = EVENT_META.finalBonusPoints;
export const CHUA_HUONG_MAX_HEARTS = EVENT_META.maxBlossoms;
