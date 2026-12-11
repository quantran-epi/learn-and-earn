// Quota tính điểm trong ngày — MỘT chỗ duy nhất, dùng chung server (chấm điểm)
// và client (modal "hết lượt"). Không import gì để chạy được cả Node lẫn trình duyệt.
//
// Luật (sếp chốt 2026-12-11):
//   bài luyện (complete/practice)  2 lượt / môn / ngày
//   thử thách (exam)               3 đề   / môn / ngày
//   boss chương                    1 lượt / ngày (TỔNG, mọi môn mọi chương)
// Vượt quota: vẫn lưu tiến trình, 0 điểm, không cộng bộ đếm nhiệm vụ.
export const QUOTA = { lesson: 2, exam: 3, boss: 1 };

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);

// Chuẩn hoá `daily.scored` về dạng mới { lesson: {môn: n}, exam: {môn: n}, boss: n }.
// Dữ liệu cũ `{ math: 2 }` (một con số mỗi môn) = số lượt BÀI LUYỆN đã dùng hôm đó.
export function scoredOf(daily) {
  const raw = isObj(daily?.scored) ? daily.scored : {};
  const out = { lesson: {}, exam: {}, boss: 0 };
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'lesson' || k === 'exam') {
      if (isObj(v)) for (const [s, n] of Object.entries(v)) out[k][s] = num(n);
    } else if (k === 'boss') out.boss = num(v);
    else if (typeof v === 'number') out.lesson[k] = num(v);   // dạng cũ
  }
  return out;
}

// mode: 'lesson' | 'exam' | 'boss'. Boss bỏ qua subject.
export function quotaLeftDaily(daily, mode, subject) {
  const s = scoredOf(daily);
  if (mode === 'boss') return Math.max(0, QUOTA.boss - s.boss);
  const key = mode === 'exam' ? 'exam' : 'lesson';
  return Math.max(0, QUOTA[key] - num(s[key][subject]));
}

// Tăng bộ đếm sau lượt ĐƯỢC tính điểm. Trả object mới, không mutate.
export function quotaTakeDaily(daily, mode, subject) {
  const s = scoredOf(daily);
  if (mode === 'boss') s.boss += 1;
  else {
    const key = mode === 'exam' ? 'exam' : 'lesson';
    s[key][subject] = num(s[key][subject]) + 1;
  }
  return s;
}
