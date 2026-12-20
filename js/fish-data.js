// Sự kiện "Cá Lớn Nuốt Cá Bé" — bộ câu dùng CHUNG cho server chấm và trang chơi
// (cùng mẫu js/event-pools.js: server rút câu từ file này, client không chọn được câu dễ).
//
// Luật: 4 vùng, mỗi vùng 10 câu, đúng >=7/10 là qua. Qua lần đầu +15/vùng; đủ 4 vùng +100
// một lần. Câu hỏi XOAY VÒNG từ 1 pool chung (sếp chốt 2026-12-11): mỗi vùng lấy 10 câu
// kế tiếp, làm lại xoay tiếp nên không gặp lại bộ cũ; độ khó tăng bằng cá mập + tốc độ.
import { STEPS } from './content.js';

export const FISH_PASS = 7;          // đúng >= 7/10 là qua vùng
export const FISH_QUESTIONS = 10;    // số câu mỗi vùng
export const FISH_PIECE = 15;        // thưởng mỗi vùng (lần đầu)
export const FISH_FINAL = 100;       // đủ 4 vùng, một lần

// Thứ tự mảng là thứ tự vùng và cũng là chỉ số xoay câu — đừng đổi thứ tự.
export const FISH_ZONES = [
  { n: 1, name: 'Đầm Nông', biome: 'lagoon', sharks: 0, speed: 1.0, pts: FISH_PIECE },
  { n: 2, name: 'Vịnh Cạn', biome: 'bay', sharks: 1, speed: 1.25, pts: FISH_PIECE },
  { n: 3, name: 'Eo Xoáy', biome: 'strait', sharks: 2, speed: 1.5, pts: FISH_PIECE },
  { n: 4, name: 'Đáy Vực', biome: 'trench', sharks: 3, speed: 1.8, pts: FISH_PIECE },
];
export const fishZone = (n) => FISH_ZONES[(Number(n) || 0) - 1] || null;

// Kho câu tiếng Anh: chỉ lấy câu có 3–4 đáp án và đáp án dài <= 12 ký tự
// (chữ phải vừa lưng cá trên màn 320px). Hiện 205/257 câu đạt.
export const FISH_POOL = (() => {
  const out = [];
  const seen = new Set();
  for (const step of STEPS.english) {
    for (const q of step.questions || []) {
      if (seen.has(q.id)) continue;
      const opts = Array.isArray(q.options) ? q.options : [];
      if (opts.length < 3 || opts.length > 4) continue;
      if (opts.some((o) => String(o).length > 12)) continue;
      seen.add(q.id);
      out.push(q);
    }
  }
  return out;
})();
export const fishPoolSize = () => FISH_POOL.length;

// Bộ câu của một lượt. Seed CHỈ gồm vùng + số lần thử — KHÔNG dùng userId: client
// (đọc auth.userId cũ trong IndexedDB) và server (userId từ token) có thể lệch nhau ở
// bản ghi cũ, khi đó client hiện bộ A còn server chờ bộ B. Câu hỏi vốn công khai trong
// js/content.js nên seed theo user không chống được gì; xoay theo vùng + lượt thử là đủ.
// Offset 47 là số nguyên tố, không chia hết 205 → làm lại nhảy sang đoạn khác.
export function fishSet(zone, tries) {
  const n = FISH_POOL.length;
  if (!n) return [];
  const z = Math.max(1, Math.floor(Number(zone) || 1));
  const t = Math.max(0, Math.floor(Number(tries) || 0));
  const start = ((z - 1) * 11 + t * 47) % n;
  return FISH_QUESTIONS <= n
    ? Array.from({ length: FISH_QUESTIONS }, (_, k) => FISH_POOL[(start + k) % n])
    : FISH_POOL.slice();
}

// Bản gọn cho UI (cùng bộ server chấm).
export const fishQuiz = (zone, tries) => fishSet(zone, tries).map((q) => ({
  id: q.id, q: q.q, options: q.options, answer: q.answer, why: q.why,
}));
