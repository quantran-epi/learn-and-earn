// Quota tính điểm — MỘT chỗ duy nhất, dùng chung server (chấm điểm)
// và client (modal "hết lượt"). Không import gì để chạy được cả Node lẫn trình duyệt.
//
// Luật (sếp chốt 2026-12-18, Telegram 951667308/951667309):
//   bài luyện (complete/practice)  5 lượt tính điểm / ĐỀ / tháng dương lịch (giờ VN),
//                                  reset 00:00 ngày 1 hàng tháng cho MỌI đề luôn;
//                                  VÀ tối đa 3 lượt / MÔN / ngày (reset 00:00 giờ VN).
//                                  Phải thoả CẢ HAI; bỏ hẳn luật cũ 2 lượt / môn / ngày.
//   thử thách (exam)               2 đề   / môn / ngày (sếp chốt 951667316/317)
//   trần TỔNG mọi môn / ngày       bài luyện 9 lượt, đề thi 6 đề (sếp chốt khi thêm môn Sinh học)
//   boss chương                    1 lượt / ngày (TỔNG, mọi môn mọi chương)
// Vượt quota: vẫn lưu tiến trình, 0 điểm, không cộng bộ đếm nhiệm vụ.
export const QUOTA = { lesson: 5, lessonDaily: 3, lessonTotal: 9, exam: 2, examTotal: 6, boss: 1 };

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);

// Chuẩn hoá `daily.scored` về dạng mới { lesson: {môn: n}, exam: {môn: n}, boss: n }.
// Dữ liệu cũ `{ math: 2 }` (một con số mỗi môn) = số lượt BÀI LUYỆN đã dùng hôm đó.
// `lesson` = số lượt luyện ĐÃ tính điểm hôm nay theo môn (trần 3/môn/ngày).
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

// Hạn NGÀY. mode: 'lesson' (trần 3 lượt luyện/môn/ngày) | 'exam' (2 đề/môn/ngày) | 'boss' (1/ngày).
// (Bài luyện còn phải qua lessonQuotaLeft/lessonQuotaTake bên dưới — hạn tháng cho từng đề.)
export function quotaLeftDaily(daily, mode, subject) {
  const s = scoredOf(daily);
  if (mode === 'boss') return Math.max(0, QUOTA.boss - s.boss);
  if (mode === 'exam') return Math.max(0, QUOTA.exam - num(s.exam[subject]));
  if (mode === 'lesson') return Math.max(0, QUOTA.lessonDaily - num(s.lesson[subject]));
  return 0;
}

// Hạn TỔNG mọi môn trong ngày. mode: 'lesson' (trần 9) | 'exam' (trần 6) | 'boss' (như trên).
export function quotaTotalLeft(daily, mode) {
  const s = scoredOf(daily);
  if (mode === 'boss') return Math.max(0, QUOTA.boss - s.boss);
  if (mode === 'exam') return Math.max(0, QUOTA.examTotal - Object.values(s.exam).reduce((a, n) => a + num(n), 0));
  if (mode === 'lesson') return Math.max(0, QUOTA.lessonTotal - Object.values(s.lesson).reduce((a, n) => a + num(n), 0));
  return 0;
}

// Tăng bộ đếm sau lượt ĐƯỢC tính điểm. Trả object mới, không mutate.
export function quotaTakeDaily(daily, mode, subject) {
  const s = scoredOf(daily);
  if (mode === 'boss') s.boss += 1;
  else if (mode === 'exam') s.exam[subject] = num(s.exam[subject]) + 1;
  else if (mode === 'lesson') s.lesson[subject] = num(s.lesson[subject]) + 1;
  return s;
}

// ----- Quota bài luyện: 5 lượt / đề / tháng dương lịch (giờ VN) -----
// Field `lessonQuota`: { month: 'YYYY-MM', used: { '<môn>:<stepId>': n } }.
// Chưa có field / sang tháng mới → coi như used rỗng (mọi đề còn đủ 5 lượt, KHÔNG trừ hồi tố).
export function lessonQuotaOf(raw, month) {
  const used = {};
  if (isObj(raw) && raw.month === month && isObj(raw.used)) {
    for (const [k, v] of Object.entries(raw.used)) {
      const n = Math.floor(num(v));
      if (n > 0 && k) used[k] = n;
    }
  }
  return { month: String(month || ''), used };
}

// Số lượt tính điểm còn lại của đề `key` ('<môn>:<stepId>') trong tháng `month`
// (bỏ trống `month` = lấy tháng đang ghi trong field).
export function lessonQuotaLeft(lessonQuota, key, month) {
  const q = lessonQuotaOf(lessonQuota, month ?? lessonQuota?.month);
  return Math.max(0, QUOTA.lesson - num(q.used[key]));
}

// Ghi 1 lượt ĐÃ tính điểm cho đề `key`. Trả object mới, không mutate.
export function lessonQuotaTake(lessonQuota, key, month) {
  const q = lessonQuotaOf(lessonQuota, month ?? lessonQuota?.month);
  q.used[key] = num(q.used[key]) + 1;
  return q;
}
